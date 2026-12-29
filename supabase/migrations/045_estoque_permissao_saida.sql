-- 045 — Saídas e perdas do estoque só por quem tem autorização.
-- Administrador/gestor sempre pode; os demais precisam da permissão "estoque_saida"
-- (Equipe → permissões → "Lançar saídas do estoque"). Entradas continuam para toda a equipe;
-- ajuste e inventário continuam só para administrador/gestor. Vendas do caixa/catálogo não mudam.

begin;

-- Permissão do usuário logado (perfis.permissoes em array, objeto {chave:true} ou texto legado).
create or replace function public.app_tem_permissao(p_chave text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case jsonb_typeof(p.permissoes::jsonb)
             when 'array'  then exists (select 1 from jsonb_array_elements_text(p.permissoes::jsonb) x where x = p_chave)
             when 'object' then coalesce((p.permissoes::jsonb ->> p_chave) = 'true', false)
             else false
           end
      from public.perfis p
     where p.id = auth.uid()
  ), false);
$$;
revoke all on function public.app_tem_permissao(text) from public, anon;
grant execute on function public.app_tem_permissao(text) to authenticated;

create or replace function public.estoque_movimentar(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid := nullif(p_payload->>'organizacao_id', '')::uuid;
  v_prod_id uuid := nullif(p_payload->>'produto_id', '')::uuid;
  v_tipo text := lower(coalesce(p_payload->>'tipo', ''));
  v_qtd numeric := round(coalesce(nullif(p_payload->>'quantidade', '')::numeric, -1), 3);
  v_custo numeric := nullif(p_payload->>'custo_unitario', '')::numeric;
  v_forn uuid := nullif(p_payload->>'fornecedor_id', '')::uuid;
  v_doc text := nullif(left(btrim(coalesce(p_payload->>'documento', '')), 60), '');
  v_lote text := nullif(left(btrim(coalesce(p_payload->>'lote', '')), 40), '');
  v_validade date := nullif(p_payload->>'validade', '')::date;
  v_obs text := nullif(left(btrim(coalesce(p_payload->>'observacao', '')), 300), '');
  v_natureza text := nullif(left(lower(btrim(coalesce(p_payload->>'natureza', ''))), 30), '');
  v_prod record;
  v_ant numeric;
  v_delta numeric;
  v_novo numeric;
  v_custo_novo numeric;
  v_hist_id uuid;
  v_motivo text;
begin
  if v_uid is null then raise exception 'Faça login para movimentar o estoque.'; end if;
  if v_org is null or not public.app_can_access_org(v_org) then
    raise exception 'Sem acesso a esta empresa.';
  end if;
  if v_tipo not in ('entrada', 'saida', 'perda', 'ajuste') then
    raise exception 'Tipo de movimentação inválido.';
  end if;
  if v_tipo in ('saida', 'perda') and not public.app_is_org_admin(v_org)
     and not public.app_tem_permissao('estoque_saida') then
    raise exception 'Você não tem autorização para lançar saídas no estoque. Peça ao administrador (Equipe → permissões → Lançar saídas do estoque).';
  end if;
  if v_tipo = 'ajuste' and not public.app_is_org_admin(v_org) then
    raise exception 'Só o administrador ou gestor pode ajustar o saldo.';
  end if;
  if v_tipo = 'ajuste' then
    if v_qtd < 0 or v_qtd > 9999999 then raise exception 'Informe o saldo correto (0 ou mais).'; end if;
  elsif v_qtd <= 0 or v_qtd > 9999999 then
    raise exception 'Informe uma quantidade maior que zero.';
  end if;
  if v_custo is not null and (v_custo < 0 or v_custo > 9999999) then
    raise exception 'Custo unitário inválido.';
  end if;
  if v_forn is not null and not exists (
    select 1 from public.estoque_fornecedores f where f.id = v_forn and f.organizacao_id = v_org
  ) then
    raise exception 'Fornecedor não encontrado.';
  end if;

  select p.id, p.nome, coalesce(p.estoque, 0) as estoque, coalesce(p.custo, 0) as custo
    into v_prod
    from public.produtos p
   where p.id = v_prod_id and p.organizacao_id = v_org
   for update;
  if not found then raise exception 'Produto não encontrado.'; end if;

  v_ant := v_prod.estoque;
  if v_tipo = 'entrada' then
    v_delta := v_qtd;
  elsif v_tipo in ('saida', 'perda') then
    if v_ant < v_qtd then
      raise exception 'Estoque insuficiente de %: há % no sistema.', v_prod.nome, v_ant;
    end if;
    v_delta := -v_qtd;
  else
    v_delta := v_qtd - v_ant;
    if v_delta = 0 then raise exception 'O saldo de % já é %.', v_prod.nome, v_ant; end if;
  end if;
  v_novo := v_ant + v_delta;

  v_custo_novo := v_prod.custo;
  if v_tipo = 'entrada' and v_custo is not null then
    v_custo_novo := round((greatest(v_ant, 0) * v_prod.custo + v_qtd * v_custo) / (greatest(v_ant, 0) + v_qtd), 2);
  end if;

  update public.produtos
     set estoque = v_novo,
         custo = v_custo_novo,
         fornecedor_id = case when v_tipo = 'entrada' and v_forn is not null then v_forn else fornecedor_id end
   where id = v_prod.id;

  if v_tipo = 'entrada' and v_validade is not null then
    insert into public.lotes (organizacao_id, produto_id, numero_lote, quantidade, validade)
    values (v_org, v_prod.id, coalesce(v_lote, 'S/N'), v_qtd, v_validade);
  end if;

  v_motivo := case v_tipo
    when 'entrada' then 'Entrada' when 'saida' then 'Saída'
    when 'perda' then 'Perda' else 'Ajuste de saldo' end;

  insert into public.historico_estoque (
    organizacao_id, produto_id, tipo, quantidade, motivo, observacao,
    natureza, usuario_id, saldo_anterior, saldo_posterior, custo_unitario,
    fornecedor_id, documento, lote, validade
  ) values (
    v_org, v_prod.id, case when v_delta > 0 then 'entrada' else 'saida' end, abs(v_delta),
    v_motivo, v_obs, coalesce(v_natureza, v_tipo), v_uid, v_ant, v_novo,
    case when v_tipo = 'entrada' then v_custo else v_prod.custo end,
    v_forn, v_doc, v_lote, v_validade
  ) returning id into v_hist_id;

  return jsonb_build_object(
    'historico_id', v_hist_id, 'produto_id', v_prod.id,
    'saldo_anterior', v_ant, 'saldo_posterior', v_novo, 'custo', v_custo_novo
  );
end;
$$;
revoke all on function public.estoque_movimentar(jsonb) from public, anon;
grant execute on function public.estoque_movimentar(jsonb) to authenticated, service_role;

commit;
