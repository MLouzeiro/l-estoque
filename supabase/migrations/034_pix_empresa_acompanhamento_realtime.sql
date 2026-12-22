-- =====================================================================
-- 034_pix_empresa_acompanhamento_realtime.sql
--
-- 1) Dados do Pix da empresa: tipo da chave, titular e instituição
--    (a chave continua em organizacoes.chave_pix; nada é duplicado).
-- 2) RPC pública catalogo_dados_pix: o catálogo/QR da mesa lê só o
--    necessário para montar o Pix (sem expor outros dados da empresa).
-- 3) acompanhar_pedido_publico passa a devolver titular/instituição do Pix.
-- 4) Aviso em tempo real do pedido (Supabase Realtime broadcast, tópico
--    "pedido:<uuid>", payload só com id/status). A página pública do
--    pedido recarrega pela RPC ao receber o aviso; polling continua como
--    reserva. Só é ligado se a função realtime.send existir no projeto.
--
-- Aditiva e idempotente. COMO RODAR: Supabase SQL Editor, depois da 033.
-- =====================================================================
begin;

-- 1) Colunas novas (todas opcionais)
alter table public.organizacoes add column if not exists pix_tipo text;
alter table public.organizacoes add column if not exists pix_titular text;
alter table public.organizacoes add column if not exists pix_banco text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizacoes_pix_tipo_check') then
    alter table public.organizacoes
      add constraint organizacoes_pix_tipo_check
      check (pix_tipo is null or pix_tipo in ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'organizacoes_pix_textos_check') then
    alter table public.organizacoes
      add constraint organizacoes_pix_textos_check
      check (
        coalesce(length(pix_titular), 0) <= 80
        and coalesce(length(pix_banco), 0) <= 80
        and coalesce(length(chave_pix), 0) <= 120
      ) not valid; -- vale para gravações novas; não reprova dados antigos
  end if;
end $$;

-- 2) Dados do Pix para o catálogo público
create or replace function public.catalogo_dados_pix(p_organizacao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes%rowtype;
begin
  select * into v_org
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;

  if not found
     or nullif(trim(coalesce(v_org.chave_pix, '')), '') is null
     or not ('pix' = any(coalesce(v_org.catalogo_pagamentos, array['pix', 'dinheiro', 'cartao']::text[]))) then
    return null;
  end if;

  return jsonb_build_object(
    'chave', trim(v_org.chave_pix),
    'tipo', v_org.pix_tipo,
    'titular', coalesce(nullif(trim(coalesce(v_org.pix_titular, '')), ''), v_org.nome),
    'banco', v_org.pix_banco,
    'cidade', v_org.cidade
  );
end;
$$;

revoke all on function public.catalogo_dados_pix(uuid) from public;
grant execute on function public.catalogo_dados_pix(uuid) to anon, authenticated, service_role;

-- 3) Acompanhamento público (mesmo corpo da 031 + titular/instituição do Pix)
create or replace function public.acompanhar_pedido_publico(p_venda_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_org public.organizacoes%rowtype;
  v_itens jsonb;
begin
  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
    and v.origem = 'online';

  if not found then
    return null;
  end if;

  select * into v_org from public.organizacoes o where o.id = v_venda.organizacao_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'nome', i.nome_produto,
           'qtd', i.qtd,
           'subtotal', i.subtotal
         ) order by i.id), '[]'::jsonb)
    into v_itens
  from public.venda_itens i
  where i.venda_id = v_venda.id;

  return jsonb_build_object(
    'id', v_venda.id,
    'status', v_venda.status,
    'status_operacional', v_venda.status_operacional,
    'pagamento_status', v_venda.pagamento_status,
    'forma_pagamento', v_venda.forma_pagamento,
    'forma_escolhida', v_venda.pagamento_detalhes ->> 'forma_escolhida',
    'troco_para', v_venda.pagamento_detalhes -> 'troco_para',
    'pix_informado_em', v_venda.pagamento_detalhes ->> 'pix_informado_em',
    'total', v_venda.total,
    'modalidade', v_venda.modalidade,
    'forma_entrega', v_venda.forma_entrega,
    'mesa_ref', v_venda.mesa_ref,
    'senha_chamada', v_venda.senha_chamada,
    'cliente', split_part(coalesce(v_venda.cliente, ''), ' ', 1),
    'created_at', v_venda.created_at,
    'itens', v_itens,
    'empresa', jsonb_build_object(
      'nome', v_org.nome,
      'telefone', v_org.telefone,
      'cidade', v_org.cidade,
      'chave_pix', v_org.chave_pix,
      'pix_tipo', v_org.pix_tipo,
      'pix_titular', coalesce(nullif(trim(coalesce(v_org.pix_titular, '')), ''), v_org.nome),
      'pix_banco', v_org.pix_banco,
      'slug', v_org.slug
    )
  );
end;
$$;

revoke all on function public.acompanhar_pedido_publico(uuid) from public;
grant execute on function public.acompanhar_pedido_publico(uuid) to anon, authenticated, service_role;

-- 4) Aviso em tempo real para a página pública do pedido
create or replace function public.avisar_pedido_publico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.origem is distinct from 'online' then
    return new;
  end if;
  if new.status is not distinct from old.status
     and new.status_operacional is not distinct from old.status_operacional
     and new.pagamento_status is not distinct from old.pagamento_status
     and new.pagamento_detalhes is not distinct from old.pagamento_detalhes then
    return new;
  end if;
  begin
    perform realtime.send(
      jsonb_build_object('id', new.id, 'status', new.status_operacional),
      'pedido_atualizado',
      'pedido:' || new.id::text,
      false
    );
  exception when others then
    -- Realtime indisponível não pode travar o pedido; a página usa polling.
    null;
  end;
  return new;
end;
$$;

revoke all on function public.avisar_pedido_publico() from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'realtime' and p.proname = 'send'
  ) then
    drop trigger if exists trg_vendas_avisar_pedido_publico on public.vendas;
    create trigger trg_vendas_avisar_pedido_publico
    after update on public.vendas
    for each row execute function public.avisar_pedido_publico();
  else
    raise notice 'realtime.send não encontrado: acompanhamento segue por polling.';
  end if;
end $$;

commit;

-- Conferência:
-- select public.catalogo_dados_pix('<id da empresa>');
-- select tgname from pg_trigger where tgname = 'trg_vendas_avisar_pedido_publico';
