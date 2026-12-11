-- =====================================================================
-- 014_saude_uber_ir.sql — Corridas de aplicativo + Imposto de Renda
--
-- ADITIVA E REVERSÍVEL. NÃO ALTERA DADOS EXISTENTES.
-- Ambiente pessoal/familiar apenas; RLS espelha as políticas de saude_*.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- Corridas (Uber/99/outras): base do caixa e do carnê-leão
-- ---------------------------------------------------------------------
create table if not exists saude_corridas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  conta_id uuid references saude_contas(id) on delete set null,
  data date not null,
  plataforma text not null default 'uber'
    check (plataforma in ('uber','99','cabify','indrive','outra')),
  valor_bruto numeric(12,2) not null default 0 check (valor_bruto >= 0),
  gorjeta numeric(12,2) not null default 0 check (gorjeta >= 0),
  taxa_plataforma numeric(12,2) not null default 0 check (taxa_plataforma >= 0),
  combustivel numeric(12,2) not null default 0 check (combustivel >= 0),
  manutencao numeric(12,2) not null default 0 check (manutencao >= 0),
  outros_custos numeric(12,2) not null default 0 check (outros_custos >= 0),
  km numeric(10,2) check (km is null or km >= 0),
  horas numeric(6,2) check (horas is null or horas >= 0),
  observacao text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_saude_corridas_espaco on saude_corridas (espaco_id, data desc);

-- Lançamento de receita vinculado à corrida; excluir a corrida remove o lançamento.
alter table saude_transacoes
  add column if not exists corrida_id uuid references saude_corridas(id) on delete cascade;
create index if not exists idx_saude_trans_corrida on saude_transacoes (corrida_id);

-- ---------------------------------------------------------------------
-- Configuração do IR por espaço/ano
-- ---------------------------------------------------------------------
create table if not exists saude_ir_config (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  ano integer not null,
  regime text not null default 'autonomo' check (regime in ('autonomo','mei')),
  dependentes integer not null default 0 check (dependentes >= 0),
  renda_clt_anual numeric(12,2) not null default 0,
  irrf_clt_anual numeric(12,2) not null default 0,
  previdencia_anual numeric(12,2) not null default 0,
  instrucao_anual numeric(12,2) not null default 0,
  saude_anual numeric(12,2) not null default 0,
  pensao_anual numeric(12,2) not null default 0,
  outras_deducoes_anual numeric(12,2) not null default 0,
  outras_deducoes_mensais numeric(12,2) not null default 0,
  aplicar_reducao_mensal boolean not null default true,
  das_mensal numeric(12,2) not null default 0 check (das_mensal >= 0),
  observacao text,
  updated_at timestamptz default now(),
  unique (espaco_id, ano)
);

-- ---------------------------------------------------------------------
-- Guias de carnê-leão (controle de pagamento)
-- ---------------------------------------------------------------------
create table if not exists saude_ir_guias (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  ano integer not null,
  mes integer not null check (mes between 1 and 12),
  valor_pago numeric(12,2) not null default 0,
  pago_em date,
  observacao text,
  unique (espaco_id, ano, mes)
);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table saude_corridas enable row level security;
alter table saude_ir_config enable row level security;
alter table saude_ir_guias enable row level security;

drop policy if exists saude_corridas_select on saude_corridas;
drop policy if exists saude_corridas_write on saude_corridas;
create policy saude_corridas_select on saude_corridas for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_corridas_write on saude_corridas for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

drop policy if exists saude_ir_config_select on saude_ir_config;
drop policy if exists saude_ir_config_write on saude_ir_config;
create policy saude_ir_config_select on saude_ir_config for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_ir_config_write on saude_ir_config for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

drop policy if exists saude_ir_guias_select on saude_ir_guias;
drop policy if exists saude_ir_guias_write on saude_ir_guias;
create policy saude_ir_guias_select on saude_ir_guias for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_ir_guias_write on saude_ir_guias for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

-- ---------------------------------------------------------------------
-- DOWN (executar manualmente somente se necessário):
-- alter table saude_transacoes drop column if exists corrida_id;
-- DROP TABLE saude_ir_guias; DROP TABLE saude_ir_config; DROP TABLE saude_corridas;
-- ---------------------------------------------------------------------
COMMIT;
