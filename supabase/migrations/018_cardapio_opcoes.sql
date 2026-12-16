alter table produtos add column if not exists descricao text;
alter table produtos add column if not exists cardapio_ativo boolean not null default true;
alter table produtos add column if not exists cardapio_controlar_estoque boolean not null default true;
alter table produtos add column if not exists cardapio_config jsonb not null default '{"grupos":[]}'::jsonb;

alter table venda_itens add column if not exists opcoes jsonb;
alter table venda_itens add column if not exists observacoes text;

create or replace function finalizar_venda_pdv(
  p_itens jsonb, p_forma text, p_parcelas int default 1,
  p_cliente text default 'Consumidor Final')
returns uuid language plpgsql security definer set search_path = public as $f$
declare p perfis; v_org uuid; v_id uuid; r record; v_total numeric(12,2);
begin
  select * into p from perfis where id = auth.uid();
  if p is null then raise exception 'Usuário sem perfil'; end if;
  v_org := p.organizacao_id;

  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Carrinho vazio';
  end if;

  for r in select * from jsonb_array_elements(p_itens) as item loop
    update produtos
       set estoque = case
         when cardapio_controlar_estoque then estoque - (r.item->>'qtd')::int
         else estoque
       end
     where id = (r.item->>'produto_id')::uuid
       and organizacao_id = v_org
       and (not cardapio_controlar_estoque or estoque >= (r.item->>'qtd')::int);
    if not found then
      raise exception 'Estoque insuficiente para o produto %', r.item->>'produto_id';
    end if;
  end loop;

  select sum((i->>'preco_unitario')::numeric * (i->>'qtd')::int) into v_total
    from jsonb_array_elements(p_itens) as i;

  insert into vendas (organizacao_id, cliente, total, forma_pagamento, parcelas,
                      data_venda, status, origem)
  values (v_org, coalesce(nullif(trim(p_cliente), ''), 'Consumidor Final'),
          v_total, p_forma, greatest(coalesce(p_parcelas, 1), 1),
          now(), 'concluida', 'pdv')
  returning id into v_id;

  insert into venda_itens (
    venda_id, produto_id, nome_produto, qtd, preco_unitario, subtotal,
    opcoes, observacoes, organizacao_id
  )
  select
    v_id,
    (i->>'produto_id')::uuid,
    nullif(i->>'nome_produto', ''),
    (i->>'qtd')::int,
    (i->>'preco_unitario')::numeric,
    (i->>'preco_unitario')::numeric * (i->>'qtd')::int,
    nullif(i->'opcoes', 'null'::jsonb),
    nullif(i->>'observacoes', ''),
    v_org
  from jsonb_array_elements(p_itens) as i;

  return v_id;
end $f$;
