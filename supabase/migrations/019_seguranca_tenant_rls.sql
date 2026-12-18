-- Fase 1 - seguranca multi-tenant, RLS, RBAC basico e colunas usadas pelo frontend.
-- Aplicar junto com 020/021. Nao editar migrations ja aplicadas.

begin;

-- ---------------------------------------------------------------------------
-- 1. Helpers de autorizacao (SECURITY DEFINER para evitar recursao de RLS)
-- ---------------------------------------------------------------------------
create or replace function public.app_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.role() = 'service_role', false)
    or exists (
      select 1
      from public.perfis p
      where p.id = auth.uid()
        and p.cargo = 'super_admin'
    );
$$;

create or replace function public.app_can_access_org(p_organizacao_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or (
      p_organizacao_id is not null
      and (
        exists (
          select 1
          from public.perfis p
          where p.id = auth.uid()
            and p.organizacao_id = p_organizacao_id
        )
        or exists (
          select 1
          from public.usuario_empresas ue
          where ue.usuario_id = auth.uid()
            and ue.organizacao_id = p_organizacao_id
        )
      )
    );
$$;

create or replace function public.app_is_org_admin(p_organizacao_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or (
      p_organizacao_id is not null
      and exists (
        select 1
        from public.perfis p
        where p.id = auth.uid()
          and p.organizacao_id = p_organizacao_id
          and (
            p.cargo in ('dono', 'admin', 'gestor')
            or p.is_admin is true
          )
      )
    );
$$;

create or replace function public.app_can_see_profile(p_perfil_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or p_perfil_id = auth.uid()
    or exists (
      select 1
      from public.perfis p
      where p.id = p_perfil_id
        and (
          public.app_can_access_org(p.organizacao_id)
          or exists (
            select 1
            from public.usuario_empresas ue
            where ue.usuario_id = p.id
              and public.app_can_access_org(ue.organizacao_id)
          )
        )
    );
$$;

create or replace function public.app_can_see_pedido(p_pedido_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or exists (
      select 1
      from public.pedidos p
      where p.id = p_pedido_id
        and public.app_can_access_org(p.organizacao_id)
    );
$$;

create or replace function public.app_can_see_venda(p_venda_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or exists (
      select 1
      from public.vendas v
      where v.id = p_venda_id
        and public.app_can_access_org(v.organizacao_id)
    );
$$;

create or replace function public.app_can_access_ordem_servico(p_ordem_servico_id integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or exists (
      select 1
      from public.ordens_servico os
      where os.id = p_ordem_servico_id
        and public.app_can_access_org(os.organizacao_id)
    );
$$;

create or replace function public.app_pode_financeiro(p_organizacao_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_is_super_admin()
    or (
      public.app_can_access_org(p_organizacao_id)
      and public.financeiro_tem_permissao()
    );
$$;

revoke all on function public.app_is_super_admin() from public, anon;
revoke all on function public.app_can_access_org(uuid) from public, anon;
revoke all on function public.app_is_org_admin(uuid) from public, anon;
revoke all on function public.app_can_see_profile(uuid) from public, anon;
revoke all on function public.app_can_see_pedido(uuid) from public, anon;
revoke all on function public.app_can_see_venda(uuid) from public, anon;
revoke all on function public.app_can_access_ordem_servico(integer) from public, anon;
revoke all on function public.app_pode_financeiro(uuid) from public, anon;
grant execute on function public.app_is_super_admin() to authenticated;
grant execute on function public.app_can_access_org(uuid) to authenticated;
grant execute on function public.app_is_org_admin(uuid) to authenticated;
grant execute on function public.app_can_see_profile(uuid) to authenticated;
grant execute on function public.app_can_see_pedido(uuid) to authenticated;
grant execute on function public.app_can_see_venda(uuid) to authenticated;
grant execute on function public.app_can_access_ordem_servico(integer) to authenticated;
grant execute on function public.app_pode_financeiro(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Colunas que o frontend ja utiliza em organizacoes
-- ---------------------------------------------------------------------------
alter table public.organizacoes add column if not exists logo_url text;
alter table public.organizacoes add column if not exists cidade text;
alter table public.organizacoes add column if not exists telefone text;
alter table public.organizacoes add column if not exists updated_at timestamp with time zone not null default now();
alter table public.organizacoes add column if not exists dono_id uuid references auth.users(id) on delete set null;

update public.organizacoes o
set dono_id = coalesce(
  (
    select p.id
    from public.perfis p
    where p.organizacao_id = o.id
      and p.cargo in ('dono', 'super_admin')
    order by (p.cargo = 'dono') desc, p.created_at nulls last
    limit 1
  ),
  (
    select p.id
    from public.perfis p
    where p.organizacao_id = o.id
      and (p.is_admin is true or p.cargo = 'admin')
    order by p.created_at nulls last
    limit 1
  )
)
where o.dono_id is null;

-- Repara perfis legados que ficaram sem organizacao_id mas tinham um unico
-- vinculo em usuario_empresas (fluxo antigo de vinculacao de equipe).
update public.perfis p
set organizacao_id = ue.organizacao_id,
    cargo = coalesce(nullif(trim(p.cargo), ''), 'vendedor')
from public.usuario_empresas ue
where ue.usuario_id = p.id
  and p.organizacao_id is null
  and coalesce(p.cargo, '') <> 'super_admin'
  and (
    select count(*)
    from public.usuario_empresas ue2
    where ue2.usuario_id = p.id
  ) = 1;

-- ---------------------------------------------------------------------------
-- 3. Triggers de protecao de campos privilegiados
-- ---------------------------------------------------------------------------
create or replace function public.proteger_campos_organizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' or public.app_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.ativo is distinct from old.ativo
     or new.status_assinatura is distinct from old.status_assinatura
     or new.modulos is distinct from old.modulos
     or new.plano_id is distinct from old.plano_id
     or new.limite_usuarios is distinct from old.limite_usuarios
     or new.limite_produtos is distinct from old.limite_produtos
     or new.trial_inicio is distinct from old.trial_inicio
     or new.trial_fim is distinct from old.trial_fim
     or new.asaas_customer_id is distinct from old.asaas_customer_id
     or new.token_integracao is distinct from old.token_integracao
     or new.dono_id is distinct from old.dono_id
  then
    raise exception 'Campos privilegiados da organizacao so podem ser alterados por super_admin';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_proteger_campos_organizacao on public.organizacoes;
create trigger trg_proteger_campos_organizacao
before update on public.organizacoes
for each row execute function public.proteger_campos_organizacao();

create or replace function public.proteger_perfil_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' or public.app_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Nao e permitido alterar o id do perfil';
  end if;

  if new.organizacao_id is distinct from old.organizacao_id then
    -- Admin da empresa pode remover um usuario da propria empresa
    -- (perfil sem organizacao); mover para outra empresa fica restrito ao super_admin.
    if not (
      new.organizacao_id is null
      and old.organizacao_id is not null
      and new.id is distinct from auth.uid()
      and old.cargo is distinct from 'super_admin'
      and public.app_is_org_admin(old.organizacao_id)
    ) then
      raise exception 'Nao e permitido alterar a organizacao do perfil';
    end if;
  end if;

  if new.cargo = 'super_admin' and old.cargo is distinct from 'super_admin' then
    raise exception 'Nao e permitido conceder super_admin';
  end if;

  if auth.uid() = old.id and not public.app_is_org_admin(old.organizacao_id) then
    if new.cargo is distinct from old.cargo
       or new.is_admin is distinct from old.is_admin
       or new.permissoes is distinct from old.permissoes
       or new.unidade_id is distinct from old.unidade_id
       or new.email is distinct from old.email
    then
      raise exception 'Usuario so pode alterar o proprio nome';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_proteger_perfil_update on public.perfis;
create trigger trg_proteger_perfil_update
before update on public.perfis
for each row execute function public.proteger_perfil_update();

create or replace function public.proteger_campos_venda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' or public.app_is_org_admin(old.organizacao_id) then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.organizacao_id is distinct from old.organizacao_id
     or new.total is distinct from old.total
     or new.cliente is distinct from old.cliente
     or new.cliente_nome is distinct from old.cliente_nome
     or new.telefone_contato is distinct from old.telefone_contato
     or new.endereco_entrega is distinct from old.endereco_entrega
     or new.forma_entrega is distinct from old.forma_entrega
     or new.forma_pagamento is distinct from old.forma_pagamento
     or new.tipo_pagamento is distinct from old.tipo_pagamento
     or new.pagamento is distinct from old.pagamento
     or new.parcelas is distinct from old.parcelas
     or new.origem is distinct from old.origem
     or new.data_venda is distinct from old.data_venda
     or new.created_at is distinct from old.created_at
  then
    raise exception 'Somente administradores podem alterar os dados financeiros da venda';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_proteger_campos_venda on public.vendas;
create trigger trg_proteger_campos_venda
before update on public.vendas
for each row execute function public.proteger_campos_venda();

-- ---------------------------------------------------------------------------
-- 4. Remover policies antigas (inclusive as permissivas/publicas)
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'organizacoes', 'perfis', 'usuario_empresas', 'unidades',
        'estoque_unidade', 'integracao_lab', 'produtos', 'categorias',
        'marcas', 'vendas', 'venda_itens', 'pedidos', 'pedido_itens',
        'convites', 'clientes_contrato', 'contrato_itens', 'despesas',
        'lotes', 'historico_estoque', 'mensalidades', 'audit_log',
        'categorias_financeiras', 'configuracoes', 'categorias_produtos',
        'marcas_produtos', 'empresas', 'fornecedores', 'compras',
        'compra_itens', 'estoque_movimentos', 'ordens_servico',
        'ordem_servico_itens', 'ordem_servico_historico'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Habilitar RLS nas tabelas que estavam sem protecao
-- ---------------------------------------------------------------------------
alter table public.organizacoes enable row level security;
alter table public.perfis enable row level security;
alter table public.usuario_empresas enable row level security;
alter table public.unidades enable row level security;
alter table public.estoque_unidade enable row level security;
alter table public.integracao_lab enable row level security;
alter table public.vendas enable row level security;
alter table public.estoque_movimentos enable row level security;
alter table public.empresas enable row level security;
alter table public.fornecedores enable row level security;
alter table public.compras enable row level security;
alter table public.compra_itens enable row level security;
alter table public.categorias_financeiras enable row level security;
alter table public.configuracoes enable row level security;
alter table public.categorias_produtos enable row level security;
alter table public.marcas_produtos enable row level security;
alter table public.categorias enable row level security;
alter table public.marcas enable row level security;
alter table public.produtos enable row level security;
alter table public.venda_itens enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_itens enable row level security;
alter table public.convites enable row level security;
alter table public.clientes_contrato enable row level security;
alter table public.contrato_itens enable row level security;
alter table public.despesas enable row level security;
alter table public.lotes enable row level security;
alter table public.historico_estoque enable row level security;
alter table public.mensalidades enable row level security;
alter table public.audit_log enable row level security;
alter table public.ordens_servico enable row level security;
alter table public.ordem_servico_itens enable row level security;
alter table public.ordem_servico_historico enable row level security;

-- ---------------------------------------------------------------------------
-- 6. Policies por tenant
-- ---------------------------------------------------------------------------
-- organizacoes
create policy organizacoes_select on public.organizacoes
for select to authenticated
using (public.app_can_access_org(id));

create policy organizacoes_insert on public.organizacoes
for insert to authenticated
with check (public.app_is_super_admin());

create policy organizacoes_update on public.organizacoes
for update to authenticated
using (public.app_is_org_admin(id))
with check (public.app_is_org_admin(id));

create policy organizacoes_delete on public.organizacoes
for delete to authenticated
using (public.app_is_super_admin());

-- perfis
create policy perfis_select on public.perfis
for select to authenticated
using (public.app_can_see_profile(id));

create policy perfis_insert on public.perfis
for insert to authenticated
with check (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id));

create policy perfis_update on public.perfis
for update to authenticated
using (public.app_is_super_admin() or id = auth.uid() or public.app_is_org_admin(organizacao_id))
with check (public.app_is_super_admin() or id = auth.uid() or public.app_is_org_admin(organizacao_id));

create policy perfis_delete on public.perfis
for delete to authenticated
using (public.app_is_super_admin());

-- usuario_empresas
create policy usuario_empresas_select on public.usuario_empresas
for select to authenticated
using (usuario_id = auth.uid() or public.app_can_access_org(organizacao_id));

create policy usuario_empresas_insert on public.usuario_empresas
for insert to authenticated
with check (public.app_is_org_admin(organizacao_id));

create policy usuario_empresas_update on public.usuario_empresas
for update to authenticated
using (public.app_is_org_admin(organizacao_id))
with check (public.app_is_org_admin(organizacao_id));

create policy usuario_empresas_delete on public.usuario_empresas
for delete to authenticated
using (public.app_is_org_admin(organizacao_id));

-- Tabelas operacionais por organizacao
create policy unidades_tenant on public.unidades
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy estoque_unidade_tenant on public.estoque_unidade
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy integracao_lab_tenant on public.integracao_lab
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy produtos_tenant on public.produtos
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy lotes_tenant on public.lotes
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy historico_estoque_tenant on public.historico_estoque
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy clientes_contrato_tenant on public.clientes_contrato
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy contrato_itens_tenant on public.contrato_itens
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy despesas_tenant on public.despesas
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy mensalidades_tenant on public.mensalidades
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

-- categorias/marcas: globais (organizacao_id null) sao somente leitura; escrita global apenas super_admin
create policy categorias_select on public.categorias
for select to authenticated
using (organizacao_id is null or public.app_can_access_org(organizacao_id));

create policy categorias_insert on public.categorias
for insert to authenticated
with check (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

create policy categorias_update on public.categorias
for update to authenticated
using (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)))
with check (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

create policy categorias_delete on public.categorias
for delete to authenticated
using (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

create policy marcas_select on public.marcas
for select to authenticated
using (organizacao_id is null or public.app_can_access_org(organizacao_id));

create policy marcas_insert on public.marcas
for insert to authenticated
with check (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

create policy marcas_update on public.marcas
for update to authenticated
using (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)))
with check (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

create policy marcas_delete on public.marcas
for delete to authenticated
using (public.app_is_super_admin() or (organizacao_id is not null and public.app_can_access_org(organizacao_id)));

-- vendas (somente leitura pela organizacao; escrita financeira via RPC/admin)
create policy vendas_select on public.vendas
for select to authenticated
using (public.app_can_access_org(organizacao_id));

create policy vendas_insert on public.vendas
for insert to authenticated
with check (public.app_is_org_admin(organizacao_id));

create policy vendas_update on public.vendas
for update to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy vendas_delete on public.vendas
for delete to authenticated
using (public.app_is_super_admin());

-- venda_itens
create policy venda_itens_select on public.venda_itens
for select to authenticated
using (public.app_can_access_org(organizacao_id) or public.app_can_see_venda(venda_id));

create policy venda_itens_insert on public.venda_itens
for insert to authenticated
with check (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id));

create policy venda_itens_update on public.venda_itens
for update to authenticated
using (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id))
with check (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id));

create policy venda_itens_delete on public.venda_itens
for delete to authenticated
using (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id));

-- pedidos/pedido_itens (uso interno autenticado; catalogo publico usa RPC 020)
create policy pedidos_select on public.pedidos
for select to authenticated
using (public.app_can_access_org(organizacao_id));

create policy pedidos_insert on public.pedidos
for insert to authenticated
with check (public.app_can_access_org(organizacao_id));

create policy pedidos_update on public.pedidos
for update to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy pedidos_delete on public.pedidos
for delete to authenticated
using (public.app_is_org_admin(organizacao_id));

create policy pedido_itens_select on public.pedido_itens
for select to authenticated
using (public.app_can_see_pedido(pedido_id));

create policy pedido_itens_insert on public.pedido_itens
for insert to authenticated
with check (public.app_can_see_pedido(pedido_id));

create policy pedido_itens_update on public.pedido_itens
for update to authenticated
using (public.app_can_see_pedido(pedido_id))
with check (public.app_can_see_pedido(pedido_id));

create policy pedido_itens_delete on public.pedido_itens
for delete to authenticated
using (public.app_can_see_pedido(pedido_id));

-- ordens de servico: leitura/escrita interna por tenant; assinatura publica via RPC 021
create policy ordens_servico_tenant on public.ordens_servico
for all to authenticated
using (public.app_can_access_org(organizacao_id))
with check (public.app_can_access_org(organizacao_id));

create policy ordem_servico_itens_tenant on public.ordem_servico_itens
for all to authenticated
using (public.app_can_access_ordem_servico(ordem_servico_id))
with check (public.app_can_access_ordem_servico(ordem_servico_id));

create policy ordem_servico_historico_tenant on public.ordem_servico_historico
for all to authenticated
using (public.app_can_access_ordem_servico(ordem_servico_id))
with check (public.app_can_access_ordem_servico(ordem_servico_id));

-- convites: somente administradores da organizacao/super_admin
create policy convites_admin on public.convites
for all to authenticated
using (public.app_is_org_admin(organizacao_id))
with check (public.app_is_org_admin(organizacao_id));

-- audit_log: escrita autenticada e leitura administrativa; sem update/delete
create policy audit_log_insert on public.audit_log
for insert to authenticated
with check (usuario_id = auth.uid() and public.app_can_access_org(organizacao_id));

create policy audit_log_select on public.audit_log
for select to authenticated
using (public.app_is_org_admin(organizacao_id));

-- ---------------------------------------------------------------------------
-- 7. Grants: remover anon das tabelas internas e privilegios administrativos
--    desnecessarios de authenticated (RLS continua sendo a barreira principal).
-- ---------------------------------------------------------------------------
revoke all on table
  public.organizacoes, public.perfis, public.usuario_empresas,
  public.unidades, public.estoque_unidade, public.integracao_lab,
  public.vendas, public.venda_itens, public.pedidos, public.pedido_itens,
  public.produtos, public.categorias, public.marcas, public.convites,
  public.clientes_contrato, public.contrato_itens, public.despesas,
  public.lotes, public.historico_estoque, public.mensalidades,
  public.audit_log, public.categorias_financeiras, public.configuracoes,
  public.categorias_produtos, public.marcas_produtos, public.empresas,
  public.fornecedores, public.compras, public.compra_itens,
  public.estoque_movimentos, public.ordens_servico,
  public.ordem_servico_itens, public.ordem_servico_historico
from public, anon;

revoke truncate, references, trigger on table
  public.organizacoes, public.perfis, public.usuario_empresas,
  public.unidades, public.estoque_unidade, public.integracao_lab,
  public.vendas, public.venda_itens, public.pedidos, public.pedido_itens,
  public.produtos, public.categorias, public.marcas, public.convites,
  public.clientes_contrato, public.contrato_itens, public.despesas,
  public.lotes, public.historico_estoque, public.mensalidades,
  public.audit_log, public.ordens_servico, public.ordem_servico_itens,
  public.ordem_servico_historico
from authenticated;

-- Tabelas legadas sem coluna de organizacao: bloquear totalmente anon/authenticated.
revoke all on table
  public.categorias_financeiras, public.configuracoes,
  public.categorias_produtos, public.marcas_produtos, public.empresas,
  public.fornecedores, public.compras, public.compra_itens,
  public.estoque_movimentos
from authenticated;

-- Garantir DML necessario nas tabelas com RLS (caso os grants explicitos nao existam).
grant select, insert, update, delete on table
  public.organizacoes, public.perfis, public.usuario_empresas,
  public.unidades, public.estoque_unidade, public.integracao_lab,
  public.vendas, public.venda_itens, public.pedidos, public.pedido_itens,
  public.produtos, public.categorias, public.marcas, public.convites,
  public.clientes_contrato, public.contrato_itens, public.despesas,
  public.lotes, public.historico_estoque, public.mensalidades,
  public.audit_log, public.ordens_servico, public.ordem_servico_itens,
  public.ordem_servico_historico
to authenticated;

commit;
