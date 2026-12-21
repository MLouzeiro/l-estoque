-- 026 - Food service: modalidades de atendimento, senha de chamada, contas
-- (mesa/comanda) e cozinha. Depende da 022 (pedidos unificados), 023/024
-- (mesas) e 025 (pagamento de mesa no fim).
--
-- Mapa UI -> vendas.modalidade:
--   Venda direta -> 'pdv'            (paga e finaliza, nao vai para a cozinha)
--   Balcao       -> 'consumo_local'  (paga na hora, cozinha, senha)
--   Para viagem  -> 'retirada'       (paga na hora, cozinha, senha)
--   Mesa         -> 'mesa'           (mesa_ref, paga no fim)
--   Comanda      -> 'comanda'        (comanda_ref, paga no fim)
--   Delivery     -> 'delivery'
--
-- Idempotente: pode ser executada mais de uma vez.

begin;

-- ---------------------------------------------------------------------------
-- 1. organizacoes.food_config (so admin da organizacao altera)
-- ---------------------------------------------------------------------------

alter table public.organizacoes
  add column if not exists food_config jsonb not null default '{}'::jsonb;

-- Valida e normaliza food_config: so chaves conhecidas, tipos corretos.
create or replace function public.app_validar_food_config()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cfg jsonb := coalesce(new.food_config, '{}'::jsonb);
  v_out jsonb := '{}'::jsonb;
  v_chave text;
  v_mod jsonb;
  v_lista jsonb := '[]'::jsonb;
  v_valor text;
begin
  if tg_op = 'UPDATE'
     and new.food_config is not distinct from old.food_config then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and auth.role() <> 'service_role'
     and not public.app_is_org_admin(new.id) then
    raise exception 'Somente administradores podem alterar a configuracao de atendimento';
  end if;

  if jsonb_typeof(v_cfg) <> 'object' then
    raise exception 'Configuracao de atendimento invalida';
  end if;
  if octet_length(v_cfg::text) > 4096 then
    raise exception 'Configuracao de atendimento muito grande';
  end if;

  if v_cfg ? 'modalidades' then
    v_mod := v_cfg -> 'modalidades';
    if jsonb_typeof(v_mod) <> 'array' or jsonb_array_length(v_mod) > 10 then
      raise exception 'Modalidades invalidas';
    end if;
    for v_valor in select jsonb_array_elements_text(v_mod) loop
      if v_valor not in ('pdv', 'consumo_local', 'retirada', 'mesa', 'comanda', 'delivery') then
        raise exception 'Modalidade invalida: %', left(v_valor, 30);
      end if;
      if not (v_lista ? v_valor) then
        v_lista := v_lista || to_jsonb(v_valor);
      end if;
    end loop;
    v_out := v_out || jsonb_build_object('modalidades', v_lista);
  end if;

  foreach v_chave in array array[
    'cozinha_tela', 'cozinha_painel', 'cozinha_impressao',
    'impressao_automatica', 'senha_chamada'
  ] loop
    if v_cfg ? v_chave then
      if jsonb_typeof(v_cfg -> v_chave) <> 'boolean' then
        raise exception 'Valor invalido para %', v_chave;
      end if;
      v_out := v_out || jsonb_build_object(v_chave, v_cfg -> v_chave);
    end if;
  end loop;

  new.food_config := v_out;
  return new;
end;
$$;

revoke all on function public.app_validar_food_config() from public;

drop trigger if exists trg_organizacoes_food_config on public.organizacoes;
create trigger trg_organizacoes_food_config
before insert or update of food_config on public.organizacoes
for each row execute function public.app_validar_food_config();

-- ---------------------------------------------------------------------------
-- 2. Senha de chamada diaria (balcao / para viagem)
-- ---------------------------------------------------------------------------

alter table public.vendas
  add column if not exists senha_chamada integer;

create table if not exists public.senhas_chamada (
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  dia date not null,
  ultimo integer not null default 0 check (ultimo >= 0),
  primary key (organizacao_id, dia)
);

alter table public.senhas_chamada enable row level security;

revoke all on public.senhas_chamada from public, anon, authenticated;
grant select on public.senhas_chamada to authenticated;
grant all on public.senhas_chamada to service_role;

drop policy if exists senhas_chamada_select on public.senhas_chamada;
create policy senhas_chamada_select on public.senhas_chamada
for select to authenticated
using (public.app_can_access_org(organizacao_id));

create or replace function public.app_atribuir_senha_chamada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ativa boolean;
  v_dia date;
  v_senha integer;
begin
  if tg_op = 'UPDATE' then
    -- Numero da senha nao pode ser alterado pelo cliente.
    if auth.role() <> 'service_role' then
      new.senha_chamada := old.senha_chamada;
    end if;
    return new;
  end if;

  new.senha_chamada := null;

  if new.organizacao_id is null
     or coalesce(new.modalidade, '') not in ('consumo_local', 'retirada') then
    return new;
  end if;

  select lower(coalesce(o.food_config ->> 'senha_chamada', 'true')) <> 'false'
    into v_ativa
  from public.organizacoes o
  where o.id = new.organizacao_id;

  if not coalesce(v_ativa, false) then
    return new;
  end if;

  v_dia := (now() at time zone 'America/Sao_Paulo')::date;

  insert into public.senhas_chamada as s (organizacao_id, dia, ultimo)
  values (new.organizacao_id, v_dia, 1)
  on conflict (organizacao_id, dia)
  do update set ultimo = s.ultimo + 1
  returning s.ultimo into v_senha;

  new.senha_chamada := v_senha;
  return new;
end;
$$;

revoke all on function public.app_atribuir_senha_chamada() from public;

drop trigger if exists trg_vendas_senha_chamada on public.vendas;
create trigger trg_vendas_senha_chamada
before insert or update of senha_chamada on public.vendas
for each row execute function public.app_atribuir_senha_chamada();

create index if not exists idx_vendas_org_contas_abertas
  on public.vendas (organizacao_id, mesa_ref, comanda_ref)
  where pagamento_status <> 'pago'
    and (mesa_ref is not null or comanda_ref is not null);

-- ---------------------------------------------------------------------------
-- 3. JSON de retorno da venda passa a expor senha e referencias da conta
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
    'senha_chamada', v.senha_chamada,
    'mesa_ref', v.mesa_ref,
    'comanda_ref', v.comanda_ref,
    'existente', coalesce(p_existente, false)
  )
  from public.vendas v
  where v.id = p_venda_id;
$$;

revoke all on function public.app_venda_json(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Nucleo de criacao (versao da 022 com regra de status por modalidade)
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
  v_food_modalidades jsonb;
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
  v_comanda_ref := nullif(trim(coalesce(p_payload ->> 'comanda_ref', '')), '');
  if v_comanda_ref is not null and char_length(v_comanda_ref) > 20 then
    raise exception 'Numero da comanda invalido (ate 20 caracteres)';
  end if;
  if v_modalidade = 'comanda' and v_comanda_ref is null then
    raise exception 'Informe o numero da comanda';
  end if;
  if v_modalidade = 'mesa' and v_mesa_ref is null then
    raise exception 'Informe a mesa';
  end if;

  -- Modalidades ligadas por empresa (food_config.modalidades). So vale para
  -- vendas lancadas pela equipe (origem pdv); 'pdv' (venda direta) sempre ok.
  if v_origem = 'pdv' and v_modalidade <> 'pdv' then
    select o.food_config -> 'modalidades' into v_food_modalidades
    from public.organizacoes o
    where o.id = v_org_id;
    if v_food_modalidades is not null
       and jsonb_typeof(v_food_modalidades) = 'array'
       and not (v_food_modalidades ? v_modalidade) then
      raise exception 'Modalidade de atendimento desativada para esta empresa';
    end if;
  end if;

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
  -- 026: 'finalizado' imediato so para venda direta (modalidade pdv).
  -- Balcao/viagem pagos vao para a cozinha; mesa/comanda lancadas pela equipe
  -- vao direto para preparo (pagam no fim). Online nao pago aguarda aceite.
  v_op_status := case
    when v_modalidade = 'pdv' and v_confirmar then 'finalizado'
    when v_origem = 'pdv' and v_modalidade in ('mesa', 'comanda') then 'em_preparo'
    when not v_confirmar then 'aguardando_confirmacao'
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

revoke all on function public.app_criar_venda_unificada(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Pagamento e status (versao do fim da 025 estendida para comanda)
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
        when modalidade = 'pdv' then 'finalizado'
        -- receber pagamento nunca faz o pedido voltar na fila
        when status_operacional in ('em_preparo', 'pronto', 'em_entrega', 'entregue', 'finalizado')
          then status_operacional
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
  v_conta boolean;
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

  -- Conta (mesa/comanda): cliente paga no fim. Pode aceitar/preparar/ficar
  -- pronto sem pagamento; finalizar continua exigindo pagamento confirmado.
  v_conta := v_venda.mesa_ref is not null
    or v_venda.comanda_ref is not null
    or coalesce(v_venda.modalidade, '') in ('mesa', 'comanda');
  if (v_venda.status <> 'concluida' or v_venda.pagamento_status <> 'pago')
     and not (v_conta and lower(trim(coalesce(p_status_operacional, ''))) in ('em_preparo', 'pronto')) then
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

-- ---------------------------------------------------------------------------
-- 6. Contas abertas (mesa / comanda)
-- Regra do tipo: mesa_ref preenchido -> 'mesa'; senao comanda_ref -> 'comanda'.
-- ---------------------------------------------------------------------------

create or replace function public.listar_contas_abertas(p_organizacao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_resultado jsonb;
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;
  if p_organizacao_id is null or not public.app_can_access_org(p_organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'tipo', c.tipo,
             'ref', c.ref,
             'pedidos', c.pedidos,
             'total', c.total,
             'aberta_desde', c.aberta_desde,
             'venda_ids', to_jsonb(c.venda_ids)
           )
           order by c.aberta_desde
         ), '[]'::jsonb)
    into v_resultado
  from (
    select x.tipo,
           x.ref,
           count(*)::int as pedidos,
           round(sum(coalesce(x.total, 0)), 2) as total,
           min(x.created_at) as aberta_desde,
           array_agg(x.id order by x.created_at) as venda_ids
      from (
        select v.id, v.total, v.created_at,
               case when v.mesa_ref is not null then 'mesa' else 'comanda' end as tipo,
               coalesce(v.mesa_ref, v.comanda_ref) as ref
          from public.vendas v
         where v.organizacao_id = p_organizacao_id
           and (v.mesa_ref is not null or v.comanda_ref is not null)
           and coalesce(v.status, '') not in ('cancelada', 'cancelado', 'concluida')
           and coalesce(v.status_operacional, '') <> 'cancelado'
           and coalesce(v.pagamento_status, '') not in ('pago', 'estornado')
      ) x
     group by x.tipo, x.ref
     limit 500
  ) c;

  return v_resultado;
end;
$$;

revoke all on function public.listar_contas_abertas(uuid) from public, anon;
grant execute on function public.listar_contas_abertas(uuid) to authenticated;

create or replace function public.fechar_conta(
  p_organizacao_id uuid,
  p_tipo text,
  p_ref text,
  p_forma_pagamento text,
  p_valor_recebido numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo text := lower(trim(coalesce(p_tipo, '')));
  v_ref text := nullif(trim(coalesce(p_ref, '')), '');
  v_forma text := left(nullif(trim(coalesce(p_forma_pagamento, '')), ''), 30);
  v_ids uuid[];
  v_id uuid;
  v_total numeric := 0;
  v_troco numeric := 0;
  v_detalhes jsonb;
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;
  if p_organizacao_id is null or not public.app_can_access_org(p_organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;
  if v_tipo not in ('mesa', 'comanda') then
    raise exception 'Tipo de conta invalido';
  end if;
  if v_ref is null or char_length(v_ref) > 80 then
    raise exception 'Conta invalida';
  end if;
  if v_forma is null then
    raise exception 'Forma de pagamento obrigatoria';
  end if;
  if p_valor_recebido is not null and p_valor_recebido < 0 then
    raise exception 'Valor recebido invalido';
  end if;

  -- Trava as vendas da conta em ordem fixa (evita fechamento duplo).
  select array_agg(t.id order by t.id), round(coalesce(sum(t.total), 0), 2)
    into v_ids, v_total
  from (
    select v.id, coalesce(v.total, 0) as total
      from public.vendas v
     where v.organizacao_id = p_organizacao_id
       and (
         (v_tipo = 'mesa' and v.mesa_ref = v_ref)
         or (v_tipo = 'comanda' and v.mesa_ref is null and v.comanda_ref = v_ref)
       )
       and coalesce(v.status, '') not in ('cancelada', 'cancelado', 'concluida')
       and coalesce(v.status_operacional, '') <> 'cancelado'
       and coalesce(v.pagamento_status, '') not in ('pago', 'estornado')
     order by v.id
     for update
  ) t;

  if v_ids is null or array_length(v_ids, 1) is null then
    raise exception 'Nenhum pedido aberto nesta conta';
  end if;

  if p_valor_recebido is not null then
    if round(p_valor_recebido, 2) < v_total then
      raise exception 'Valor recebido menor que o total da conta';
    end if;
    v_troco := round(p_valor_recebido - v_total, 2);
  end if;

  v_detalhes := jsonb_build_object(
    'fechamento_conta', jsonb_build_object(
      'tipo', v_tipo,
      'ref', v_ref,
      'total_conta', v_total,
      'valor_recebido', case when p_valor_recebido is null then null else round(p_valor_recebido, 2) end,
      'troco', v_troco,
      'pedidos', array_length(v_ids, 1)
    )
  );

  foreach v_id in array v_ids loop
    perform public.pedido_confirmar_pagamento(v_id, v_forma, null, v_detalhes);
  end loop;

  -- Pedidos que ja estavam prontos sao entregues ao fechar a conta.
  for v_id in
    select v.id
      from public.vendas v
     where v.id = any(v_ids)
       and v.status_operacional = 'pronto'
       and coalesce(v.forma_entrega, '') <> 'entrega'
     order by v.id
  loop
    perform public.pedido_atualizar_status(v_id, 'finalizado', 'Conta fechada');
  end loop;

  return jsonb_build_object(
    'vendas_pagas', array_length(v_ids, 1),
    'total', v_total,
    'troco', v_troco
  );
end;
$$;

revoke all on function public.fechar_conta(uuid, text, text, text, numeric) from public, anon;
grant execute on function public.fechar_conta(uuid, text, text, text, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Realtime de vendas (cozinha / painel de senhas)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'vendas'
     ) then
    execute 'alter publication supabase_realtime add table public.vendas';
  end if;
end;
$$;

notify pgrst, 'reload schema';

commit;
