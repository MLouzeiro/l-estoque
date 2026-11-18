-- =====================================================================
-- 010_saude_rls_fix.sql — Corrige recursão infinita de RLS (42P17)
-- Causa: policies de saude_espacos ↔ saude_membros consultavam uma à outra.
-- Solução: helpers security definer (executam como owner, sem RLS) e
-- policies passando a usá-los. Aditiva e reversível.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- Helpers (bypass RLS por security definer)
-- ---------------------------------------------------------------------
create or replace function saude_pode_ver_espaco(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from saude_espacos e
    where e.id = p_id
      and (e.dono_id = auth.uid()
        or exists (select 1 from saude_membros m
                    where m.espaco_id = e.id and m.user_id = auth.uid()))
  )
$f$;

create or replace function saude_e_dono_espaco(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (select 1 from saude_espacos e where e.id = p_id and e.dono_id = auth.uid())
$f$;

create or replace function saude_pode_ver_divida(p_divida_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from saude_dividas d
    where d.id = p_divida_id and saude_pode_ver_espaco(d.espaco_id)
  )
$f$;

create or replace function saude_pode_ver_conversa(p_conversa_id uuid) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists (
    select 1 from saude_conversas c
    where c.id = p_conversa_id and saude_pode_ver_espaco(c.espaco_id)
  )
$f$;

-- ---------------------------------------------------------------------
-- saude_espacos
-- ---------------------------------------------------------------------
drop policy if exists saude_espacos_select on saude_espacos;
drop policy if exists saude_espacos_insert on saude_espacos;
drop policy if exists saude_espacos_update on saude_espacos;
drop policy if exists saude_espacos_delete on saude_espacos;

create policy saude_espacos_select on saude_espacos for select
  using (dono_id = auth.uid() or saude_pode_ver_espaco(id));
create policy saude_espacos_insert on saude_espacos for insert
  with check (dono_id = auth.uid());
create policy saude_espacos_update on saude_espacos for update
  using (saude_e_dono_espaco(id)) with check (saude_e_dono_espaco(id));
create policy saude_espacos_delete on saude_espacos for delete
  using (saude_e_dono_espaco(id));

-- ---------------------------------------------------------------------
-- saude_membros (sem referência cruzada direta)
-- ---------------------------------------------------------------------
drop policy if exists saude_membros_all on saude_membros;
create policy saude_membros_select on saude_membros for select
  using (saude_pode_ver_espaco(espaco_id));
create policy saude_membros_write on saude_membros for all
  using (saude_e_dono_espaco(espaco_id))
  with check (saude_e_dono_espaco(espaco_id));

-- ---------------------------------------------------------------------
-- Tabelas filhas com espaco_id direto
-- ---------------------------------------------------------------------
do $p$
declare t text;
begin
  for t in select unnest(array['saude_contas','saude_transacoes','saude_dividas',
    'saude_metas','saude_conversas'])
  loop
    execute format('drop policy if exists %I_select on %I', t, t);
    execute format('drop policy if exists %I_write on %I', t, t);
    execute format('create policy %I_select on %I for select
      using (saude_pode_ver_espaco(espaco_id))', t, t);
    execute format('create policy %I_write on %I for all
      using (saude_e_dono_espaco(espaco_id))
      with check (saude_e_dono_espaco(espaco_id))', t, t);
  end loop;
end $p$;

-- ---------------------------------------------------------------------
-- Parcelas (via dívida) e mensagens (via conversa)
-- ---------------------------------------------------------------------
drop policy if exists saude_divida_parcelas_select on saude_divida_parcelas;
drop policy if exists saude_divida_parcelas_write on saude_divida_parcelas;
create policy saude_divida_parcelas_select on saude_divida_parcelas for select
  using (saude_pode_ver_divida(divida_id));
create policy saude_divida_parcelas_write on saude_divida_parcelas for all
  using (saude_pode_ver_divida(divida_id))
  with check (saude_pode_ver_divida(divida_id));

drop policy if exists saude_mensagens_select on saude_mensagens;
drop policy if exists saude_mensagens_write on saude_mensagens;
create policy saude_mensagens_select on saude_mensagens for select
  using (saude_pode_ver_conversa(conversa_id));
create policy saude_mensagens_write on saude_mensagens for all
  using (saude_pode_ver_conversa(conversa_id))
  with check (saude_pode_ver_conversa(conversa_id));

-- DOWN: DROP FUNCTION saude_pode_ver_espaco(uuid); DROP FUNCTION saude_e_dono_espaco(uuid);
--       DROP FUNCTION saude_pode_ver_divida(uuid); DROP FUNCTION saude_pode_ver_conversa(uuid);
COMMIT;
