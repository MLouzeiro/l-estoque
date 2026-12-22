-- 031: forma de pagamento no catalogo publico + aviso "Ja paguei" + acompanhamento do pedido
--
-- * organizacoes.catalogo_pagamentos: formas aceitas no catalogo (pix, dinheiro, cartao).
-- * catalogo_formas_pagamento(org): o que o cliente pode escolher (pix so se houver chave).
-- * catalogo_informar_pagamento(venda, forma, troco, pagou): grava a escolha do cliente
--   e o aviso "Ja paguei" do Pix. NAO marca como pago: quem confirma e o caixa.
-- * acompanhar_pedido_publico(venda): status do pedido para o cliente.
-- O id da venda (uuid) funciona como token de acesso, igual a consultar_status_pedido_catalogo.

begin;

alter table public.organizacoes
  add column if not exists catalogo_pagamentos text[] not null default '{pix,dinheiro,cartao}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'organizacoes_catalogo_pagamentos_check'
      and conrelid = 'public.organizacoes'::regclass
  ) then
    alter table public.organizacoes
      add constraint organizacoes_catalogo_pagamentos_check
      check (catalogo_pagamentos <@ array['pix', 'dinheiro', 'cartao']::text[]);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Formas disponiveis para o cliente
-- ---------------------------------------------------------------------------
create or replace function public.catalogo_formas_pagamento(p_organizacao_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_formas text[];
  v_chave text;
begin
  select o.catalogo_pagamentos, nullif(trim(coalesce(o.chave_pix, '')), '')
    into v_formas, v_chave
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;

  if not found then
    return array[]::text[];
  end if;

  v_formas := coalesce(v_formas, array['pix', 'dinheiro', 'cartao']::text[]);
  if v_chave is null then
    v_formas := array_remove(v_formas, 'pix');
  end if;
  return v_formas;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cliente informa a forma escolhida (e, no Pix, que ja pagou)
-- ---------------------------------------------------------------------------
create or replace function public.catalogo_informar_pagamento(
  p_venda_id uuid,
  p_forma text,
  p_troco_para numeric default null,
  p_cliente_pagou boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_forma text := lower(trim(coalesce(p_forma, '')));
  v_formas text[];
  v_troco numeric;
  v_detalhes jsonb;
begin
  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
    and v.origem = 'online'
  for update;

  if not found then
    raise exception 'Pedido nao encontrado';
  end if;

  if v_venda.created_at < now() - interval '24 hours' then
    raise exception 'Pedido expirado. Fale com a loja.';
  end if;

  if v_venda.status in ('cancelada', 'cancelado') then
    raise exception 'Pedido cancelado';
  end if;

  if v_venda.pagamento_status = 'pago' then
    return jsonb_build_object('ok', true, 'pago', true);
  end if;

  v_formas := public.catalogo_formas_pagamento(v_venda.organizacao_id);
  if not (v_forma = any(v_formas)) then
    raise exception 'Forma de pagamento indisponivel nesta loja';
  end if;

  if v_forma = 'dinheiro' and p_troco_para is not null then
    v_troco := round(p_troco_para, 2);
    if v_troco < coalesce(v_venda.total, 0) then
      raise exception 'O troco deve ser para um valor maior que o total do pedido';
    end if;
    if v_troco > 100000 then
      raise exception 'Valor de troco invalido';
    end if;
  end if;

  v_detalhes := coalesce(v_venda.pagamento_detalhes, '{}'::jsonb)
    - 'troco_para' - 'pix_informado_em'
    || jsonb_build_object(
      'forma_escolhida', v_forma,
      'escolhido_em', now()
    );
  if v_troco is not null then
    v_detalhes := v_detalhes || jsonb_build_object('troco_para', v_troco);
  end if;
  if v_forma = 'pix' and coalesce(p_cliente_pagou, false) then
    v_detalhes := v_detalhes || jsonb_build_object('pix_informado_em', now());
  end if;

  perform set_config('app.venda_rpc', 'on', true);

  update public.vendas
     set forma_pagamento = v_forma,
         pagamento = v_forma,
         tipo_pagamento = v_forma,
         pagamento_detalhes = v_detalhes
   where id = p_venda_id;

  perform set_config('app.venda_rpc', 'off', true);

  return jsonb_build_object('ok', true, 'pago', false, 'forma', v_forma);
end;
$$;

-- ---------------------------------------------------------------------------
-- Acompanhamento publico do pedido
-- ---------------------------------------------------------------------------
create or replace function public.acompanhar_pedido_publico(p_venda_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_org public.organizacoes%rowtype;
  v_itens jsonb;
begin
  select * into v_venda
  from public.vendas v
  where v.id = p_venda_id
    and v.origem = 'online';

  if not found then
    return null;
  end if;

  select * into v_org from public.organizacoes o where o.id = v_venda.organizacao_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'nome', i.nome_produto,
           'qtd', i.qtd,
           'subtotal', i.subtotal
         ) order by i.id), '[]'::jsonb)
    into v_itens
  from public.venda_itens i
  where i.venda_id = v_venda.id;

  return jsonb_build_object(
    'id', v_venda.id,
    'status', v_venda.status,
    'status_operacional', v_venda.status_operacional,
    'pagamento_status', v_venda.pagamento_status,
    'forma_pagamento', v_venda.forma_pagamento,
    'forma_escolhida', v_venda.pagamento_detalhes ->> 'forma_escolhida',
    'troco_para', v_venda.pagamento_detalhes -> 'troco_para',
    'pix_informado_em', v_venda.pagamento_detalhes ->> 'pix_informado_em',
    'total', v_venda.total,
    'modalidade', v_venda.modalidade,
    'forma_entrega', v_venda.forma_entrega,
    'mesa_ref', v_venda.mesa_ref,
    'senha_chamada', v_venda.senha_chamada,
    'cliente', split_part(coalesce(v_venda.cliente, ''), ' ', 1),
    'created_at', v_venda.created_at,
    'itens', v_itens,
    'empresa', jsonb_build_object(
      'nome', v_org.nome,
      'telefone', v_org.telefone,
      'cidade', v_org.cidade,
      'chave_pix', v_org.chave_pix,
      'slug', v_org.slug
    )
  );
end;
$$;

revoke all on function public.catalogo_formas_pagamento(uuid) from public;
revoke all on function public.catalogo_informar_pagamento(uuid, text, numeric, boolean) from public;
revoke all on function public.acompanhar_pedido_publico(uuid) from public;

grant execute on function public.catalogo_formas_pagamento(uuid) to anon, authenticated, service_role;
grant execute on function public.catalogo_informar_pagamento(uuid, text, numeric, boolean) to anon, authenticated, service_role;
grant execute on function public.acompanhar_pedido_publico(uuid) to anon, authenticated, service_role;

commit;
