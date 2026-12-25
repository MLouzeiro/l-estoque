-- 040 - Balcao / Para viagem com "pagar na retirada".
-- Antes (frontend da rodada do pedido de balcao) o pedido ia como modalidade
-- 'comanda' com comanda_ref = nome do cliente: sem senha e listado como
-- "Comanda <nome>". Agora continua Balcao (consumo_local) ou Para viagem
-- (retirada), recebe a senha de chamada, vai direto para a cozinha sem
-- pagamento e aparece em Contas abertas como tipo 'retirada'.
--
-- Aditiva e idempotente: nao altera app_criar_venda_unificada (026);
-- substitui listar_contas_abertas e fechar_conta mantendo a mesma assinatura
-- e o comportamento de mesa/comanda.

begin;

-- ---------------------------------------------------------------------------
-- 1. Criar pedido de balcao/viagem para pagar na retirada
-- ---------------------------------------------------------------------------
create or replace function public.pdv_pedido_pagar_na_retirada(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_modalidade text;
  v_nome text;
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

  v_modalidade := lower(trim(coalesce(p_payload ->> 'modalidade', '')));
  if v_modalidade not in ('consumo_local', 'retirada') then
    raise exception 'Pagar na retirada so vale para Balcao ou Para viagem';
  end if;

  v_nome := nullif(trim(coalesce(p_payload ->> 'cliente', '')), '');
  if v_nome is null or v_nome = 'Consumidor Final' then
    raise exception 'Informe o nome do cliente para pagar na retirada';
  end if;

  -- Forca as regras no servidor: sem pagamento, equipe (origem pdv), sem mesa;
  -- comanda_ref guarda o nome (ate 20) e identifica a conta em aberto.
  v_payload := (p_payload - 'mesa_ref' - 'forma_pagamento' - 'tipo_pagamento' - 'valor_recebido')
    || jsonb_build_object(
      'modalidade', v_modalidade,
      'origem', 'pdv',
      'confirmar_pagamento', false,
      'comanda_ref', left(v_nome, 20)
    );

  -- criar_pedido_unificado valida perfil, organizacao e modalidades ligadas.
  v_resultado := public.criar_pedido_unificado(v_payload);
  v_id := nullif(coalesce(v_resultado ->> 'id', v_resultado -> 'venda' ->> 'id'), '')::uuid;
  if v_id is null then
    raise exception 'Nao foi possivel criar o pedido';
  end if;

  -- Vai direto para a cozinha (conta com comanda_ref pode preparar sem pagar).
  perform public.pedido_atualizar_status(v_id, 'em_preparo', 'Pagar na retirada');

  return public.app_venda_json(v_id, false);
end;
$$;

revoke all on function public.pdv_pedido_pagar_na_retirada(jsonb) from public, anon;
grant execute on function public.pdv_pedido_pagar_na_retirada(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Contas abertas: tipo 'retirada' para balcao/viagem a pagar
-- Regra: mesa_ref -> 'mesa'; balcao/viagem com comanda_ref -> 'retirada';
-- senao comanda_ref -> 'comanda'. Inclui senha e modalidade da conta.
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
             'venda_ids', to_jsonb(c.venda_ids),
             'senhas', to_jsonb(c.senhas),
             'modalidade', c.modalidade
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
           array_agg(x.id order by x.created_at) as venda_ids,
           array_remove(array_agg(x.senha_chamada order by x.created_at), null) as senhas,
           min(x.modalidade) as modalidade
      from (
        select v.id, v.total, v.created_at, v.senha_chamada, v.modalidade,
               case
                 when v.mesa_ref is not null then 'mesa'
                 when coalesce(v.modalidade, '') in ('consumo_local', 'retirada') then 'retirada'
                 else 'comanda'
               end as tipo,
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

-- ---------------------------------------------------------------------------
-- 3. Fechar conta: aceita 'retirada' (mesma logica de pagamento da 026)
-- ---------------------------------------------------------------------------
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
  if v_tipo not in ('mesa', 'comanda', 'retirada') then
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
         or (v_tipo = 'comanda' and v.mesa_ref is null and v.comanda_ref = v_ref
             and coalesce(v.modalidade, '') not in ('consumo_local', 'retirada'))
         or (v_tipo = 'retirada' and v.mesa_ref is null and v.comanda_ref = v_ref
             and coalesce(v.modalidade, '') in ('consumo_local', 'retirada'))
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

notify pgrst, 'reload schema';

commit;
