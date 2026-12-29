-- 044 — Estoque fracionado (kg, litro): quantidades com até 3 casas decimais.
-- No teste da 043, produtos.estoque era inteiro e uma perda de 1,5 virou 16 (arredondou).
-- Só alarga colunas inteiras para numeric(14,3); valores atuais ficam iguais. Não apaga nada.
-- Se alguma coluna não puder mudar (ex.: view dependente), aparece um aviso (NOTICE) e o resto segue.

do $$
declare
  r record;
begin
  for r in
    select c.table_name, c.column_name
      from information_schema.columns c
     where c.table_schema = 'public'
       and c.data_type in ('integer', 'bigint', 'smallint')
       and (c.table_name, c.column_name) in (
         ('produtos', 'estoque'), ('produtos', 'estoque_minimo'),
         ('lotes', 'quantidade'), ('estoque_unidade', 'quantidade'),
         ('historico_estoque', 'quantidade')
       )
  loop
    begin
      execute format('alter table public.%I alter column %I type numeric(14,3)', r.table_name, r.column_name);
      raise notice 'ok: %.% agora aceita decimais', r.table_name, r.column_name;
    exception when others then
      raise notice 'NAO mudou %.%: %', r.table_name, r.column_name, sqlerrm;
    end;
  end loop;
end $$;

-- Conferência: deve listar "numeric" nas cinco colunas.
select table_name, column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and (table_name, column_name) in (
     ('produtos', 'estoque'), ('produtos', 'estoque_minimo'),
     ('lotes', 'quantidade'), ('estoque_unidade', 'quantidade'),
     ('historico_estoque', 'quantidade')
   )
 order by table_name, column_name;
