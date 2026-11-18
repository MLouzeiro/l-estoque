-- =====================================================================
-- 007_financeiro_etapa3.sql — Etapa 3: triggers v2 definitivos
--
-- Substitui os triggers TEMP da 003 por versões compatíveis com o
-- schema REAL do banco (contrato_itens não tem data_vencimento/
-- data_pagamento → usa data_execucao/data_recebimento; vendas.data_venda
-- é timestamptz → converte no fuso America/Fortaleza) e alinha a taxa de
-- cartão ao modelo "receita bruta + despesa de taxa" da 006 (zera os
-- titulos.taxa/baixas.taxa existentes para não dupla-contar no DRE).
--
-- Idempotente. Em transação única.
-- =====================================================================
BEGIN;

SELECT set_config('app.skip_fechamento', 'on', false);

-- ---------------------------------------------------------------------
-- 1) Parcela de contrato → título origem 'contrato' (v2, colunas reais)
-- ---------------------------------------------------------------------
create or replace function sync_contrato_item_para_titulo() returns trigger
language plpgsql security definer set search_path = public as $f$
declare
  t_id uuid; v_pago numeric(12,2); v_pago_ant numeric(12,2);
  v_venc date; v_status_contrato text; v_contraparte text;
  v_contrato_id uuid; v_oi text; v_delta numeric(12,2);
  v_estornar numeric(12,2); v_b record;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id
       and origem = 'contrato' and origem_id = old.id::text
       and status <> 'cancelado';
    return old;
  end if;

  if new.valor is null or new.valor <= 0 then return new; end if;

  select c.id, c.status, coalesce(c.razao_social, c.cliente)
    into v_contrato_id, v_status_contrato, v_contraparte
    from contratos c where c.id = new.contrato_id;

  v_venc := new.data_execucao;
  if v_venc is null then return new; end if;

  insert into titulos
    (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
     status, origem, origem_id, contraparte, contrato_id, created_by)
  values
    (new.organizacao_id, 'receita', new.valor, 0, new.descricao, v_venc,
     date_trunc('month', v_venc)::date,
     case when v_status_contrato in ('cancelado','concluido')
          then 'cancelado' else 'aberto' end,
     'contrato', new.id::text, v_contraparte, v_contrato_id, auth.uid())
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor,
        descricao = excluded.descricao,
        vencimento = excluded.vencimento,
        competencia = excluded.competencia,
        contraparte = excluded.contraparte
  returning id into t_id;

  -- contrato pai cancelado/concluído: título sem baixas → cancelar
  if v_status_contrato in ('cancelado','concluido') then
    if not exists (select 1 from titulo_baixas
                    where titulo_id = t_id and estornada_em is null) then
      update titulos set status = 'cancelado', cancelado_em = now(),
                         cancelado_por = auth.uid()
       where id = t_id and status <> 'quitado';
    end if;
    return new;
  end if;

  -- baixas por delta de valor_pago (inclusive situacao DEVEDOR)
  v_pago := coalesce(new.valor_pago, 0);
  v_pago_ant := 0;
  if tg_op = 'UPDATE' then v_pago_ant := coalesce(old.valor_pago, 0); end if;
  v_oi := 'contrato_item:' || new.id::text;

  if v_pago > v_pago_ant then
    if exists (select 1 from titulo_baixas
                where titulo_id = t_id and origem_baixa_id like v_oi || ':%'
                  and estornada_em is null) then
      v_delta := v_pago - v_pago_ant;          -- baixa apenas o delta
    else
      v_delta := least(v_pago, new.valor);     -- primeira baixa cobre o acumulado
    end if;
    if v_delta > 0 then
      insert into titulo_baixas
        (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
         origem_baixa_id, created_by)
      values
        (new.organizacao_id, t_id, v_delta,
         coalesce(new.data_recebimento, v_venc, financeiro_hoje_fortaleza()),
         null,
         financeiro_conta_por_forma(new.organizacao_id, null),
         v_oi || ':' || v_pago, auth.uid())
      on conflict (titulo_id, origem_baixa_id) do nothing;
    end if;
  elsif v_pago < v_pago_ant then
    -- estorno LIFO até a soma de baixas = valor_pago
    v_estornar := v_pago_ant - v_pago;
    for v_b in
      select id, valor from titulo_baixas
       where titulo_id = t_id and origem_baixa_id like v_oi || ':%'
         and estornada_em is null
       order by valor desc, created_at desc
    loop
      exit when v_estornar <= 0;
      update titulo_baixas
         set estornada_em = now(), estornada_por = auth.uid(),
             estorno_motivo = 'reducao valor_pago (contrato_item '
                              || new.id::text || ')'
       where id = v_b.id;
      v_estornar := v_estornar - v_b.valor;
    end loop;
  end if;

  perform financeiro_recalcular_titulo(new.organizacao_id, t_id);
  return new;
end $f$;

drop trigger if exists trg_contrato_itens_sync on contrato_itens;
create trigger trg_contrato_itens_sync after insert or update or delete on contrato_itens
  for each row execute function sync_contrato_item_para_titulo();

-- ---------------------------------------------------------------------
-- 2) Venda PDV → título(s) (v2: fuso America/Fortaleza, sem taxa —
--    o custo da taxa vem da despesa criada pela 006 §3)
-- ---------------------------------------------------------------------
create or replace function sync_vendas_para_titulo() returns trigger
language plpgsql security definer set search_path = public as $f$
declare
  v_total numeric(12,2); v_data date; v_forma text; v_tipo_pgto text;
  v_parcelas int; v_base numeric(12,2); v_valor_parcela numeric(12,2);
  v_n int; v_oi text; v_conta uuid; v_titulo uuid;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update titulos set status = 'cancelado', cancelado_em = now(),
                       cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id and origem = 'pdv'
       and (origem_id = old.id::text or origem_id like old.id::text || ':p%')
       and status <> 'cancelado';
    return old;
  end if;

  v_total := new.total;
  v_forma := new.forma_pagamento;
  v_tipo_pgto := financeiro_norm_texto(new.tipo_pagamento);
  v_parcelas := greatest(coalesce(new.parcelas, 1), 1);
  v_data := coalesce((new.data_venda at time zone 'America/Fortaleza')::date,
                     (new.created_at at time zone 'America/Fortaleza')::date,
                     financeiro_hoje_fortaleza());
  v_conta := financeiro_conta_por_forma(new.organizacao_id, v_forma);

  -- concluida → cancelada: estorna baixas e cancela títulos
  if tg_op = 'UPDATE' and old.status = 'concluida' and new.status = 'cancelada' then
    with t as (
      select id from titulos
       where organizacao_id = new.organizacao_id and origem = 'pdv'
         and (origem_id = new.id::text or origem_id like new.id::text || ':p%')
         and status <> 'cancelado'
    )
    update titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'venda cancelada (' || new.id::text || ')'
      from t where b.titulo_id = t.id and b.estornada_em is null;
    update titulos set status = 'cancelado', cancelado_em = now(),
                       cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id and origem = 'pdv'
       and (origem_id = new.id::text or origem_id like new.id::text || ':p%')
       and status <> 'cancelado';
    return new;
  end if;

  -- valor da à vista mudou: atualiza título e recalcula
  if tg_op = 'UPDATE' and old.status = 'concluida' and new.status = 'concluida'
     and v_total is distinct from old.total then
    update titulos set valor = v_total
     where organizacao_id = new.organizacao_id and origem = 'pdv'
       and origem_id = new.id::text;
    perform financeiro_recalcular_titulo(new.organizacao_id,
      (select id from titulos where organizacao_id = new.organizacao_id
         and origem = 'pdv' and origem_id = new.id::text));
    return new;
  end if;

  -- só gera título na conclusão
  if new.status <> 'concluida' or v_total is null or v_total <= 0 then
    return new;
  end if;

  if v_tipo_pgto like '%cart%' and v_parcelas > 1 then
    -- CARTÃO PARCELADO: N títulos abertos (vencimento = venda + (n-1)×30)
    v_base := round(v_total / v_parcelas, 2);
    for v_n in 1..v_parcelas loop
      v_oi := new.id::text || ':p' || v_n;
      if v_n = v_parcelas then
        v_valor_parcela := v_total - v_base * (v_parcelas - 1);
      else
        v_valor_parcela := v_base;
      end if;
      if v_valor_parcela <= 0 then continue; end if;
      insert into titulos
        (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
         status, origem, origem_id, conta_id, parcela_numero, parcela_total,
         contraparte, venda_id, created_by)
      values
        (new.organizacao_id, 'receita', v_valor_parcela, 0,
         'Venda parcelada ' || v_n || '/' || v_parcelas,
         v_data + (v_n - 1) * 30,
         date_trunc('month', v_data)::date,
         'aberto', 'pdv', v_oi, v_conta, v_n, v_parcelas,
         new.cliente_nome, new.id, auth.uid())
      on conflict (organizacao_id, origem, origem_id) do nothing;
    end loop;
  else
    -- À VISTA: título + baixa integral (recalculo marca quitado)
    insert into titulos
      (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
       status, origem, origem_id, conta_id, contraparte, venda_id, created_by)
    values
      (new.organizacao_id, 'receita', v_total, 0, 'Venda PDV', v_data,
       date_trunc('month', v_data)::date,
       'aberto', 'pdv', new.id::text, v_conta, new.cliente_nome, new.id,
       auth.uid())
    on conflict (organizacao_id, origem, origem_id) do nothing;

    v_titulo := (select id from titulos
                  where organizacao_id = new.organizacao_id
                    and origem = 'pdv' and origem_id = new.id::text);
    insert into titulo_baixas
      (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
       origem_baixa_id, created_by)
    values
      (new.organizacao_id, v_titulo, v_total, v_data, v_forma, v_conta,
       'venda:' || new.id::text, auth.uid())
    on conflict (titulo_id, origem_baixa_id) do nothing;
  end if;

  return new;
end $f$;

drop trigger if exists trg_vendas_sync on vendas;
create trigger trg_vendas_sync after insert or update or delete on vendas
  for each row execute function sync_vendas_para_titulo();

-- ---------------------------------------------------------------------
-- 3) Taxa de cartão: fonte única = despesa 'Taxas de cartão' (006 §3).
--    Zera titulos.taxa / baixas.taxa existentes (backfill + TEMP) para o
--    DRE não dupla-contar. Baixas são imutáveis → desativa o trigger de
--    imutabilidade apenas dentro desta transação.
-- ---------------------------------------------------------------------
alter table titulo_baixas disable trigger trg_baixa_upd;
update titulo_baixas set taxa = 0 where coalesce(taxa, 0) <> 0;
alter table titulo_baixas enable trigger trg_baixa_upd;

update titulos set taxa = 0 where coalesce(taxa, 0) <> 0;

-- ---------------------------------------------------------------------
-- 4) Remove as funções TEMP da 003 (já fora dos triggers)
-- ---------------------------------------------------------------------
drop function if exists trg_contrato_itens_sync();
drop function if exists trg_vendas_sync();

COMMIT;
