-- Fase 1 - catalogo publico seguro.
-- O anonimo nao acessa tabelas internas: apenas le o catalogo e cria pedidos
-- por RPCs com validacao e calculo de preco no servidor.

begin;

-- ---------------------------------------------------------------------------
-- 1. Calculo de preco/opcoes no servidor (espelha src/utils/cardapioConfig.js)
-- ---------------------------------------------------------------------------
create or replace function public.app_opcao_selecionada(
  p_opcoes jsonb,
  p_grupo_id text,
  p_opcao_id text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_opcoes is null or jsonb_typeof(p_opcoes) = 'null' then false
    when jsonb_typeof(p_opcoes) = 'object'
         and jsonb_typeof(p_opcoes -> p_grupo_id) = 'array' then
      exists (
        select 1
        from jsonb_array_elements_text(p_opcoes -> p_grupo_id) as x(valor)
        where x.valor = p_opcao_id
      )
    when jsonb_typeof(p_opcoes) = 'array' then
      exists (
        select 1
        from jsonb_array_elements(p_opcoes) as g(item)
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(g.item -> 'opcoes') = 'array'
               then g.item -> 'opcoes' else '[]'::jsonb end
        ) as o(item)
        where coalesce(g.item ->> 'grupo_id', g.item ->> 'grupoId', g.item ->> 'id') = p_grupo_id
          and coalesce(o.item ->> 'id', o.item ->> 'opcao_id') = p_opcao_id
      )
    when jsonb_typeof(p_opcoes) = 'object'
         and jsonb_typeof(p_opcoes -> 'grupos') = 'array' then
      exists (
        select 1
        from jsonb_array_elements(p_opcoes -> 'grupos') as g(item)
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(g.item -> 'opcoes') = 'array'
               then g.item -> 'opcoes' else '[]'::jsonb end
        ) as o(item)
        where coalesce(g.item ->> 'grupo_id', g.item ->> 'grupoId', g.item ->> 'id') = p_grupo_id
          and coalesce(o.item ->> 'id', o.item ->> 'opcao_id') = p_opcao_id
      )
    else false
  end;
$$;

create or replace function public.app_numero_seguro(
  p_valor text,
  p_padrao numeric
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_texto text;
  v_numero numeric;
begin
  v_texto := nullif(trim(coalesce(p_valor, '')), '');
  if v_texto is null then
    return p_padrao;
  end if;
  if v_texto !~ '^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$' then
    return p_padrao;
  end if;
  begin
    v_numero := v_texto::numeric;
  exception when others then
    return p_padrao;
  end;
  return v_numero;
end;
$$;

create or replace function public.app_inteiro_nao_negativo(
  p_valor text,
  p_padrao integer
)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_numero numeric;
begin
  v_numero := public.app_numero_seguro(p_valor, p_padrao::numeric);
  if v_numero <= 0 then
    return 0;
  end if;
  if v_numero >= 2147483647 then
    return 2147483647;
  end if;
  return floor(v_numero)::int;
end;
$$;

create or replace function public.app_calcular_preco_item(
  p_preco numeric,
  p_config jsonb,
  p_opcoes jsonb
)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_total numeric := round(greatest(coalesce(p_preco, 0), 0), 2);
  v_config jsonb;
  v_grupos jsonb;
  v_g jsonb;
  v_o jsonb;
  v_grupo_id text;
  v_opcao_id text;
  v_tipo text;
  v_min int;
  v_max int;
  v_gi int := 0;
  v_oi int;
  v_ativos int;
  v_selecionados int;
  v_opcoes_json jsonb;
  v_soma numeric;
  v_maior numeric;
  v_preco_opcao numeric;
  v_opcao_ativa boolean;
begin
  if p_config is null then
    return v_total;
  end if;

  v_config := p_config;
  if jsonb_typeof(v_config) = 'string' then
    begin
      v_config := (v_config #>> '{}')::jsonb;
    exception when others then
      return v_total;
    end;
  end if;

  if jsonb_typeof(v_config) = 'array' then
    v_grupos := v_config;
  elsif jsonb_typeof(v_config) = 'object' then
    v_grupos := v_config -> 'grupos';
  else
    return v_total;
  end if;

  if v_grupos is null or jsonb_typeof(v_grupos) <> 'array' then
    return v_total;
  end if;

  for v_g in select value from jsonb_array_elements(v_grupos) loop
    v_gi := v_gi + 1;
    v_grupo_id := coalesce(nullif(trim(v_g ->> 'id'), ''), 'grupo-' || v_gi);

    if lower(coalesce(v_g ->> 'ativo', 'true')) = 'false' then
      continue;
    end if;

    v_opcoes_json := case when jsonb_typeof(v_g -> 'opcoes') = 'array'
                          then v_g -> 'opcoes' else '[]'::jsonb end;
    v_tipo := case when v_g ->> 'tipo' = 'multiplo' then 'multiplo' else 'unico' end;

    v_min := public.app_inteiro_nao_negativo(
      v_g ->> 'min',
      case when v_tipo = 'multiplo' then 0 else 1 end
    );
    v_max := public.app_inteiro_nao_negativo(
      v_g ->> 'max',
      case when v_tipo = 'multiplo'
           then greatest(1, jsonb_array_length(v_opcoes_json))
           else 1 end
    );

    if v_tipo = 'unico' then
      v_max := 1;
    elsif v_max < 1 then
      v_max := 1;
    end if;
    if v_max < v_min then
      v_max := v_min;
    end if;
    v_min := least(v_min, v_max);

    v_ativos := 0;
    v_selecionados := 0;
    v_soma := 0;
    v_maior := 0;
    v_oi := 0;

    for v_o in select value from jsonb_array_elements(v_opcoes_json) loop
      v_oi := v_oi + 1;
      v_opcao_ativa := lower(coalesce(v_o ->> 'ativo', 'true')) <> 'false';
      if not v_opcao_ativa then
        continue;
      end if;

      v_ativos := v_ativos + 1;
      v_opcao_id := coalesce(nullif(trim(v_o ->> 'id'), ''), 'opcao-' || v_oi);

      if public.app_opcao_selecionada(p_opcoes, v_grupo_id, v_opcao_id) then
        v_selecionados := v_selecionados + 1;
        v_preco_opcao := round(
          greatest(public.app_numero_seguro(v_o ->> 'preco', 0), 0),
          2
        );
        v_soma := v_soma + v_preco_opcao;
        v_maior := greatest(v_maior, v_preco_opcao);
      end if;
    end loop;

    if v_ativos = 0 then
      continue;
    end if;

    if v_selecionados < v_min or v_selecionados > v_max then
      raise exception 'Selecao invalida no grupo "%": escolha entre % e % opcoes',
        coalesce(nullif(trim(v_g ->> 'nome'), ''), v_grupo_id), v_min, v_max;
    end if;

    if v_selecionados > 0 then
      if coalesce(v_g ->> 'regra_preco', 'somar') = 'maior' then
        v_total := v_total + v_maior;
      else
        v_total := v_total + v_soma;
      end if;
    end if;
  end loop;

  return round(v_total, 2);
end;
$$;

revoke all on function public.app_numero_seguro(text, numeric) from public, anon, authenticated;
revoke all on function public.app_inteiro_nao_negativo(text, integer) from public, anon, authenticated;
revoke all on function public.app_opcao_selecionada(jsonb, text, text) from public, anon, authenticated;
revoke all on function public.app_calcular_preco_item(numeric, jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Leitura publica do catalogo
-- ---------------------------------------------------------------------------
create or replace function public.obter_catalogo_publico(p_identificador text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes%rowtype;
  v_produtos jsonb;
begin
  if nullif(trim(coalesce(p_identificador, '')), '') is null then
    raise exception 'Catalogo nao informado';
  end if;

  select * into v_org
  from public.organizacoes o
  where (o.id::text = trim(p_identificador) or o.cnpj = trim(p_identificador))
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true
  limit 1;

  if not found then
    raise exception 'Catalogo nao encontrado ou desativado';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'nome', p.nome,
        'descricao', p.descricao,
        'preco', p.preco,
        'estoque', p.estoque,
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

-- ---------------------------------------------------------------------------
-- 3. Criacao de pedido pelo catalogo publico
-- ---------------------------------------------------------------------------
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
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizacoes%rowtype;
  v_prod public.produtos%rowtype;
  v_item jsonb;
  v_itens_norm jsonb := '[]'::jsonb;
  v_estoque_usado jsonb := '{}'::jsonb;
  v_cliente text;
  v_telefone text;
  v_endereco text;
  v_forma_entrega text;
  v_observacoes text;
  v_produto_id uuid;
  v_qtd int;
  v_qtd_num numeric;
  v_qtd_acumulada int;
  v_preco_unit numeric;
  v_subtotal numeric;
  v_total numeric := 0;
  v_venda_id uuid;
begin
  v_cliente := left(trim(coalesce(p_cliente, '')), 120);
  v_telefone := left(trim(coalesce(p_telefone, '')), 30);
  if v_cliente = '' or v_telefone = '' then
    raise exception 'Preencha nome e telefone';
  end if;

  v_forma_entrega := case when p_forma_entrega = 'entrega' then 'entrega' else 'retirada' end;
  v_endereco := case when v_forma_entrega = 'entrega'
                     then left(trim(coalesce(p_endereco, '')), 300) else null end;
  v_observacoes := nullif(left(trim(coalesce(p_observacoes, '')), 500), '');

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;
  if jsonb_array_length(p_itens) > 100 then
    raise exception 'Carrinho muito grande';
  end if;

  select * into v_org
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;

  if not found then
    raise exception 'Catalogo nao encontrado ou desativado';
  end if;

  for v_item in select value from jsonb_array_elements(p_itens) loop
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
    v_qtd := v_qtd_num::int;

    v_produto_id := (v_item ->> 'produto_id')::uuid;

    select * into v_prod
    from public.produtos p
    where p.id = v_produto_id
      and p.organizacao_id = v_org.id
      and coalesce(p.cardapio_ativo, true) = true
      and coalesce(p.disponivel_venda, true) = true;

    if not found then
      raise exception 'Produto indisponivel: %', coalesce(v_item ->> 'produto_id', '?');
    end if;

    if coalesce(v_prod.cardapio_controlar_estoque, true) then
      v_qtd_acumulada := coalesce((v_estoque_usado ->> v_prod.id::text)::int, 0) + v_qtd;
      if coalesce(v_prod.estoque, 0) < v_qtd_acumulada then
        raise exception 'Estoque insuficiente para %', v_prod.nome;
      end if;
      v_estoque_usado := jsonb_set(
        coalesce(v_estoque_usado, '{}'::jsonb),
        array[v_prod.id::text],
        to_jsonb(v_qtd_acumulada),
        true
      );
    end if;

    v_preco_unit := public.app_calcular_preco_item(
      v_prod.preco,
      v_prod.cardapio_config,
      nullif(v_item -> 'opcoes', 'null'::jsonb)
    );
    v_subtotal := round(v_preco_unit * v_qtd, 2);
    v_total := round(v_total + v_subtotal, 2);

    v_itens_norm := v_itens_norm || jsonb_build_array(
      jsonb_build_object(
        'produto_id', v_prod.id,
        'nome_produto', v_prod.nome,
        'qtd', v_qtd,
        'preco_unitario', v_preco_unit,
        'subtotal', v_subtotal,
        'opcoes', nullif(v_item -> 'opcoes', 'null'::jsonb),
        'observacoes', nullif(left(trim(coalesce(v_item ->> 'observacoes', '')), 500), '')
      )
    );
  end loop;

  insert into public.vendas (
    organizacao_id, cliente, cliente_nome, telefone_contato,
    endereco_entrega, forma_entrega, observacoes, total, status,
    origem, tipo_pagamento, forma_pagamento, pagamento, data_venda, parcelas
  ) values (
    v_org.id, v_cliente, v_cliente, v_telefone,
    v_endereco, v_forma_entrega, v_observacoes, v_total, 'pendente_aprovacao',
    'online', 'pix', 'pix', 'pix', now(), 1
  )
  returning id into v_venda_id;

  insert into public.venda_itens (
    venda_id, produto_id, nome_produto, qtd, quantidade, preco_unitario, subtotal,
    opcoes, observacoes, organizacao_id
  )
  select
    v_venda_id,
    (x.item ->> 'produto_id')::uuid,
    x.item ->> 'nome_produto',
    (x.item ->> 'qtd')::int,
    (x.item ->> 'qtd')::int,
    (x.item ->> 'preco_unitario')::numeric,
    (x.item ->> 'subtotal')::numeric,
    nullif(x.item -> 'opcoes', 'null'::jsonb),
    nullif(x.item ->> 'observacoes', ''),
    v_org.id
  from jsonb_array_elements(v_itens_norm) as x(item);

  return jsonb_build_object(
    'venda_id', v_venda_id,
    'total', v_total,
    'status', 'pendente_aprovacao'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Consulta publica de status do pedido
-- ---------------------------------------------------------------------------
create or replace function public.consultar_status_pedido_catalogo(p_venda_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  select v.status into v_status
  from public.vendas v
  where v.id = p_venda_id
    and v.origem = 'online';
  return v_status;
end;
$$;

revoke all on function public.obter_catalogo_publico(text) from public;
revoke all on function public.criar_pedido_catalogo(uuid, text, text, text, text, text, jsonb) from public;
revoke all on function public.consultar_status_pedido_catalogo(uuid) from public;

grant execute on function public.obter_catalogo_publico(text) to anon, authenticated;
grant execute on function public.criar_pedido_catalogo(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.consultar_status_pedido_catalogo(uuid) to anon, authenticated;

commit;
