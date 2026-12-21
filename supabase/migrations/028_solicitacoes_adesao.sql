-- 028 - solicitacoes de adesao (clientes que querem assinar o L-Sistema).
--
-- * Tabela public.solicitacoes_adesao: so o super_admin le, altera e apaga.
-- * Ninguem insere direto: o formulario publico (/quero-assinar) chama a RPC
--   solicitar_adesao (anon e authenticated), que valida e limita abuso:
--   3 por e-mail a cada 24h e 60 no total por hora.
-- Idempotente: pode rodar mais de uma vez.

begin;

create table if not exists public.solicitacoes_adesao (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null,
  telefone text,
  empresa text,
  documento text,
  segmento text,
  mensagem text,
  modulos_interesse text[] not null default '{}',
  status text not null default 'nova',
  observacao_interna text,
  organizacao_id uuid references public.organizacoes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint solicitacoes_adesao_status_chk
    check (status in ('nova', 'em_contato', 'convertida', 'descartada'))
);

create index if not exists idx_solicitacoes_adesao_status
  on public.solicitacoes_adesao (status, created_at desc);
create index if not exists idx_solicitacoes_adesao_email
  on public.solicitacoes_adesao (lower(email), created_at desc);

alter table public.solicitacoes_adesao enable row level security;

drop policy if exists solicitacoes_adesao_select on public.solicitacoes_adesao;
create policy solicitacoes_adesao_select on public.solicitacoes_adesao
for select to authenticated using (public.app_is_super_admin());

drop policy if exists solicitacoes_adesao_update on public.solicitacoes_adesao;
create policy solicitacoes_adesao_update on public.solicitacoes_adesao
for update to authenticated
using (public.app_is_super_admin()) with check (public.app_is_super_admin());

drop policy if exists solicitacoes_adesao_delete on public.solicitacoes_adesao;
create policy solicitacoes_adesao_delete on public.solicitacoes_adesao
for delete to authenticated using (public.app_is_super_admin());

revoke all on public.solicitacoes_adesao from anon;
grant select, update, delete on public.solicitacoes_adesao to authenticated;

create or replace function public.solicitar_adesao(
  p_nome text,
  p_email text,
  p_telefone text default null,
  p_empresa text default null,
  p_documento text default null,
  p_segmento text default null,
  p_mensagem text default null,
  p_modulos text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := left(btrim(coalesce(p_nome, '')), 120);
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_modulos text[];
  v_id uuid;
begin
  if length(v_nome) < 2 then
    raise exception 'Informe seu nome.';
  end if;
  if length(v_email) > 160 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Informe um e-mail válido.';
  end if;

  select coalesce(array_agg(distinct m), '{}') into v_modulos
  from unnest(coalesce(p_modulos, '{}')) as m
  where m in ('dashboard','estoque','financeiro','pdv','catalogo',
              'ordens_servico','crm','contratos','relatorios');

  if (select count(*) from public.solicitacoes_adesao s
       where lower(s.email) = v_email
         and s.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'Recebemos seu pedido. Em breve entraremos em contato.';
  end if;
  if (select count(*) from public.solicitacoes_adesao s
       where s.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Muitos pedidos agora. Tente novamente em alguns minutos.';
  end if;

  insert into public.solicitacoes_adesao
    (nome, email, telefone, empresa, documento, segmento, mensagem, modulos_interesse)
  values (
    v_nome,
    v_email,
    nullif(left(btrim(coalesce(p_telefone, '')), 30), ''),
    nullif(left(btrim(coalesce(p_empresa, '')), 160), ''),
    nullif(left(btrim(coalesce(p_documento, '')), 30), ''),
    nullif(left(btrim(coalesce(p_segmento, '')), 80), ''),
    nullif(left(btrim(coalesce(p_mensagem, '')), 1000), ''),
    v_modulos
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.solicitar_adesao(text, text, text, text, text, text, text, text[]) from public;
grant execute on function public.solicitar_adesao(text, text, text, text, text, text, text, text[]) to anon, authenticated;

commit;
