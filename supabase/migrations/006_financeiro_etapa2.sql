-- =====================================================================
-- 006_financeiro_etapa2.sql — Automatizar origens (Etapa 2)
--
-- COMO RODAR: Supabase SQL Editor, após 003/004/005 aplicados.
-- Idempotente (funções são create-or-replace; triggers recriadas com drop).
--
-- Conteúdo:
--   1. sync_despesas_para_titulo v2 — resolve categoria_id a partir do
--      texto da categoria (necessário para o DRE por grupo_dre na Etapa 3).
--   2. Contrato cancelado → títulos 'contrato' abertos viram 'cancelado'
--      (fora dos recebíveis; baixas preservadas).
--   3. Taxa de pagamento: venda 'concluida' com configuração em
--      taxas_pagamento cria despesa 'Taxa de pagamento — venda <id>'
--      (categoria 'Taxas de cartão', grupo despesa_financeira) — não toca
--      na receita bruta (decisão 4). Cancelar a venda remove a taxa.
--   4. RPC finalizar_venda_pdv — venda + itens + baixa de estoque em uma
--      transação atômica (títulos continuam via sync trigger da 003).
--   5. Pedido online pago → título 'pedido_online' + baixa (conta por
--      new.pagamento via financeiro_conta_por_forma); pedido excluído ou
--      'concluido' sem pagamento → cancelado/estorno. Requer expandir o
--      CHECK de titulos.origem.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) sync_despesas_para_titulo v2 — substitui o trigger TEMP trg_despesas_sync
--    da 003 (recria o trigger apontando para cá) + resolve categoria_id
--    a partir do texto da categoria (necessário para o DRE por grupo_dre
--    na Etapa 3). A busca de baixa existente considera QUALQUER baixa não
--    estornada do título: cobre os prefixos da 003 ('manual:<id>:<seq>',
--    'laboratorio:<id>:<seq>'), da 004 ('backfill:despesa:<id>') e daqui
--    ('despesa:<id>'). O título manual/laboratorio é 1:1 com a despesa.
-- ---------------------------------------------------------------------
create or replace function sync_despesas_para_titulo() returns trigger
language plpgsql security definer set search_path = public as $f$
declare t_id uuid; vp numeric(12,2); venc date; origem text; oid text;
        bx_id uuid; bx_valor numeric(12,2); seq int; conta uuid; c_cat int;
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
    origem := 'laboratorio';
    select l.lab_atendimento_id::text into oid
      from integracao_lab l where l.financeiro_id = new.id;
    oid := coalesce(oid, new.id::text);
  else
    origem := 'manual';
    oid := new.id::text;
  end if;

  venc := coalesce(new.data_vencimento, new.data_pagamento,
                   (new.created_at at time zone 'America/Fortaleza')::date);

  vp := case when new.pago and coalesce(new.valor_pago,0) = 0
             then new.valor else coalesce(new.valor_pago,0) end;

  -- resolve categoria_id pelo texto (ex.: 'Taxas de cartão' → taxas-cartao)
  if new.categoria is not null then
    select id into c_cat
      from financeiro_categorias
     where organizacao_id = new.organizacao_id
       and lower(unaccent(nome)) = lower(unaccent(trim(new.categoria)))
     limit 1;
  end if;

  insert into titulos (organizacao_id, tipo, valor, descricao, vencimento, competencia,
                       categoria_id, origem, origem_id, dados_extras, contraparte)
  values (new.organizacao_id,
          case when new.tipo = 'entrada' then 'receita' else 'despesa' end,
          new.valor, new.descricao, venc, date_trunc('month', venc)::date,
          c_cat, origem, oid,
          jsonb_build_object('url_nota', new.dados_extras->>'url_nota',
                             'chave_acesso', new.dados_extras->>'chave_acesso',
                             'cnpj', new.cnpj, 'despesa_id', new.id),
          coalesce(new.fornecedor, new.cliente))
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor, vencimento = excluded.vencimento,
        competencia = excluded.competencia, descricao = excluded.descricao,
        categoria_id = coalesce(excluded.categoria_id, titulos.categoria_id),
        dados_extras = excluded.dados_extras
  returning id into t_id;

  select id, valor into bx_id, bx_valor from titulo_baixas
   where titulo_id = t_id and estornada_em is null
   order by created_at
   limit 1;

  if vp > 0 and bx_id is null then
    conta := financeiro_conta_por_forma(new.organizacao_id, new.forma_pagamento);
    insert into titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                               conta_id, observacao, origem_baixa_id, created_by)
    values (new.organizacao_id, t_id, least(vp, new.valor),
            coalesce(new.data_pagamento, venc), new.forma_pagamento, conta,
            case when new.data_pagamento is null then 'data estimada (vencimento)' end,
            'despesa:' || new.id::text, auth.uid())
    on conflict (titulo_id, origem_baixa_id) do nothing;
  elsif bx_id is not null and bx_valor <> least(vp, new.valor) then
    update titulo_baixas
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'redução de valor_pago na despesa legada'
     where id = bx_id;
    if least(vp, new.valor) > 0 then
      select count(*) + 1 into seq from titulo_baixas
       where titulo_id = t_id
         and origem_baixa_id like 'despesa:' || new.id::text || ':%';
      conta := financeiro_conta_por_forma(new.organizacao_id, new.forma_pagamento);
      insert into titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                                 conta_id, origem_baixa_id, created_by)
      values (new.organizacao_id, t_id, least(vp, new.valor),
              coalesce(new.data_pagamento, venc), new.forma_pagamento, conta,
              'despesa:' || new.id::text || ':' || seq, auth.uid());
    end if;
  end if;

  perform financeiro_recalcular_titulo(new.organizacao_id, t_id);
  return new;
end $f$;

-- recria o trigger de despesas apontando para a função v2 (substitui o TEMP da 003)
drop trigger if exists trg_despesas_sync on despesas;
create trigger trg_despesas_sync after insert or update or delete on despesas
  for each row execute function sync_despesas_para_titulo();

-- ---------------------------------------------------------------------
-- 2) Contrato cancelado → cancela títulos 'contrato' ainda abertos
--    (baixas já feitas são preservadas — fluxo de caixa não muda)
-- ---------------------------------------------------------------------
create or replace function sync_contrato_cancelado() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  perform set_config('app.skip_fechamento', 'on', true);
  if new.status = 'cancelado' and (tg_op = 'INSERT' or old.status is distinct from 'cancelado') then
    update titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id
       and origem = 'contrato' and contrato_id = new.id
       and status <> 'cancelado';
  end if;
  return new;
end $f$;

drop trigger if exists sync_contratos on contratos;
create trigger sync_contratos after insert or update on contratos
  for each row execute function sync_contrato_cancelado();

-- ---------------------------------------------------------------------
-- 3) Taxa de pagamento (decisão 4) — despesa gerada pela configuração
--    em taxas_pagamento. Uma despesa por venda, descrição estável
--    'Taxa de pagamento — venda <id>'. Requer categoria 'Taxas de cartão'
--    (criada pela 004). Sem configuração para a forma/parcelas → sem taxa.
-- ---------------------------------------------------------------------
create or replace function sync_venda_taxa_pagamento() returns trigger
language plpgsql security definer set search_path = public as $f$
declare v_desc text; v_dia date; v_pct numeric; v_drec int; v_taxa numeric(12,2);
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    delete from despesas
     where organizacao_id = old.organizacao_id
       and descricao = 'Taxa de pagamento — venda ' || old.id::text;
    return old;
  end if;

  v_desc := 'Taxa de pagamento — venda ' || new.id::text;

  if new.status = 'cancelada' then
    delete from despesas
     where organizacao_id = new.organizacao_id and descricao = v_desc;
    return new;
  end if;

  if new.status <> 'concluida' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'concluida'
     and old.total = new.total
     and old.forma_pagamento is not distinct from new.forma_pagamento
     and coalesce(old.parcelas,1) = coalesce(new.parcelas,1) then
    return new;   -- nada que impacte a taxa mudou
  end if;

  v_dia := coalesce((new.data_venda at time zone 'America/Fortaleza')::date,
                    (new.created_at at time zone 'America/Fortaleza')::date);
  if v_dia is null or new.total is null or new.total <= 0 then return new; end if;

  select percentual, dias_recebimento into v_pct, v_drec
    from taxas_pagamento
   where organizacao_id = new.organizacao_id
     and forma = new.forma_pagamento
     and parcelas_de <= coalesce(new.parcelas, 1)
     and parcelas_ate >= coalesce(new.parcelas, 1)
   order by (parcelas_ate - parcelas_de) asc, percentual desc
   limit 1;
  if v_pct is null or v_pct = 0 then return new; end if;

  v_taxa := round(new.total * v_pct / 100.0, 2);
  if v_taxa <= 0 then return new; end if;

  update despesas
     set valor = v_taxa, valor_pago = v_taxa, pago = true,
         data_vencimento = v_dia + coalesce(v_drec, 30),
         forma_pagamento = new.forma_pagamento
   where organizacao_id = new.organizacao_id and descricao = v_desc;

  if not found then
    insert into despesas (organizacao_id, descricao, valor, tipo, categoria,
                          pago, valor_pago, data_vencimento, forma_pagamento)
    values (new.organizacao_id, v_desc, v_taxa, 'saida', 'Taxas de cartão',
            true, v_taxa, v_dia + coalesce(v_drec, 30), new.forma_pagamento);
  end if;
  return new;
end $f$;

drop trigger if exists sync_vendas_taxa on vendas;
create trigger sync_vendas_taxa after insert or update or delete on vendas
  for each row execute function sync_venda_taxa_pagamento();

-- ---------------------------------------------------------------------
-- 4) RPC finalizar_venda_pdv — venda + itens + baixa de estoque atômicas.
--    Títulos/baixas/taxa seguem sendo criados pelas triggers de sync.
--    Exemplo de chamada:
--      select finalizar_venda_pdv(
--        '[{"produto_id":"...","qtd":2,"preco_unitario":10.50}]'::jsonb,
--        'credito', 3, 'Consumidor Final');
-- ---------------------------------------------------------------------
create or replace function finalizar_venda_pdv(
  p_itens jsonb, p_forma text, p_parcelas int default 1,
  p_cliente text default 'Consumidor Final')
returns uuid language plpgsql security definer set search_path = public as $f$
declare p perfis; v_org uuid; v_id uuid; r record; v_total numeric(12,2);
begin
  select * into p from perfis where id = auth.uid();
  if p is null then raise exception 'Usuário sem perfil'; end if;
  v_org := p.organizacao_id;

  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;

  -- baixa atômica de estoque: qualquer insuficiência cancela tudo
  for r in select * from jsonb_array_elements(p_itens) as item loop
    update produtos
       set estoque = estoque - (r.item->>'qtd')::int
     where id = (r.item->>'produto_id')::uuid
       and organizacao_id = v_org
       and estoque >= (r.item->>'qtd')::int;
    if not found then
      raise exception 'Estoque insuficiente para o produto %', r.item->>'produto_id';
    end if;
  end loop;

  select sum((i->>'preco_unitario')::numeric * (i->>'qtd')::int) into v_total
    from jsonb_array_elements(p_itens) as i;

  insert into vendas (organizacao_id, cliente, total, forma_pagamento, parcelas,
                      data_venda, status, origem)
  values (v_org, coalesce(nullif(trim(p_cliente), ''), 'Consumidor Final'),
          v_total, p_forma, greatest(coalesce(p_parcelas, 1), 1),
          now(), 'concluida', 'pdv')
  returning id into v_id;

  insert into venda_itens (venda_id, produto_id, qtd, preco_unitario, organizacao_id)
  select v_id, (i->>'produto_id')::uuid, (i->>'qtd')::int, (i->>'preco_unitario')::numeric, v_org
    from jsonb_array_elements(p_itens) as i;

  return v_id;
end $f$;

-- ---------------------------------------------------------------------
-- 5) Pedido online pago → título 'pedido_online' + baixa.
--    status 'pago'/'concluido' → baixa na conta por new.pagamento
--    (financeiro_conta_por_forma); DELETE → cancela o título;
--    'pendente' sem baixa → título aberto (recebível).
--    Requer expandir o CHECK de titulos.origem (constraint da 003).
-- ---------------------------------------------------------------------
alter table titulos drop constraint if exists titulos_origem_check;
alter table titulos add constraint titulos_origem_check
  check (origem in ('pdv','contrato','laboratorio','manual','recorrencia','pedido_online'));

create or replace function sync_pedidos_para_titulo() returns trigger
language plpgsql security definer set search_path = public as $f$
declare t_id uuid; v_pago boolean; v_dia date; v_venc date; conta uuid;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id
       and origem = 'pedido_online' and origem_id = old.id::text
       and status <> 'cancelado';
    return old;
  end if;

  v_pago := new.status in ('pago','concluido');
  v_venc := (new.created_at at time zone 'America/Fortaleza')::date;
  v_dia := coalesce((new.paid_at at time zone 'America/Fortaleza')::date, v_venc);

  insert into titulos (organizacao_id, tipo, valor, descricao, vencimento, competencia,
                       origem, origem_id, contraparte, dados_extras)
  values (new.organizacao_id, 'receita', new.total,
          'Pedido online — ' || coalesce(new.cliente_nome, ''), v_venc,
          date_trunc('month', v_venc)::date,
          'pedido_online', new.id::text, new.cliente_nome,
          jsonb_build_object('pix_id', new.pix_id, 'pedido_id', new.id))
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor, descricao = excluded.descricao,
        dados_extras = excluded.dados_extras
  returning id into t_id;

  if v_pago then
    select id into conta from titulo_baixas
     where titulo_id = t_id
       and origem_baixa_id = 'pedido:' || new.id::text
       and estornada_em is null;
    if not found then
      conta := financeiro_conta_por_forma(new.organizacao_id, new.pagamento);
      insert into titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                                 conta_id, origem_baixa_id, created_by)
      values (new.organizacao_id, t_id, new.total, v_dia, new.pagamento, conta,
              'pedido:' || new.id::text, auth.uid())
      on conflict (titulo_id, origem_baixa_id) do nothing;
    end if;
  else
    update titulo_baixas
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'pedido voltou a pendente'
     where titulo_id = t_id
       and origem_baixa_id = 'pedido:' || new.id::text
       and estornada_em is null;
  end if;

  perform financeiro_recalcular_titulo(new.organizacao_id, t_id);
  return new;
end $f$;

drop trigger if exists sync_pedidos_financeiro on pedidos;
create trigger sync_pedidos_financeiro after insert or update or delete on pedidos
  for each row execute function sync_pedidos_para_titulo();

-- =====================================================================
-- FIM DA ETAPA 2 — lembrar na Etapa 4: dropar também sync_contratos e
-- sync_vendas_taxa (a RPC finalizar_venda_pdv passa a gravar títulos
-- direto, e a taxa pode migrar para dentro dela).
-- =====================================================================
