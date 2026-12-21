-- Fase 2 - endurecimento de seguranca de mesas/QR, storage de imagens e
-- catalogo publico, mais vinculo do pedido a mesa por id e dados de salao.
-- Depende de 019 (helpers app_*), 020 (catalogo), 022 (vendas) e 023/024 (mesas).
-- Idempotente: pode ser reaplicada.
--
--  1. Bucket imagens-produtos: limite de 5 MB, so jpeg/png/webp/gif, escrita e
--     leitura via API restritas a pasta da propria organizacao (sem listagem
--     entre orgs). A URL publica continua funcionando (bucket publico).
--  2. Mesas: so admin cria/apaga e altera nome/token/ativa; operador so status
--     e observacao.
--  3. vendas.mesa_id (FK mesas, on delete set null) + trigger 024 v2 usando
--     mesa_id com fallback em mesa_ref (renomear mesa nao quebra o vinculo).
--  4. criar_pedido_catalogo_mesa: rate limit por mesa, limites de carrinho,
--     replay idempotente nao reocupa a mesa, mensagens voltadas ao cliente.
--  5. venda_itens.opcoes limitado a 4 KB.
--  6. obter_catalogo_publico: sem estoque exato, sem CNPJ como identificador,
--     aceita id ou slug. organizacoes.slug unico.
--  7. listar_mesas_salao (security invoker) e realtime em public.mesas.

begin;

-- ---------------------------------------------------------------------------
-- 1. Storage: bucket imagens-produtos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
select 'imagens-produtos', 'imagens-produtos', true
where not exists (select 1 from storage.buckets where id = 'imagens-produtos');

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 where id = 'imagens-produtos';

-- Primeiro segmento do caminho precisa ser o uuid de uma org acessivel.
-- CASE garante que o cast so ocorre depois da validacao do formato.
create or replace function public.app_storage_pasta_org_ok(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(coalesce(p_name, ''), '/', 1)
         ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.app_can_access_org(split_part(p_name, '/', 1)::uuid)
    else false
  end;
$$;

revoke all on function public.app_storage_pasta_org_ok(text) from public;
grant execute on function public.app_storage_pasta_org_ok(text) to authenticated, service_role;

-- Remove qualquer politica existente que mencione o bucket.
do $$
declare
  r record;
begin
  for r in
    select policyname
      from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and (coalesce(qual, '') ilike '%imagens-produtos%'
            or coalesce(with_check, '') ilike '%imagens-produtos%')
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end;
$$;

create policy img_prod_select on storage.objects
for select to authenticated
using (bucket_id = 'imagens-produtos' and public.app_storage_pasta_org_ok(name));

create policy img_prod_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'imagens-produtos' and public.app_storage_pasta_org_ok(name));

create policy img_prod_update on storage.objects
for update to authenticated
using (bucket_id = 'imagens-produtos' and public.app_storage_pasta_org_ok(name))
with check (bucket_id = 'imagens-produtos' and public.app_storage_pasta_org_ok(name));

create policy img_prod_delete on storage.objects
for delete to authenticated
using (bucket_id = 'imagens-produtos' and public.app_storage_pasta_org_ok(name));

-- ---------------------------------------------------------------------------
-- 2. Mesas: RLS por papel
-- ---------------------------------------------------------------------------
drop policy if exists mesas_tenant on public.mesas;
drop policy if exists mesas_select on public.mesas;
drop policy if exists mesas_insert on public.mesas;
drop policy if exists mesas_delete on public.mesas;
drop policy if exists mesas_update on public.mesas;

create policy mesas_select on public.mesas
for select to authenticated
using (public.app_can_access_org(organizacao_id));

create policy mesas_insert on public.mesas
for insert to authenticated
with check (public.app_is_org_admin(organizacao_id));

create policy mesas_delete on public.mesas
for delete to authenticated
using (public.app_is_org_admin(organizacao_id));

create policy mesas_update on public.mesas
for update to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create or replace function public.app_proteger_campos_mesa()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.organizacao_id is distinct from old.organizacao_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Não é permitido alterar a identificação da mesa.';
  end if;

  if (new.nome is distinct from old.nome
      or new.token is distinct from old.token
      or new.ativa is distinct from old.ativa)
     and not public.app_is_org_admin(old.organizacao_id) then
    raise exception 'Somente administradores podem alterar nome, QR Code ou situação da mesa.';
  end if;

  return new;
end;
$$;

revoke all on function public.app_proteger_campos_mesa() from public;

drop trigger if exists trg_mesas_proteger_campos on public.mesas;
create trigger trg_mesas_proteger_campos
before update on public.mesas
for each row
execute function public.app_proteger_campos_mesa();

-- ---------------------------------------------------------------------------
-- 3. vendas.mesa_id
-- ---------------------------------------------------------------------------
alter table public.vendas
  add column if not exists mesa_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'vendas_mesa_id_fkey'
  ) then
    alter table public.vendas
      add constraint vendas_mesa_id_fkey
      foreign key (mesa_id) references public.mesas(id) on delete set null;
  end if;
end;
$$;

create index if not exists idx_vendas_mesa_id
  on public.vendas (mesa_id)
  where mesa_id is not null;

-- Backfill: pedidos abertos de mesa ganham o id pelo nome atual.
update public.vendas v
   set mesa_id = m.id
  from public.mesas m
 where v.mesa_id is null
   and v.mesa_ref is not null
   and m.organizacao_id = v.organizacao_id
   and m.nome = v.mesa_ref
   and coalesce(v.status, '') not in ('cancelada', 'cancelado')
   and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado');

-- mesa_id so muda por RPC, admin, service_role ou pelo "on delete set null".
create or replace function public.app_proteger_mesa_id_venda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.mesa_id is not distinct from old.mesa_id then
    return new;
  end if;

  if coalesce(auth.role(), '') = 'service_role'
     or coalesce(current_setting('app.venda_rpc', true), '') = 'on'
     or public.app_is_org_admin(old.organizacao_id) then
    return new;
  end if;

  if new.mesa_id is null
     and not exists (select 1 from public.mesas m where m.id = old.mesa_id) then
    return new;
  end if;

  raise exception 'Somente administradores podem alterar a mesa do pedido.';
end;
$$;

revoke all on function public.app_proteger_mesa_id_venda() from public;

drop trigger if exists trg_vendas_proteger_mesa_id on public.vendas;
create trigger trg_vendas_proteger_mesa_id
before update of mesa_id on public.vendas
for each row
execute function public.app_proteger_mesa_id_venda();

-- Trigger 024 v2: usa mesa_id quando existir, com fallback em mesa_ref.
create or replace function public.app_liberar_mesa_apos_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_encerrado_agora boolean;
  v_ainda_aberto boolean;
begin
  if new.organizacao_id is null
     or (new.mesa_id is null and new.mesa_ref is null) then
    return null;
  end if;

  v_encerrado_agora :=
    (coalesce(new.status_operacional, '') in ('finalizado', 'entregue', 'cancelado')
       and new.status_operacional is distinct from old.status_operacional)
    or (coalesce(new.status, '') in ('cancelada', 'cancelado')
       and new.status is distinct from old.status);

  if not v_encerrado_agora then
    return null;
  end if;

  if new.mesa_id is not null then
    select exists (
      select 1
        from public.vendas v
       where v.organizacao_id = new.organizacao_id
         and v.id <> new.id
         and (v.mesa_id = new.mesa_id
              or (v.mesa_id is null and v.mesa_ref = new.mesa_ref))
         and coalesce(v.status, '') not in ('cancelada', 'cancelado')
         and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado')
    ) into v_ainda_aberto;

    if v_ainda_aberto then
      return null;
    end if;

    update public.mesas
       set status = 'livre',
           updated_at = now()
     where id = new.mesa_id
       and organizacao_id = new.organizacao_id
       and status = 'ocupada';
  else
    select exists (
      select 1
        from public.vendas v
       where v.organizacao_id = new.organizacao_id
         and v.mesa_ref = new.mesa_ref
         and v.id <> new.id
         and coalesce(v.status, '') not in ('cancelada', 'cancelado')
         and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado')
    ) into v_ainda_aberto;

    if v_ainda_aberto then
      return null;
    end if;

    update public.mesas
       set status = 'livre',
           updated_at = now()
     where organizacao_id = new.organizacao_id
       and nome = new.mesa_ref
       and status = 'ocupada';
  end if;

  return null;
end;
$$;

revoke all on function public.app_liberar_mesa_apos_pedido() from public;

drop trigger if exists trg_vendas_liberar_mesa on public.vendas;
create trigger trg_vendas_liberar_mesa
after update of status, status_operacional on public.vendas
for each row
when (new.mesa_ref is not null or new.mesa_id is not null)
execute function public.app_liberar_mesa_apos_pedido();

-- ---------------------------------------------------------------------------
-- 4. RPCs publicas da mesa
-- ---------------------------------------------------------------------------
create or replace function public.obter_mesa_publica(
  p_organizacao_id uuid,
  p_mesa_token uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mesa jsonb;
  v_catalogo_ok boolean;
begin
  if p_organizacao_id is null or p_mesa_token is null then
    raise exception 'Este QR Code não está mais ativo. Chame um atendente para pedir.';
  end if;

  select jsonb_build_object(
           'id', m.id,
           'nome', m.nome,
           'status', m.status,
           'ativa', m.ativa
         ),
         (coalesce(o.catalogo_ativo, false) = true and coalesce(o.ativo, true) = true)
    into v_mesa, v_catalogo_ok
    from public.mesas m
    join public.organizacoes o on o.id = m.organizacao_id
   where m.organizacao_id = p_organizacao_id
     and m.token = p_mesa_token
     and m.ativa = true
   limit 1;

  if v_mesa is null then
    raise exception 'Este QR Code não está mais ativo. Chame um atendente para pedir.';
  end if;

  if not v_catalogo_ok then
    raise exception 'Cardápio indisponível no momento. Chame um atendente.';
  end if;

  return v_mesa;
end;
$$;

create or replace function public.criar_pedido_catalogo_mesa(
  p_organizacao_id uuid,
  p_mesa_token uuid,
  p_cliente text,
  p_telefone text,
  p_observacoes text,
  p_itens jsonb,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_mesa_id uuid;
  v_mesa_nome text;
  v_catalogo_ok boolean;
  v_cliente text;
  v_telefone text;
  v_observacoes text;
  v_idem text;
  v_replay boolean := false;
  v_qtd_total numeric;
  v_recentes int;
  v_payload jsonb;
  v_resultado jsonb;
  v_venda_id uuid;
begin
  if p_organizacao_id is null or p_mesa_token is null then
    raise exception 'Este QR Code não está mais ativo. Chame um atendente para pedir.';
  end if;

  select m.organizacao_id, m.id, m.nome,
         (coalesce(o.catalogo_ativo, false) = true and coalesce(o.ativo, true) = true)
    into v_org, v_mesa_id, v_mesa_nome, v_catalogo_ok
    from public.mesas m
    join public.organizacoes o on o.id = m.organizacao_id
   where m.organizacao_id = p_organizacao_id
     and m.token = p_mesa_token
     and m.ativa = true;

  if v_org is null then
    raise exception 'Este QR Code não está mais ativo. Chame um atendente para pedir.';
  end if;

  if not v_catalogo_ok then
    raise exception 'Cardápio indisponível no momento. Chame um atendente.';
  end if;

  v_cliente := left(trim(coalesce(p_cliente, '')), 120);
  if v_cliente = '' then
    raise exception 'Informe seu nome.';
  end if;

  v_telefone := nullif(left(trim(coalesce(p_telefone, '')), 30), '');
  v_observacoes := nullif(left(trim(coalesce(p_observacoes, '')), 500), '');

  if p_itens is null
     or jsonb_typeof(p_itens) <> 'array'
     or jsonb_array_length(p_itens) = 0 then
    raise exception 'Seu carrinho está vazio.';
  end if;

  if jsonb_array_length(p_itens) > 100 or pg_column_size(p_itens) > 65536 then
    raise exception 'Carrinho muito grande. Chame um atendente.';
  end if;

  select coalesce(sum(
           case
             when jsonb_typeof(x.item -> 'qtd') = 'number'
               then least((x.item ->> 'qtd')::numeric, 100000)
             when jsonb_typeof(x.item -> 'qtd') = 'string'
                  and (x.item ->> 'qtd') ~ '^\s*\d{1,6}(\.\d+)?\s*$'
               then trim(x.item ->> 'qtd')::numeric
             else 0
           end), 0)
    into v_qtd_total
    from jsonb_array_elements(p_itens) as x(item);

  if v_qtd_total > 200 then
    raise exception 'Quantidade total muito alta. Chame um atendente.';
  end if;

  v_idem := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_idem is not null then
    v_idem := left(v_idem, 200);
    select exists (
      select 1 from public.vendas v
       where v.organizacao_id = v_org
         and v.idempotency_key = v_idem
    ) into v_replay;
  end if;

  if not v_replay then
    -- Serializa pedidos da mesma mesa para o limite nao ser burlado em paralelo.
    perform pg_advisory_xact_lock(hashtextextended('mesa-pedido:' || v_mesa_id::text, 0));

    select count(*)
      into v_recentes
      from public.vendas v
     where v.organizacao_id = v_org
       and (v.mesa_id = v_mesa_id or (v.mesa_id is null and v.mesa_ref = v_mesa_nome))
       and v.created_at > now() - interval '10 minutes';

    if v_recentes >= 5 then
      raise exception 'Muitos pedidos nesta mesa em pouco tempo. Chame um atendente.';
    end if;
  end if;

  v_payload := jsonb_build_object(
    'organizacao_id', v_org,
    'origem', 'online',
    'modalidade', 'mesa',
    'forma_entrega', 'retirada',
    'cliente', v_cliente,
    'telefone', v_telefone,
    'endereco', null,
    'observacoes', v_observacoes,
    'mesa_ref', v_mesa_nome,
    'itens', p_itens,
    'forma_pagamento', 'pix',
    'confirmar_pagamento', false,
    'exigir_disponivel', true
  );

  if v_idem is not null then
    v_payload := v_payload || jsonb_build_object('idempotency_key', v_idem);
  end if;

  v_resultado := public.app_criar_venda_unificada(v_payload);

  if coalesce((v_resultado ->> 'existente')::boolean, false) then
    return v_resultado;
  end if;

  v_venda_id := nullif(v_resultado ->> 'venda_id', '')::uuid;

  perform set_config('app.venda_rpc', 'on', true);
  update public.vendas
     set mesa_id = v_mesa_id
   where id = v_venda_id
     and organizacao_id = v_org;

  update public.mesas
     set status = 'ocupada',
         updated_at = now()
   where id = v_mesa_id
     and organizacao_id = v_org
     and status <> 'ocupada';

  return v_resultado;
end;
$$;

revoke all on function public.obter_mesa_publica(uuid, uuid) from public;
revoke all on function public.criar_pedido_catalogo_mesa(uuid, uuid, text, text, text, jsonb, text) from public;
grant execute on function public.obter_mesa_publica(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.criar_pedido_catalogo_mesa(uuid, uuid, text, text, text, jsonb, text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. venda_itens.opcoes limitado
-- ---------------------------------------------------------------------------
create or replace function public.app_limitar_opcoes_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.opcoes is not null and pg_column_size(new.opcoes) > 4096 then
    raise exception 'Opções do item muito grandes.';
  end if;
  return new;
end;
$$;

revoke all on function public.app_limitar_opcoes_item() from public;

drop trigger if exists trg_venda_itens_limitar_opcoes on public.venda_itens;
create trigger trg_venda_itens_limitar_opcoes
before insert or update of opcoes on public.venda_itens
for each row
execute function public.app_limitar_opcoes_item();

-- ---------------------------------------------------------------------------
-- 6. organizacoes.slug e catalogo publico
-- ---------------------------------------------------------------------------
alter table public.organizacoes
  add column if not exists slug text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'organizacoes_slug_formato'
  ) then
    alter table public.organizacoes
      add constraint organizacoes_slug_formato
      check (slug is null or (char_length(slug) between 3 and 60
                              and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'));
  end if;
end;
$$;

create unique index if not exists uq_organizacoes_slug
  on public.organizacoes (slug)
  where slug is not null;

create or replace function public.app_gerar_slug_org(p_nome text, p_org_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  v_n int := 1;
begin
  v_base := lower(translate(coalesce(p_nome, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'));
  v_base := regexp_replace(v_base, '[^a-z0-9]+', '-', 'g');
  v_base := left(trim(both '-' from v_base), 50);
  v_base := trim(both '-' from v_base);
  if char_length(v_base) < 3 then
    v_base := 'loja-' || left(replace(coalesce(p_org_id::text, gen_random_uuid()::text), '-', ''), 8);
  end if;

  v_slug := v_base;
  while exists (
    select 1 from public.organizacoes o
     where o.slug = v_slug
       and o.id is distinct from p_org_id
  ) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  return v_slug;
end;
$$;

revoke all on function public.app_gerar_slug_org(text, uuid) from public;

do $$
declare
  r record;
begin
  for r in
    select id, nome from public.organizacoes where slug is null order by id
  loop
    update public.organizacoes
       set slug = public.app_gerar_slug_org(r.nome, r.id)
     where id = r.id;
  end loop;
end;
$$;

create or replace function public.app_organizacao_slug_padrao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.slug is null or btrim(new.slug) = '' then
    new.slug := public.app_gerar_slug_org(new.nome, new.id);
  else
    new.slug := lower(btrim(new.slug));
  end if;
  return new;
end;
$$;

revoke all on function public.app_organizacao_slug_padrao() from public;

drop trigger if exists trg_organizacoes_slug on public.organizacoes;
create trigger trg_organizacoes_slug
before insert on public.organizacoes
for each row
execute function public.app_organizacao_slug_padrao();

create or replace function public.obter_catalogo_publico(p_identificador text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes%rowtype;
  v_ident text;
  v_produtos jsonb;
begin
  v_ident := lower(trim(coalesce(p_identificador, '')));
  if v_ident = '' or char_length(v_ident) > 80 then
    raise exception 'Cardápio indisponível no momento. Chame um atendente.';
  end if;

  select * into v_org
    from public.organizacoes o
   where (o.id::text = v_ident or o.slug = v_ident)
     and coalesce(o.catalogo_ativo, false) = true
     and coalesce(o.ativo, true) = true
   limit 1;

  if not found then
    raise exception 'Cardápio indisponível no momento. Chame um atendente.';
  end if;

  -- 'estoque' fica mascarado (0/1) para nao expor a quantidade real; o
  -- frontend so usa "estoque > 0".
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'nome', p.nome,
        'descricao', p.descricao,
        'preco', p.preco,
        'estoque', case when coalesce(p.estoque, 0) > 0 then 1 else 0 end,
        'disponivel', (coalesce(p.cardapio_controlar_estoque, true) = false
                       or coalesce(p.estoque, 0) > 0),
        'disponivel_venda', p.disponivel_venda,
        'imagem_url', p.imagem_url,
        'img_url', p.img_url,
        'cardapio_ativo', p.cardapio_ativo,
        'cardapio_controlar_estoque', p.cardapio_controlar_estoque,
        'cardapio_config', p.cardapio_config,
        'categoria', p.categoria
      ) order by p.nome
    ),
    '[]'::jsonb
  ) into v_produtos
  from public.produtos p
  where p.organizacao_id = v_org.id
    and coalesce(p.cardapio_ativo, true) = true
    and coalesce(p.disponivel_venda, true) = true
    and (
      coalesce(p.cardapio_controlar_estoque, true) = false
      or coalesce(p.estoque, 0) > 0
    );

  return jsonb_build_object(
    'organizacao', jsonb_build_object(
      'id', v_org.id,
      'slug', v_org.slug,
      'nome', v_org.nome,
      'logo_url', v_org.logo_url,
      'cidade', v_org.cidade,
      'telefone', v_org.telefone,
      'chave_pix', v_org.chave_pix
    ),
    'produtos', v_produtos
  );
end;
$$;

revoke all on function public.obter_catalogo_publico(text) from public;
grant execute on function public.obter_catalogo_publico(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Dados de salao e realtime
-- ---------------------------------------------------------------------------
create or replace function public.listar_mesas_salao(p_organizacao_id uuid)
returns table (
  id uuid,
  organizacao_id uuid,
  nome text,
  token uuid,
  ativa boolean,
  status text,
  observacao text,
  created_at timestamptz,
  updated_at timestamptz,
  pedidos_abertos integer,
  ocupada_desde timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, m.organizacao_id, m.nome, m.token, m.ativa, m.status, m.observacao,
         m.created_at, m.updated_at,
         coalesce(a.qtd, 0)::integer,
         a.desde
    from public.mesas m
    left join lateral (
      select count(*) as qtd, min(v.created_at) as desde
        from public.vendas v
       where v.organizacao_id = m.organizacao_id
         and (v.mesa_id = m.id or (v.mesa_id is null and v.mesa_ref = m.nome))
         and coalesce(v.status, '') not in ('cancelada', 'cancelado')
         and coalesce(v.status_operacional, '') not in ('finalizado', 'entregue', 'cancelado')
    ) a on true
   where m.organizacao_id = p_organizacao_id
   order by m.nome;
$$;

revoke all on function public.listar_mesas_salao(uuid) from public;
grant execute on function public.listar_mesas_salao(uuid) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'mesas'
     ) then
    execute 'alter publication supabase_realtime add table public.mesas';
  end if;
end;
$$;

notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------------
-- Pedido de mesa: fluxo de cozinha sem exigir pagamento antecipado.
-- * pedido_atualizar_status: mesa pode ir para em_preparo/pronto sem pagamento;
--   finalizado continua exigindo pagamento.
-- * pedido_confirmar_pagamento: receber pagamento de pedido de mesa que ja esta
--   em_preparo/pronto nao faz o status voltar.
-- Demais modalidades: comportamento identico ao da 022.
-- ---------------------------------------------------------------------------

create or replace function public.pedido_confirmar_pagamento(
  p_venda_id uuid,
  p_forma_pagamento text default null,
  p_valor_recebido numeric default null,
  p_detalhes jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_forma text;
  v_parcelas int;
  v_detalhes jsonb;
  v_total numeric;
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'Autenticacao obrigatoria';
  end if;

  perform set_config('app.venda_rpc', 'on', true);

  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
  for update;

  if not found then
    raise exception 'Pedido nao encontrado';
  end if;

  if not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  if v_venda.status in ('cancelada', 'cancelado')
     or v_venda.pagamento_status = 'estornado' then
    raise exception 'Pedido cancelado';
  end if;

  if v_venda.status = 'concluida' then
    return public.app_venda_json(p_venda_id, true);
  end if;

  if v_venda.status not in ('pendente_aprovacao', 'pendente_pagamento', 'pendente') then
    raise exception 'Pedido nao pode ser confirmado neste status';
  end if;

  v_forma := left(trim(coalesce(
    nullif(trim(coalesce(p_forma_pagamento, '')), ''),
    nullif(trim(coalesce(v_venda.forma_pagamento, '')), ''),
    nullif(trim(coalesce(v_venda.tipo_pagamento, '')), ''),
    nullif(trim(coalesce(v_venda.pagamento, '')), ''),
    'pix'
  )), 30);

  v_total := coalesce(v_venda.total, 0);
  v_parcelas := greatest(coalesce(v_venda.parcelas, 1), 1);

  if p_valor_recebido is not null then
    if p_valor_recebido < 0 then
      raise exception 'Valor recebido invalido';
    end if;
    if p_valor_recebido < v_total then
      raise exception 'Valor recebido menor que o total';
    end if;
  end if;

  if p_detalhes is not null and jsonb_typeof(p_detalhes) = 'object' then
    v_detalhes := p_detalhes;
  else
    v_detalhes := '{}'::jsonb;
  end if;

  if p_valor_recebido is not null then
    v_detalhes := v_detalhes || jsonb_build_object(
      'valor_recebido', round(p_valor_recebido, 2),
      'troco', round(greatest(p_valor_recebido - v_total, 0), 2)
    );
  end if;

  v_detalhes := coalesce(v_venda.pagamento_detalhes, '{}'::jsonb) || v_detalhes;

  perform public.app_baixar_estoque_venda(
    v_venda.id,
    v_venda.organizacao_id,
    v_venda.unidade_id
  );

  update public.vendas
  set status = 'concluida',
      pagamento_status = 'pago',
      status_operacional = case
        when origem = 'pdv' or modalidade = 'pdv' then 'finalizado'
        when (mesa_ref is not null or modalidade = 'mesa')
             and status_operacional in ('em_preparo', 'pronto') then status_operacional
        else 'em_preparo'
      end,
      forma_pagamento = v_forma,
      tipo_pagamento = v_forma,
      pagamento = v_forma,
      parcelas = v_parcelas,
      valor_parcela = case
        when v_parcelas > 1 then round(v_total / v_parcelas, 2)
        else v_total
      end,
      pagamento_detalhes = v_detalhes,
      pagamento_confirmado_em = now(),
      pagamento_confirmado_por = auth.uid()
  where id = v_venda.id;

  perform public.app_registrar_evento_venda(
    v_venda.organizacao_id,
    v_venda.id,
    'pagamento_confirmado',
    'Pagamento confirmado',
    jsonb_build_object(
      'forma_pagamento', v_forma,
      'valor', v_total,
      'detalhes', v_detalhes
    )
  );

  return public.app_venda_json(v_venda.id, false);
end;
$$;

create or replace function public.pedido_atualizar_status(
  p_venda_id uuid,
  p_status_operacional text,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_anterior text;
  v_novo text;
  v_obs text;
  v_mesa boolean;
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'Autenticacao obrigatoria';
  end if;

  perform set_config('app.venda_rpc', 'on', true);

  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
  for update;

  if not found then
    raise exception 'Pedido nao encontrado';
  end if;

  if not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  if v_venda.status in ('cancelada', 'cancelado')
     or v_venda.status_operacional = 'cancelado' then
    raise exception 'Pedido cancelado';
  end if;

  -- Pedido de mesa: cliente paga no fim. Pode aceitar/preparar/ficar pronto
  -- sem pagamento; finalizar continua exigindo pagamento confirmado.
  v_mesa := v_venda.mesa_ref is not null or coalesce(v_venda.modalidade, '') = 'mesa';
  if (v_venda.status <> 'concluida' or v_venda.pagamento_status <> 'pago')
     and not (v_mesa and lower(trim(coalesce(p_status_operacional, ''))) in ('em_preparo', 'pronto')) then
    raise exception 'Confirme o pagamento antes de atualizar o status';
  end if;

  v_novo := lower(trim(coalesce(p_status_operacional, '')));
  if v_novo not in (
    'aguardando_confirmacao', 'em_preparo', 'pronto',
    'em_entrega', 'entregue', 'finalizado'
  ) then
    raise exception 'Status operacional invalido';
  end if;

  v_anterior := coalesce(v_venda.status_operacional, '');
  if v_novo = v_anterior then
    return public.app_venda_json(p_venda_id, true);
  end if;

  if (v_anterior = 'aguardando_confirmacao' and v_novo = 'em_preparo')
     or (v_anterior = 'em_preparo' and v_novo = 'pronto')
     or (v_anterior = 'pronto'
         and v_venda.forma_entrega = 'entrega'
         and v_novo = 'em_entrega')
     or (v_anterior = 'pronto'
         and coalesce(v_venda.forma_entrega, '') <> 'entrega'
         and v_novo = 'finalizado')
     or (v_anterior = 'em_entrega' and v_novo = 'entregue') then
    null;
  else
    raise exception 'Transicao de status invalida: % para %', v_anterior, v_novo;
  end if;

  v_obs := nullif(left(trim(coalesce(p_observacao, '')), 300), '');

  update public.vendas
  set status_operacional = v_novo
  where id = v_venda.id;

  perform public.app_registrar_evento_venda(
    v_venda.organizacao_id,
    v_venda.id,
    'status_atualizado',
    'Status atualizado: ' || v_anterior || ' -> ' || v_novo,
    jsonb_build_object(
      'status_anterior', v_anterior,
      'status_novo', v_novo,
      'observacao', v_obs
    )
  );

  return public.app_venda_json(v_venda.id, false);
end;
$$;

revoke all on function public.pedido_confirmar_pagamento(uuid, text, numeric, jsonb) from public, anon;
revoke all on function public.pedido_atualizar_status(uuid, text, text) from public, anon;
grant execute on function public.pedido_confirmar_pagamento(uuid, text, numeric, jsonb) to authenticated, service_role;
grant execute on function public.pedido_atualizar_status(uuid, text, text) to authenticated, service_role;

commit;
