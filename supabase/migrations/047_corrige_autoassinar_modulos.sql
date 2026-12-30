-- 047: corrige autoassinar_plano (046).
-- organizacoes.modulos é jsonb e planos.modulos é text[]: o cadastro sozinho falhava com
-- "column \"modulos\" is of type jsonb but expression is of type text[]".
-- Só recria a função (mesma assinatura e permissões); não mexe em dados.
begin;

create or replace function public.autoassinar_plano(p_dados jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_perfil record;
  v_plano public.planos;
  v_nome text := left(regexp_replace(trim(coalesce(p_dados ->> 'empresa', '')), '\s+', ' ', 'g'), 160);
  v_doc text := regexp_replace(coalesce(p_dados ->> 'documento', ''), '\D', '', 'g');
  v_tel text := left(trim(coalesce(p_dados ->> 'telefone', '')), 30);
  v_hoje date := public.app_hoje_brasilia();
  v_fim date := public.app_hoje_brasilia() + 7;
  v_org uuid;
begin
  if v_uid is null then raise exception 'Entre na sua conta para continuar.'; end if;
  select id, organizacao_id, cargo into v_perfil from public.perfis where id = v_uid for update;
  if not found then raise exception 'Conta ainda não está pronta. Tente de novo em alguns segundos.'; end if;
  if v_perfil.organizacao_id is not null
     or exists (select 1 from public.usuario_empresas ue where ue.usuario_id = v_uid) then
    raise exception 'Sua conta já tem uma empresa. Entre pelo login.';
  end if;
  if char_length(v_nome) < 2 then raise exception 'Informe o nome da empresa.'; end if;
  if v_doc <> '' and char_length(v_doc) not in (11, 14) then raise exception 'CPF ou CNPJ inválido.'; end if;

  select * into v_plano from public.planos
  where slug = p_dados ->> 'plano' and slug in ('estoque', 'financeiro', 'varejo', 'food', 'completo') and ativo;
  if not found then raise exception 'Escolha um plano.'; end if;

  insert into public.organizacoes (nome, cnpj, telefone, modulos, plano_id, status_assinatura,
                                   trial_inicio, trial_fim, dono_id, ativo)
  values (v_nome, nullif(v_doc, ''), nullif(v_tel, ''), to_jsonb(coalesce(v_plano.modulos, array[]::text[])), v_plano.id, 'trial',
          v_hoje, v_fim, v_uid, true)
  returning id into v_org;

  perform set_config('app.autocadastro', 'on', true);
  update public.perfis set organizacao_id = v_org, cargo = 'admin', is_admin = true
  where id = v_uid;
  perform set_config('app.autocadastro', 'off', true);

  insert into public.usuario_empresas (usuario_id, organizacao_id) values (v_uid, v_org)
  on conflict do nothing;

  insert into public.plataforma_mensalidades (organizacao_id, competencia, descricao, valor, vencimento)
  values (v_org, date_trunc('month', v_fim)::date, 'Primeira mensalidade · plano ' || v_plano.nome, v_plano.valor_mensal, v_fim)
  on conflict (organizacao_id, competencia) do nothing;

  return jsonb_build_object('organizacao_id', v_org, 'plano', v_plano.nome, 'trial_fim', v_fim, 'valor', v_plano.valor_mensal);
end;
$$;

revoke all on function public.autoassinar_plano(jsonb) from public, anon;
grant execute on function public.autoassinar_plano(jsonb) to authenticated;

commit;
