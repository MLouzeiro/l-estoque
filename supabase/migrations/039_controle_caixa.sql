-- 039 — Controle de caixa do PDV (abertura, sangria/reforço e fechamento conferido)
-- Aditiva: cria 2 tabelas novas (só leitura via RLS) e RPCs security definer.
-- Não altera vendas, financeiro nem migrations anteriores. Vender continua funcionando sem caixa aberto.
--
-- Esperado no fechamento = vendas PAGAS com pagamento_confirmado_em dentro do período do caixa
-- (sem canceladas), descontando o sinal já pago antes, + sinais confirmados no período.
-- Dinheiro esperado = fundo de troco + vendas em dinheiro + reforços − sangrias.
-- Formas: dinheiro | pix | cartao (debito, credito, cartao) | outros.

-- ---------------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------------
create table if not exists public.caixa_sessoes (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  status text not null default 'aberto' check (status in ('aberto', 'fechado')),
  aberto_em timestamptz not null default now(),
  aberto_por uuid,
  aberto_por_nome text,
  valor_abertura numeric(12,2) not null default 0 check (valor_abertura >= 0),
  observacao_abertura text,
  fechado_em timestamptz,
  fechado_por uuid,
  fechado_por_nome text,
  esperado jsonb,
  contado jsonb,
  diferenca numeric(12,2),
  observacao_fechamento text,
  created_at timestamptz not null default now()
);

-- Um caixa aberto por empresa.
create unique index if not exists uq_caixa_sessoes_aberto
  on public.caixa_sessoes (organizacao_id) where status = 'aberto';
create index if not exists idx_caixa_sessoes_org_data
  on public.caixa_sessoes (organizacao_id, aberto_em desc);

create table if not exists public.caixa_movimentos (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  sessao_id uuid not null references public.caixa_sessoes(id) on delete cascade,
  tipo text not null check (tipo in ('sangria', 'reforco')),
  valor numeric(12,2) not null check (valor > 0),
  motivo text,
  criado_por uuid,
  criado_por_nome text,
  created_at timestamptz not null default now()
);
create index if not exists idx_caixa_movimentos_sessao
  on public.caixa_movimentos (sessao_id, created_at);

alter table public.caixa_sessoes enable row level security;
alter table public.caixa_movimentos enable row level security;

drop policy if exists caixa_sessoes_select on public.caixa_sessoes;
create policy caixa_sessoes_select on public.caixa_sessoes
for select to authenticated using (public.app_can_access_org(organizacao_id));

drop policy if exists caixa_movimentos_select on public.caixa_movimentos;
create policy caixa_movimentos_select on public.caixa_movimentos
for select to authenticated using (public.app_can_access_org(organizacao_id));

-- Escrita só pelas RPCs abaixo.
revoke all on table public.caixa_sessoes from public, anon, authenticated;
revoke all on table public.caixa_movimentos from public, anon, authenticated;
grant select on table public.caixa_sessoes to authenticated;
grant select on table public.caixa_movimentos to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Helpers internos
-- ---------------------------------------------------------------------------
create or replace function public.app_caixa_grupo_forma(p_forma text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(coalesce(p_forma, '')) in ('dinheiro', 'especie') then 'dinheiro'
    when lower(coalesce(p_forma, '')) = 'pix' then 'pix'
    when lower(coalesce(p_forma, '')) in ('debito', 'credito', 'cartao', 'cartao_credito', 'cartao_debito') then 'cartao'
    else 'outros'
  end;
$$;

create or replace function public.app_caixa_nome_usuario()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(trim(p.nome), '') from public.perfis p where p.id = auth.uid();
$$;

-- Resumo (esperado) de uma sessão, até o fechamento ou até agora.
create or replace function public.app_caixa_resumo(p_sessao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.caixa_sessoes%rowtype;
  v_fim timestamptz;
  v_vendas jsonb;
  v_sinais jsonb;
  v_qtd integer;
  v_sangrias numeric(12,2);
  v_reforcos numeric(12,2);
  v_din numeric(12,2);
  v_pix numeric(12,2);
  v_cartao numeric(12,2);
  v_outros numeric(12,2);
begin
  select * into s from public.caixa_sessoes where id = p_sessao_id;
  if not found then
    return null;
  end if;
  v_fim := coalesce(s.fechado_em, now());

  -- Pagamento final: total menos o sinal pago antes.
  select coalesce(jsonb_object_agg(g, t), '{}'::jsonb), coalesce(sum(q), 0)::integer
    into v_vendas, v_qtd
    from (
      select public.app_caixa_grupo_forma(coalesce(v.forma_pagamento, v.pagamento)) as g,
             round(sum(greatest(coalesce(v.total, 0)
                   - case when v.sinal_pago_em is not null then coalesce(v.sinal_valor, 0) else 0 end, 0)), 2) as t,
             count(*) as q
        from public.vendas v
       where v.organizacao_id = s.organizacao_id
         and v.pagamento_status = 'pago'
         and v.pagamento_confirmado_em >= s.aberto_em
         and v.pagamento_confirmado_em < v_fim
         and coalesce(v.status, '') not in ('cancelada', 'cancelado')
       group by 1
    ) x;

  -- Sinais de encomenda confirmados no período.
  select coalesce(jsonb_object_agg(g, t), '{}'::jsonb)
    into v_sinais
    from (
      select public.app_caixa_grupo_forma(v.sinal_forma) as g, round(sum(coalesce(v.sinal_valor, 0)), 2) as t
        from public.vendas v
       where v.organizacao_id = s.organizacao_id
         and v.sinal_pago_em >= s.aberto_em
         and v.sinal_pago_em < v_fim
         and coalesce(v.status, '') not in ('cancelada', 'cancelado')
       group by 1
    ) y;

  select coalesce(sum(valor) filter (where tipo = 'sangria'), 0),
         coalesce(sum(valor) filter (where tipo = 'reforco'), 0)
    into v_sangrias, v_reforcos
    from public.caixa_movimentos where sessao_id = s.id;

  v_din := coalesce((v_vendas ->> 'dinheiro')::numeric, 0) + coalesce((v_sinais ->> 'dinheiro')::numeric, 0);
  v_pix := coalesce((v_vendas ->> 'pix')::numeric, 0) + coalesce((v_sinais ->> 'pix')::numeric, 0);
  v_cartao := coalesce((v_vendas ->> 'cartao')::numeric, 0) + coalesce((v_sinais ->> 'cartao')::numeric, 0);
  v_outros := coalesce((v_vendas ->> 'outros')::numeric, 0) + coalesce((v_sinais ->> 'outros')::numeric, 0);

  return jsonb_build_object(
    'abertura', s.valor_abertura,
    'vendas_dinheiro', v_din,
    'pix', v_pix,
    'cartao', v_cartao,
    'outros', v_outros,
    'sangrias', v_sangrias,
    'reforcos', v_reforcos,
    'dinheiro', round(s.valor_abertura + v_din + v_reforcos - v_sangrias, 2),
    'total_vendas', round(v_din + v_pix + v_cartao + v_outros, 2),
    'qtd_vendas', v_qtd,
    'calculado_em', now()
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. RPCs
-- ---------------------------------------------------------------------------
create or replace function public.caixa_sessao_atual(p_organizacao_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.caixa_sessoes%rowtype;
begin
  if not coalesce(public.app_can_access_org(p_organizacao_id), false) then
    raise exception 'Sem acesso a esta empresa.' using errcode = '42501';
  end if;
  select * into s from public.caixa_sessoes
   where organizacao_id = p_organizacao_id and status = 'aberto';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'sessao', to_jsonb(s),
    'movimentos', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at)
        from public.caixa_movimentos m where m.sessao_id = s.id
    ), '[]'::jsonb),
    'resumo', public.app_caixa_resumo(s.id)
  );
end;
$$;

create or replace function public.caixa_abrir(p_organizacao_id uuid, p_valor_abertura numeric, p_observacao text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_valor numeric(12,2) := round(coalesce(p_valor_abertura, 0), 2);
begin
  if not coalesce(public.app_can_access_org(p_organizacao_id), false) then
    raise exception 'Sem acesso a esta empresa.' using errcode = '42501';
  end if;
  if v_valor < 0 or v_valor > 1000000 then
    raise exception 'Valor de abertura inválido.';
  end if;
  if exists (select 1 from public.caixa_sessoes where organizacao_id = p_organizacao_id and status = 'aberto') then
    raise exception 'Já existe um caixa aberto. Feche o caixa atual antes de abrir outro.';
  end if;
  insert into public.caixa_sessoes (organizacao_id, aberto_por, aberto_por_nome, valor_abertura, observacao_abertura)
  values (p_organizacao_id, auth.uid(), public.app_caixa_nome_usuario(), v_valor, nullif(left(trim(coalesce(p_observacao, '')), 300), ''))
  returning id into v_id;
  return public.caixa_sessao_atual(p_organizacao_id);
exception when unique_violation then
  raise exception 'Já existe um caixa aberto. Feche o caixa atual antes de abrir outro.';
end;
$$;

create or replace function public.caixa_movimentar(p_organizacao_id uuid, p_tipo text, p_valor numeric, p_motivo text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.caixa_sessoes%rowtype;
  v_valor numeric(12,2) := round(coalesce(p_valor, 0), 2);
  v_resumo jsonb;
begin
  if not coalesce(public.app_can_access_org(p_organizacao_id), false) then
    raise exception 'Sem acesso a esta empresa.' using errcode = '42501';
  end if;
  if p_tipo not in ('sangria', 'reforco') then
    raise exception 'Tipo de movimento inválido.';
  end if;
  if v_valor <= 0 or v_valor > 1000000 then
    raise exception 'Informe um valor maior que zero.';
  end if;
  select * into s from public.caixa_sessoes
   where organizacao_id = p_organizacao_id and status = 'aberto' for update;
  if not found then
    raise exception 'Nenhum caixa aberto. Abra o caixa primeiro.';
  end if;
  if p_tipo = 'sangria' then
    v_resumo := public.app_caixa_resumo(s.id);
    if v_valor > coalesce((v_resumo ->> 'dinheiro')::numeric, 0) then
      raise exception 'Sangria maior que o dinheiro esperado no caixa (R$ %).', to_char(coalesce((v_resumo ->> 'dinheiro')::numeric, 0), 'FM999G999G990D00');
    end if;
  end if;
  insert into public.caixa_movimentos (organizacao_id, sessao_id, tipo, valor, motivo, criado_por, criado_por_nome)
  values (p_organizacao_id, s.id, p_tipo, v_valor, nullif(left(trim(coalesce(p_motivo, '')), 200), ''), auth.uid(), public.app_caixa_nome_usuario());
  return public.caixa_sessao_atual(p_organizacao_id);
end;
$$;

-- p_contado: {"dinheiro": 350.50, "pix": 120, "cartao": 89.9, "outros": 0}
create or replace function public.caixa_fechar(p_organizacao_id uuid, p_contado jsonb, p_observacao text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.caixa_sessoes%rowtype;
  v_esperado jsonb;
  v_contado jsonb;
  v_dif numeric(12,2);
  k text;
  v numeric;
begin
  if not coalesce(public.app_can_access_org(p_organizacao_id), false) then
    raise exception 'Sem acesso a esta empresa.' using errcode = '42501';
  end if;
  select * into s from public.caixa_sessoes
   where organizacao_id = p_organizacao_id and status = 'aberto' for update;
  if not found then
    raise exception 'Nenhum caixa aberto para fechar.';
  end if;

  v_contado := '{}'::jsonb;
  foreach k in array array['dinheiro', 'pix', 'cartao', 'outros'] loop
    begin
      v := round(coalesce(nullif(p_contado ->> k, '')::numeric, 0), 2);
    exception when others then
      raise exception 'Valor contado inválido em %.', k;
    end;
    if v < 0 or v > 10000000 then
      raise exception 'Valor contado inválido em %.', k;
    end if;
    v_contado := v_contado || jsonb_build_object(k, v);
  end loop;

  v_esperado := public.app_caixa_resumo(s.id);
  v_dif := round(
      (v_contado ->> 'dinheiro')::numeric + (v_contado ->> 'pix')::numeric
    + (v_contado ->> 'cartao')::numeric + (v_contado ->> 'outros')::numeric
    - (v_esperado ->> 'dinheiro')::numeric - (v_esperado ->> 'pix')::numeric
    - (v_esperado ->> 'cartao')::numeric - (v_esperado ->> 'outros')::numeric, 2);

  update public.caixa_sessoes
     set status = 'fechado',
         fechado_em = now(),
         fechado_por = auth.uid(),
         fechado_por_nome = public.app_caixa_nome_usuario(),
         esperado = v_esperado,
         contado = v_contado,
         diferenca = v_dif,
         observacao_fechamento = nullif(left(trim(coalesce(p_observacao, '')), 500), '')
   where id = s.id;

  select * into s from public.caixa_sessoes where id = s.id;
  return to_jsonb(s);
end;
$$;

revoke all on function public.app_caixa_grupo_forma(text) from public, anon;
revoke all on function public.app_caixa_nome_usuario() from public, anon, authenticated;
revoke all on function public.app_caixa_resumo(uuid) from public, anon, authenticated;
revoke all on function public.caixa_sessao_atual(uuid) from public, anon;
revoke all on function public.caixa_abrir(uuid, numeric, text) from public, anon;
revoke all on function public.caixa_movimentar(uuid, text, numeric, text) from public, anon;
revoke all on function public.caixa_fechar(uuid, jsonb, text) from public, anon;
grant execute on function public.app_caixa_grupo_forma(text) to authenticated;
grant execute on function public.caixa_sessao_atual(uuid) to authenticated;
grant execute on function public.caixa_abrir(uuid, numeric, text) to authenticated;
grant execute on function public.caixa_movimentar(uuid, text, numeric, text) to authenticated;
grant execute on function public.caixa_fechar(uuid, jsonb, text) to authenticated;

notify pgrst, 'reload schema';

-- Conferência: deve listar 4 funções
-- select proname from pg_proc where proname in ('caixa_sessao_atual','caixa_abrir','caixa_movimentar','caixa_fechar');
