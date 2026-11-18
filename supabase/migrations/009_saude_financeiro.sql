-- =====================================================================
-- 009_saude_financeiro.sql — Módulo Saúde Financeira & Estratégias
--
-- NÃO APLICAR EM PRODUÇÃO SEM AUTORIZAÇÃO. Tabelas novas, aditivas e
-- reversíveis (down no fim do arquivo). Nada existente é alterado.
-- Dados pessoais/familiares são escopados por usuário (auth.uid()),
-- independente de organização. Ambiente empresarial NÃO cria tabela:
-- reutiliza titulos/titulo_baixas/despesas existentes.
-- =====================================================================
BEGIN;

create table if not exists saude_espacos (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('pessoal','familiar')),
  nome text not null,
  renda_referencia numeric(12,2) default 0,
  created_at timestamptz default now()
);

create table if not exists saude_membros (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'membro' check (papel in ('dono','admin','membro')),
  ver_tudo boolean not null default false,
  unique (espaco_id, user_id)
);

create table if not exists saude_contas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  nome text not null,
  tipo text not null check (tipo in ('conta_corrente','carteira','cartao_credito','investimento','reserva','emprestimo','financiamento')),
  saldo_inicial numeric(12,2) default 0,
  limite_cartao numeric(12,2),
  ativa boolean default true,
  created_at timestamptz default now()
);

create table if not exists saude_transacoes (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  conta_id uuid references saude_contas(id) on delete set null,
  tipo text not null check (tipo in ('receita','despesa')),
  valor numeric(12,2) not null check (valor > 0),
  categoria text not null,
  classificacao text not null default 'variavel' check (classificacao in ('fixa','variavel')),
  fonte text not null default 'recorrente' check (fonte in ('recorrente','temporaria','extra')),
  descricao text,
  data date not null,
  efetivada boolean not null default true,
  origem text default 'manual',
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);
create index if not exists idx_saude_trans_espaco on saude_transacoes (espaco_id, data desc);

create table if not exists saude_dividas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  instituicao text not null,
  modalidade text not null check (modalidade in ('consignado','pessoal','financiamento','cartao','bancaria','comercial','antiga','acordo')),
  valor_original numeric(12,2) not null,
  juros_mensal numeric(6,4) default 0,
  parcelas_total integer not null default 1,
  parcelas_pagas integer not null default 0,
  valor_parcela numeric(12,2) default 0,
  dia_vencimento integer,
  saldo_devedor numeric(12,2),
  situacao text not null default 'ativa' check (situacao in ('ativa','renegociada','quitada','inadimplente')),
  acordo_observacao text,
  created_at timestamptz default now()
);
create index if not exists idx_saude_dividas_espaco on saude_dividas (espaco_id);

create table if not exists saude_divida_parcelas (
  id uuid primary key default gen_random_uuid(),
  divida_id uuid not null references saude_dividas(id) on delete cascade,
  numero integer not null,
  valor numeric(12,2) not null,
  vencimento date,
  pago_em date,
  unique (divida_id, numero)
);

create table if not exists saude_metas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  nome text not null,
  valor_alvo numeric(12,2) not null,
  valor_atual numeric(12,2) default 0,
  prazo date,
  status text not null default 'ativa' check (status in ('ativa','concluida','cancelada')),
  created_at timestamptz default now()
);

create table if not exists saude_conversas (
  id uuid primary key default gen_random_uuid(),
  espaco_id uuid not null references saude_espacos(id) on delete cascade,
  titulo text not null default 'Consulta',
  created_at timestamptz default now()
);

create table if not exists saude_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references saude_conversas(id) on delete cascade,
  papel text not null check (papel in ('usuario','assistente','sistema')),
  conteudo text not null,
  contexto jsonb,
  created_at timestamptz default now()
);
create index if not exists idx_saude_msg_conversa on saude_mensagens (conversa_id, created_at);

-- ---------------------------------------------------------------------
-- RLS: dono + membros autorizados do espaço
-- ---------------------------------------------------------------------
alter table saude_espacos enable row level security;
alter table saude_membros enable row level security;
alter table saude_contas enable row level security;
alter table saude_transacoes enable row level security;
alter table saude_dividas enable row level security;
alter table saude_divida_parcelas enable row level security;
alter table saude_metas enable row level security;
alter table saude_conversas enable row level security;
alter table saude_mensagens enable row level security;

-- helper: espaços visíveis ao usuário corrente (dono ou membro)
create or replace function saude_espacos_visiveis() returns setof uuid
language sql stable security definer set search_path = public as $f$
  select e.id from saude_espacos e
  where e.dono_id = auth.uid()
     or exists (select 1 from saude_membros m
                 where m.espaco_id = e.id and m.user_id = auth.uid())
$f$;

create policy saude_espacos_select on saude_espacos for select
  using (dono_id = auth.uid() or exists (
    select 1 from saude_membros m where m.espaco_id = id and m.user_id = auth.uid()));
create policy saude_espacos_insert on saude_espacos for insert
  with check (dono_id = auth.uid());
create policy saude_espacos_update on saude_espacos for update
  using (dono_id = auth.uid()) with check (dono_id = auth.uid());
create policy saude_espacos_delete on saude_espacos for delete
  using (dono_id = auth.uid());

create policy saude_membros_all on saude_membros for all
  using (exists (select 1 from saude_espacos e where e.id = espaco_id
                  and (e.dono_id = auth.uid() or user_id = auth.uid())))
  with check (exists (select 1 from saude_espacos e where e.id = espaco_id and e.dono_id = auth.uid()));

-- policy genérica para tabelas filhas com espaco_id direto
do $p$
declare t text;
begin
  for t in select unnest(array['saude_contas','saude_transacoes','saude_dividas',
    'saude_metas','saude_conversas'])
  loop
    execute format('create policy %I_select on %I for select
      using (espaco_id in (select saude_espacos_visiveis()))', t, t);
    execute format('create policy %I_write on %I for all
      using (exists (select 1 from saude_espacos e
                      where e.id = espaco_id and e.dono_id = auth.uid()))
      with check (exists (select 1 from saude_espacos e
                      where e.id = espaco_id and e.dono_id = auth.uid()))', t, t);
  end loop;
end $p$;

-- saude_divida_parcelas: escopo via divida -> divida.espaco_id
create policy saude_divida_parcelas_select on saude_divida_parcelas for select
  using (divida_id in (select d.id from saude_dividas d
          where d.espaco_id in (select saude_espacos_visiveis())));
create policy saude_divida_parcelas_write on saude_divida_parcelas for all
  using (divida_id in (select d.id from saude_dividas d
          where exists (select 1 from saude_espacos e
                  where e.id = d.espaco_id and e.dono_id = auth.uid())))
  with check (divida_id in (select d.id from saude_dividas d
          where exists (select 1 from saude_espacos e
                  where e.id = d.espaco_id and e.dono_id = auth.uid())));

create policy saude_mensagens_select on saude_mensagens for select
  using (conversa_id in (select c.id from saude_conversas c
                          where c.espaco_id in (select saude_espacos_visiveis())));
create policy saude_mensagens_write on saude_mensagens for all
  using (exists (select 1 from saude_conversas c join saude_espacos e on e.id = c.espaco_id
                  where c.id = conversa_id and e.dono_id = auth.uid()))
  with check (exists (select 1 from saude_conversas c join saude_espacos e on e.id = c.espaco_id
                  where c.id = conversa_id and e.dono_id = auth.uid()));

-- ---------------------------------------------------------------------
-- DOWN (reversibilidade — executar manualmente se necessário):
-- DROP TABLE saude_mensagens; DROP TABLE saude_conversas; DROP TABLE saude_metas;
-- DROP TABLE saude_divida_parcelas; DROP TABLE saude_dividas; DROP TABLE saude_transacoes;
-- DROP TABLE saude_contas; DROP TABLE saude_membros; DROP TABLE saude_espacos;
-- DROP FUNCTION saude_espacos_visiveis();
-- ---------------------------------------------------------------------
COMMIT;
