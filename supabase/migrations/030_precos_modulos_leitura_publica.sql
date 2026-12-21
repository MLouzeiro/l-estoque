-- 030 - corrige a leitura publica de modulos_precos (029).
-- A policy da 029 chamava app_is_super_admin() tambem para anon, que nao tem
-- permissao de executar essa funcao: a pagina de apresentacao nao via os precos.
-- Agora: anon le so os ativos; logado le ativos (e o super admin le todos).
-- Idempotente.

begin;

drop policy if exists modulos_precos_select on public.modulos_precos;
drop policy if exists modulos_precos_select_anon on public.modulos_precos;
drop policy if exists modulos_precos_select_auth on public.modulos_precos;

create policy modulos_precos_select_anon on public.modulos_precos
for select to anon using (ativo);

create policy modulos_precos_select_auth on public.modulos_precos
for select to authenticated using (ativo or public.app_is_super_admin());

commit;
