-- Fase 2 - pedidos e vendas unificados.
-- Migration aditiva: preserva vendas/pedidos existentes e adiciona o modelo
-- canonico (vendas + venda_itens), eventos e RPCs transacionais.
-- Requer 019/020/021 aplicadas. Nao editar apos aplicada.

begin;

-- ---------------------------------------------------------------------------
-- 1. Colunas do modelo unificado
-- ---------------------------------------------------------------------------

alter table public.vendas
  add column if not exists idempotency_key text,
  add column if not exists pagamento_status text not null default 'pendente',
  add column if not exists status_operacional text not null default 'aguardando_confirmacao',
  add column if not exists modalidade text not null default 'pdv',
  add column if not exists unidade_id uuid,
  add column if not exists mesa_ref text,
  add column if not exists comanda_ref text,
  add column if not exists estoque_baixado boolean not null default false,
  add column if not exists estoque_baixado_em timestamptz,
  add column if not exists estoque_restaurado_em timestamptz,
  add column if not exists cancelado_em timestamptz,
  add column if not exists cancelado_por uuid,
  add column if not exists cancelamento_motivo text,
  add column if not exists pagamento_confirmado_em timestamptz,
  add column if not exists pagamento_confirmado_por uuid,
  add column if not exists pagamento_detalhes jsonb not null default '{}'::jsonb,
  add column if not exists subtotal numeric(12,2) not null default 0,
  add column if not exists desconto numeric(12,2) not null default 0,
  add column if not exists taxa_servico numeric(12,2) not null default 0;

alter table public.venda_itens
  add column if not exists preco_original numeric,
  add column if not exists desconto numeric(12,2) not null default 0,
  add column if not exists estoque_controlado boolean not null default false,
  add column if not exists estoque_unidade_baixado boolean not null default false;

-- ---------------------------------------------------------------------------
-- 1.1 Normalizacao de texto segura para funcoes com search_path vazio
-- ---------------------------------------------------------------------------

create or replace function public.financeiro_norm_texto(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(trim(public.unaccent(coalesce(t, ''))));
$$;

-- ---------------------------------------------------------------------------
-- 2. Backfills (vendas antigas nao passam a ter estoque baixavel/restauravel)
-- ---------------------------------------------------------------------------

alter table public.vendas disable trigger user;

update public.vendas v
set
  subtotal = coalesce(nullif(v.subtotal, 0), v.total, 0),
  modalidade = case
    when v.origem = 'online' and v.forma_entrega = 'entrega' then 'delivery'
    when v.origem = 'online' then 'retirada'
    else 'pdv'
  end,
  pagamento_status = case
    when v.status in ('cancelada', 'cancelado') then 'estornado'
    when v.status = 'concluida' then 'pago'
    else 'pendente'
  end,
  status_operacional = case
    when v.status in ('cancelada', 'cancelado') then 'cancelado'
    when v.status = 'concluida' then 'finalizado'
    else 'aguardando_confirmacao'
  end,
  pagamento_confirmado_em = case
    when v.status = 'concluida' then coalesce(v.pagamento_confirmado_em, v.data_venda, v.created_at)
    else v.pagamento_confirmado_em
  end
where true;

alter table public.vendas enable trigger user;

update public.venda_itens vi
set
  preco_original = coalesce(
    vi.preco_original,
    vi.preco_unitario,
    case when coalesce(vi.qtd, 0) > 0 then round(vi.subtotal / vi.qtd, 6) else 0 end,
    0
  ),
  estoque_controlado = case
    when vi.produto_id is null then false
    else coalesce(
      (
        select p.cardapio_controlar_estoque
        from public.produtos p
        where p.id = vi.produto_id
      ),
      true
    )
  end;

-- ---------------------------------------------------------------------------
-- 3. Constraints e indices
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'vendas_unidade_id_fkey'
      and conrelid = 'public.vendas'::regclass
  ) then
    alter table public.vendas
      add constraint vendas_unidade_id_fkey
      foreign key (unidade_id) references public.unidades(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'vendas_pagamento_status_check'
      and conrelid = 'public.vendas'::regclass
  ) then
    alter table public.vendas
      add constraint vendas_pagamento_status_check
      check (pagamento_status in ('pendente', 'pago', 'estornado'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'vendas_status_operacional_check'
      and conrelid = 'public.vendas'::regclass
  ) then
    alter table public.vendas
      add constraint vendas_status_operacional_check
      check (status_operacional in (
        'aguardando_confirmacao', 'em_preparo', 'pronto',
        'em_entrega', 'entregue', 'finalizado', 'cancelado'
      ));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'vendas_modalidade_check'
      and conrelid = 'public.vendas'::regclass
  ) then
    alter table public.vendas
      add constraint vendas_modalidade_check
      check (modalidade in ('pdv', 'delivery', 'retirada', 'consumo_local', 'mesa', 'comanda'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'vendas_idempotency_key_check'
      and conrelid = 'public.vendas'::regclass
  ) then
    alter table public.vendas
      add constraint vendas_idempotency_key_check
      check (idempotency_key is null or char_length(idempotency_key) between 8 and 200);
  end if;
end;
$$;

create unique index if not exists uq_vendas_org_idempotency
  on public.vendas (organizacao_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists idx_vendas_org_status_operacional
  on public.vendas (organizacao_id, status_operacional);

create index if not exists idx_vendas_org_modalidade
  on public.vendas (organizacao_id, modalidade);

create index if not exists idx_vendas_org_unidade
  on public.vendas (organizacao_id, unidade_id)
  where unidade_id is not null;

-- ---------------------------------------------------------------------------
-- 4. Eventos da venda
-- ---------------------------------------------------------------------------

create table if not exists public.venda_eventos (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  venda_id uuid not null references public.vendas(id) on delete cascade,
  tipo text not null,
  descricao text,
  dados jsonb not null default '{}'::jsonb,
  usuario_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists idx_venda_eventos_venda
  on public.venda_eventos (venda_id, created_at);

create index if not exists idx_venda_eventos_org
  on public.venda_eventos (organizacao_id, created_at desc);

alter table public.venda_eventos enable row level security;

drop policy if exists venda_eventos_select on public.venda_eventos;
create policy venda_eventos_select on public.venda_eventos
  for select
  using (public.app_is_super_admin() or public.app_can_access_org(organizacao_id));

revoke all on table public.venda_eventos from public, anon, authenticated;
grant select on table public.venda_eventos to authenticated;
grant all on table public.venda_eventos to service_role;

-- ---------------------------------------------------------------------------
-- 5. Grants diretos: escritas de vendas passam exclusivamente pelas RPCs
-- ---------------------------------------------------------------------------

revoke insert, update on table public.vendas from public, anon, authenticated;
revoke insert, update on table public.venda_itens from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Helpers internos
-- ---------------------------------------------------------------------------

create or replace function public.app_venda_json(
  p_venda_id uuid,
  p_existente boolean default false
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'venda_id', v.id,
    'id', v.id,
    'status', v.status,
    'status_operacional', v.status_operacional,
    'pagamento_status', v.pagamento_status,
    'origem', v.origem,
    'modalidade', v.modalidade,
    'forma_pagamento', v.forma_pagamento,
    'forma_entrega', v.forma_entrega,
    'total', v.total,
    'subtotal', v.subtotal,
    'desconto', v.desconto,
    'taxa_servico', v.taxa_servico,
    'estoque_baixado', v.estoque_baixado,
    'estoque_restaurado_em', v.estoque_restaurado_em,
    'idempotency_key', v.idempotency_key,
    'existente', coalesce(p_existente, false)
  )
  from public.vendas v
  where v.id = p_venda_id;
$$;

create or replace function public.app_registrar_evento_venda(
  p_organizacao_id uuid,
  p_venda_id uuid,
  p_tipo text,
  p_descricao text,
  p_dados jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.venda_eventos (
    organizacao_id, venda_id, tipo, descricao, dados, usuario_id
  ) values (
    p_organizacao_id,
    p_venda_id,
    p_tipo,
    p_descricao,
    coalesce(p_dados, '{}'::jsonb),
    auth.uid()
  );
end;
$$;

create or replace function public.app_baixar_estoque_venda(
  p_venda_id uuid,
  p_organizacao_id uuid,
  p_unidade_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_prod public.produtos%rowtype;
  v_mov record;
  v_tem_unidade boolean;
  v_unidade_qtd integer;
  v_unidade_produtos uuid[] := array[]::uuid[];
begin
  perform set_config('app.venda_rpc', 'on', true);

  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
    and v.organizacao_id = p_organizacao_id
  for update;

  if not found then
    raise exception 'Venda nao encontrada';
  end if;

  if v_venda.status in ('cancelada', 'cancelado')
     or v_venda.estoque_restaurado_em is not null then
    raise exception 'Venda cancelada nao pode ter estoque baixado';
  end if;

  if coalesce(v_venda.estoque_baixado, false) then
    return false;
  end if;

  for v_mov in
    select vi.produto_id, sum(vi.qtd)::int as qtd
    from public.venda_itens vi
    where vi.venda_id = p_venda_id
      and vi.organizacao_id = p_organizacao_id
      and vi.produto_id is not null
      and coalesce(vi.estoque_controlado, false) = true
    group by vi.produto_id
    order by vi.produto_id
  loop
    select * into v_prod
    from public.produtos p
    where p.id = v_mov.produto_id
      and p.organizacao_id = p_organizacao_id
    for update;

    if not found then
      raise exception 'Produto da venda nao encontrado';
    end if;

    if coalesce(v_prod.estoque, 0) < v_mov.qtd then
      raise exception 'Estoque insuficiente para %', v_prod.nome;
    end if;

    v_tem_unidade := false;
    if p_unidade_id is not null then
      select eu.quantidade into v_unidade_qtd
      from public.estoque_unidade eu
      where eu.organizacao_id = p_organizacao_id
        and eu.produto_id = v_mov.produto_id
        and eu.unidade_id = p_unidade_id
      for update;

      if found then
        if coalesce(v_unidade_qtd, 0) < v_mov.qtd then
          raise exception 'Estoque insuficiente na unidade para %', v_prod.nome;
        end if;

        update public.estoque_unidade eu
        set quantidade = coalesce(eu.quantidade, 0) - v_mov.qtd,
            updated_at = now()
        where eu.organizacao_id = p_organizacao_id
          and eu.produto_id = v_mov.produto_id
          and eu.unidade_id = p_unidade_id;

        v_tem_unidade := true;
        v_unidade_produtos := array_append(v_unidade_produtos, v_mov.produto_id);
      end if;
    end if;

    update public.produtos
    set estoque = coalesce(estoque, 0) - v_mov.qtd
    where id = v_mov.produto_id;

    insert into public.historico_estoque (
      organizacao_id, produto_id, tipo, quantidade, motivo,
      unidade_origem_id, observacao
    ) values (
      p_organizacao_id,
      v_mov.produto_id,
      'saida',
      v_mov.qtd,
      'Venda ' || p_venda_id::text,
      case when v_tem_unidade then p_unidade_id else null end,
      'Baixa automatica de venda'
    );
  end loop;

  update public.vendas
  set estoque_baixado = true,
      estoque_baixado_em = now()
  where id = p_venda_id;

  update public.venda_itens vi
  set estoque_unidade_baixado = (vi.produto_id = any(v_unidade_produtos))
  where vi.venda_id = p_venda_id
    and coalesce(vi.estoque_controlado, false) = true;

  return true;
end;
$$;

create or replace function public.app_restaurar_estoque_venda(
  p_venda_id uuid,
  p_organizacao_id uuid,
  p_motivo text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_prod public.produtos%rowtype;
  v_mov record;
  v_motivo text;
  v_hist_motivo text;
begin
  perform set_config('app.venda_rpc', 'on', true);

  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
    and v.organizacao_id = p_organizacao_id
  for update;

  if not found then
    raise exception 'Venda nao encontrada';
  end if;

  if not coalesce(v_venda.estoque_baixado, false)
     or v_venda.estoque_restaurado_em is not null then
    return false;
  end if;

  v_motivo := nullif(left(trim(coalesce(p_motivo, '')), 200), '');
  v_hist_motivo := 'Cancelamento venda ' || p_venda_id::text ||
    case when v_motivo is not null then ' - ' || v_motivo else '' end;

  for v_mov in
    select
      vi.produto_id,
      sum(vi.qtd)::int as qtd,
      bool_or(coalesce(vi.estoque_unidade_baixado, false)) as unidade
    from public.venda_itens vi
    where vi.venda_id = p_venda_id
      and vi.organizacao_id = p_organizacao_id
      and vi.produto_id is not null
      and coalesce(vi.estoque_controlado, false) = true
    group by vi.produto_id
    order by vi.produto_id
  loop
    select * into v_prod
    from public.produtos p
    where p.id = v_mov.produto_id
      and p.organizacao_id = p_organizacao_id
    for update;

    if not found then
      continue;
    end if;

    update public.produtos
    set estoque = coalesce(estoque, 0) + v_mov.qtd
    where id = v_mov.produto_id;

    if v_mov.unidade and v_venda.unidade_id is not null then
      insert into public.estoque_unidade as eu (
        organizacao_id, produto_id, unidade_id, quantidade, updated_at
      ) values (
        p_organizacao_id, v_mov.produto_id, v_venda.unidade_id, v_mov.qtd, now()
      )
      on conflict (organizacao_id, produto_id, unidade_id)
      do update set
        quantidade = coalesce(eu.quantidade, 0) + excluded.quantidade,
        updated_at = now();
    end if;

    insert into public.historico_estoque (
      organizacao_id, produto_id, tipo, quantidade, motivo,
      unidade_destino_id, observacao
    ) values (
      p_organizacao_id,
      v_mov.produto_id,
      'entrada',
      v_mov.qtd,
      v_hist_motivo,
      case when v_mov.unidade then v_venda.unidade_id else null end,
      'Restauracao por cancelamento de venda'
    );
  end loop;

  update public.vendas
  set estoque_restaurado_em = now()
  where id = p_venda_id;

  return true;
end;
$$;

create or replace function public.proteger_campos_venda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role'
     or coalesce(current_setting('app.venda_rpc', true), '') = 'on'
     or public.app_is_org_admin(old.organizacao_id) then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.organizacao_id is distinct from old.organizacao_id
     or new.total is distinct from old.total
     or new.subtotal is distinct from old.subtotal
     or new.desconto is distinct from old.desconto
     or new.taxa_servico is distinct from old.taxa_servico
     or new.cliente is distinct from old.cliente
     or new.cliente_nome is distinct from old.cliente_nome
     or new.telefone_contato is distinct from old.telefone_contato
     or new.endereco_entrega is distinct from old.endereco_entrega
     or new.forma_entrega is distinct from old.forma_entrega
     or new.forma_pagamento is distinct from old.forma_pagamento
     or new.tipo_pagamento is distinct from old.tipo_pagamento
     or new.pagamento is distinct from old.pagamento
     or new.parcelas is distinct from old.parcelas
     or new.valor_parcela is distinct from old.valor_parcela
     or new.origem is distinct from old.origem
     or new.modalidade is distinct from old.modalidade
     or new.unidade_id is distinct from old.unidade_id
     or new.mesa_ref is distinct from old.mesa_ref
     or new.comanda_ref is distinct from old.comanda_ref
     or new.data_venda is distinct from old.data_venda
     or new.created_at is distinct from old.created_at
     or new.status is distinct from old.status
     or new.pagamento_status is distinct from old.pagamento_status
     or new.status_operacional is distinct from old.status_operacional
     or new.pagamento_detalhes is distinct from old.pagamento_detalhes
     or new.idempotency_key is distinct from old.idempotency_key
     or new.estoque_baixado is distinct from old.estoque_baixado
     or new.estoque_baixado_em is distinct from old.estoque_baixado_em
     or new.estoque_restaurado_em is distinct from old.estoque_restaurado_em
     or new.cancelado_em is distinct from old.cancelado_em
     or new.cancelado_por is distinct from old.cancelado_por
     or new.cancelamento_motivo is distinct from old.cancelamento_motivo
     or new.pagamento_confirmado_em is distinct from old.pagamento_confirmado_em
     or new.pagamento_confirmado_por is distinct from old.pagamento_confirmado_por
  then
    raise exception 'Somente administradores podem alterar os dados financeiros da venda';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Nucleo transacional de criacao de venda/pedido
-- ---------------------------------------------------------------------------

create or replace function public.app_criar_venda_unificada(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_org_ok boolean;
  v_unidade_id uuid;
  v_idem text;
  v_existente_id uuid;
  v_origem text;
  v_modalidade text;
  v_forma_entrega text;
  v_cliente text;
  v_telefone text;
  v_endereco text;
  v_observacoes text;
  v_mesa_ref text;
  v_comanda_ref text;
  v_exigir_disponivel boolean;
  v_itens jsonb;
  v_itens_base jsonb := '[]'::jsonb;
  v_itens_calc jsonb := '[]'::jsonb;
  v_itens_finais jsonb := '[]'::jsonb;
  v_item jsonb;
  v_item_atual jsonb;
  v_idx int;
  v_qtd_num numeric;
  v_qtd int;
  v_pid uuid;
  v_pid_text text;
  v_prod public.produtos%rowtype;
  v_qtd_total bigint;
  v_unidade_qtd integer;
  v_preco_unit numeric;
  v_subtotal_gross numeric;
  v_controlar boolean;
  v_subtotal_total numeric := 0;
  v_desconto numeric;
  v_taxa_servico numeric;
  v_total numeric;
  v_n_itens int;
  v_s_total_cents bigint;
  v_d_cents bigint;
  v_total_cents bigint;
  v_sub_cents bigint;
  v_desc_base bigint;
  v_desc_sum bigint := 0;
  v_resto bigint;
  v_subtotais_cents bigint[] := array[]::bigint[];
  v_desc_cents bigint[] := array[]::bigint[];
  v_frac_cents bigint[] := array[]::bigint[];
  v_rec record;
  v_linha_final_cents bigint;
  v_linha_final numeric;
  v_preco_final numeric;
  v_confirmar boolean;
  v_forma text;
  v_parcelas int;
  v_valor_recebido numeric;
  v_pag_detalhes jsonb := '{}'::jsonb;
  v_status text;
  v_pag_status text;
  v_op_status text;
  v_valor_parcela numeric;
  v_pag_confirmado_em timestamptz;
  v_pag_confirmado_por uuid;
  v_venda_id uuid;
  v_uid uuid := auth.uid();
  v_uuid_re constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Dados do pedido invalidos';
  end if;

  if nullif(trim(coalesce(p_payload ->> 'organizacao_id', '')), '') is null
     or (p_payload ->> 'organizacao_id') !~ v_uuid_re then
    raise exception 'Organizacao invalida';
  end if;
  v_org_id := (p_payload ->> 'organizacao_id')::uuid;

  select true into v_org_ok
  from public.organizacoes o
  where o.id = v_org_id;
  if not coalesce(v_org_ok, false) then
    raise exception 'Organizacao invalida';
  end if;

  v_idem := nullif(trim(coalesce(p_payload ->> 'idempotency_key', '')), '');
  if v_idem is not null then
    if char_length(v_idem) < 8 or char_length(v_idem) > 200 then
      raise exception 'Chave de idempotencia invalida';
    end if;
    perform pg_advisory_xact_lock(
      hashtextextended(v_org_id::text || ':' || v_idem, 0)
    );
    select v.id into v_existente_id
    from public.vendas v
    where v.organizacao_id = v_org_id
      and v.idempotency_key = v_idem
    limit 1;
    if v_existente_id is not null then
      return public.app_venda_json(v_existente_id, true);
    end if;
  end if;

  v_origem := left(trim(coalesce(p_payload ->> 'origem', 'pdv')), 30);
  if v_origem = '' then
    v_origem := 'pdv';
  end if;

  v_modalidade := lower(trim(coalesce(p_payload ->> 'modalidade', '')));
  if v_modalidade = '' then
    if v_origem = 'online' then
      v_modalidade := case
        when coalesce(p_payload ->> 'forma_entrega', '') in ('entrega', 'delivery')
          then 'delivery'
        else 'retirada'
      end;
    else
      v_modalidade := 'pdv';
    end if;
  end if;
  if v_modalidade not in (
    'pdv', 'delivery', 'retirada', 'consumo_local', 'mesa', 'comanda'
  ) then
    raise exception 'Modalidade invalida';
  end if;

  v_forma_entrega := lower(trim(coalesce(p_payload ->> 'forma_entrega', '')));
  if v_forma_entrega = 'delivery' then
    v_forma_entrega := 'entrega';
  end if;
  if v_forma_entrega = '' then
    v_forma_entrega := case when v_modalidade = 'delivery' then 'entrega' else 'retirada' end;
  end if;
  if v_modalidade = 'delivery' then
    v_forma_entrega := 'entrega';
  elsif v_modalidade = 'retirada' then
    v_forma_entrega := 'retirada';
  end if;
  v_forma_entrega := left(v_forma_entrega, 30);

  if nullif(trim(coalesce(p_payload ->> 'unidade_id', '')), '') is not null then
    if (p_payload ->> 'unidade_id') !~ v_uuid_re then
      raise exception 'Unidade invalida';
    end if;
    v_unidade_id := (p_payload ->> 'unidade_id')::uuid;
    perform 1
    from public.unidades u
    where u.id = v_unidade_id
      and u.organizacao_id = v_org_id;
    if not found then
      raise exception 'Unidade invalida';
    end if;
  end if;

  v_cliente := coalesce(
    nullif(left(trim(coalesce(p_payload ->> 'cliente', '')), 120), ''),
    'Consumidor Final'
  );
  v_telefone := nullif(left(trim(coalesce(p_payload ->> 'telefone', '')), 30), '');
  v_endereco := nullif(left(trim(coalesce(p_payload ->> 'endereco', '')), 300), '');
  v_observacoes := nullif(left(trim(coalesce(p_payload ->> 'observacoes', '')), 500), '');
  v_mesa_ref := nullif(left(trim(coalesce(p_payload ->> 'mesa_ref', '')), 80), '');
  v_comanda_ref := nullif(left(trim(coalesce(p_payload ->> 'comanda_ref', '')), 80), '');

  if v_forma_entrega = 'entrega' and v_endereco is null then
    raise exception 'Informe o endereco de entrega';
  end if;

  v_exigir_disponivel := case
    when p_payload ? 'exigir_disponivel' then
      lower(coalesce(p_payload ->> 'exigir_disponivel', 'false'))
        in ('true', 't', '1', 'yes', 'on')
    else v_origem = 'online'
  end;

  v_itens := p_payload -> 'itens';
  if v_itens is null
     or jsonb_typeof(v_itens) <> 'array'
     or jsonb_array_length(v_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;
  if jsonb_array_length(v_itens) > 100 then
    raise exception 'Carrinho muito grande';
  end if;

  for v_item in select value from jsonb_array_elements(v_itens) loop
    if v_item is null
       or jsonb_typeof(v_item) <> 'object'
       or jsonb_typeof(v_item -> 'qtd') <> 'number' then
      raise exception 'Quantidade invalida';
    end if;
    v_qtd_num := (v_item ->> 'qtd')::numeric;
    if v_qtd_num is null
       or v_qtd_num <> trunc(v_qtd_num)
       or v_qtd_num < 1
       or v_qtd_num > 1000 then
      raise exception 'Quantidade invalida';
    end if;

    v_pid_text := nullif(trim(coalesce(v_item ->> 'produto_id', '')), '');
    if v_pid_text is null or v_pid_text !~ v_uuid_re then
      raise exception 'Produto invalido no pedido';
    end if;

    v_itens_base := v_itens_base || jsonb_build_array(
      jsonb_build_object(
        'produto_id', v_pid_text,
        'qtd', v_qtd_num::int,
        'opcoes', nullif(v_item -> 'opcoes', 'null'::jsonb),
        'observacoes', nullif(left(trim(coalesce(v_item ->> 'observacoes', '')), 500), '')
      )
    );
  end loop;

  -- Bloqueia produtos em ordem deterministica e valida estoque global/unidade.
  for v_rec in
    select distinct (x.item ->> 'produto_id')::uuid as produto_id
    from jsonb_array_elements(v_itens_base) as x(item)
    order by 1
  loop
    v_pid := v_rec.produto_id;
    select * into v_prod
    from public.produtos p
    where p.id = v_pid
      and p.organizacao_id = v_org_id
    for update;

    if not found then
      raise exception 'Produto nao encontrado nesta organizacao: %', v_pid;
    end if;

    if v_exigir_disponivel
       and (coalesce(v_prod.cardapio_ativo, true) = false
            or coalesce(v_prod.disponivel_venda, true) = false) then
      raise exception 'Produto indisponivel: %', v_prod.nome;
    end if;

    select sum((x.item ->> 'qtd')::int)::bigint into v_qtd_total
    from jsonb_array_elements(v_itens_base) as x(item)
    where (x.item ->> 'produto_id')::uuid = v_pid;

    if coalesce(v_prod.cardapio_controlar_estoque, true) then
      if coalesce(v_prod.estoque, 0) < v_qtd_total then
        raise exception 'Estoque insuficiente para %', v_prod.nome;
      end if;

      if v_unidade_id is not null then
        select eu.quantidade into v_unidade_qtd
        from public.estoque_unidade eu
        where eu.organizacao_id = v_org_id
          and eu.produto_id = v_pid
          and eu.unidade_id = v_unidade_id
        for update;

        if found and coalesce(v_unidade_qtd, 0) < v_qtd_total then
          raise exception 'Estoque insuficiente na unidade para %', v_prod.nome;
        end if;
      end if;
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(v_itens_base) loop
    v_pid := (v_item ->> 'produto_id')::uuid;
    v_qtd := (v_item ->> 'qtd')::int;

    select * into v_prod
    from public.produtos p
    where p.id = v_pid
      and p.organizacao_id = v_org_id;
    if not found then
      raise exception 'Produto nao encontrado nesta organizacao: %', v_pid;
    end if;

    v_preco_unit := public.app_calcular_preco_item(
      v_prod.preco,
      v_prod.cardapio_config,
      nullif(v_item -> 'opcoes', 'null'::jsonb)
    );
    v_subtotal_gross := round(v_preco_unit * v_qtd, 2);
    v_subtotal_total := round(v_subtotal_total + v_subtotal_gross, 2);
    v_controlar := coalesce(v_prod.cardapio_controlar_estoque, true);

    v_itens_calc := v_itens_calc || jsonb_build_array(
      jsonb_build_object(
        'produto_id', v_pid,
        'nome_produto', v_prod.nome,
        'qtd', v_qtd,
        'preco_original', v_preco_unit,
        'subtotal', v_subtotal_gross,
        'opcoes', v_item -> 'opcoes',
        'observacoes', v_item -> 'observacoes',
        'estoque_controlado', v_controlar
      )
    );
  end loop;

  v_desconto := round(coalesce(public.app_numero_seguro(p_payload ->> 'desconto', '0'), 0), 2);
  if v_desconto < 0 then
    raise exception 'Desconto invalido';
  end if;

  v_taxa_servico := round(coalesce(public.app_numero_seguro(p_payload ->> 'taxa_servico', '0'), 0), 2);
  if v_taxa_servico < 0 then
    raise exception 'Taxa de servico invalida';
  end if;

  if v_desconto > v_subtotal_total then
    raise exception 'Desconto maior que o subtotal';
  end if;

  v_total := round(v_subtotal_total - v_desconto + v_taxa_servico, 2);
  if v_total < 0 then
    raise exception 'Total invalido';
  end if;

  v_confirmar := case
    when p_payload ? 'confirmar_pagamento' then
      lower(coalesce(p_payload ->> 'confirmar_pagamento', 'false'))
        in ('true', 't', '1', 'yes', 'on')
    else false
  end;

  v_forma := left(trim(coalesce(
    p_payload ->> 'forma_pagamento',
    p_payload ->> 'tipo_pagamento',
    ''
  )), 30);
  if v_confirmar and v_forma = '' then
    raise exception 'Forma de pagamento obrigatoria';
  end if;
  if v_forma = '' then
    v_forma := 'pix';
  end if;

  v_parcelas := greatest(coalesce(
    public.app_inteiro_nao_negativo(coalesce(p_payload ->> 'parcelas', '1'), 1),
    1
  ), 1);
  if v_parcelas > 48 then
    raise exception 'Parcelas invalidas';
  end if;

  if p_payload ? 'pagamento_detalhes'
     and jsonb_typeof(p_payload -> 'pagamento_detalhes') = 'object' then
    v_pag_detalhes := p_payload -> 'pagamento_detalhes';
  end if;

  if p_payload ? 'valor_recebido'
     and nullif(trim(coalesce(p_payload ->> 'valor_recebido', '')), '') is not null then
    v_valor_recebido := round(
      coalesce(public.app_numero_seguro(p_payload ->> 'valor_recebido', '0'), 0),
      2
    );
    if v_valor_recebido < 0 then
      raise exception 'Valor recebido invalido';
    end if;
    if v_confirmar and v_valor_recebido < v_total then
      raise exception 'Valor recebido menor que o total';
    end if;
    v_pag_detalhes := v_pag_detalhes || jsonb_build_object(
      'valor_recebido', v_valor_recebido,
      'troco', round(greatest(v_valor_recebido - v_total, 0), 2)
    );
  end if;

  -- Distribui o desconto em centavos, fechando exatamente com o total.
  v_n_itens := jsonb_array_length(v_itens_calc);
  v_s_total_cents := round(v_subtotal_total * 100)::bigint;
  v_d_cents := round(v_desconto * 100)::bigint;
  v_total_cents := v_s_total_cents - v_d_cents;

  for v_idx in 0..v_n_itens - 1 loop
    v_item_atual := v_itens_calc -> v_idx;
    v_sub_cents := round(((v_item_atual ->> 'subtotal')::numeric) * 100)::bigint;

    if v_s_total_cents > 0 and v_d_cents > 0 then
      v_desc_base := (v_d_cents * v_sub_cents) / v_s_total_cents;
    else
      v_desc_base := 0;
    end if;

    v_subtotais_cents := array_append(v_subtotais_cents, v_sub_cents);
    v_desc_cents := array_append(v_desc_cents, v_desc_base);
    v_frac_cents := array_append(
      v_frac_cents,
      case
        when v_s_total_cents > 0 and v_d_cents > 0
          then (v_d_cents * v_sub_cents) % v_s_total_cents
        else 0
      end
    );
    v_desc_sum := v_desc_sum + v_desc_base;
  end loop;

  v_resto := v_d_cents - v_desc_sum;
  if v_resto > 0 then
    for v_rec in
      select t.ord::int as ord
      from unnest(v_frac_cents) with ordinality as t(frac, ord)
      where t.frac > 0
      order by t.frac desc, t.ord
    loop
      exit when v_resto <= 0;
      if v_desc_cents[v_rec.ord] < v_subtotais_cents[v_rec.ord] then
        v_desc_cents[v_rec.ord] := v_desc_cents[v_rec.ord] + 1;
        v_resto := v_resto - 1;
      end if;
    end loop;
  end if;

  if v_resto > 0 then
    raise exception 'Falha ao distribuir desconto';
  end if;

  for v_idx in 0..v_n_itens - 1 loop
    v_item_atual := v_itens_calc -> v_idx;
    v_qtd := (v_item_atual ->> 'qtd')::int;
    v_linha_final_cents := v_subtotais_cents[v_idx + 1] - v_desc_cents[v_idx + 1];
    v_linha_final := v_linha_final_cents::numeric / 100;
    v_preco_final := round(v_linha_final / v_qtd, 6);

    v_itens_finais := v_itens_finais || jsonb_build_array(
      jsonb_build_object(
        'produto_id', (v_item_atual ->> 'produto_id')::uuid,
        'nome_produto', v_item_atual ->> 'nome_produto',
        'qtd', v_qtd,
        'preco_unitario', v_preco_final,
        'preco_original', (v_item_atual ->> 'preco_original')::numeric,
        'desconto', (v_desc_cents[v_idx + 1]::numeric) / 100,
        'subtotal', v_linha_final,
        'opcoes', nullif(v_item_atual -> 'opcoes', 'null'::jsonb),
        'observacoes', nullif(v_item_atual ->> 'observacoes', ''),
        'estoque_controlado', coalesce((v_item_atual ->> 'estoque_controlado')::boolean, true)
      )
    );
  end loop;

  v_status := case when v_confirmar then 'concluida' else 'pendente_aprovacao' end;
  v_pag_status := case when v_confirmar then 'pago' else 'pendente' end;
  v_op_status := case
    when not v_confirmar then 'aguardando_confirmacao'
    when v_origem = 'pdv' or v_modalidade = 'pdv' then 'finalizado'
    else 'em_preparo'
  end;
  v_valor_parcela := case
    when v_parcelas > 1 then round(v_total / v_parcelas, 2)
    else v_total
  end;
  v_pag_confirmado_em := case when v_confirmar then now() else null end;
  v_pag_confirmado_por := case when v_confirmar then v_uid else null end;

  insert into public.vendas (
    organizacao_id, cliente, cliente_nome, telefone_contato, endereco_entrega,
    forma_entrega, observacoes, mesa_ref, comanda_ref, total, subtotal, desconto,
    taxa_servico, forma_pagamento, pagamento, tipo_pagamento, parcelas,
    valor_parcela, data_venda, status, origem, modalidade, unidade_id,
    pagamento_status, status_operacional, pagamento_detalhes,
    pagamento_confirmado_em, pagamento_confirmado_por, idempotency_key
  ) values (
    v_org_id, v_cliente, v_cliente, v_telefone, v_endereco,
    v_forma_entrega, v_observacoes, v_mesa_ref, v_comanda_ref, v_total,
    v_subtotal_total, v_desconto, v_taxa_servico, v_forma, v_forma, v_forma,
    v_parcelas, v_valor_parcela, now(), v_status, v_origem, v_modalidade,
    v_unidade_id, v_pag_status, v_op_status, coalesce(v_pag_detalhes, '{}'::jsonb),
    v_pag_confirmado_em, v_pag_confirmado_por, v_idem
  ) returning id into v_venda_id;

  insert into public.venda_itens (
    venda_id, produto_id, nome_produto, qtd, quantidade, preco_unitario,
    preco_original, desconto, subtotal, opcoes, observacoes, organizacao_id,
    estoque_controlado
  )
  select
    v_venda_id,
    (x.item ->> 'produto_id')::uuid,
    x.item ->> 'nome_produto',
    (x.item ->> 'qtd')::int,
    (x.item ->> 'qtd')::int,
    (x.item ->> 'preco_unitario')::numeric,
    (x.item ->> 'preco_original')::numeric,
    (x.item ->> 'desconto')::numeric,
    (x.item ->> 'subtotal')::numeric,
    nullif(x.item -> 'opcoes', 'null'::jsonb),
    nullif(x.item ->> 'observacoes', ''),
    v_org_id,
    (x.item ->> 'estoque_controlado')::boolean
  from jsonb_array_elements(v_itens_finais) as x(item);

  perform public.app_registrar_evento_venda(
    v_org_id,
    v_venda_id,
    'pedido_criado',
    case when v_confirmar then 'Pedido criado e pago' else 'Pedido criado' end,
    jsonb_build_object(
      'origem', v_origem,
      'modalidade', v_modalidade,
      'status', v_status,
      'total', v_total,
      'idempotency_key', v_idem
    )
  );

  if v_confirmar then
    perform public.app_registrar_evento_venda(
      v_org_id,
      v_venda_id,
      'pagamento_confirmado',
      'Pagamento confirmado',
      jsonb_build_object(
        'forma_pagamento', v_forma,
        'valor', v_total,
        'detalhes', v_pag_detalhes
      )
    );
    perform public.app_baixar_estoque_venda(v_venda_id, v_org_id, v_unidade_id);
  end if;

  return public.app_venda_json(v_venda_id, false);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. RPCs autenticadas
-- ---------------------------------------------------------------------------

create or replace function public.criar_pedido_unificado(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfis%rowtype;
  v_org uuid;
  v_solicitada uuid;
  v_payload jsonb;
  v_uuid_re constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;

  select * into v_perfil
  from public.perfis p
  where p.id = auth.uid();
  if not found then
    raise exception 'Usuario sem perfil';
  end if;

  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Dados do pedido invalidos';
  end if;

  if nullif(trim(coalesce(p_payload ->> 'organizacao_id', '')), '') is not null then
    if (p_payload ->> 'organizacao_id') !~ v_uuid_re then
      raise exception 'Organizacao invalida';
    end if;
    v_solicitada := (p_payload ->> 'organizacao_id')::uuid;
  end if;

  if v_solicitada is not null and public.app_can_access_org(v_solicitada) then
    v_org := v_solicitada;
  elsif v_perfil.organizacao_id is not null then
    v_org := v_perfil.organizacao_id;
  else
    raise exception 'Usuario sem organizacao';
  end if;

  v_payload := jsonb_set(
    p_payload,
    '{organizacao_id}',
    to_jsonb(v_org),
    true
  );

  return public.app_criar_venda_unificada(v_payload);
end;
$$;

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

  if v_venda.status <> 'concluida' or v_venda.pagamento_status <> 'pago' then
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

create or replace function public.pedido_cancelar(
  p_venda_id uuid,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_motivo text;
  v_restaurou boolean;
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

  if v_venda.status in ('cancelada', 'cancelado') then
    return public.app_venda_json(p_venda_id, true);
  end if;

  v_motivo := nullif(left(trim(coalesce(p_motivo, '')), 300), '');
  v_restaurou := public.app_restaurar_estoque_venda(
    v_venda.id,
    v_venda.organizacao_id,
    v_motivo
  );

  update public.vendas
  set status = 'cancelada',
      status_operacional = 'cancelado',
      pagamento_status = 'estornado',
      cancelado_em = now(),
      cancelado_por = auth.uid(),
      cancelamento_motivo = v_motivo
  where id = v_venda.id;

  perform public.app_registrar_evento_venda(
    v_venda.organizacao_id,
    v_venda.id,
    'pedido_cancelado',
    coalesce('Pedido cancelado: ' || v_motivo, 'Pedido cancelado'),
    jsonb_build_object(
      'status_anterior', v_venda.status,
      'status_operacional_anterior', v_venda.status_operacional,
      'motivo', v_motivo,
      'estoque_restaurado', v_restaurou
    )
  );

  return public.app_venda_json(v_venda.id, false);
end;
$$;

create or replace function public.aceitar_pedido_online(p_venda_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'Autenticacao obrigatoria';
  end if;

  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id;

  if not found then
    raise exception 'Pedido nao encontrado';
  end if;

  if not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  if v_venda.origem is distinct from 'online' then
    raise exception 'Venda nao e um pedido online';
  end if;

  if v_venda.status in ('cancelada', 'cancelado') then
    raise exception 'Pedido cancelado';
  end if;

  if v_venda.status = 'concluida' then
    return public.app_venda_json(p_venda_id, true);
  end if;

  if v_venda.status is distinct from 'pendente_aprovacao' then
    raise exception 'Pedido ja processado ou invalido';
  end if;

  return public.pedido_confirmar_pagamento(
    p_venda_id,
    coalesce(nullif(trim(coalesce(v_venda.forma_pagamento, '')), ''), 'pix'),
    coalesce(v_venda.total, 0),
    jsonb_build_object('canal', 'pdv')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Catalogo publico
-- ---------------------------------------------------------------------------

create or replace function public.app_criar_pedido_catalogo_interno(
  p_organizacao_id uuid,
  p_cliente text,
  p_telefone text,
  p_endereco text,
  p_forma_entrega text,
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
  v_cliente text;
  v_telefone text;
  v_endereco text;
  v_observacoes text;
  v_forma_entrega text;
  v_idem text;
  v_payload jsonb;
begin
  if p_organizacao_id is null then
    raise exception 'Catalogo nao encontrado ou desativado';
  end if;

  select o.id into v_org
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;

  if not found then
    raise exception 'Catalogo nao encontrado ou desativado';
  end if;

  v_cliente := left(trim(coalesce(p_cliente, '')), 120);
  v_telefone := left(trim(coalesce(p_telefone, '')), 30);
  if v_cliente = '' or v_telefone = '' then
    raise exception 'Preencha nome e telefone';
  end if;

  v_forma_entrega := case
    when lower(trim(coalesce(p_forma_entrega, ''))) in ('entrega', 'delivery')
      then 'entrega'
    else 'retirada'
  end;

  v_endereco := case
    when v_forma_entrega = 'entrega'
      then nullif(left(trim(coalesce(p_endereco, '')), 300), '')
    else null
  end;

  if v_forma_entrega = 'entrega' and v_endereco is null then
    raise exception 'Informe o endereco de entrega';
  end if;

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
    'modalidade', case
      when v_forma_entrega = 'entrega' then 'delivery'
      else 'retirada'
    end,
    'forma_entrega', v_forma_entrega,
    'cliente', v_cliente,
    'telefone', v_telefone,
    'endereco', v_endereco,
    'observacoes', v_observacoes,
    'itens', p_itens,
    'forma_pagamento', 'pix',
    'confirmar_pagamento', false,
    'exigir_disponivel', true
  );

  if v_idem is not null then
    v_payload := v_payload || jsonb_build_object('idempotency_key', v_idem);
  end if;

  return public.app_criar_venda_unificada(v_payload);
end;
$$;

create or replace function public.criar_pedido_catalogo(
  p_organizacao_id uuid,
  p_cliente text,
  p_telefone text,
  p_endereco text,
  p_forma_entrega text,
  p_observacoes text,
  p_itens jsonb
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.app_criar_pedido_catalogo_interno(
    p_organizacao_id, p_cliente, p_telefone, p_endereco,
    p_forma_entrega, p_observacoes, p_itens, null::text
  );
$$;

create or replace function public.criar_pedido_catalogo_v2(
  p_organizacao_id uuid,
  p_cliente text,
  p_telefone text,
  p_endereco text,
  p_forma_entrega text,
  p_observacoes text,
  p_itens jsonb,
  p_idempotency_key text
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.app_criar_pedido_catalogo_interno(
    p_organizacao_id, p_cliente, p_telefone, p_endereco,
    p_forma_entrega, p_observacoes, p_itens, p_idempotency_key
  );
$$;

-- ---------------------------------------------------------------------------
-- 10. PDV (compatibilidade com as assinaturas existentes)
-- ---------------------------------------------------------------------------

create or replace function public.finalizar_venda_pdv_v2(
  p_itens jsonb,
  p_forma text,
  p_parcelas integer default 1,
  p_cliente text default 'Consumidor Final',
  p_desconto numeric default 0
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_cliente text;
  v_payload jsonb;
  v_json jsonb;
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;

  select p.organizacao_id into v_org
  from public.perfis p
  where p.id = auth.uid();

  if v_org is null then
    raise exception 'Usuario sem perfil ou organizacao';
  end if;

  v_cliente := coalesce(
    nullif(left(trim(coalesce(p_cliente, '')), 120), ''),
    'Consumidor Final'
  );

  v_payload := jsonb_build_object(
    'organizacao_id', v_org,
    'origem', 'pdv',
    'modalidade', 'pdv',
    'forma_entrega', 'retirada',
    'cliente', v_cliente,
    'itens', p_itens,
    'desconto', coalesce(p_desconto, 0),
    'taxa_servico', 0,
    'forma_pagamento', p_forma,
    'parcelas', greatest(coalesce(p_parcelas, 1), 1),
    'confirmar_pagamento', true,
    'exigir_disponivel', false,
    'idempotency_key', 'pdv-legado:' || gen_random_uuid()::text
  );

  v_json := public.app_criar_venda_unificada(v_payload);
  return (v_json ->> 'venda_id')::uuid;
end;
$$;

-- ---------------------------------------------------------------------------
-- 11. Permissoes de execucao
-- ---------------------------------------------------------------------------

revoke all on function public.app_venda_json(uuid, boolean) from public, anon, authenticated;
revoke all on function public.app_registrar_evento_venda(uuid, uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.app_baixar_estoque_venda(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.app_restaurar_estoque_venda(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.app_criar_venda_unificada(jsonb) from public, anon, authenticated;
revoke all on function public.app_criar_pedido_catalogo_interno(uuid, text, text, text, text, text, jsonb, text) from public, anon, authenticated;

revoke all on function public.criar_pedido_unificado(jsonb) from public, anon;
revoke all on function public.pedido_confirmar_pagamento(uuid, text, numeric, jsonb) from public, anon;
revoke all on function public.pedido_atualizar_status(uuid, text, text) from public, anon;
revoke all on function public.pedido_cancelar(uuid, text) from public, anon;
revoke all on function public.aceitar_pedido_online(uuid) from public, anon;
revoke all on function public.finalizar_venda_pdv_v2(jsonb, text, integer, text, numeric) from public, anon;
revoke all on function public.finalizar_venda_pdv(jsonb, text, integer, text) from public, anon;

grant execute on function public.criar_pedido_unificado(jsonb) to authenticated, service_role;
grant execute on function public.pedido_confirmar_pagamento(uuid, text, numeric, jsonb) to authenticated, service_role;
grant execute on function public.pedido_atualizar_status(uuid, text, text) to authenticated, service_role;
grant execute on function public.pedido_cancelar(uuid, text) to authenticated, service_role;
grant execute on function public.aceitar_pedido_online(uuid) to authenticated, service_role;
grant execute on function public.finalizar_venda_pdv_v2(jsonb, text, integer, text, numeric) to authenticated, service_role;
grant execute on function public.finalizar_venda_pdv(jsonb, text, integer, text) to authenticated, service_role;

revoke all on function public.criar_pedido_catalogo(uuid, text, text, text, text, text, jsonb) from public;
revoke all on function public.criar_pedido_catalogo_v2(uuid, text, text, text, text, text, jsonb, text) from public;

grant execute on function public.criar_pedido_catalogo(uuid, text, text, text, text, text, jsonb) to anon, authenticated, service_role;
grant execute on function public.criar_pedido_catalogo_v2(uuid, text, text, text, text, text, jsonb, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

commit;
