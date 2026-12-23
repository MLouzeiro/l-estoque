-- =====================================================================
-- 036_conciliacao_bancaria.sql
--
-- Guarda a conciliação bancária feita na aba Financeiro → Conciliação.
-- 1) Tabela conciliacoes_bancarias (uma por conta/período salvo), com o
--    resumo e as pendências (só no extrato / só no sistema) em jsonb.
-- 2) titulo_baixas.conciliacao_id / conciliado_em: marca as baixas que
--    bateram com o extrato. Os campos financeiros da baixa continuam
--    imutáveis (trg_baixa_before_update não olha estas colunas).
-- 3) RPC financeiro_salvar_conciliacao e financeiro_desfazer_conciliacao
--    (security definer, exigem app_pode_financeiro). Sem insert/update
--    direto pela API: a tabela só tem política de leitura.
--
-- Aditiva e idempotente. Não depende da 035.
-- COMO RODAR: Supabase SQL Editor, arquivo inteiro.
-- =====================================================================
begin;

-- 1) Tabela
create table if not exists public.conciliacoes_bancarias (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  conta_id uuid not null references public.contas_financeiras(id),
  periodo_de date not null,
  periodo_ate date not null,
  saldo_extrato numeric(14,2),
  saldo_sistema numeric(14,2) not null default 0,
  diferenca numeric(14,2),
  status text not null default 'com_pendencias',
  arquivo_nome text,
  resumo jsonb not null default '{}'::jsonb,
  qtd_baixas integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  desfeita_em timestamptz,
  desfeita_por uuid,
  constraint conciliacoes_periodo_check check (periodo_ate >= periodo_de),
  constraint conciliacoes_status_check check (status in ('conciliada', 'com_pendencias', 'desfeita'))
);

create index if not exists conciliacoes_org_conta_idx
  on public.conciliacoes_bancarias (organizacao_id, conta_id, periodo_ate desc);

alter table public.conciliacoes_bancarias enable row level security;

drop policy if exists conciliacoes_sel on public.conciliacoes_bancarias;
create policy conciliacoes_sel on public.conciliacoes_bancarias
  for select to authenticated
  using (public.app_pode_financeiro(organizacao_id));
-- Sem políticas de insert/update/delete: escrita só pelas RPCs abaixo.

revoke all on public.conciliacoes_bancarias from anon;
grant select on public.conciliacoes_bancarias to authenticated;

-- 2) Marcação nas baixas
alter table public.titulo_baixas add column if not exists conciliacao_id uuid
  references public.conciliacoes_bancarias(id) on delete set null;
alter table public.titulo_baixas add column if not exists conciliado_em timestamptz;

create index if not exists titulo_baixas_conciliacao_idx
  on public.titulo_baixas (conciliacao_id) where conciliacao_id is not null;

-- 3a) Salvar conciliação
create or replace function public.financeiro_salvar_conciliacao(
  p_organizacao_id uuid,
  p_conta_id uuid,
  p_de date,
  p_ate date,
  p_saldo_extrato numeric,
  p_saldo_sistema numeric,
  p_arquivo text,
  p_resumo jsonb,
  p_baixas uuid[]
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_marcadas integer := 0;
  v_pendencias integer;
  v_diferenca numeric(14,2);
  v_status text;
begin
  if not public.app_pode_financeiro(p_organizacao_id) then
    raise exception 'Sem permissão para o financeiro desta empresa.' using errcode = '42501';
  end if;
  if p_de is null or p_ate is null or p_ate < p_de then
    raise exception 'Período da conciliação inválido.' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.contas_financeiras c
    where c.id = p_conta_id and c.organizacao_id = p_organizacao_id
  ) then
    raise exception 'Conta financeira não encontrada nesta empresa.' using errcode = 'P0001';
  end if;

  v_pendencias := coalesce((p_resumo->>'soNoExtrato')::int, 0)
                + coalesce((p_resumo->>'soNoSistema')::int, 0)
                + coalesce((p_resumo->>'sugeridos')::int, 0);
  v_diferenca := case when p_saldo_extrato is null then null
                      else round(p_saldo_extrato - coalesce(p_saldo_sistema, 0), 2) end;
  v_status := case when v_diferenca = 0 and v_pendencias = 0 then 'conciliada' else 'com_pendencias' end;

  insert into public.conciliacoes_bancarias (
    organizacao_id, conta_id, periodo_de, periodo_ate, saldo_extrato, saldo_sistema,
    diferenca, status, arquivo_nome, resumo
  ) values (
    p_organizacao_id, p_conta_id, p_de, p_ate, p_saldo_extrato, coalesce(p_saldo_sistema, 0),
    v_diferenca, v_status, left(coalesce(p_arquivo, ''), 200), coalesce(p_resumo, '{}'::jsonb)
  ) returning id into v_id;

  -- Só marca baixas da própria empresa e conta, válidas e ainda não conciliadas
  update public.titulo_baixas b
     set conciliacao_id = v_id, conciliado_em = now()
   where b.id = any(coalesce(p_baixas, '{}'::uuid[]))
     and b.organizacao_id = p_organizacao_id
     and b.conta_id = p_conta_id
     and b.estornada_em is null
     and b.conciliacao_id is null;
  get diagnostics v_marcadas = row_count;

  update public.conciliacoes_bancarias set qtd_baixas = v_marcadas where id = v_id;

  return jsonb_build_object('id', v_id, 'status', v_status, 'baixas', v_marcadas, 'diferenca', v_diferenca);
end;
$$;

-- 3b) Desfazer conciliação (libera as baixas para conciliar de novo)
create or replace function public.financeiro_desfazer_conciliacao(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_liberadas integer := 0;
begin
  select organizacao_id into v_org
    from public.conciliacoes_bancarias
   where id = p_id and status <> 'desfeita';
  if v_org is null then
    raise exception 'Conciliação não encontrada ou já desfeita.' using errcode = 'P0001';
  end if;
  if not public.app_pode_financeiro(v_org) then
    raise exception 'Sem permissão para o financeiro desta empresa.' using errcode = '42501';
  end if;

  update public.titulo_baixas
     set conciliacao_id = null, conciliado_em = null
   where conciliacao_id = p_id and organizacao_id = v_org;
  get diagnostics v_liberadas = row_count;

  update public.conciliacoes_bancarias
     set status = 'desfeita', desfeita_em = now(), desfeita_por = auth.uid()
   where id = p_id;

  return jsonb_build_object('id', p_id, 'baixas_liberadas', v_liberadas);
end;
$$;

revoke all on function public.financeiro_salvar_conciliacao(uuid, uuid, date, date, numeric, numeric, text, jsonb, uuid[]) from public, anon;
revoke all on function public.financeiro_desfazer_conciliacao(uuid) from public, anon;
grant execute on function public.financeiro_salvar_conciliacao(uuid, uuid, date, date, numeric, numeric, text, jsonb, uuid[]) to authenticated;
grant execute on function public.financeiro_desfazer_conciliacao(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';

-- Conferência (deve voltar 2 colunas, 1 tabela e 2 funções):
-- select column_name from information_schema.columns
--  where table_name = 'titulo_baixas' and column_name in ('conciliacao_id', 'conciliado_em');
-- select to_regclass('public.conciliacoes_bancarias');
-- select proname from pg_proc where proname in ('financeiro_salvar_conciliacao', 'financeiro_desfazer_conciliacao');
