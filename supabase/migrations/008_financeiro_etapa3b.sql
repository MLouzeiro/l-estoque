-- =====================================================================
-- 008_financeiro_etapa3b.sql — Etapa 3b: case-insensitive em contratos
--
-- contratos.status grava 'ATIVO'/'CANCELADO' (uppercase) no banco de
-- produção; os triggers 006 §2 e 007 §1 comparavam 'cancelado' minúsculo
-- e nunca disparariam. Além disso, sanitiza títulos abertos de contratos
-- cancelados (defensivo — hoje não há nenhum).
-- Idempotente. Em transação única.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1) Contrato cancelado (qualquer caixa) → títulos 'contrato' cancelados
-- ---------------------------------------------------------------------
create or replace function sync_contrato_cancelado() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  perform set_config('app.skip_fechamento', 'on', true);
  if lower(new.status) = 'cancelado'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    update titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id
       and origem = 'contrato' and contrato_id = new.id
       and status <> 'cancelado';
  end if;
  return new;
end $f$;

-- ---------------------------------------------------------------------
-- 2) Parcela de contrato (v2b): status do pai em lower()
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

  select c.id, lower(c.status), coalesce(c.razao_social, c.cliente)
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

  if v_status_contrato in ('cancelado','concluido') then
    if not exists (select 1 from titulo_baixas
                    where titulo_id = t_id and estornada_em is null) then
      update titulos set status = 'cancelado', cancelado_em = now(),
                         cancelado_por = auth.uid()
       where id = t_id and status <> 'quitado';
    end if;
    return new;
  end if;

  v_pago := coalesce(new.valor_pago, 0);
  v_pago_ant := 0;
  if tg_op = 'UPDATE' then v_pago_ant := coalesce(old.valor_pago, 0); end if;
  v_oi := 'contrato_item:' || new.id::text;

  if v_pago > v_pago_ant then
    if exists (select 1 from titulo_baixas
                where titulo_id = t_id and origem_baixa_id like v_oi || ':%'
                  and estornada_em is null) then
      v_delta := v_pago - v_pago_ant;
    else
      v_delta := least(v_pago, new.valor);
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

-- ---------------------------------------------------------------------
-- 3) Sanitização defensiva: títulos abertos de contratos cancelados
-- ---------------------------------------------------------------------
update titulos t
   set status = 'cancelado', cancelado_em = now(), cancelado_por = null
  from contratos c
 where c.id = t.contrato_id
   and lower(c.status) = 'cancelado'
   and t.status <> 'cancelado'
   and not exists (select 1 from titulo_baixas b
                    where b.titulo_id = t.id and b.estornada_em is null);

COMMIT;
