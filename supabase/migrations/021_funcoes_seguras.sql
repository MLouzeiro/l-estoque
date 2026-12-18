-- Fase 1 - RPCs transacionais, financeiro e hardening de funcoes privilegiadas.
-- Aplicar depois de 019 e 020.

begin;

-- ---------------------------------------------------------------------------
-- 1. Handlers/helpers de banco
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_convite record;
  v_nome text;
  v_cargo text;
begin
  select * into v_convite
  from public.convites c
  where lower(c.email) = lower(new.email)
  order by c.created_at nulls last
  limit 1;

  if found then
    v_nome := coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(trim(v_convite.nome), ''),
      split_part(new.email, '@', 1)
    );
    v_cargo := case
      when v_convite.cargo is null or v_convite.cargo = 'super_admin' then 'vendedor'
      else v_convite.cargo
    end;

    insert into public.perfis (id, organizacao_id, nome, cargo, email)
    values (new.id, v_convite.organizacao_id, v_nome, v_cargo, new.email);

    delete from public.convites c
    where lower(c.email) = lower(new.email);
  else
    insert into public.perfis (id, nome, email)
    values (
      new.id,
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'nome'), ''),
        split_part(new.email, '@', 1)
      ),
      new.email
    );
  end if;

  return new;
end;
$$;

create or replace function public.auto_preencher_org()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.organizacao_id is null and auth.uid() is not null then
    select p.organizacao_id into new.organizacao_id
    from public.perfis p
    where p.id = auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.auto_preencher_org() from public, anon;

-- ---------------------------------------------------------------------------
-- 2. Pedido online -> financeiro (corrige referencias inexistentes paid_at/pix_id/pagamento)
-- ---------------------------------------------------------------------------
create or replace function public.sync_pedidos_para_titulo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titulo_id uuid;
  v_pago boolean;
  v_venc date;
  v_dia date;
  v_conta uuid;
  v_forma text;
  v_baixa_id uuid;
  v_origem_base text;
  v_origem text;
  v_seq integer;
begin
  perform set_config('app.skip_fechamento', 'on', true);

  if tg_op = 'DELETE' then
    update public.titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'pedido excluido (' || old.id::text || ')'
      from public.titulos t
     where t.id = b.titulo_id
       and t.organizacao_id = old.organizacao_id
       and t.origem = 'pedido_online'
       and t.origem_id = old.id::text
       and b.estornada_em is null;

    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id
       and origem = 'pedido_online' and origem_id = old.id::text
       and status <> 'cancelado';
    return old;
  end if;

  if new.status in ('cancelado', 'cancelada') then
    update public.titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'pedido cancelado'
      from public.titulos t
     where t.id = b.titulo_id
       and t.organizacao_id = new.organizacao_id
       and t.origem = 'pedido_online'
       and t.origem_id = new.id::text
       and b.estornada_em is null;

    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id
       and origem = 'pedido_online' and origem_id = new.id::text
       and status <> 'cancelado';
    return new;
  end if;

  v_forma := coalesce(nullif(trim(new.forma_pagamento), ''), 'pix');
  v_origem_base := 'pedido:' || new.id::text;
  v_pago := new.status in ('pago', 'concluido', 'concluida');
  v_venc := (coalesce(new.created_at, now()) at time zone 'America/Fortaleza')::date;
  v_dia := v_venc;

  insert into public.titulos (
    organizacao_id, tipo, valor, descricao, vencimento, competencia,
    origem, origem_id, contraparte, dados_extras
  ) values (
    new.organizacao_id, 'receita', new.total,
    'Pedido online - ' || coalesce(new.cliente_nome, ''), v_venc,
    date_trunc('month', v_venc)::date,
    'pedido_online', new.id::text, new.cliente_nome,
    jsonb_build_object('pix_code', new.pix_code, 'pedido_id', new.id)
  )
  on conflict (organizacao_id, origem, origem_id) do update
    set valor = excluded.valor,
        descricao = excluded.descricao,
        dados_extras = excluded.dados_extras
  returning id into v_titulo_id;

  -- Um pedido cancelado pode voltar a ser processado/pago; reabre o titulo
  -- antes de inserir novas baixas (o recalculo ignora titulos cancelados).
  update public.titulos
     set status = 'aberto', cancelado_em = null, cancelado_por = null
   where id = v_titulo_id
     and status = 'cancelado';

  if v_pago then
    select b.id into v_baixa_id
    from public.titulo_baixas b
    where b.titulo_id = v_titulo_id
      and b.estornada_em is null
      and (b.origem_baixa_id = v_origem_base
           or b.origem_baixa_id like v_origem_base || ':%')
    limit 1;

    if v_baixa_id is null then
      -- Baixas estornadas sao imutaveis e o unique (titulo_id, origem_baixa_id)
      -- impede reutilizar a origem; cada nova baixa recebe um sufixo sequencial.
      select count(*) + 1 into v_seq
      from public.titulo_baixas b
      where b.titulo_id = v_titulo_id
        and (b.origem_baixa_id = v_origem_base
             or b.origem_baixa_id like v_origem_base || ':%');

      v_origem := case
        when v_seq = 1 then v_origem_base
        else v_origem_base || ':' || v_seq::text
      end;

      v_conta := public.financeiro_conta_por_forma(new.organizacao_id, v_forma);
      insert into public.titulo_baixas (
        organizacao_id, titulo_id, valor, data, forma_pagamento,
        conta_id, origem_baixa_id, created_by
      ) values (
        new.organizacao_id, v_titulo_id, new.total, v_dia, v_forma,
        v_conta, v_origem, auth.uid()
      )
      on conflict (titulo_id, origem_baixa_id) do nothing;
    end if;
  else
    update public.titulo_baixas b
       set estornada_em = now(), estornada_por = auth.uid(),
           estorno_motivo = 'pedido voltou a pendente'
     where b.titulo_id = v_titulo_id
       and b.estornada_em is null
       and (b.origem_baixa_id = v_origem_base
            or b.origem_baixa_id like v_origem_base || ':%');
  end if;

  perform public.financeiro_recalcular_titulo(new.organizacao_id, v_titulo_id);
  return new;
end;
$$;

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
       and (t.origem_id = old.id::text or t.origem_id like old.id::text || ':p%')
       and b.estornada_em is null;
    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = old.organizacao_id
       and origem = 'pdv'
       and (origem_id = old.id::text or origem_id like old.id::text || ':p%')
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
       and (t.origem_id = new.id::text or t.origem_id like new.id::text || ':p%')
       and b.estornada_em is null;
    update public.titulos
       set status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
     where organizacao_id = new.organizacao_id
       and origem = 'pdv'
       and (origem_id = new.id::text or origem_id like new.id::text || ':p%')
       and status <> 'cancelado';
    return new;
  end if;

  v_total := new.total;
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

-- ---------------------------------------------------------------------------
-- 3. Transferencia de estoque com validacao e sem bypass de RLS
-- ---------------------------------------------------------------------------
create or replace function public.transferir_estoque(
  p_organizacao_id uuid,
  p_produto_id uuid,
  p_unidade_origem_id uuid,
  p_unidade_destino_id uuid,
  p_quantidade integer,
  p_observacao text default null
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_saldo_origem integer;
begin
  if not public.app_can_access_org(p_organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade invalida';
  end if;

  if p_unidade_origem_id is null or p_unidade_destino_id is null
     or p_unidade_origem_id = p_unidade_destino_id then
    raise exception 'Origem e destino nao podem ser iguais';
  end if;

  if not exists (
    select 1 from public.produtos p
    where p.id = p_produto_id and p.organizacao_id = p_organizacao_id
  ) then
    raise exception 'Produto invalido';
  end if;

  if not exists (
    select 1 from public.unidades u
    where u.id = p_unidade_origem_id and u.organizacao_id = p_organizacao_id
  ) then
    raise exception 'Unidade origem invalida';
  end if;

  if not exists (
    select 1 from public.unidades u
    where u.id = p_unidade_destino_id and u.organizacao_id = p_organizacao_id
  ) then
    raise exception 'Unidade destino invalida';
  end if;

  select e.quantidade into v_saldo_origem
  from public.estoque_unidade e
  where e.organizacao_id = p_organizacao_id
    and e.produto_id = p_produto_id
    and e.unidade_id = p_unidade_origem_id
  for update;

  if v_saldo_origem is null or v_saldo_origem < p_quantidade then
    raise exception 'Saldo insuficiente na origem';
  end if;

  update public.estoque_unidade e
     set quantidade = e.quantidade - p_quantidade,
         updated_at = now()
   where e.organizacao_id = p_organizacao_id
     and e.produto_id = p_produto_id
     and e.unidade_id = p_unidade_origem_id;

  insert into public.estoque_unidade as e (
    organizacao_id, produto_id, unidade_id, quantidade
  ) values (
    p_organizacao_id, p_produto_id, p_unidade_destino_id, p_quantidade
  )
  on conflict (organizacao_id, produto_id, unidade_id)
  do update set quantidade = e.quantidade + excluded.quantidade,
                updated_at = now();

  insert into public.historico_estoque (
    organizacao_id, produto_id, tipo, quantidade,
    unidade_origem_id, unidade_destino_id, observacao, motivo
  ) values (
    p_organizacao_id, p_produto_id, 'transferencia', p_quantidade,
    p_unidade_origem_id, p_unidade_destino_id, p_observacao,
    'Transferencia entre unidades'
  );

  return json_build_object('success', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Modulos/assinatura: somente super_admin altera modulos
-- ---------------------------------------------------------------------------
create or replace function public.ativar_modulo(p_organizacao_id uuid, p_modulo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_modulos text[];
  v_modulo text;
begin
  if not public.app_is_super_admin() then
    raise exception 'Apenas super_admin pode ativar modulos';
  end if;

  v_modulo := nullif(trim(p_modulo), '');
  if v_modulo is null then
    raise exception 'Modulo invalido';
  end if;

  select array(
    select jsonb_array_elements_text(coalesce(o.modulos, '[]'::jsonb))
  ) into v_modulos
  from public.organizacoes o
  where o.id = p_organizacao_id;

  if not found then
    raise exception 'Organizacao nao encontrada';
  end if;

  if not (v_modulo = any(coalesce(v_modulos, array[]::text[]))) then
    v_modulos := array_append(coalesce(v_modulos, array[]::text[]), v_modulo);
    update public.organizacoes
       set modulos = to_jsonb(v_modulos)
     where id = p_organizacao_id;
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.desativar_modulo(p_organizacao_id uuid, p_modulo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_modulos text[];
  v_modulo text;
begin
  if not public.app_is_super_admin() then
    raise exception 'Apenas super_admin pode desativar modulos';
  end if;

  v_modulo := nullif(trim(p_modulo), '');
  if v_modulo is null then
    raise exception 'Modulo invalido';
  end if;

  select array(
    select jsonb_array_elements_text(coalesce(o.modulos, '[]'::jsonb))
  ) into v_modulos
  from public.organizacoes o
  where o.id = p_organizacao_id;

  if not found then
    raise exception 'Organizacao nao encontrada';
  end if;

  if v_modulo = any(coalesce(v_modulos, array[]::text[])) then
    v_modulos := array_remove(coalesce(v_modulos, array[]::text[]), v_modulo);
    update public.organizacoes
       set modulos = to_jsonb(v_modulos)
     where id = p_organizacao_id;
    return true;
  end if;

  return false;
end;
$$;

create or replace function public.modulo_ativo(p_organizacao_id uuid, p_modulo text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_modulos text[];
begin
  if not public.app_can_access_org(p_organizacao_id) then
    return false;
  end if;

  select array(
    select jsonb_array_elements_text(coalesce(o.modulos, '[]'::jsonb))
  ) into v_modulos
  from public.organizacoes o
  where o.id = p_organizacao_id;

  return coalesce(p_modulo = any(coalesce(v_modulos, array[]::text[])), false);
end;
$$;

create or replace function public.obter_assinatura(p_organizacao_id uuid)
returns table(
  plano_nome text,
  plano_valor numeric,
  status text,
  data_inicio date,
  data_fim date,
  modulos text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.app_can_access_org(p_organizacao_id) then
    return;
  end if;

  return query
  select
    p.nome,
    p.valor_mensal,
    a.status,
    a.data_inicio,
    a.data_fim,
    array(
      select jsonb_array_elements_text(coalesce(o.modulos, '[]'::jsonb))
    )
  from public.assinaturas a
  join public.planos p on a.plano_id = p.id
  join public.organizacoes o on a.organizacao_id = o.id
  where a.organizacao_id = p_organizacao_id;
end;
$$;

revoke all on function public.ativar_modulo(uuid, text) from public, anon;
revoke all on function public.desativar_modulo(uuid, text) from public, anon;
revoke all on function public.modulo_ativo(uuid, text) from public, anon;
revoke all on function public.obter_assinatura(uuid) from public, anon;
grant execute on function public.ativar_modulo(uuid, text) to authenticated;
grant execute on function public.desativar_modulo(uuid, text) to authenticated;
grant execute on function public.modulo_ativo(uuid, text) to authenticated;
grant execute on function public.obter_assinatura(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Finalizacao de venda do PDV com calculo server-side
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
  v_perfil public.perfis%rowtype;
  v_org uuid;
  v_prod public.produtos%rowtype;
  v_item jsonb;
  v_item_atual jsonb;
  v_itens_norm jsonb := '[]'::jsonb;
  v_itens_finais jsonb := '[]'::jsonb;
  v_estoque_usado jsonb := '{}'::jsonb;
  v_mov record;
  v_forma text;
  v_cliente text;
  v_parcelas int;
  v_produto_id uuid;
  v_qtd int;
  v_qtd_num numeric;
  v_qtd_acumulada int;
  v_qtd_linha int;
  v_preco_unit numeric;
  v_subtotal numeric;
  v_subtotal_total numeric := 0;
  v_desconto numeric;
  v_total_final numeric;
  v_id uuid;
  v_idx int;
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
begin
  select * into v_perfil from public.perfis where id = auth.uid();
  if not found or v_perfil.organizacao_id is null then
    raise exception 'Usuario sem perfil ou organizacao';
  end if;
  v_org := v_perfil.organizacao_id;

  v_forma := left(trim(coalesce(p_forma, '')), 30);
  if v_forma = '' then
    raise exception 'Forma de pagamento obrigatoria';
  end if;

  v_parcelas := greatest(coalesce(p_parcelas, 1), 1);
  v_cliente := coalesce(
    nullif(left(trim(coalesce(p_cliente, '')), 120), ''),
    'Consumidor Final'
  );

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;
  if jsonb_array_length(p_itens) > 100 then
    raise exception 'Carrinho muito grande';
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
      and p.organizacao_id = v_org;

    if not found then
      raise exception 'Produto nao encontrado nesta organizacao: %', v_produto_id;
    end if;

    if coalesce(v_prod.cardapio_controlar_estoque, true) then
      v_qtd_acumulada := coalesce((v_estoque_usado ->> v_prod.id::text)::int, 0) + v_qtd;
      if coalesce(v_prod.estoque, 0) < v_qtd_acumulada then
        raise exception 'Estoque insuficiente para %', v_prod.nome;
      end if;
      v_estoque_usado := jsonb_set(
        v_estoque_usado,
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
    v_subtotal_total := round(v_subtotal_total + v_subtotal, 2);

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

  v_desconto := round(coalesce(p_desconto, 0), 2);
  if v_desconto < 0 then
    raise exception 'Desconto invalido';
  end if;
  if v_desconto > v_subtotal_total then
    raise exception 'Desconto maior que o subtotal';
  end if;

  v_n_itens := jsonb_array_length(v_itens_norm);
  v_s_total_cents := round(v_subtotal_total * 100)::bigint;
  v_d_cents := round(v_desconto * 100)::bigint;
  v_total_cents := v_s_total_cents - v_d_cents;

  -- Distribui o desconto em centavos: parte inteira proporcional + resto por
  -- maior fracao, garantindo que nenhuma linha fique negativa e que a soma
  -- dos subtotais finais feche exatamente com v_total_cents.
  for v_idx in 0..v_n_itens - 1 loop
    v_item_atual := v_itens_norm -> v_idx;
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
      case when v_s_total_cents > 0 and v_d_cents > 0
           then (v_d_cents * v_sub_cents) % v_s_total_cents
           else 0 end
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

  for v_idx in 0..v_n_itens - 1 loop
    v_item_atual := v_itens_norm -> v_idx;
    v_qtd_linha := (v_item_atual ->> 'qtd')::int;
    v_linha_final_cents := v_subtotais_cents[v_idx + 1] - v_desc_cents[v_idx + 1];
    v_linha_final := v_linha_final_cents::numeric / 100;
    v_preco_final := round(v_linha_final / v_qtd_linha, 6);

    v_itens_finais := v_itens_finais || jsonb_build_array(
      jsonb_set(
        jsonb_set(v_item_atual, '{subtotal}', to_jsonb(v_linha_final), false),
        '{preco_unitario}',
        to_jsonb(v_preco_final),
        false
      )
    );
  end loop;

  v_total_final := v_total_cents::numeric / 100;

  for v_mov in
    select e.k::uuid as pid, e.val::int as qtd
    from jsonb_each_text(v_estoque_usado) as e(k, val)
  loop
    update public.produtos
       set estoque = coalesce(estoque, 0) - v_mov.qtd
     where id = v_mov.pid
       and organizacao_id = v_org
       and coalesce(estoque, 0) >= v_mov.qtd;

    if not found then
      raise exception 'Estoque insuficiente para o produto %', v_mov.pid;
    end if;
  end loop;

  insert into public.vendas (
    organizacao_id, cliente, cliente_nome, total, forma_pagamento, pagamento,
    tipo_pagamento, parcelas, data_venda, status, origem
  ) values (
    v_org, v_cliente, v_cliente, v_total_final, v_forma, v_forma,
    v_forma, v_parcelas, now(), 'concluida', 'pdv'
  )
  returning id into v_id;

  insert into public.venda_itens (
    venda_id, produto_id, nome_produto, qtd, quantidade, preco_unitario,
    subtotal, opcoes, observacoes, organizacao_id
  )
  select
    v_id,
    (x.item ->> 'produto_id')::uuid,
    x.item ->> 'nome_produto',
    (x.item ->> 'qtd')::int,
    (x.item ->> 'qtd')::int,
    (x.item ->> 'preco_unitario')::numeric,
    (x.item ->> 'subtotal')::numeric,
    nullif(x.item -> 'opcoes', 'null'::jsonb),
    nullif(x.item ->> 'observacoes', ''),
    v_org
  from jsonb_array_elements(v_itens_finais) as x(item);

  return v_id;
end;
$$;

create or replace function public.finalizar_venda_pdv(
  p_itens jsonb,
  p_forma text,
  p_parcelas integer default 1,
  p_cliente text default 'Consumidor Final'
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.finalizar_venda_pdv_v2(p_itens, p_forma, p_parcelas, p_cliente, 0);
$$;

revoke all on function public.finalizar_venda_pdv_v2(jsonb, text, integer, text, numeric) from public, anon;
revoke all on function public.finalizar_venda_pdv(jsonb, text, integer, text) from public, anon;
grant execute on function public.finalizar_venda_pdv_v2(jsonb, text, integer, text, numeric) to authenticated;
grant execute on function public.finalizar_venda_pdv(jsonb, text, integer, text) to authenticated;

create or replace function public.aceitar_pedido_online(p_venda_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_prod public.produtos%rowtype;
  v_item record;
begin
  select * into v_venda
  from public.vendas
  where id = p_venda_id
  for update;

  if not found then
    raise exception 'Pedido nao encontrado';
  end if;

  if v_venda.organizacao_id is null
     or not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Sem permissao para esta organizacao';
  end if;

  if v_venda.origem is distinct from 'online' then
    raise exception 'Venda nao e um pedido online';
  end if;

  if v_venda.status is distinct from 'pendente_aprovacao' then
    raise exception 'Pedido ja processado ou invalido';
  end if;

  for v_item in
    select vi.produto_id, vi.qtd
    from public.venda_itens vi
    where vi.venda_id = v_venda.id
    order by vi.produto_id
  loop
    if v_item.produto_id is null then
      continue;
    end if;

    if v_item.qtd is null or v_item.qtd <= 0 then
      raise exception 'Quantidade invalida';
    end if;

    select * into v_prod
    from public.produtos p
    where p.id = v_item.produto_id
      and p.organizacao_id = v_venda.organizacao_id
    for update;

    if not found then
      raise exception 'Produto invalido no pedido';
    end if;

    if coalesce(v_prod.cardapio_controlar_estoque, true) then
      if coalesce(v_prod.estoque, 0) < v_item.qtd then
        raise exception 'Estoque insuficiente para %', v_prod.nome;
      end if;
      update public.produtos
         set estoque = coalesce(estoque, 0) - v_item.qtd
       where id = v_prod.id;
    end if;
  end loop;

  update public.vendas
     set status = 'concluida'
   where id = v_venda.id;

  return jsonb_build_object('id', v_venda.id, 'status', 'concluida');
end;
$$;

revoke all on function public.aceitar_pedido_online(uuid) from public, anon;
grant execute on function public.aceitar_pedido_online(uuid) to authenticated;

create or replace function public.remover_usuario_da_organizacao(
  p_usuario_id uuid,
  p_organizacao_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cargo text;
begin
  if p_usuario_id is null or p_organizacao_id is null then
    raise exception 'Usuario ou organizacao invalidos';
  end if;

  if not public.app_is_org_admin(p_organizacao_id) then
    raise exception 'Sem permissao para remover usuarios desta organizacao';
  end if;

  if p_usuario_id = auth.uid() then
    raise exception 'Nao e permitido remover o proprio usuario';
  end if;

  select p.cargo into v_cargo
  from public.perfis p
  where p.id = p_usuario_id
  for update;

  if not found then
    raise exception 'Usuario nao encontrado';
  end if;

  if v_cargo = 'super_admin' and not public.app_is_super_admin() then
    raise exception 'Sem permissao para remover super_admin';
  end if;

  delete from public.usuario_empresas ue
  where ue.usuario_id = p_usuario_id
    and ue.organizacao_id = p_organizacao_id;

  update public.perfis p
     set organizacao_id = null,
         is_admin = false,
         cargo = case when p.cargo = 'super_admin' then p.cargo else 'vendedor' end
   where p.id = p_usuario_id
     and p.organizacao_id = p_organizacao_id;

  return jsonb_build_object('usuario_id', p_usuario_id, 'organizacao_id', p_organizacao_id);
end;
$$;

revoke all on function public.remover_usuario_da_organizacao(uuid, uuid) from public, anon;
grant execute on function public.remover_usuario_da_organizacao(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. RPCs financeiras: wrappers verificam permissao antes da implementacao legada
-- ---------------------------------------------------------------------------
alter function public.registrar_baixa(uuid, uuid, numeric, date, text, uuid, numeric, text)
  rename to registrar_baixa_legacy;
revoke all on function public.registrar_baixa_legacy(uuid, uuid, numeric, date, text, uuid, numeric, text)
  from public, anon, authenticated;

create or replace function public.registrar_baixa(
  p_organizacao_id uuid,
  p_titulo_id uuid,
  p_valor numeric,
  p_data date,
  p_forma_pagamento text default null,
  p_conta_id uuid default null,
  p_taxa numeric default 0,
  p_origem_baixa_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissao financeira para esta organizacao';
  end if;
  return public.registrar_baixa_legacy(
    p_organizacao_id, p_titulo_id, p_valor, p_data,
    p_forma_pagamento, p_conta_id, p_taxa, p_origem_baixa_id
  );
end;
$$;

revoke all on function public.registrar_baixa(uuid, uuid, numeric, date, text, uuid, numeric, text) from public, anon;
grant execute on function public.registrar_baixa(uuid, uuid, numeric, date, text, uuid, numeric, text) to authenticated;

alter function public.estornar_baixa(uuid, uuid, text)
  rename to estornar_baixa_legacy;
revoke all on function public.estornar_baixa_legacy(uuid, uuid, text)
  from public, anon, authenticated;

create or replace function public.estornar_baixa(
  p_organizacao_id uuid,
  p_baixa_id uuid,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissao financeira para esta organizacao';
  end if;
  perform public.estornar_baixa_legacy(p_organizacao_id, p_baixa_id, p_motivo);
end;
$$;

revoke all on function public.estornar_baixa(uuid, uuid, text) from public, anon;
grant execute on function public.estornar_baixa(uuid, uuid, text) to authenticated;

alter function public.cancelar_titulo(uuid, uuid, text)
  rename to cancelar_titulo_legacy;
revoke all on function public.cancelar_titulo_legacy(uuid, uuid, text)
  from public, anon, authenticated;

create or replace function public.cancelar_titulo(
  p_organizacao_id uuid,
  p_titulo_id uuid,
  p_motivo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissao financeira para esta organizacao';
  end if;
  perform public.cancelar_titulo_legacy(p_organizacao_id, p_titulo_id, p_motivo);
end;
$$;

revoke all on function public.cancelar_titulo(uuid, uuid, text) from public, anon;
grant execute on function public.cancelar_titulo(uuid, uuid, text) to authenticated;

alter function public.criar_transferencia(uuid, uuid, uuid, numeric, date, text)
  rename to criar_transferencia_legacy;
revoke all on function public.criar_transferencia_legacy(uuid, uuid, uuid, numeric, date, text)
  from public, anon, authenticated;

create or replace function public.criar_transferencia(
  p_organizacao_id uuid,
  p_conta_origem_id uuid,
  p_conta_destino_id uuid,
  p_valor numeric,
  p_data date,
  p_descricao text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissao financeira para esta organizacao';
  end if;
  return public.criar_transferencia_legacy(
    p_organizacao_id, p_conta_origem_id, p_conta_destino_id,
    p_valor, p_data, p_descricao
  );
end;
$$;

revoke all on function public.criar_transferencia(uuid, uuid, uuid, numeric, date, text) from public, anon;
grant execute on function public.criar_transferencia(uuid, uuid, uuid, numeric, date, text) to authenticated;

alter function public.gerar_titulos_recorrencia(uuid, date)
  rename to gerar_titulos_recorrencia_legacy;
revoke all on function public.gerar_titulos_recorrencia_legacy(uuid, date)
  from public, anon, authenticated;

create or replace function public.gerar_titulos_recorrencia(
  p_organizacao_id uuid,
  p_ate date default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissao financeira para esta organizacao';
  end if;
  return public.gerar_titulos_recorrencia_legacy(p_organizacao_id, p_ate);
end;
$$;

revoke all on function public.gerar_titulos_recorrencia(uuid, date) from public, anon;
grant execute on function public.gerar_titulos_recorrencia(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 6.1. Assinatura publica de OS por token (substitui policies publicas)
-- ---------------------------------------------------------------------------
create or replace function public.obter_ordem_servico_publica(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_os public.ordens_servico%rowtype;
  v_itens jsonb;
begin
  if p_token is null or btrim(p_token) = '' then
    raise exception 'Link invalido ou OS nao encontrada';
  end if;

  select * into v_os
  from public.ordens_servico
  where signature_token = p_token;

  if not found then
    raise exception 'Link invalido ou OS nao encontrada';
  end if;

  if v_os.signature_token_expires_at is null
     or v_os.signature_token_expires_at < now() then
    raise exception 'Link de assinatura expirado';
  end if;

  if v_os.status is distinct from 'aguardando_assinatura' then
    raise exception 'OS ja foi assinada ou esta em outro status';
  end if;

  select coalesce(jsonb_agg(to_jsonb(i) order by i.id), '[]'::jsonb)
    into v_itens
  from public.ordem_servico_itens i
  where i.ordem_servico_id = v_os.id;

  return to_jsonb(v_os) || jsonb_build_object('ordem_servico_itens', v_itens);
end;
$$;

create or replace function public.assinar_ordem_servico_publica(
  p_token text,
  p_nome text,
  p_cpf text,
  p_cargo text,
  p_assinatura text,
  p_ip text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_os public.ordens_servico%rowtype;
begin
  if p_token is null or btrim(p_token) = '' then
    raise exception 'Link invalido ou OS nao encontrada';
  end if;

  if p_nome is null or btrim(p_nome) = '' then
    raise exception 'Nome obrigatorio';
  end if;

  if p_assinatura is null or btrim(p_assinatura) = '' then
    raise exception 'Assinatura obrigatoria';
  end if;

  select * into v_os
  from public.ordens_servico
  where signature_token = p_token
  for update;

  if not found then
    raise exception 'Link invalido ou OS nao encontrada';
  end if;

  if v_os.signature_token_expires_at is null
     or v_os.signature_token_expires_at < now() then
    raise exception 'Link de assinatura expirado';
  end if;

  if v_os.status is distinct from 'aguardando_assinatura' then
    raise exception 'OS ja foi assinada ou esta em outro status';
  end if;

  update public.ordens_servico
     set status = 'assinada',
         assinante_nome = btrim(p_nome),
         assinante_cpf = nullif(btrim(coalesce(p_cpf, '')), ''),
         assinante_cargo = nullif(btrim(coalesce(p_cargo, '')), ''),
         responsavel_assinatura = p_assinatura,
         assinante_ip = p_ip,
         assinado_em = now(),
         data_conclusao = now(),
         updated_at = now()
   where id = v_os.id
  returning * into v_os;

  return to_jsonb(v_os);
end;
$$;

revoke all on function public.obter_ordem_servico_publica(text) from public, anon;
grant execute on function public.obter_ordem_servico_publica(text) to anon, authenticated;
revoke all on function public.assinar_ordem_servico_publica(text, text, text, text, text, text) from public, anon;
grant execute on function public.assinar_ordem_servico_publica(text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Endurecimento de grants das funcoes internas/auxiliares
-- ---------------------------------------------------------------------------
revoke all on function public.transferir_estoque(uuid, uuid, uuid, uuid, integer, text)
  from public, anon;
grant execute on function public.transferir_estoque(uuid, uuid, uuid, uuid, integer, text)
  to authenticated;

-- Usadas em policies RLS: precisam continuar executaveis por authenticated, mas
-- nunca por anon/public.
revoke all on function public.financeiro_org_atual() from public, anon;
grant execute on function public.financeiro_org_atual() to authenticated;
revoke all on function public.financeiro_tem_permissao() from public, anon;
grant execute on function public.financeiro_tem_permissao() to authenticated;

-- Helpers internos: chamados apenas por funcoes SECURITY DEFINER/triggers.
revoke all on function public.financeiro_achar_categoria(uuid, text)
  from public, anon, authenticated;
revoke all on function public.financeiro_conta_por_forma(uuid, text)
  from public, anon, authenticated;
revoke all on function public.financeiro_grupo_categoria(uuid)
  from public, anon, authenticated;
revoke all on function public.financeiro_periodo_fechado(uuid, date)
  from public, anon, authenticated;
revoke all on function public.financeiro_recalcular_titulo(uuid, uuid)
  from public, anon, authenticated;

commit;
