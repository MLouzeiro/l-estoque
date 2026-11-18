-- =====================================================================
-- 011_fix_sync_despesas_trigger.sql — corrige o trigger que quebra TODO
-- insert/update de despesas (por isso não era possível fazer lançamentos):
--   * c_cat era declarado int, mas financeiro_categorias.id é uuid
--   * coalesce(new.fornecedor, new.cliente) → despesas não tem essas colunas
--   * variáveis colidiam com colunas/tipos do PG (origem/oid) → v_*
--   * insert em titulo_baixas usava coluna observacao inexistente
-- Corpo baseado no da 006, com esses pontos corrigidos.
-- =====================================================================

create or replace function sync_despesas_para_titulo() returns trigger
language plpgsql security definer set search_path = public as $f$
declare v_t_id uuid; v_vp numeric(12,2); v_venc date; v_origem text; v_oid text;
        v_bx_id uuid; v_bx_valor numeric(12,2); v_seq int; v_conta uuid; v_cat uuid;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update titulos
       set status='cancelado', cancelado_em=now(), cancelado_por=auth.uid()
     where organizacao_id = old.organizacao_id and status <> 'cancelado'
       and ((origem = 'manual' and origem_id = old.id::text)
          or (origem = 'laboratorio'
              and (origem_id = old.id::text
                   or dados_extras->>'despesa_id' = old.id::text)));
    return old;
  end if;

  if lower(coalesce(new.categoria,'')) in ('laboratorio','laboratório') then
    v_origem := 'laboratorio';
    select l.lab_atendimento_id::text into v_oid
      from integracao_lab l where l.financeiro_id = new.id;
    v_oid := coalesce(v_oid, new.id::text);
  else
    v_origem := 'manual';
    v_oid := new.id::text;
  end if;

  v_venc := coalesce(new.data_vencimento, new.data_pagamento,
                   (new.created_at at time zone 'America/Fortaleza')::date);

  v_vp := case when new.pago and coalesce(new.valor_pago,0) = 0
             then new.valor else coalesce(new.valor_pago,0) end;

  -- resolve categoria_id pelo texto (ex.: 'Taxas de cartão' → taxas-cartao)
  if new.categoria is not null then
    select id into v_cat
      from financeiro_categorias
     where organizacao_id = new.organizacao_id
       and lower(unaccent(nome)) = lower(unaccent(trim(new.categoria)))
     limit 1;
  end if;

  insert into titulos (organizacao_id, tipo, valor, descricao, vencimento, competencia,
                       categoria_id, origem, origem_id, dados_extras, contraparte)
  values (new.organizacao_id,
          case when new.tipo = 'entrada' then 'receita' else 'despesa' end,
          new.valor, new.descricao, v_venc, date_trunc('month', v_venc)::date,
          v_cat, v_origem, v_oid,
          jsonb_build_object('url_nota', new.dados_extras->>'url_nota',
                             'chave_acesso', new.dados_extras->>'chave_acesso',
                             'cnpj', new.cnpj, 'despesa_id', new.id),
          null)
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor, vencimento = excluded.vencimento,
        competencia = excluded.competencia, descricao = excluded.descricao,
        categoria_id = coalesce(excluded.categoria_id, titulos.categoria_id),
        dados_extras = excluded.dados_extras
  returning id into v_t_id;

  select id, valor into v_bx_id, v_bx_valor from titulo_baixas
   where titulo_id = v_t_id and estornada_em is null
   order by created_at
   limit 1;

  if v_vp > 0 and v_bx_id is null then
    v_conta := financeiro_conta_por_forma(new.organizacao_id, new.forma_pagamento);
    insert into titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                               conta_id, origem_baixa_id, created_by)
    values (new.organizacao_id, v_t_id, least(v_vp, new.valor),
            coalesce(new.data_pagamento, v_venc), new.forma_pagamento, v_conta,
            'despesa:' || new.id::text, auth.uid())
    on conflict (titulo_id, origem_baixa_id) do nothing;
  elsif v_bx_id is not null and v_bx_valor <> least(v_vp, new.valor) then
    update titulo_baixas
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'redução de valor_pago na despesa legada'
     where id = v_bx_id;
    if least(v_vp, new.valor) > 0 then
      select count(*) + 1 into v_seq from titulo_baixas
       where titulo_id = v_t_id
         and origem_baixa_id like 'despesa:' || new.id::text || ':%';
      v_conta := financeiro_conta_por_forma(new.organizacao_id, new.forma_pagamento);
      insert into titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                                 conta_id, origem_baixa_id, created_by)
      values (new.organizacao_id, v_t_id, least(v_vp, new.valor),
              coalesce(new.data_pagamento, v_venc), new.forma_pagamento, v_conta,
              'despesa:' || new.id::text || ':' || v_seq, auth.uid());
    end if;
  end if;

  perform financeiro_recalcular_titulo(new.organizacao_id, v_t_id);
  return new;
end $f$;

-- o trigger trg_despesas_sync (apontando para esta função) já existe
-- (criado pela 006) — create or replace function é suficiente.
