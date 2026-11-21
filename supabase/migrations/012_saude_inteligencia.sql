-- =====================================================================
-- 012_saude_inteligencia.sql — Inteligência Financeira Contínua
--
-- ADITIVA E REVERSÍVEL. NÃO ALTERA DADOS EXISTENTES.
-- NÃO APLICAR EM PRODUÇÃO SEM AUTORIZAÇÃO EXPLÍCITA.
--
-- Adiciona:
--   * colunas de objetivos (descrição, categoria, prioridade, aporte mensal)
--   * classe de investimento em contas (renda fixa / renda variável)
--   * orçamento mensal por categoria
--   * histórico de aportes e marcos dos objetivos
--   * histórico de alertas/recomendações (com chave de deduplicação)
--   * RLS espelhando as políticas de saude_* (helpers da 010)
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- Espaço: carimbo de atualização para a UI exibir "última atualização"
-- ---------------------------------------------------------------------
alter table saude_espacos
  add column if not exists atualizado_em timestamptz default now();

-- ---------------------------------------------------------------------
-- Contas: classe de investimento (renda fixa / renda variável)
-- ---------------------------------------------------------------------
alter table saude_contas
  add column if not exists classe_investimento text
  check (classe_investimento is null or classe_investimento in ('renda_fixa','renda_variavel'));

-- ---------------------------------------------------------------------
-- Objetivos: campos complementares (aditivos, com defaults seguros)
-- ---------------------------------------------------------------------
alter table saude_metas add column if not exists descricao text;
alter table saude_metas add column if not exists categoria text not null default 'outro';
alter table saude_metas add column if not exists prioridade text not null default 'media'
  check (prioridade in ('alta','media','baixa'));
alter table saude_metas add column if not exists aporte_mensal numeric(12,2) default 0;
alter table saude_metas add column if not exists data_inicial date;
alter table saude_metas add column if not exists atualizado_em timestamptz default now();

-- ---------------------------------------------------------------------
-- Histórico de aportes dos objetivos
-- ---------------------------------------------------------------------
create table if not exists saude_meta_aportes (
  id uuid primary key default gen_random_uuid(),
  meta_id uuid not null references saude_metas(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  data date not null default current_date,
  origem text not null default 'manual',
  observacao text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);
create index if not exists idx_saude_aporte_meta on saude_meta_aportes (meta_id, data desc);

-- ---------------------------------------------------------------------
-- Marcos / etapas dos objetivos
-- ---------------------------------------------------------------------
create table if not exists saude_meta_marcos (
  id uuid primary key default gen_random_uuid(),
  meta_id uuid not null references saude_metas(id) on delete cascade,
  nome text not null,
  valor_alvo numeric(12,2),
  ordem integer not null default 0,
  concluido boolean not null default false,
  concluido_em date,
  created_at timestamptz default now()
);
create index if not exists idx_saude_marco_meta on saude_meta_marcos (meta_id, ordem);

-- ---------------------------------------------------------------------
-- Orçamento mensal por categoria (planejado vs realizado)
-- ---------------------------------------------------------------------
create table if not exists saude_orcamentos (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  mes text not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  categoria text not null,
  valor_planejado numeric(12,2) not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (espaco_id, mes, categoria)
);
create index if not exists idx_saude_orc_espaco_mes on saude_orcamentos (espaco_id, mes);

-- ---------------------------------------------------------------------
-- Histórico de recomendações / alertas gerados
-- ---------------------------------------------------------------------
create table if not exists saude_alertas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  chave text not null,
  tipo text not null,
  severidade text not null default 'info'
    check (severidade in ('critico','alerta','oportunidade','info')),
  titulo text not null,
  motivo text not null,
  dados jsonb not null default '[]'::jsonb,
  impacto_valor numeric(12,2),
  impacto_texto text,
  prazo text,
  confianca numeric(4,3) check (confianca is null or (confianca >= 0 and confianca <= 1)),
  acao text,
  status text not null default 'novo'
    check (status in ('novo','lido','resolvido','ignorado')),
  decisao_motivo text,
  decidido_em timestamptz,
  gerado_em timestamptz default now(),
  updated_at timestamptz default now(),
  unique (espaco_id, chave)
);
alter table saude_alertas add column if not exists decisao_motivo text;
alter table saude_alertas add column if not exists decidido_em timestamptz;
create index if not exists idx_saude_alertas_espaco on saude_alertas (espaco_id, gerado_em desc);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table saude_meta_aportes enable row level security;
alter table saude_meta_marcos enable row level security;
alter table saude_orcamentos enable row level security;
alter table saude_alertas enable row level security;

create or replace function saude_pode_ver_meta(p_meta_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from saude_metas m
    where m.id = p_meta_id and saude_pode_ver_espaco(m.espaco_id)
  )
$f$;

create or replace function saude_e_dono_meta(p_meta_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from saude_metas m
    where m.id = p_meta_id and saude_e_dono_espaco(m.espaco_id)
  )
$f$;

drop policy if exists saude_meta_aportes_select on saude_meta_aportes;
drop policy if exists saude_meta_aportes_write on saude_meta_aportes;
create policy saude_meta_aportes_select on saude_meta_aportes for select
  using (saude_pode_ver_meta(meta_id));
create policy saude_meta_aportes_write on saude_meta_aportes for all
  using (saude_e_dono_meta(meta_id))
  with check (saude_e_dono_meta(meta_id));

drop policy if exists saude_meta_marcos_select on saude_meta_marcos;
drop policy if exists saude_meta_marcos_write on saude_meta_marcos;
create policy saude_meta_marcos_select on saude_meta_marcos for select
  using (saude_pode_ver_meta(meta_id));
create policy saude_meta_marcos_write on saude_meta_marcos for all
  using (saude_e_dono_meta(meta_id))
  with check (saude_e_dono_meta(meta_id));

drop policy if exists saude_orcamentos_select on saude_orcamentos;
drop policy if exists saude_orcamentos_write on saude_orcamentos;
create policy saude_orcamentos_select on saude_orcamentos for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_orcamentos_write on saude_orcamentos for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

drop policy if exists saude_alertas_select on saude_alertas;
drop policy if exists saude_alertas_write on saude_alertas;
create policy saude_alertas_select on saude_alertas for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_alertas_write on saude_alertas for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

-- ---------------------------------------------------------------------
-- DOWN (executar manualmente somente se necessário):
-- DROP TABLE saude_alertas; DROP TABLE saude_orcamentos;
-- DROP TABLE saude_meta_marcos; DROP TABLE saude_meta_aportes;
-- DROP FUNCTION saude_e_dono_meta(uuid); DROP FUNCTION saude_pode_ver_meta(uuid);
-- alter table saude_metas drop column if exists descricao, drop column if exists categoria,
--   drop column if exists prioridade, drop column if exists aporte_mensal,
--   drop column if exists data_inicial, drop column if exists atualizado_em;
-- alter table saude_contas drop column if exists classe_investimento;
-- alter table saude_espacos drop column if exists atualizado_em;
-- ---------------------------------------------------------------------
COMMIT;
