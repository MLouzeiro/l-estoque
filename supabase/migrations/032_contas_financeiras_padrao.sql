-- =====================================================================
-- 032_contas_financeiras_padrao.sql — Contas "Caixa" e "Banco/Pix" para
-- toda empresa (inclusive as criadas depois da 013).
--
-- Sintoma: em /pedidos, "Receber pagamento" (ou aceitar pedido / fechar
-- conta / venda no PDV) falha com
--   null value in column "conta_id" of relation "titulo_baixas"
--   violates not-null constraint
--
-- Causa: a 013 criou as contas padrão só para as organizações que existiam
-- naquele momento. Empresas criadas depois ficam sem nenhuma conta, e
-- financeiro_conta_por_forma() devolve NULL. titulo_baixas.conta_id é
-- NOT NULL, então todo recebimento falha.
--
-- Correção (aditiva e idempotente, não apaga nada):
--   1) cria as contas que faltam em todas as organizações;
--   2) trigger cria as contas padrão ao inserir uma organização nova;
--   3) financeiro_conta_por_forma() cria a conta "Caixa" se a empresa
--      ainda assim não tiver conta alguma (nunca devolve NULL).
--
-- COMO RODAR: Supabase SQL Editor, depois da 031.
-- =====================================================================
begin;

-- 1) Backfill
insert into public.contas_financeiras (organizacao_id, nome, tipo)
select id, 'Caixa', 'caixa' from public.organizacoes
on conflict (organizacao_id, nome) do nothing;

insert into public.contas_financeiras (organizacao_id, nome, tipo)
select id, 'Banco/Pix', 'banco' from public.organizacoes
on conflict (organizacao_id, nome) do nothing;

-- 2) Organização nova já nasce com as contas padrão
create or replace function public.criar_contas_financeiras_padrao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.contas_financeiras (organizacao_id, nome, tipo)
  values (new.id, 'Caixa', 'caixa'), (new.id, 'Banco/Pix', 'banco')
  on conflict (organizacao_id, nome) do nothing;
  return new;
end;
$$;

revoke all on function public.criar_contas_financeiras_padrao()
  from public, anon, authenticated;

drop trigger if exists trg_organizacoes_contas_padrao on public.organizacoes;
create trigger trg_organizacoes_contas_padrao
after insert on public.organizacoes
for each row execute function public.criar_contas_financeiras_padrao();

-- 3) Conta por forma de pagamento, sem nunca devolver NULL
--    (mesma regra da 013; a última etapa é nova). Passa a ser VOLATILE
--    porque pode inserir a conta "Caixa".
create or replace function public.financeiro_conta_por_forma(p_organizacao_id uuid, p_forma text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_nome text;
  v_id uuid;
begin
  if p_organizacao_id is null then
    return null;
  end if;

  if public.financeiro_norm_texto(p_forma) = 'dinheiro' or coalesce(p_forma, '') = '' then
    v_nome := 'Caixa';
  else
    v_nome := 'Banco/Pix';
  end if;

  select id into v_id
    from public.contas_financeiras
   where organizacao_id = p_organizacao_id and nome = v_nome
   limit 1;

  if v_id is null then
    select id into v_id
      from public.contas_financeiras
     where organizacao_id = p_organizacao_id
     order by (tipo = 'caixa') desc, nome
     limit 1;
  end if;

  if v_id is null then
    insert into public.contas_financeiras (organizacao_id, nome, tipo)
    values (p_organizacao_id, 'Caixa', 'caixa')
    on conflict (organizacao_id, nome) do nothing
    returning id into v_id;

    if v_id is null then
      select id into v_id
        from public.contas_financeiras
       where organizacao_id = p_organizacao_id and nome = 'Caixa'
       limit 1;
    end if;
  end if;

  return v_id;
end;
$$;

-- Helper interno (mesma regra da 021): só triggers/funções definer chamam.
revoke all on function public.financeiro_conta_por_forma(uuid, text)
  from public, anon, authenticated;

commit;

-- Conferência (deve voltar 0 linhas):
-- select o.id, o.nome from public.organizacoes o
--  where not exists (select 1 from public.contas_financeiras c where c.organizacao_id = o.id);
