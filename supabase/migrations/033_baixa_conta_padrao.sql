-- =====================================================================
-- 033_baixa_conta_padrao.sql — Baixa nunca falha por falta de conta.
--
-- Sintoma (persistiu depois da 032 em empresa criada recentemente):
--   null value in column "conta_id" of relation "titulo_baixas"
--   violates not-null constraint
--
-- Correção definitiva, independente de qual função/trigger grava a baixa:
--   trigger BEFORE INSERT em titulo_baixas que, quando conta_id vier nulo,
--   escolhe a conta pela forma de pagamento ("Caixa" p/ dinheiro, senão
--   "Banco/Pix"), cai para qualquer conta da empresa e, se a empresa não
--   tiver nenhuma, cria "Caixa" e "Banco/Pix".
--   O nome começa com "trg_baixa_00" para rodar antes dos outros triggers
--   BEFORE INSERT (o Postgres executa em ordem alfabética), e o NOT NULL
--   só é checado depois dos triggers BEFORE.
--
-- Aditiva e idempotente. COMO RODAR: Supabase SQL Editor, depois da 032.
-- =====================================================================
begin;

-- Garante de novo as contas padrão (caso a 032 não tenha sido aplicada inteira).
insert into public.contas_financeiras (organizacao_id, nome, tipo)
select id, 'Caixa', 'caixa' from public.organizacoes
on conflict (organizacao_id, nome) do nothing;

insert into public.contas_financeiras (organizacao_id, nome, tipo)
select id, 'Banco/Pix', 'banco' from public.organizacoes
on conflict (organizacao_id, nome) do nothing;

create or replace function public.titulo_baixa_conta_padrao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text;
  v_forma text;
begin
  if new.conta_id is not null or new.organizacao_id is null then
    return new;
  end if;

  v_forma := lower(coalesce(new.forma_pagamento, ''));
  v_nome := case when v_forma = '' or v_forma like 'dinheiro%' then 'Caixa' else 'Banco/Pix' end;

  select c.id into new.conta_id
    from public.contas_financeiras c
   where c.organizacao_id = new.organizacao_id and c.nome = v_nome
   limit 1;

  if new.conta_id is null then
    select c.id into new.conta_id
      from public.contas_financeiras c
     where c.organizacao_id = new.organizacao_id
     order by (c.tipo = 'caixa') desc, c.nome
     limit 1;
  end if;

  if new.conta_id is null then
    insert into public.contas_financeiras (organizacao_id, nome, tipo)
    values (new.organizacao_id, 'Caixa', 'caixa'), (new.organizacao_id, 'Banco/Pix', 'banco')
    on conflict (organizacao_id, nome) do nothing;

    select c.id into new.conta_id
      from public.contas_financeiras c
     where c.organizacao_id = new.organizacao_id and c.nome = v_nome
     limit 1;
  end if;

  return new;
end;
$$;

revoke all on function public.titulo_baixa_conta_padrao()
  from public, anon, authenticated;

drop trigger if exists trg_baixa_00_conta_padrao on public.titulo_baixas;
create trigger trg_baixa_00_conta_padrao
before insert on public.titulo_baixas
for each row execute function public.titulo_baixa_conta_padrao();

commit;

-- Conferência:
-- 1) toda empresa com conta (deve voltar 0 linhas)
-- select o.id, o.nome from public.organizacoes o
--  where not exists (select 1 from public.contas_financeiras c where c.organizacao_id = o.id);
-- 2) triggers de titulo_baixas (deve aparecer trg_baixa_00_conta_padrao)
-- select tgname from pg_trigger where tgrelid = 'public.titulo_baixas'::regclass and not tgisinternal order by tgname;
