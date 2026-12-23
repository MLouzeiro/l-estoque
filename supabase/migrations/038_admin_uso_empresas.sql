-- =====================================================================
-- 038_admin_uso_empresas.sql
--
-- Painel de uso do Super Admin (aba "Uso e alertas").
-- RPC admin_uso_empresas(): SOMENTE LEITURA, só para super_admin.
-- Para cada fonte de atividade (vendas do PDV, pedidos do catálogo,
-- estoque, financeiro, CRM, contratos, OS, notas...) devolve, por
-- empresa: eventos nos últimos 30 dias, nos 30 dias anteriores e a data
-- do último registro. Também devolve usuários e último login.
--
-- Tabela ou coluna que não existir no banco é ignorada (vai em
-- "ausentes"), então a função não quebra em bancos mais antigos.
-- Não cria tabela, não altera dados.
-- COMO RODAR: Supabase SQL Editor, arquivo inteiro.
-- =====================================================================
begin;

create or replace function public.admin_uso_empresas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- fonte, tabela, coluna de data, filtro fixo (constante, nunca vem do cliente)
  v_fontes constant text[][] := array[
    ['vendas_pdv',      'vendas',                 'created_at', 'and coalesce(origem, '''') <> ''online'''],
    ['pedidos_online',  'vendas',                 'created_at', 'and origem = ''online'''],
    ['produtos',        'produtos',               'created_at', ''],
    ['estoque',         'historico_estoque',      'created_at', ''],
    ['financeiro',      'titulo_baixas',          'created_at', ''],
    ['despesas',        'despesas',               'created_at', ''],
    ['conciliacao',     'conciliacoes_bancarias', 'created_at', ''],
    ['notas',           'notas_fiscais',          'created_at', ''],
    ['crm',             'crm_oportunidades',      'created_at', ''],
    ['crm_tarefas',     'crm_tarefas',            'created_at', ''],
    ['crm_clientes',    'crm_clientes',           'created_at', ''],
    ['contratos',       'contratos',              'created_at', ''],
    ['ordens_servico',  'ordens_servico',         'created_at', ''],
    ['mesas',           'mesas',                  'created_at', '']
  ];
  v_i integer;
  v_fonte text;
  v_tabela text;
  v_col text;
  v_filtro text;
  v_parcial jsonb;
  v_uso jsonb := '{}'::jsonb;
  v_ausentes text[] := '{}';
  v_usuarios jsonb := '{}'::jsonb;
begin
  if not coalesce(public.app_is_super_admin(), false) then
    raise exception 'Somente o Super Admin pode ver o uso das empresas.' using errcode = '42501';
  end if;

  for v_i in 1 .. array_length(v_fontes, 1) loop
    v_fonte := v_fontes[v_i][1];
    v_tabela := v_fontes[v_i][2];
    v_col := v_fontes[v_i][3];
    v_filtro := v_fontes[v_i][4];

    if to_regclass('public.' || v_tabela) is null
       or not exists (select 1 from pg_attribute a
                       where a.attrelid = to_regclass('public.' || v_tabela)
                         and a.attname = 'organizacao_id' and not a.attisdropped)
       or not exists (select 1 from pg_attribute a
                       where a.attrelid = to_regclass('public.' || v_tabela)
                         and a.attname = v_col and not a.attisdropped)
       or (v_filtro like '%origem%' and not exists (
             select 1 from pg_attribute a
              where a.attrelid = to_regclass('public.' || v_tabela)
                and a.attname = 'origem' and not a.attisdropped)) then
      v_ausentes := v_ausentes || v_fonte;
      continue;
    end if;

    execute format(
      'select coalesce(jsonb_object_agg(s.org, jsonb_build_object(''q30'', s.q30, ''q60'', s.q60, ''total'', s.total, ''ultimo'', s.ultimo)), ''{}''::jsonb)
         from (
           select t.organizacao_id::text as org,
                  count(*) filter (where t.%1$I >= now() - interval ''30 days'') as q30,
                  count(*) filter (where t.%1$I >= now() - interval ''60 days''
                                     and t.%1$I < now() - interval ''30 days'') as q60,
                  count(*) as total,
                  max(t.%1$I) as ultimo
             from public.%2$I t
            where t.organizacao_id is not null %3$s
            group by t.organizacao_id
         ) s',
      v_col, v_tabela, v_filtro
    ) into v_parcial;

    v_uso := v_uso || jsonb_build_object(v_fonte, v_parcial);
  end loop;

  -- Usuários por empresa (o Super Admin não conta) e último login
  select coalesce(jsonb_object_agg(s.org, jsonb_build_object(
           'total', s.total, 'login30', s.login30, 'login7', s.login7, 'ultimo_login', s.ultimo)), '{}'::jsonb)
    into v_usuarios
    from (
      select p.organizacao_id::text as org,
             count(*) as total,
             count(*) filter (where u.last_sign_in_at >= now() - interval '30 days') as login30,
             count(*) filter (where u.last_sign_in_at >= now() - interval '7 days') as login7,
             max(u.last_sign_in_at) as ultimo
        from public.perfis p
        left join auth.users u on u.id = p.id
       where p.organizacao_id is not null
         and coalesce(p.cargo, '') <> 'super_admin'
       group by p.organizacao_id
    ) s;

  return jsonb_build_object(
    'gerado_em', now(),
    'uso', v_uso,
    'usuarios', v_usuarios,
    'ausentes', to_jsonb(v_ausentes)
  );
end;
$$;

revoke all on function public.admin_uso_empresas() from public, anon;
grant execute on function public.admin_uso_empresas() to authenticated;

commit;

notify pgrst, 'reload schema';

-- Conferência (como Super Admin, no app) ou aqui: deve existir 1 função
-- select proname from pg_proc where proname = 'admin_uso_empresas';
