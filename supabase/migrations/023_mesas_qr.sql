begin;

create table if not exists public.mesas (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  nome text not null,
  token uuid not null default gen_random_uuid(),
  ativa boolean not null default true,
  status text not null default 'livre',
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mesas_nome_nao_vazio check (char_length(btrim(nome)) between 1 and 80),
  constraint mesas_status_check check (status in ('livre', 'ocupada', 'reservada')),
  constraint mesas_token_unico unique (token),
  constraint mesas_org_nome_unico unique (organizacao_id, nome)
);

create index if not exists idx_mesas_org_status
  on public.mesas (organizacao_id, status);

alter table public.mesas enable row level security;

grant select, insert, update, delete on public.mesas to authenticated;
revoke all on public.mesas from anon;

drop policy if exists mesas_tenant on public.mesas;
create policy mesas_tenant on public.mesas
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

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
begin
  if p_organizacao_id is null or p_mesa_token is null then
    raise exception 'Mesa invalida ou indisponivel';
  end if;

  select jsonb_build_object(
    'id', m.id,
    'nome', m.nome,
    'status', m.status,
    'ativa', m.ativa
  )
  into v_mesa
  from public.mesas m
  join public.organizacoes o on o.id = m.organizacao_id
  where m.organizacao_id = p_organizacao_id
    and m.token = p_mesa_token
    and m.ativa = true
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true
  limit 1;

  if v_mesa is null then
    raise exception 'Mesa invalida ou indisponivel';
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
  v_mesa_nome text;
  v_cliente text;
  v_telefone text;
  v_observacoes text;
  v_idem text;
  v_payload jsonb;
  v_resultado jsonb;
begin
  if p_organizacao_id is null or p_mesa_token is null then
    raise exception 'Mesa invalida ou indisponivel';
  end if;

  select m.organizacao_id, m.nome
  into v_org, v_mesa_nome
  from public.mesas m
  join public.organizacoes o on o.id = m.organizacao_id
  where m.organizacao_id = p_organizacao_id
    and m.token = p_mesa_token
    and m.ativa = true
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;

  if v_org is null then
    raise exception 'Mesa invalida ou indisponivel';
  end if;

  v_cliente := left(trim(coalesce(p_cliente, '')), 120);
  if v_cliente = '' then
    raise exception 'Informe seu nome';
  end if;

  v_telefone := nullif(left(trim(coalesce(p_telefone, '')), 30), '');
  v_observacoes := nullif(left(trim(coalesce(p_observacoes, '')), 500), '');

  if p_itens is null
     or jsonb_typeof(p_itens) <> 'array'
     or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;

  if jsonb_array_length(p_itens) > 100 then
    raise exception 'Carrinho muito grande';
  end if;

  v_idem := nullif(trim(coalesce(p_idempotency_key, '')), '');
  if v_idem is not null then
    v_idem := left(v_idem, 200);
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

  update public.mesas
     set status = 'ocupada',
         updated_at = now()
   where organizacao_id = v_org
     and token = p_mesa_token;

  return v_resultado;
end;
$$;

revoke all on function public.obter_mesa_publica(uuid, uuid) from public;
revoke all on function public.criar_pedido_catalogo_mesa(uuid, uuid, text, text, text, jsonb, text) from public;

grant execute on function public.obter_mesa_publica(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.criar_pedido_catalogo_mesa(uuid, uuid, text, text, text, jsonb, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

commit;
