-- 043 — Estoque profissional: movimentações com motivo, fornecedores, inventário e resumo.
-- Aditiva: não apaga dados nem colunas. Tudo isolado por organizacao_id (RLS + checagem nas RPCs).
--
--   * estoque_fornecedores: cadastro por empresa (a tabela legada "fornecedores" não tem organizacao_id
--     e segue bloqueada desde a 019).
--   * produtos.fornecedor_id (opcional).
--   * historico_estoque ganha natureza, usuário, saldo antes/depois, custo, fornecedor, documento, lote.
--     Linhas não são editadas nem apagadas por usuário comum (só admin, para a exclusão de produto).
--   * RPC estoque_movimentar: entrada / saída / perda / ajuste, com custo médio na entrada.
--   * Inventário: estoque_inventarios + estoque_inventario_itens (só leitura via RLS) e RPCs
--     abrir / contar / aplicar / cancelar. Aplicar usa a diferença da contagem sobre o saldo atual,
--     então vendas feitas durante a contagem não viram diferença falsa.
--   * RPC estoque_resumo_movimentos: entradas/saídas e última saída por produto (produtos parados).
--   * Trigger: produto novo com estoque > 0 registra "saldo inicial" no histórico.

begin;

-- ---------------------------------------------------------------------------
-- 0. Quantidades fracionadas (kg, litro). Só alarga o tipo se ainda for inteiro.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'historico_estoque'
               and column_name = 'quantidade' and data_type in ('integer', 'bigint', 'smallint')) then
    begin
      alter table public.historico_estoque alter column quantidade type numeric(14,3);
    exception when others then
      raise notice 'historico_estoque.quantidade mantido como inteiro: %', sqlerrm;
    end;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Fornecedores por empresa
-- ---------------------------------------------------------------------------
create table if not exists public.estoque_fornecedores (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 2 and 120),
  documento text check (documento is null or char_length(documento) <= 20),
  telefone text check (telefone is null or char_length(telefone) <= 30),
  email text check (email is null or char_length(email) <= 120),
  observacao text check (observacao is null or char_length(observacao) <= 500),
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_estoque_fornecedores_org on public.estoque_fornecedores (organizacao_id, nome);

alter table public.estoque_fornecedores enable row level security;
drop policy if exists estoque_fornecedores_select on public.estoque_fornecedores;
create policy estoque_fornecedores_select on public.estoque_fornecedores
  for select to authenticated using (public.app_can_access_org(organizacao_id));
drop policy if exists estoque_fornecedores_insert on public.estoque_fornecedores;
create policy estoque_fornecedores_insert on public.estoque_fornecedores
  for insert to authenticated with check (public.app_can_access_org(organizacao_id));
drop policy if exists estoque_fornecedores_update on public.estoque_fornecedores;
create policy estoque_fornecedores_update on public.estoque_fornecedores
  for update to authenticated
  using (public.app_can_access_org(organizacao_id))
  with check (public.app_can_access_org(organizacao_id));
drop policy if exists estoque_fornecedores_delete on public.estoque_fornecedores;
create policy estoque_fornecedores_delete on public.estoque_fornecedores
  for delete to authenticated using (public.app_is_org_admin(organizacao_id));
revoke all on public.estoque_fornecedores from public, anon;
grant select, insert, update, delete on public.estoque_fornecedores to authenticated;

alter table public.produtos
  add column if not exists fornecedor_id uuid references public.estoque_fornecedores(id) on delete set null;

-- ---------------------------------------------------------------------------
-- 2. Histórico mais completo e protegido
-- ---------------------------------------------------------------------------
alter table public.historico_estoque
  add column if not exists natureza text,
  add column if not exists usuario_id uuid,
  add column if not exists saldo_anterior numeric(14,3),
  add column if not exists saldo_posterior numeric(14,3),
  add column if not exists custo_unitario numeric(12,2),
  add column if not exists fornecedor_id uuid references public.estoque_fornecedores(id) on delete set null,
  add column if not exists documento text,
  add column if not exists lote text,
  add column if not exists validade date,
  add column if not exists inventario_id uuid;
create index if not exists idx_historico_estoque_org_data on public.historico_estoque (organizacao_id, created_at desc);
create index if not exists idx_historico_estoque_produto on public.historico_estoque (produto_id, created_at desc);

drop policy if exists historico_estoque_tenant on public.historico_estoque;
drop policy if exists historico_estoque_select on public.historico_estoque;
create policy historico_estoque_select on public.historico_estoque
  for select to authenticated using (public.app_can_access_org(organizacao_id));
drop policy if exists historico_estoque_insert on public.historico_estoque;
create policy historico_estoque_insert on public.historico_estoque
  for insert to authenticated with check (public.app_can_access_org(organizacao_id));
drop policy if exists historico_estoque_update on public.historico_estoque;
create policy historico_estoque_update on public.historico_estoque
  for update to authenticated
  using (public.app_is_org_admin(organizacao_id))
  with check (public.app_is_org_admin(organizacao_id));
drop policy if exists historico_estoque_delete on public.historico_estoque;
create policy historico_estoque_delete on public.historico_estoque
  for delete to authenticated using (public.app_is_org_admin(organizacao_id));

-- ---------------------------------------------------------------------------
-- 3. Movimentar estoque
-- p_payload: organizacao_id, produto_id, tipo (entrada|saida|perda|ajuste), quantidade
--            (no ajuste = saldo novo), natureza, custo_unitario, fornecedor_id, documento,
--            lote, validade (yyyy-mm-dd), observacao
-- ---------------------------------------------------------------------------
create or replace function public.estoque_movimentar(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid := nullif(p_payload->>'organizacao_id', '')::uuid;
  v_prod_id uuid := nullif(p_payload->>'produto_id', '')::uuid;
  v_tipo text := lower(coalesce(p_payload->>'tipo', ''));
  v_qtd numeric := round(coalesce(nullif(p_payload->>'quantidade', '')::numeric, -1), 3);
  v_custo numeric := nullif(p_payload->>'custo_unitario', '')::numeric;
  v_forn uuid := nullif(p_payload->>'fornecedor_id', '')::uuid;
  v_doc text := nullif(left(btrim(coalesce(p_payload->>'documento', '')), 60), '');
  v_lote text := nullif(left(btrim(coalesce(p_payload->>'lote', '')), 40), '');
  v_validade date := nullif(p_payload->>'validade', '')::date;
  v_obs text := nullif(left(btrim(coalesce(p_payload->>'observacao', '')), 300), '');
  v_natureza text := nullif(left(lower(btrim(coalesce(p_payload->>'natureza', ''))), 30), '');
  v_prod record;
  v_ant numeric;
  v_delta numeric;
  v_novo numeric;
  v_custo_novo numeric;
  v_hist_id uuid;
  v_motivo text;
begin
  if v_uid is null then raise exception 'Faça login para movimentar o estoque.'; end if;
  if v_org is null or not public.app_can_access_org(v_org) then
    raise exception 'Sem acesso a esta empresa.';
  end if;
  if v_tipo not in ('entrada', 'saida', 'perda', 'ajuste') then
    raise exception 'Tipo de movimentação inválido.';
  end if;
  if v_tipo = 'ajuste' and not public.app_is_org_admin(v_org) then
    raise exception 'Só o administrador ou gestor pode ajustar o saldo.';
  end if;
  if v_tipo = 'ajuste' then
    if v_qtd < 0 or v_qtd > 9999999 then raise exception 'Informe o saldo correto (0 ou mais).'; end if;
  elsif v_qtd <= 0 or v_qtd > 9999999 then
    raise exception 'Informe uma quantidade maior que zero.';
  end if;
  if v_custo is not null and (v_custo < 0 or v_custo > 9999999) then
    raise exception 'Custo unitário inválido.';
  end if;
  if v_forn is not null and not exists (
    select 1 from public.estoque_fornecedores f where f.id = v_forn and f.organizacao_id = v_org
  ) then
    raise exception 'Fornecedor não encontrado.';
  end if;

  select p.id, p.nome, coalesce(p.estoque, 0) as estoque, coalesce(p.custo, 0) as custo
    into v_prod
    from public.produtos p
   where p.id = v_prod_id and p.organizacao_id = v_org
   for update;
  if not found then raise exception 'Produto não encontrado.'; end if;

  v_ant := v_prod.estoque;
  if v_tipo = 'entrada' then
    v_delta := v_qtd;
  elsif v_tipo in ('saida', 'perda') then
    if v_ant < v_qtd then
      raise exception 'Estoque insuficiente de %: há % no sistema.', v_prod.nome, v_ant;
    end if;
    v_delta := -v_qtd;
  else
    v_delta := v_qtd - v_ant;
    if v_delta = 0 then raise exception 'O saldo de % já é %.', v_prod.nome, v_ant; end if;
  end if;
  v_novo := v_ant + v_delta;

  v_custo_novo := v_prod.custo;
  if v_tipo = 'entrada' and v_custo is not null then
    v_custo_novo := round((greatest(v_ant, 0) * v_prod.custo + v_qtd * v_custo) / (greatest(v_ant, 0) + v_qtd), 2);
  end if;

  update public.produtos
     set estoque = v_novo,
         custo = v_custo_novo,
         fornecedor_id = case when v_tipo = 'entrada' and v_forn is not null then v_forn else fornecedor_id end
   where id = v_prod.id;

  if v_tipo = 'entrada' and v_validade is not null then
    insert into public.lotes (organizacao_id, produto_id, numero_lote, quantidade, validade)
    values (v_org, v_prod.id, coalesce(v_lote, 'S/N'), v_qtd, v_validade);
  end if;

  v_motivo := case v_tipo
    when 'entrada' then 'Entrada' when 'saida' then 'Saída'
    when 'perda' then 'Perda' else 'Ajuste de saldo' end;

  insert into public.historico_estoque (
    organizacao_id, produto_id, tipo, quantidade, motivo, observacao,
    natureza, usuario_id, saldo_anterior, saldo_posterior, custo_unitario,
    fornecedor_id, documento, lote, validade
  ) values (
    v_org, v_prod.id, case when v_delta > 0 then 'entrada' else 'saida' end, abs(v_delta),
    v_motivo, v_obs, coalesce(v_natureza, v_tipo), v_uid, v_ant, v_novo,
    case when v_tipo = 'entrada' then v_custo else v_prod.custo end,
    v_forn, v_doc, v_lote, v_validade
  ) returning id into v_hist_id;

  return jsonb_build_object(
    'historico_id', v_hist_id, 'produto_id', v_prod.id,
    'saldo_anterior', v_ant, 'saldo_posterior', v_novo, 'custo', v_custo_novo
  );
end;
$$;
revoke all on function public.estoque_movimentar(jsonb) from public, anon;
grant execute on function public.estoque_movimentar(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Inventário (contagem)
-- ---------------------------------------------------------------------------
create table if not exists public.estoque_inventarios (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  descricao text not null default 'Inventário',
  status text not null default 'aberto' check (status in ('aberto', 'aplicado', 'cancelado')),
  criado_por uuid,
  created_at timestamptz not null default now(),
  aplicado_em timestamptz,
  aplicado_por uuid,
  itens_ajustados integer not null default 0,
  valor_diferenca numeric(14,2) not null default 0
);
create unique index if not exists uq_estoque_inventario_aberto
  on public.estoque_inventarios (organizacao_id) where status = 'aberto';

create table if not exists public.estoque_inventario_itens (
  id uuid primary key default gen_random_uuid(),
  inventario_id uuid not null references public.estoque_inventarios(id) on delete cascade,
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  saldo_sistema numeric(14,3) not null default 0,
  contado numeric(14,3),
  custo numeric(12,2) not null default 0,
  diferenca_aplicada numeric(14,3),
  updated_at timestamptz not null default now(),
  unique (inventario_id, produto_id)
);
create index if not exists idx_estoque_inventario_itens_inv on public.estoque_inventario_itens (inventario_id);

alter table public.estoque_inventarios enable row level security;
alter table public.estoque_inventario_itens enable row level security;
drop policy if exists estoque_inventarios_select on public.estoque_inventarios;
create policy estoque_inventarios_select on public.estoque_inventarios
  for select to authenticated using (public.app_can_access_org(organizacao_id));
drop policy if exists estoque_inventario_itens_select on public.estoque_inventario_itens;
create policy estoque_inventario_itens_select on public.estoque_inventario_itens
  for select to authenticated using (public.app_can_access_org(organizacao_id));
revoke all on public.estoque_inventarios, public.estoque_inventario_itens from public, anon, authenticated;
grant select on public.estoque_inventarios, public.estoque_inventario_itens to authenticated;

-- Abre a contagem: fotografa o saldo de cada produto (todos, uma categoria ou só os em alerta).
create or replace function public.estoque_inventario_abrir(
  p_organizacao_id uuid, p_descricao text default null,
  p_categoria text default null, p_somente_alerta boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_qtd integer;
begin
  if auth.uid() is null or not public.app_can_access_org(p_organizacao_id) then
    raise exception 'Sem acesso a esta empresa.';
  end if;
  if exists (select 1 from public.estoque_inventarios i
              where i.organizacao_id = p_organizacao_id and i.status = 'aberto') then
    raise exception 'Já existe um inventário aberto. Termine ou cancele antes de abrir outro.';
  end if;

  insert into public.estoque_inventarios (organizacao_id, descricao, criado_por)
  values (p_organizacao_id,
          coalesce(nullif(left(btrim(coalesce(p_descricao, '')), 80), ''), 'Inventário de ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')),
          auth.uid())
  returning id into v_id;

  insert into public.estoque_inventario_itens (inventario_id, organizacao_id, produto_id, saldo_sistema, custo)
  select v_id, p.organizacao_id, p.id, coalesce(p.estoque, 0), coalesce(p.custo, 0)
    from public.produtos p
   where p.organizacao_id = p_organizacao_id
     and (nullif(btrim(coalesce(p_categoria, '')), '') is null or p.categoria = p_categoria)
     and (not coalesce(p_somente_alerta, false) or coalesce(p.estoque, 0) <= coalesce(p.estoque_minimo, 0));
  get diagnostics v_qtd = row_count;
  if v_qtd = 0 then
    raise exception 'Nenhum produto para contar com esse filtro.';
  end if;
  return v_id;
end;
$$;

-- Grava a contagem (vários itens de uma vez). contado vazio/null = ainda não contado.
create or replace function public.estoque_inventario_contar(p_inventario_id uuid, p_itens jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv record;
  v_item jsonb;
  v_contado numeric;
  v_total integer := 0;
begin
  select i.id, i.organizacao_id, i.status into v_inv
    from public.estoque_inventarios i where i.id = p_inventario_id;
  if not found or auth.uid() is null or not public.app_can_access_org(v_inv.organizacao_id) then
    raise exception 'Inventário não encontrado.';
  end if;
  if v_inv.status <> 'aberto' then raise exception 'Este inventário já foi encerrado.'; end if;
  if jsonb_typeof(p_itens) <> 'array' then raise exception 'Itens inválidos.'; end if;

  for v_item in select * from jsonb_array_elements(p_itens) loop
    v_contado := nullif(v_item->>'contado', '')::numeric;
    if v_contado is not null and (v_contado < 0 or v_contado > 9999999) then
      raise exception 'Quantidade contada inválida.';
    end if;
    update public.estoque_inventario_itens it
       set contado = round(v_contado, 3), updated_at = now()
     where it.inventario_id = v_inv.id
       and it.produto_id = nullif(v_item->>'produto_id', '')::uuid;
    if found then v_total := v_total + 1; end if;
  end loop;
  return v_total;
end;
$$;

-- Aplica as diferenças (só admin/gestor). Itens não contados ficam como estão.
create or replace function public.estoque_inventario_aplicar(p_inventario_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv record;
  v_it record;
  v_atual numeric;
  v_dif numeric;
  v_novo numeric;
  v_qtd integer := 0;
  v_valor numeric := 0;
begin
  select i.id, i.organizacao_id, i.status into v_inv
    from public.estoque_inventarios i where i.id = p_inventario_id for update;
  if not found or auth.uid() is null or not public.app_can_access_org(v_inv.organizacao_id) then
    raise exception 'Inventário não encontrado.';
  end if;
  if not public.app_is_org_admin(v_inv.organizacao_id) then
    raise exception 'Só o administrador ou gestor pode aplicar o inventário.';
  end if;
  if v_inv.status <> 'aberto' then raise exception 'Este inventário já foi encerrado.'; end if;

  for v_it in
    select it.id, it.produto_id, it.saldo_sistema, it.contado, it.custo
      from public.estoque_inventario_itens it
     where it.inventario_id = v_inv.id and it.contado is not null
  loop
    v_dif := v_it.contado - v_it.saldo_sistema;
    if v_dif <> 0 then
      select coalesce(p.estoque, 0) into v_atual
        from public.produtos p
       where p.id = v_it.produto_id and p.organizacao_id = v_inv.organizacao_id
       for update;
      if found then
        v_novo := greatest(v_atual + v_dif, 0);
        update public.produtos set estoque = v_novo where id = v_it.produto_id;
        insert into public.historico_estoque (
          organizacao_id, produto_id, tipo, quantidade, motivo, observacao, natureza,
          usuario_id, saldo_anterior, saldo_posterior, custo_unitario, inventario_id
        ) values (
          v_inv.organizacao_id, v_it.produto_id,
          case when v_novo > v_atual then 'entrada' else 'saida' end, abs(v_novo - v_atual),
          'Ajuste de inventário', 'contado ' || v_it.contado || ', sistema ' || v_it.saldo_sistema,
          'inventario', auth.uid(), v_atual, v_novo, v_it.custo, v_inv.id
        );
        v_qtd := v_qtd + 1;
        v_valor := v_valor + (v_novo - v_atual) * v_it.custo;
      end if;
    end if;
    update public.estoque_inventario_itens set diferenca_aplicada = v_dif where id = v_it.id;
  end loop;

  update public.estoque_inventarios
     set status = 'aplicado', aplicado_em = now(), aplicado_por = auth.uid(),
         itens_ajustados = v_qtd, valor_diferenca = round(v_valor, 2)
   where id = v_inv.id;
  return jsonb_build_object('itens_ajustados', v_qtd, 'valor_diferenca', round(v_valor, 2));
end;
$$;

create or replace function public.estoque_inventario_cancelar(p_inventario_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select i.organizacao_id into v_org from public.estoque_inventarios i
   where i.id = p_inventario_id and i.status = 'aberto';
  if v_org is null or auth.uid() is null or not public.app_can_access_org(v_org) then
    raise exception 'Inventário aberto não encontrado.';
  end if;
  if not public.app_is_org_admin(v_org) then
    raise exception 'Só o administrador ou gestor pode cancelar o inventário.';
  end if;
  update public.estoque_inventarios set status = 'cancelado' where id = p_inventario_id;
  return true;
end;
$$;

revoke all on function public.estoque_inventario_abrir(uuid, text, text, boolean) from public, anon;
revoke all on function public.estoque_inventario_contar(uuid, jsonb) from public, anon;
revoke all on function public.estoque_inventario_aplicar(uuid) from public, anon;
revoke all on function public.estoque_inventario_cancelar(uuid) from public, anon;
grant execute on function public.estoque_inventario_abrir(uuid, text, text, boolean) to authenticated, service_role;
grant execute on function public.estoque_inventario_contar(uuid, jsonb) to authenticated, service_role;
grant execute on function public.estoque_inventario_aplicar(uuid) to authenticated, service_role;
grant execute on function public.estoque_inventario_cancelar(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Resumo de movimentos por produto (relatórios / produtos parados)
-- ---------------------------------------------------------------------------
create or replace function public.estoque_resumo_movimentos(p_organizacao_id uuid, p_dias integer default 90)
returns table (produto_id uuid, entradas numeric, saidas numeric, perdas numeric, ultima_saida timestamptz, ultima_entrada timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select h.produto_id,
         coalesce(sum(h.quantidade) filter (where h.tipo = 'entrada'), 0),
         coalesce(sum(h.quantidade) filter (where h.tipo = 'saida' and coalesce(h.natureza, '') not in ('perda', 'inventario', 'ajuste')), 0),
         coalesce(sum(h.quantidade) filter (where h.natureza = 'perda'), 0),
         max(h.created_at) filter (where h.tipo = 'saida' and coalesce(h.natureza, '') not in ('perda', 'inventario', 'ajuste')),
         max(h.created_at) filter (where h.tipo = 'entrada')
    from public.historico_estoque h
   where public.app_can_access_org(p_organizacao_id)
     and h.organizacao_id = p_organizacao_id
     and h.created_at >= now() - make_interval(days => least(greatest(coalesce(p_dias, 90), 1), 730))
   group by h.produto_id;
$$;
revoke all on function public.estoque_resumo_movimentos(uuid, integer) from public, anon;
grant execute on function public.estoque_resumo_movimentos(uuid, integer) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Produto novo com estoque: registra o saldo inicial
-- ---------------------------------------------------------------------------
create or replace function public.trg_produto_saldo_inicial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.estoque, 0) > 0 and new.organizacao_id is not null then
    insert into public.historico_estoque (
      organizacao_id, produto_id, tipo, quantidade, motivo, natureza,
      usuario_id, saldo_anterior, saldo_posterior, custo_unitario
    ) values (
      new.organizacao_id, new.id, 'entrada', new.estoque, 'Saldo inicial', 'saldo_inicial',
      auth.uid(), 0, new.estoque, new.custo
    );
  end if;
  return new;
end;
$$;
drop trigger if exists trg_produto_saldo_inicial on public.produtos;
create trigger trg_produto_saldo_inicial
  after insert on public.produtos
  for each row execute function public.trg_produto_saldo_inicial();

commit;
