-- 029 - precificacao: preco por modulo, plano Personalizado e valor fixo por empresa.
--
-- Regra de cobranca (calculada em src/utils/precificacao.js):
--   * Pacote: valor_mensal do plano + preco de cada modulo marcado que o pacote nao inclui.
--   * Personalizado: soma do preco de cada modulo marcado.
--   * Se a empresa tiver valor_mensal_fixo, ele vale no lugar do calculo (negociacao).
-- Idempotente: pode rodar mais de uma vez.

begin;

-- 1. Preco de cada modulo (avulso).
create table if not exists public.modulos_precos (
  modulo text primary key,
  nome text not null,
  preco_mensal numeric(10,2) not null default 0 check (preco_mensal >= 0),
  ativo boolean not null default true,
  ordem integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint modulos_precos_modulo_chk check (modulo in
    ('dashboard','estoque','financeiro','pdv','catalogo','ordens_servico','crm','contratos','relatorios'))
);

insert into public.modulos_precos (modulo, nome, preco_mensal, ordem) values
  ('dashboard', 'Dashboard', 0, 0),
  ('estoque', 'Produtos & Estoque', 19.90, 1),
  ('pdv', 'PDV', 29.90, 2),
  ('financeiro', 'Financeiro', 29.90, 3),
  ('catalogo', 'Catálogo, Mesas & Cozinha', 39.90, 4),
  ('ordens_servico', 'Ordens de Serviço', 24.90, 5),
  ('crm', 'CRM', 24.90, 6),
  ('contratos', 'Contratos', 19.90, 7),
  ('relatorios', 'Relatórios', 14.90, 8)
on conflict (modulo) do nothing;

alter table public.modulos_precos enable row level security;

drop policy if exists modulos_precos_select on public.modulos_precos;
create policy modulos_precos_select on public.modulos_precos
for select to anon, authenticated using (ativo or public.app_is_super_admin());

drop policy if exists modulos_precos_admin on public.modulos_precos;
create policy modulos_precos_admin on public.modulos_precos
for all to authenticated
using (public.app_is_super_admin()) with check (public.app_is_super_admin());

grant select on public.modulos_precos to anon, authenticated;
grant insert, update, delete on public.modulos_precos to authenticated;

-- 2. Plano Personalizado (sem modulos fixos: cobra por modulo).
insert into public.planos (slug, nome, descricao, valor_mensal, valor_anual, modulos,
                           limite_usuarios, limite_produtos, limite_vendas_mes, suporte, ordem)
values ('personalizado', 'Personalizado', 'Monte com os módulos que precisar; paga por módulo',
        0, 0, '{}', -1, -1, -1, 'email', 99)
on conflict (slug) do nothing;

-- Super admin tambem pode apagar plano (antes so inseria/alterava).
drop policy if exists planos_delete on public.planos;
create policy planos_delete on public.planos
for delete to authenticated using (public.app_is_super_admin());

-- 3. Valor fixo negociado por empresa (opcional) e observacao de cobranca.
alter table public.organizacoes
  add column if not exists valor_mensal_fixo numeric(10,2)
    check (valor_mensal_fixo is null or valor_mensal_fixo >= 0),
  add column if not exists observacao_cobranca text;

-- So o super admin (ou service_role) mexe em plano e cobranca da empresa.
create or replace function public.proteger_cobranca_organizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' or public.app_is_super_admin() then
    return new;
  end if;
  if new.plano_id is distinct from old.plano_id
     or new.valor_mensal_fixo is distinct from old.valor_mensal_fixo
     or new.observacao_cobranca is distinct from old.observacao_cobranca then
    raise exception 'Somente o Super Admin altera plano e cobranca';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_proteger_cobranca_organizacao on public.organizacoes;
create trigger trg_proteger_cobranca_organizacao
before update on public.organizacoes
for each row execute function public.proteger_cobranca_organizacao();

commit;
