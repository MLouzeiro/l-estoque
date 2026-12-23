-- =====================================================================
-- 037_sinal_encomenda.sql
--
-- Sinal (entrada) nas encomendas do catálogo.
-- 1) organizacoes.catalogo_sinal_percentual (0 = não cobra; ex.: 50).
--    Vale para pedidos do catálogo que têm data de retirada/entrega (035).
-- 2) vendas.sinal_valor / sinal_informado_em / sinal_pago_em / sinal_forma.
--    Só mudam pelas RPCs (trigger de proteção).
-- 3) criar_pedido_catalogo_v3 grava o sinal; catalogo_opcoes_agendamento
--    devolve o percentual; acompanhar_pedido_publico mostra o sinal.
-- 4) catalogo_informar_sinal (cliente avisa que pagou) e
--    pedido_confirmar_sinal (equipe confirma: lança no Financeiro um título
--    próprio "Sinal de encomenda", origem_id '<venda>:sinal', já baixado).
-- 5) Ao receber o pedido, Financeiro e caixa cobram só o restante:
--    sync_vendas_para_titulo, pedido_confirmar_pagamento e
--    aceitar_pedido_online descontam o sinal pago. Cancelar o pedido
--    estorna também o sinal (como já acontece com o pagamento).
--
-- Aditiva e idempotente. Depende da 035.
-- COMO RODAR: Supabase SQL Editor, arquivo inteiro.
-- =====================================================================
begin;

-- 1) Configuração da empresa
alter table public.organizacoes
  add column if not exists catalogo_sinal_percentual integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'organizacoes_catalogo_sinal_check'
  ) then
    alter table public.organizacoes
      add constraint organizacoes_catalogo_sinal_check
      check (catalogo_sinal_percentual between 0 and 100);
  end if;
end $$;

-- 2) Sinal no pedido
alter table public.vendas add column if not exists sinal_valor numeric(12,2);
alter table public.vendas add column if not exists sinal_informado_em timestamptz;
alter table public.vendas add column if not exists sinal_pago_em timestamptz;
alter table public.vendas add column if not exists sinal_forma text;

create or replace function public.app_proteger_sinal_venda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') = 'service_role'
     or coalesce(current_setting('app.venda_rpc', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.sinal_valor := null;
    new.sinal_informado_em := null;
    new.sinal_pago_em := null;
    new.sinal_forma := null;
    return new;
  end if;
  if new.sinal_valor is distinct from old.sinal_valor
     or new.sinal_informado_em is distinct from old.sinal_informado_em
     or new.sinal_pago_em is distinct from old.sinal_pago_em
     or new.sinal_forma is distinct from old.sinal_forma then
    raise exception 'O sinal só muda pelas ações do pedido.';
  end if;
  return new;
end;
$$;

revoke all on function public.app_proteger_sinal_venda() from public, anon, authenticated;

drop trigger if exists trg_vendas_proteger_sinal on public.vendas;
create trigger trg_vendas_proteger_sinal
before insert or update on public.vendas
for each row execute function public.app_proteger_sinal_venda();

-- 3a) Configuração pública do catálogo (035 + percentual do sinal)
create or replace function public.catalogo_opcoes_agendamento(p_organizacao_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'modo', o.catalogo_agendamento,
    'antecedencia_horas', o.catalogo_agendamento_horas,
    'sinal_percentual', o.catalogo_sinal_percentual
  )
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;
$$;

-- 3b) Pedido do catálogo com data: grava o sinal quando a empresa cobra
create or replace function public.criar_pedido_catalogo_v3(
  p_organizacao_id uuid,
  p_cliente text,
  p_telefone text,
  p_endereco text,
  p_forma_entrega text,
  p_observacoes text,
  p_itens jsonb,
  p_idempotency_key text,
  p_agendado_para timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ag timestamptz;
  v_res jsonb;
  v_venda_id uuid;
  v_pct integer := 0;
  v_sinal numeric(12,2);
begin
  v_ag := public.app_validar_agendamento(p_organizacao_id, p_agendado_para, true);
  perform set_config('app.pedido_agendado_para', coalesce(v_ag::text, ''), true);
  v_res := public.criar_pedido_catalogo_v2(
    p_organizacao_id, p_cliente, p_telefone, p_endereco,
    p_forma_entrega, p_observacoes, p_itens, p_idempotency_key
  );
  perform set_config('app.pedido_agendado_para', '', true);

  if v_res is not null and jsonb_typeof(v_res) = 'object' then
    v_venda_id := nullif(v_res ->> 'venda_id', '')::uuid;
    if v_ag is not null and v_venda_id is not null then
      select coalesce(o.catalogo_sinal_percentual, 0) into v_pct
        from public.organizacoes o where o.id = p_organizacao_id;
      if v_pct > 0 then
        perform set_config('app.venda_rpc', 'on', true);
        update public.vendas
           set sinal_valor = round(coalesce(total, 0) * v_pct / 100.0, 2)
         where id = v_venda_id
           and organizacao_id = p_organizacao_id
           and sinal_valor is null
           and coalesce(total, 0) > 0;
      end if;
      select v.sinal_valor into v_sinal from public.vendas v where v.id = v_venda_id;
    end if;
    v_res := v_res || jsonb_build_object('agendado_para', v_ag, 'sinal_valor', v_sinal);
  end if;
  return v_res;
end;
$$;

revoke all on function public.criar_pedido_catalogo_v3(uuid, text, text, text, text, text, jsonb, text, timestamptz) from public;
grant execute on function public.criar_pedido_catalogo_v3(uuid, text, text, text, text, text, jsonb, text, timestamptz) to anon, authenticated, service_role;

-- 4a) Cliente avisa que pagou o sinal (não marca como pago)
create or replace function public.catalogo_informar_sinal(p_venda_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
begin
  select * into v_venda
    from public.vendas v
   where v.id = p_venda_id
     and v.origem = 'online'
   for update;
  if not found then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_venda.status in ('cancelada', 'cancelado') then
    raise exception 'Pedido cancelado.';
  end if;
  if coalesce(v_venda.sinal_valor, 0) <= 0 then
    raise exception 'Este pedido não tem sinal.';
  end if;
  if v_venda.sinal_pago_em is not null then
    return jsonb_build_object('ok', true, 'pago', true);
  end if;
  if v_venda.created_at < now() - interval '7 days' then
    raise exception 'Pedido antigo. Fale com a loja.';
  end if;

  perform set_config('app.venda_rpc', 'on', true);
  update public.vendas
     set sinal_informado_em = coalesce(sinal_informado_em, now())
   where id = v_venda.id;
  perform set_config('app.venda_rpc', 'off', true);

  return jsonb_build_object('ok', true, 'pago', false);
end;
$$;

revoke all on function public.catalogo_informar_sinal(uuid) from public;
grant execute on function public.catalogo_informar_sinal(uuid) to anon, authenticated, service_role;

-- 4b) Equipe confirma o sinal: título "Sinal de encomenda" já baixado
create or replace function public.pedido_confirmar_sinal(p_venda_id uuid, p_forma text default 'pix')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_forma text := lower(trim(coalesce(p_forma, '')));
  v_data date;
  v_conta uuid;
  v_titulo uuid;
begin
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'Autenticacao obrigatoria';
  end if;

  select * into v_venda from public.vendas v where v.id = p_venda_id for update;
  if not found or not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_venda.status in ('cancelada', 'cancelado') or v_venda.pagamento_status = 'estornado' then
    raise exception 'Pedido cancelado.';
  end if;
  if coalesce(v_venda.sinal_valor, 0) <= 0 then
    raise exception 'Este pedido não tem sinal.';
  end if;
  if v_venda.sinal_pago_em is not null then
    return jsonb_build_object('id', v_venda.id, 'sinal_valor', v_venda.sinal_valor,
      'sinal_pago_em', v_venda.sinal_pago_em, 'ja_confirmado', true);
  end if;
  if v_venda.status = 'concluida' then
    raise exception 'O pedido já foi recebido por inteiro.';
  end if;
  if v_forma not in ('pix', 'dinheiro', 'cartao') then
    v_forma := 'pix';
  end if;

  perform set_config('app.skip_fechamento', 'on', true);
  v_data := public.financeiro_hoje_fortaleza();
  v_conta := public.financeiro_conta_por_forma(v_venda.organizacao_id, v_forma);

  insert into public.titulos
    (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
     status, origem, origem_id, conta_id, contraparte, venda_id, created_by)
  values
    (v_venda.organizacao_id, 'receita', v_venda.sinal_valor, 0, 'Sinal de encomenda', v_data,
     date_trunc('month', v_data)::date,
     'aberto', 'pdv', v_venda.id::text || ':sinal', v_conta, v_venda.cliente_nome, v_venda.id,
     auth.uid())
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor,
        conta_id = excluded.conta_id,
        contraparte = excluded.contraparte
  returning id into v_titulo;

  update public.titulos
     set status = 'aberto', cancelado_em = null, cancelado_por = null
   where id = v_titulo and status = 'cancelado';

  insert into public.titulo_baixas
    (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
     origem_baixa_id, created_by)
  values
    (v_venda.organizacao_id, v_titulo, v_venda.sinal_valor, v_data, v_forma, v_conta,
     'sinal:' || v_venda.id::text, auth.uid())
  on conflict (titulo_id, origem_baixa_id) do nothing;

  perform public.financeiro_recalcular_titulo(v_venda.organizacao_id, v_titulo);

  perform set_config('app.venda_rpc', 'on', true);
  update public.vendas
     set sinal_pago_em = now(),
         sinal_forma = v_forma,
         sinal_informado_em = coalesce(sinal_informado_em, now())
   where id = v_venda.id;

  perform public.app_registrar_evento_venda(
    v_venda.organizacao_id, v_venda.id, 'sinal_confirmado', 'Sinal confirmado',
    jsonb_build_object('valor', v_venda.sinal_valor, 'forma', v_forma)
  );

  return jsonb_build_object(
    'id', v_venda.id,
    'sinal_valor', v_venda.sinal_valor,
    'sinal_pago_em', now(),
    'restante', greatest(coalesce(v_venda.total, 0) - v_venda.sinal_valor, 0)
  );
end;
$$;

revoke all on function public.pedido_confirmar_sinal(uuid, text) from public, anon;
grant execute on function public.pedido_confirmar_sinal(uuid, text) to authenticated, service_role;

-- 5a) Venda -> Financeiro: desconta o sinal e estorna o sinal no cancelamento
create or replace function public.sync_vendas_para_titulo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total numeric(12,2);
  v_data date;
  v_forma text;
  v_tipo_pgto text;
  v_parcelas integer;
  v_base numeric(12,2);
  v_valor_parcela numeric(12,2);
  v_n integer;
  v_oi text;
  v_conta uuid;
  v_titulo uuid;
  v_baixa_id uuid;
  v_origem_base text;
  v_origem text;
  v_seq integer;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update public.titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'venda excluida (' || old.id::text || ')'
      from public.titulos t
     where t.id = b.titulo_id
       and t.organizacao_id = old.organizacao_id
       and t.origem = 'pdv'
       and (t.origem_id = old.id::text or t.origem_id like old.id::text || ':%')
       and b.estornada_em is null;
    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id
       and origem = 'pdv'
       and (origem_id = old.id::text or origem_id like old.id::text || ':%')
       and status <> 'cancelado';
    return old;
  end if;

  if new.status in ('cancelada', 'cancelado') then
    update public.titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'venda cancelada (' || new.id::text || ')'
      from public.titulos t
     where t.id = b.titulo_id
       and t.organizacao_id = new.organizacao_id
       and t.origem = 'pdv'
       and (t.origem_id = new.id::text or t.origem_id like new.id::text || ':%')
       and b.estornada_em is null;
    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id
       and origem = 'pdv'
       and (origem_id = new.id::text or origem_id like new.id::text || ':%')
       and status <> 'cancelado';
    return new;
  end if;

  -- 037: o sinal já entrou no Financeiro como título próprio (':sinal')
  v_total := coalesce(new.total, 0) - (case when new.sinal_pago_em is not null then coalesce(new.sinal_valor, 0) else 0 end);
  v_forma := new.forma_pagamento;
  v_tipo_pgto := public.financeiro_norm_texto(new.tipo_pagamento);
  v_parcelas := greatest(coalesce(new.parcelas, 1), 1);
  v_data := coalesce(
    (new.data_venda at time zone 'America/Fortaleza')::date,
    (new.created_at at time zone 'America/Fortaleza')::date,
    public.financeiro_hoje_fortaleza()
  );
  v_conta := public.financeiro_conta_por_forma(new.organizacao_id, v_forma);

  if new.status <> 'concluida' or v_total is null or v_total <= 0 then
    return new;
  end if;

  if v_tipo_pgto like '%cart%' and v_parcelas > 1 then
    v_base := round(v_total / v_parcelas, 2);
    for v_n in 1..v_parcelas loop
      v_oi := new.id::text || ':p' || v_n;
      if v_n = v_parcelas then
        v_valor_parcela := v_total - v_base * (v_parcelas - 1);
      else
        v_valor_parcela := v_base;
      end if;
      if v_valor_parcela <= 0 then
        continue;
      end if;

      insert into public.titulos
        (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
         status, origem, origem_id, conta_id, parcela_numero, parcela_total,
         contraparte, venda_id, created_by)
      values
        (new.organizacao_id, 'receita', v_valor_parcela, 0,
         'Venda parcelada ' || v_n || '/' || v_parcelas,
         v_data + (v_n - 1) * 30,
         date_trunc('month', v_data)::date,
         'aberto', 'pdv', v_oi, v_conta, v_n, v_parcelas,
         new.cliente_nome, new.id, auth.uid())
      on conflict (organizacao_id, origem, origem_id) do update
        set valor = excluded.valor,
            descricao = excluded.descricao,
            vencimento = excluded.vencimento,
            competencia = excluded.competencia,
            conta_id = excluded.conta_id,
            contraparte = excluded.contraparte,
            venda_id = excluded.venda_id
      returning id into v_titulo;

      update public.titulos
         set status = 'aberto', cancelado_em = null, cancelado_por = null
       where id = v_titulo and status = 'cancelado';
    end loop;
  else
    v_origem_base := 'venda:' || new.id::text;

    insert into public.titulos
      (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
       status, origem, origem_id, conta_id, contraparte, venda_id, created_by)
    values
      (new.organizacao_id, 'receita', v_total, 0, 'Venda PDV', v_data,
       date_trunc('month', v_data)::date,
       'aberto', 'pdv', new.id::text, v_conta, new.cliente_nome, new.id,
       auth.uid())
    on conflict (organizacao_id, origem, origem_id) do update
      set valor = excluded.valor,
          descricao = excluded.descricao,
          vencimento = excluded.vencimento,
          competencia = excluded.competencia,
          conta_id = excluded.conta_id,
          contraparte = excluded.contraparte,
          venda_id = excluded.venda_id
    returning id into v_titulo;

    update public.titulos
       set status = 'aberto', cancelado_em = null, cancelado_por = null
     where id = v_titulo and status = 'cancelado';

    select b.id into v_baixa_id
    from public.titulo_baixas b
    where b.titulo_id = v_titulo
      and b.estornada_em is null
      and (b.origem_baixa_id = v_origem_base
           or b.origem_baixa_id like v_origem_base || ':%')
    limit 1;

    if v_baixa_id is null then
      select count(*) + 1 into v_seq
      from public.titulo_baixas b
      where b.titulo_id = v_titulo
        and (b.origem_baixa_id = v_origem_base
             or b.origem_baixa_id like v_origem_base || ':%');

      v_origem := case
        when v_seq = 1 then v_origem_base
        else v_origem_base || ':' || v_seq::text
      end;

      insert into public.titulo_baixas
        (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
         origem_baixa_id, created_by)
      values
        (new.organizacao_id, v_titulo, v_total, v_data, v_forma, v_conta,
         v_origem, auth.uid())
      on conflict (titulo_id, origem_baixa_id) do nothing;
    end if;

    perform public.financeiro_recalcular_titulo(new.organizacao_id, v_titulo);
  end if;

  return new;
end;
$$;

-- 5b) Receber pagamento cobra só o restante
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

  -- 037: cobra só o restante quando o sinal já foi recebido
  v_total := greatest(coalesce(v_venda.total, 0) - (case when v_venda.sinal_pago_em is not null then coalesce(v_venda.sinal_valor, 0) else 0 end), 0);
  v_parcelas := greatest(coalesce(v_venda.parcelas, 1), 1);

  if p_valor_recebido is not null then
    if p_valor_recebido < 0 then
      raise exception 'Valor recebido invalido';
    end if;
    if p_valor_recebido < v_total then
      raise exception 'Valor recebido menor que o valor a receber';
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

-- 5c) Aceitar pedido online registra só o restante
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
    greatest(coalesce(v_venda.total, 0) - (case when v_venda.sinal_pago_em is not null then coalesce(v_venda.sinal_valor, 0) else 0 end), 0),
    jsonb_build_object('canal', 'pdv')
  );
end;
$$;

-- 6) Acompanhamento público com o sinal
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
    'agendado_para', v_venda.agendado_para,
    'sinal_valor', v_venda.sinal_valor,
    'sinal_informado_em', v_venda.sinal_informado_em,
    'sinal_pago_em', v_venda.sinal_pago_em,
    'cliente', split_part(coalesce(v_venda.cliente, ''), ' ', 1),
    'created_at', v_venda.created_at,
    'itens', v_itens,
    'empresa', jsonb_build_object(
      'nome', v_org.nome,
      'telefone', v_org.telefone,
      'cidade', v_org.cidade,
      'chave_pix', v_org.chave_pix,
      'pix_tipo', v_org.pix_tipo,
      'pix_titular', coalesce(nullif(trim(coalesce(v_org.pix_titular, '')), ''), v_org.nome),
      'pix_banco', v_org.pix_banco,
      'slug', v_org.slug
    )
  );
end;
$$;

-- 7) Aviso em tempo real também quando o sinal muda
create or replace function public.avisar_pedido_publico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.origem is distinct from 'online' then
    return new;
  end if;
  if new.status is not distinct from old.status
     and new.status_operacional is not distinct from old.status_operacional
     and new.pagamento_status is not distinct from old.pagamento_status
     and new.pagamento_detalhes is not distinct from old.pagamento_detalhes
     and new.agendado_para is not distinct from old.agendado_para
     and new.sinal_informado_em is not distinct from old.sinal_informado_em
     and new.sinal_pago_em is not distinct from old.sinal_pago_em then
    return new;
  end if;
  begin
    perform realtime.send(
      jsonb_build_object('id', new.id, 'status', new.status_operacional),
      'pedido_atualizado',
      'pedido:' || new.id::text,
      false
    );
  exception when others then
    null;
  end;
  return new;
end;
$$;

commit;

notify pgrst, 'reload schema';

-- Conferência (4 colunas em vendas, 1 em organizacoes, 2 funções):
-- select column_name from information_schema.columns
--  where table_name = 'vendas' and column_name like 'sinal_%';
-- select column_name from information_schema.columns
--  where table_name = 'organizacoes' and column_name = 'catalogo_sinal_percentual';
-- select proname from pg_proc where proname in ('catalogo_informar_sinal', 'pedido_confirmar_sinal');
