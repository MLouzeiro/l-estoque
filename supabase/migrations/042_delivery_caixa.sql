-- 042 - Delivery lancado pelo caixa (pizzaria e demais).
-- O atendente anota o pedido por telefone na Frente de caixa:
--   * nome, telefone e endereco obrigatorios;
--   * taxa de entrega somada ao total (guardada em taxa_servico, que ja entra
--     no total, e identificada em pagamento_detalhes.taxa_entrega);
--   * "Cobrar agora": pago na hora, baixa estoque, vai para a cozinha;
--   * "Pagar na entrega": vai direto para a cozinha sem pagamento
--     (pagamento_detalhes.pagar_na_entrega = true); pode ficar pronto e sair
--     para entrega sem pagar; "entregue" continua exigindo pagamento.
--
-- Aditiva e idempotente: sem coluna nova; nao altera app_criar_venda_unificada.
-- Substitui pedido_atualizar_status (versao 026) com a mesma assinatura,
-- acrescentando so a excecao do delivery pago na entrega.

begin;

-- ---------------------------------------------------------------------------
-- 1. Criar pedido de delivery pelo caixa
-- ---------------------------------------------------------------------------
create or replace function public.pdv_pedido_delivery(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text;
  v_telefone text;
  v_endereco text;
  v_taxa numeric;
  v_pagar_na_entrega boolean;
  v_troco_para numeric;
  v_detalhes jsonb;
  v_payload jsonb;
  v_resultado jsonb;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Dados do pedido invalidos';
  end if;

  v_nome := nullif(trim(coalesce(p_payload ->> 'cliente', '')), '');
  if v_nome is null or v_nome = 'Consumidor Final' then
    raise exception 'Informe o nome do cliente';
  end if;
  v_telefone := nullif(trim(coalesce(p_payload ->> 'telefone', '')), '');
  if v_telefone is null or char_length(regexp_replace(v_telefone, '\D', '', 'g')) < 8 then
    raise exception 'Informe o telefone do cliente';
  end if;
  v_endereco := nullif(trim(coalesce(p_payload ->> 'endereco', '')), '');
  if v_endereco is null or char_length(v_endereco) < 5 then
    raise exception 'Informe o endereco de entrega';
  end if;

  v_taxa := round(coalesce(public.app_numero_seguro(p_payload ->> 'taxa_entrega', '0'), 0), 2);
  if v_taxa < 0 or v_taxa > 999 then
    raise exception 'Taxa de entrega invalida';
  end if;

  v_pagar_na_entrega := lower(coalesce(p_payload ->> 'pagar_na_entrega', 'false'))
    in ('true', 't', '1', 'yes', 'on');

  v_troco_para := round(coalesce(public.app_numero_seguro(p_payload ->> 'troco_para', '0'), 0), 2);
  if v_troco_para < 0 or v_troco_para > 100000 then
    v_troco_para := 0;
  end if;

  v_detalhes := jsonb_build_object('taxa_entrega', v_taxa, 'canal', 'caixa');
  if v_pagar_na_entrega then
    v_detalhes := v_detalhes || jsonb_build_object(
      'pagar_na_entrega', true,
      'forma_escolhida', nullif(left(trim(coalesce(p_payload ->> 'forma_pagamento', '')), 30), '')
    );
    if v_troco_para > 0 then
      v_detalhes := v_detalhes || jsonb_build_object('troco_para', v_troco_para);
    end if;
  end if;

  -- Regras forcadas no servidor: delivery da equipe, sem mesa/comanda, taxa
  -- de entrega no lugar de taxa de servico e pagamento so quando "cobrar agora".
  v_payload := (p_payload - 'mesa_ref' - 'comanda_ref' - 'taxa_servico' - 'taxa_entrega'
                - 'pagamento_detalhes' - 'pagar_na_entrega' - 'troco_para')
    || jsonb_build_object(
      'modalidade', 'delivery',
      'forma_entrega', 'entrega',
      'origem', 'pdv',
      'cliente', left(v_nome, 120),
      'telefone', left(v_telefone, 30),
      'endereco', left(v_endereco, 300),
      'taxa_servico', v_taxa,
      'pagamento_detalhes', v_detalhes
    );
  if v_pagar_na_entrega then
    v_payload := (v_payload - 'valor_recebido') || jsonb_build_object('confirmar_pagamento', false);
  else
    v_payload := v_payload || jsonb_build_object('confirmar_pagamento', true);
  end if;

  -- criar_pedido_unificado valida perfil, organizacao, estoque e se o
  -- Delivery esta ligado em food_config.modalidades.
  v_resultado := public.criar_pedido_unificado(v_payload);
  v_id := nullif(coalesce(v_resultado ->> 'id', v_resultado -> 'venda' ->> 'id'), '')::uuid;
  if v_id is null then
    raise exception 'Nao foi possivel criar o pedido';
  end if;

  -- Pago na entrega: vai direto para a cozinha (o pagamento e recebido depois).
  if v_pagar_na_entrega then
    perform set_config('app.venda_rpc', 'on', true);
    update public.vendas
       set status_operacional = 'em_preparo'
     where id = v_id
       and coalesce(status_operacional, '') = 'aguardando_confirmacao';
    perform public.app_registrar_evento_venda(
      (select v.organizacao_id from public.vendas v where v.id = v_id),
      v_id,
      'status_atualizado',
      'Delivery pelo caixa: paga na entrega',
      jsonb_build_object('status_novo', 'em_preparo', 'taxa_entrega', v_taxa)
    );
  end if;

  return public.app_venda_json(v_id, false);
end;
$$;

revoke all on function public.pdv_pedido_delivery(jsonb) from public, anon;
grant execute on function public.pdv_pedido_delivery(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Ultimo pedido de delivery do cliente pelo telefone (atendimento)
-- Devolve nome, endereco e itens do ultimo pedido com aquele telefone.
-- ---------------------------------------------------------------------------
create or replace function public.pdv_cliente_por_telefone(
  p_organizacao_id uuid,
  p_telefone text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_digitos text;
  v_venda public.vendas%rowtype;
  v_itens jsonb;
  v_pedidos int;
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;
  if p_organizacao_id is null or not public.app_can_access_org(p_organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  v_digitos := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  if char_length(v_digitos) < 8 then
    return null;
  end if;
  -- Compara pelos ultimos 8 digitos (com ou sem DDD/9).
  v_digitos := right(v_digitos, 8);

  select * into v_venda
    from public.vendas v
   where v.organizacao_id = p_organizacao_id
     and v.telefone_contato is not null
     and right(regexp_replace(v.telefone_contato, '\D', '', 'g'), 8) = v_digitos
     and coalesce(v.status, '') not in ('cancelada', 'cancelado')
   order by v.created_at desc
   limit 1;

  if not found then
    return null;
  end if;

  select count(*)::int into v_pedidos
    from public.vendas v
   where v.organizacao_id = p_organizacao_id
     and v.telefone_contato is not null
     and right(regexp_replace(v.telefone_contato, '\D', '', 'g'), 8) = v_digitos
     and coalesce(v.status, '') not in ('cancelada', 'cancelado');

  select coalesce(jsonb_agg(jsonb_build_object(
           'produto_id', i.produto_id,
           'nome_produto', i.nome_produto,
           'qtd', coalesce(i.qtd, i.quantidade, 1),
           'preco_unitario', i.preco_unitario,
           'opcoes', i.opcoes,
           'observacoes', i.observacoes
         ) order by i.id), '[]'::jsonb)
    into v_itens
    from public.venda_itens i
   where i.venda_id = v_venda.id;

  return jsonb_build_object(
    'nome', v_venda.cliente_nome,
    'telefone', v_venda.telefone_contato,
    'endereco', v_venda.endereco_entrega,
    'ultimo_pedido_em', v_venda.created_at,
    'ultimo_total', v_venda.total,
    'pedidos', v_pedidos,
    'itens', v_itens
  );
end;
$$;

revoke all on function public.pdv_cliente_por_telefone(uuid, text) from public, anon;
grant execute on function public.pdv_cliente_por_telefone(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Status operacional: delivery pago na entrega pode preparar, ficar pronto
-- e sair para entrega sem pagamento. Resto igual a versao 026.
-- ---------------------------------------------------------------------------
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
  v_paga_entrega boolean;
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

  v_novo := lower(trim(coalesce(p_status_operacional, '')));

  -- Conta (mesa/comanda): cliente paga no fim. Pode aceitar/preparar/ficar
  -- pronto sem pagamento; finalizar continua exigindo pagamento confirmado.
  v_conta := v_venda.mesa_ref is not null
    or v_venda.comanda_ref is not null
    or coalesce(v_venda.modalidade, '') in ('mesa', 'comanda');
  -- 042: delivery lancado pelo caixa para pagar na entrega.
  v_paga_entrega := coalesce(v_venda.modalidade, '') = 'delivery'
    and coalesce(v_venda.origem, '') = 'pdv'
    and coalesce(v_venda.pagamento_detalhes ->> 'pagar_na_entrega', '') = 'true';

  if (v_venda.status <> 'concluida' or v_venda.pagamento_status <> 'pago')
     and not (v_conta and v_novo in ('em_preparo', 'pronto'))
     and not (v_paga_entrega and v_novo in ('em_preparo', 'pronto', 'em_entrega')) then
    raise exception 'Confirme o pagamento antes de atualizar o status';
  end if;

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

revoke all on function public.pedido_atualizar_status(uuid, text, text) from public, anon;
grant execute on function public.pedido_atualizar_status(uuid, text, text) to authenticated, service_role;

commit;
