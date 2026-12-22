-- =====================================================================
-- 035_pedido_data_retirada.sql
--
-- Data e horário de retirada/entrega (encomendas) no pedido.
-- 1) vendas.agendado_para (timestamptz, opcional).
-- 2) Configuração por empresa: organizacoes.catalogo_agendamento
--    ('desligado' | 'opcional' | 'obrigatorio') e
--    organizacoes.catalogo_agendamento_horas (antecedência mínima, 0–720 h).
-- 3) RPC pública catalogo_opcoes_agendamento: o catálogo lê só a configuração.
-- 4) RPC pública criar_pedido_catalogo_v3 = v2 + p_agendado_para. Valida a
--    data no servidor e grava pelo trigger BEFORE INSERT (sem UPDATE extra).
-- 5) RPC pedido_definir_agendamento: a equipe da empresa define/altera a data.
-- 6) acompanhar_pedido_publico devolve agendado_para; aviso em tempo real
--    também quando a data muda.
--
-- Aditiva e idempotente. COMO RODAR: Supabase SQL Editor, depois da 034.
-- =====================================================================
begin;

-- 1) Colunas
alter table public.vendas add column if not exists agendado_para timestamptz;
create index if not exists vendas_org_agendado_idx
  on public.vendas (organizacao_id, agendado_para)
  where agendado_para is not null;

alter table public.organizacoes add column if not exists catalogo_agendamento text not null default 'desligado';
alter table public.organizacoes add column if not exists catalogo_agendamento_horas integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'organizacoes_catalogo_agendamento_check') then
    alter table public.organizacoes
      add constraint organizacoes_catalogo_agendamento_check
      check (catalogo_agendamento in ('desligado', 'opcional', 'obrigatorio')
             and catalogo_agendamento_horas between 0 and 720);
  end if;
end $$;

-- 2) Configuração pública (só o necessário)
create or replace function public.catalogo_opcoes_agendamento(p_organizacao_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'modo', o.catalogo_agendamento,
    'antecedencia_horas', o.catalogo_agendamento_horas
  )
  from public.organizacoes o
  where o.id = p_organizacao_id
    and coalesce(o.catalogo_ativo, false) = true
    and coalesce(o.ativo, true) = true;
$$;

revoke all on function public.catalogo_opcoes_agendamento(uuid) from public;
grant execute on function public.catalogo_opcoes_agendamento(uuid) to anon, authenticated, service_role;

-- 3) Validação comum da data (horário de Fortaleza nas mensagens)
create or replace function public.app_validar_agendamento(
  p_organizacao_id uuid,
  p_agendado_para timestamptz,
  p_exigir_regra_catalogo boolean
)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_modo text;
  v_horas integer;
  v_minimo timestamptz;
begin
  select o.catalogo_agendamento, o.catalogo_agendamento_horas
    into v_modo, v_horas
  from public.organizacoes o
  where o.id = p_organizacao_id;

  if p_exigir_regra_catalogo then
    if coalesce(v_modo, 'desligado') = 'desligado' then
      return null; -- empresa não usa: ignora o que vier do cliente
    end if;
    if p_agendado_para is null then
      if v_modo = 'obrigatorio' then
        raise exception 'Escolha a data e o horário de retirada.';
      end if;
      return null;
    end if;
    v_minimo := now() + make_interval(hours => coalesce(v_horas, 0)) - interval '10 minutes';
  else
    if p_agendado_para is null then
      return null;
    end if;
    v_minimo := now() - interval '1 day';
  end if;

  if p_agendado_para < v_minimo then
    raise exception 'Escolha um horário a partir de %.',
      to_char((v_minimo + interval '10 minutes') at time zone 'America/Fortaleza', 'DD/MM "às" HH24:MI');
  end if;
  if p_agendado_para > now() + interval '120 days' then
    raise exception 'Escolha uma data em até 120 dias.';
  end if;
  return p_agendado_para;
end;
$$;

revoke all on function public.app_validar_agendamento(uuid, timestamptz, boolean) from public, anon, authenticated;

-- 4) Trigger que grava a data na criação do pedido online (valor passado pela v3)
create or replace function public.app_vendas_agendado_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_txt text := nullif(current_setting('app.pedido_agendado_para', true), '');
begin
  if v_txt is not null and new.agendado_para is null then
    new.agendado_para := v_txt::timestamptz;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_vendas_agendado_insert on public.vendas;
create trigger trg_vendas_agendado_insert
before insert on public.vendas
for each row execute function public.app_vendas_agendado_insert();

-- 5) Pedido do catálogo com data de retirada/entrega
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
begin
  v_ag := public.app_validar_agendamento(p_organizacao_id, p_agendado_para, true);
  perform set_config('app.pedido_agendado_para', coalesce(v_ag::text, ''), true);
  v_res := public.criar_pedido_catalogo_v2(
    p_organizacao_id, p_cliente, p_telefone, p_endereco,
    p_forma_entrega, p_observacoes, p_itens, p_idempotency_key
  );
  perform set_config('app.pedido_agendado_para', '', true);
  if v_res is not null and jsonb_typeof(v_res) = 'object' then
    v_res := v_res || jsonb_build_object('agendado_para', v_ag);
  end if;
  return v_res;
end;
$$;

revoke all on function public.criar_pedido_catalogo_v3(uuid, text, text, text, text, text, jsonb, text, timestamptz) from public;
grant execute on function public.criar_pedido_catalogo_v3(uuid, text, text, text, text, text, jsonb, text, timestamptz) to anon, authenticated, service_role;

-- 6) Equipe define ou altera a data (null limpa)
create or replace function public.pedido_definir_agendamento(p_venda_id uuid, p_agendado_para timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_venda public.vendas%rowtype;
  v_ag timestamptz;
begin
  select * into v_venda from public.vendas v where v.id = p_venda_id for update;
  if not found or not public.app_can_access_org(v_venda.organizacao_id) then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_venda.status in ('cancelada', 'cancelado') then
    raise exception 'Pedido cancelado não pode ser alterado.';
  end if;

  v_ag := public.app_validar_agendamento(v_venda.organizacao_id, p_agendado_para, false);
  update public.vendas set agendado_para = v_ag where id = v_venda.id;
  return jsonb_build_object('id', v_venda.id, 'agendado_para', v_ag);
end;
$$;

revoke all on function public.pedido_definir_agendamento(uuid, timestamptz) from public, anon;
grant execute on function public.pedido_definir_agendamento(uuid, timestamptz) to authenticated, service_role;

-- 7) Acompanhamento público (mesmo corpo da 034 + agendado_para)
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

revoke all on function public.acompanhar_pedido_publico(uuid) from public;
grant execute on function public.acompanhar_pedido_publico(uuid) to anon, authenticated, service_role;

-- 8) Aviso em tempo real também quando a data muda (mesmo corpo da 034)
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
     and new.agendado_para is not distinct from old.agendado_para then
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

revoke all on function public.avisar_pedido_publico() from public, anon, authenticated;

commit;

-- Conferência:
-- select public.catalogo_opcoes_agendamento('<id da empresa>');
-- select column_name from information_schema.columns where table_name = 'vendas' and column_name = 'agendado_para';
