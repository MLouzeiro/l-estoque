-- 046 - Cobranca dos assinantes (mensalidades do L-Sistema), cadastro sozinho com 7 dias gratis
-- e os 5 planos de venda (Estoque, Financeiro, Varejo, Food, Completo).
--
-- * plataforma_config: uma linha so (dias de aviso/bloqueio, Pix e WhatsApp da plataforma).
-- * plataforma_mensalidades: mensalidade de cada empresa por mes. Leitura: super admin e
--   admins da propria empresa. Escrita so por RPC (super admin), nunca direto.
-- * minha_cobranca(): o que a empresa logada deve, para o aviso na tela e o bloqueio.
-- * autoassinar_plano(): quem acabou de criar a conta cria a propria empresa (uma so),
--   em teste por 7 dias, com a primeira mensalidade vencendo no fim do teste.
-- A tabela legada public.mensalidades nao e usada (era gravavel pela propria empresa).
-- Aditiva e idempotente: pode rodar mais de uma vez. Nao apaga nada.

begin;

-- ---------------------------------------------------------------------------
-- 1. Configuracao da plataforma (linha unica)
-- ---------------------------------------------------------------------------
create table if not exists public.plataforma_config (
  id integer primary key default 1 check (id = 1),
  dias_aviso integer not null default 5 check (dias_aviso between 0 and 30),
  dias_bloqueio integer not null default 10 check (dias_bloqueio between 1 and 90),
  dia_vencimento integer not null default 10 check (dia_vencimento between 1 and 28),
  pix_chave text check (pix_chave is null or char_length(pix_chave) <= 140),
  pix_tipo text check (pix_tipo is null or pix_tipo in ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria')),
  pix_titular text check (pix_titular is null or char_length(pix_titular) <= 120),
  pix_cidade text check (pix_cidade is null or char_length(pix_cidade) <= 60),
  whatsapp_suporte text check (whatsapp_suporte is null or char_length(whatsapp_suporte) <= 30),
  updated_at timestamptz not null default now()
);
insert into public.plataforma_config (id) values (1) on conflict (id) do nothing;

alter table public.plataforma_config enable row level security;
drop policy if exists plataforma_config_select on public.plataforma_config;
create policy plataforma_config_select on public.plataforma_config
for select to anon, authenticated using (true);
revoke insert, update, delete on public.plataforma_config from anon, authenticated;
grant select on public.plataforma_config to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Mensalidades
-- ---------------------------------------------------------------------------
create table if not exists public.plataforma_mensalidades (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  competencia date not null,
  descricao text check (descricao is null or char_length(descricao) <= 160),
  valor numeric(10,2) not null check (valor >= 0),
  vencimento date not null,
  status text not null default 'aberta' check (status in ('aberta', 'paga', 'cancelada')),
  pago_em date,
  valor_pago numeric(10,2) check (valor_pago is null or valor_pago >= 0),
  forma text check (forma is null or forma in ('pix', 'dinheiro', 'transferencia', 'cartao', 'boleto', 'outro')),
  observacao text check (observacao is null or char_length(observacao) <= 300),
  registrado_por uuid,
  registrado_em timestamptz,
  gateway text,
  gateway_id text,
  link_pagamento text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plataforma_mensalidades_competencia_chk check (competencia = date_trunc('month', competencia)::date),
  constraint plataforma_mensalidades_unica unique (organizacao_id, competencia)
);
create index if not exists idx_plat_mens_status on public.plataforma_mensalidades (status, vencimento);

alter table public.plataforma_mensalidades enable row level security;
drop policy if exists plataforma_mensalidades_select on public.plataforma_mensalidades;
create policy plataforma_mensalidades_select on public.plataforma_mensalidades
for select to authenticated
using (public.app_is_super_admin() or public.app_is_org_admin(organizacao_id));
revoke insert, update, delete on public.plataforma_mensalidades from anon, authenticated;
grant select on public.plataforma_mensalidades to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Planos de venda (precos novos). Planos antigos ficam como estao.
-- ---------------------------------------------------------------------------
insert into public.planos (slug, nome, descricao, valor_mensal, valor_anual, modulos,
                           limite_usuarios, limite_produtos, limite_vendas_mes, suporte, ativo, ordem)
values
  ('estoque', 'Estoque', 'Entradas e saídas com histórico, inventário, validade e fornecedores',
   49.90, 499.00, '{dashboard,estoque,relatorios}', -1, -1, -1, 'email', true, 11),
  ('financeiro', 'Financeiro', 'Contas a pagar e receber, conciliação, importação de débitos e IR',
   59.90, 599.00, '{dashboard,financeiro}', -1, -1, -1, 'email', true, 12),
  ('varejo', 'Varejo', 'Frente de caixa (PDV) com troco e Pix, controle de caixa e estoque',
   89.90, 899.00, '{dashboard,pdv,estoque,relatorios}', -1, -1, -1, 'email', true, 13),
  ('food', 'Food', 'Lanchonete, pizzaria e confeitaria: caixa, cozinha, mesas, delivery, catálogo e financeiro',
   149.90, 1499.00, '{dashboard,pdv,catalogo,estoque,financeiro,relatorios}', -1, -1, -1, 'prioritario', true, 14),
  ('completo', 'Completo', 'Todos os módulos: food, varejo, financeiro, CRM, contratos, OS e notas',
   229.90, 2299.00, '{dashboard,estoque,financeiro,pdv,catalogo,ordens_servico,crm,contratos,relatorios}', -1, -1, -1, 'prioritario', true, 15)
on conflict (slug) do update set
  nome = excluded.nome, descricao = excluded.descricao,
  valor_mensal = excluded.valor_mensal, valor_anual = excluded.valor_anual,
  modulos = excluded.modulos, ativo = true, ordem = excluded.ordem;

-- ---------------------------------------------------------------------------
-- 4. Hoje em Brasilia
-- ---------------------------------------------------------------------------
create or replace function public.app_hoje_brasilia()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- ---------------------------------------------------------------------------
-- 5. RPCs do Super Admin
-- ---------------------------------------------------------------------------
create or replace function public.admin_cobranca_config(p_dados jsonb)
returns public.plataforma_config
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.plataforma_config;
begin
  if not public.app_is_super_admin() then raise exception 'Somente o Super Admin.'; end if;
  update public.plataforma_config set
    dias_aviso = coalesce((p_dados ->> 'dias_aviso')::integer, dias_aviso),
    dias_bloqueio = coalesce((p_dados ->> 'dias_bloqueio')::integer, dias_bloqueio),
    dia_vencimento = coalesce((p_dados ->> 'dia_vencimento')::integer, dia_vencimento),
    pix_chave = case when p_dados ? 'pix_chave' then nullif(trim(p_dados ->> 'pix_chave'), '') else pix_chave end,
    pix_tipo = case when p_dados ? 'pix_tipo' then nullif(trim(p_dados ->> 'pix_tipo'), '') else pix_tipo end,
    pix_titular = case when p_dados ? 'pix_titular' then nullif(trim(p_dados ->> 'pix_titular'), '') else pix_titular end,
    pix_cidade = case when p_dados ? 'pix_cidade' then nullif(trim(p_dados ->> 'pix_cidade'), '') else pix_cidade end,
    whatsapp_suporte = case when p_dados ? 'whatsapp_suporte' then nullif(trim(p_dados ->> 'whatsapp_suporte'), '') else whatsapp_suporte end,
    updated_at = now()
  where id = 1
  returning * into v;
  return v;
end;
$$;

-- Gera as mensalidades do mes. p_itens = [{organizacao_id, valor, vencimento, descricao}].
-- O valor vem da tela do Super Admin (mesma regra de precificacao.js); ja existente nao duplica.
create or replace function public.admin_mensalidades_gerar(p_competencia date, p_itens jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comp date := date_trunc('month', p_competencia)::date;
  v_item jsonb;
  v_criadas integer := 0;
  v_valor numeric;
  v_venc date;
begin
  if not public.app_is_super_admin() then raise exception 'Somente o Super Admin.'; end if;
  if p_competencia is null then raise exception 'Informe o mês.'; end if;
  if jsonb_typeof(p_itens) <> 'array' then raise exception 'Lista de empresas inválida.'; end if;
  for v_item in select * from jsonb_array_elements(p_itens) loop
    v_valor := round((v_item ->> 'valor')::numeric, 2);
    v_venc := coalesce((v_item ->> 'vencimento')::date, v_comp + 9);
    if v_valor is null or v_valor < 0 then raise exception 'Valor inválido.'; end if;
    if not exists (select 1 from public.organizacoes o where o.id = (v_item ->> 'organizacao_id')::uuid) then
      raise exception 'Empresa não encontrada.';
    end if;
    insert into public.plataforma_mensalidades (organizacao_id, competencia, descricao, valor, vencimento)
    values ((v_item ->> 'organizacao_id')::uuid, v_comp, left(nullif(trim(v_item ->> 'descricao'), ''), 160), v_valor, v_venc)
    on conflict (organizacao_id, competencia) do nothing;
    if found then v_criadas := v_criadas + 1; end if;
  end loop;
  return v_criadas;
end;
$$;

create or replace function public.admin_mensalidade_pagar(p_id uuid, p_dados jsonb)
returns public.plataforma_mensalidades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.plataforma_mensalidades;
  v_forma text := coalesce(nullif(p_dados ->> 'forma', ''), 'pix');
  v_valor numeric;
  v_data date := coalesce((p_dados ->> 'pago_em')::date, public.app_hoje_brasilia());
begin
  if not public.app_is_super_admin() then raise exception 'Somente o Super Admin.'; end if;
  select * into v from public.plataforma_mensalidades where id = p_id for update;
  if not found then raise exception 'Mensalidade não encontrada.'; end if;
  if v.status = 'paga' then raise exception 'Essa mensalidade já está paga.'; end if;
  if v.status = 'cancelada' then raise exception 'Mensalidade cancelada não pode ser paga.'; end if;
  if v_forma not in ('pix', 'dinheiro', 'transferencia', 'cartao', 'boleto', 'outro') then raise exception 'Forma de pagamento inválida.'; end if;
  v_valor := round(coalesce((p_dados ->> 'valor_pago')::numeric, v.valor), 2);
  if v_valor <= 0 then raise exception 'Informe o valor pago.'; end if;
  if v_data > public.app_hoje_brasilia() then raise exception 'A data do pagamento não pode ser no futuro.'; end if;

  update public.plataforma_mensalidades set
    status = 'paga', pago_em = v_data, valor_pago = v_valor, forma = v_forma,
    observacao = left(nullif(trim(p_dados ->> 'observacao'), ''), 300),
    registrado_por = auth.uid(), registrado_em = now(), updated_at = now()
  where id = p_id
  returning * into v;

  -- Pagou: sai do teste/suspensao e fica ativa.
  update public.organizacoes set status_assinatura = 'ativo'
  where id = v.organizacao_id and coalesce(status_assinatura, '') in ('trial', 'suspenso', 'atrasado', 'pendente', '');
  return v;
end;
$$;

create or replace function public.admin_mensalidade_cancelar(p_id uuid, p_motivo text)
returns public.plataforma_mensalidades
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.plataforma_mensalidades;
begin
  if not public.app_is_super_admin() then raise exception 'Somente o Super Admin.'; end if;
  if char_length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escreva o motivo do cancelamento.'; end if;
  update public.plataforma_mensalidades set
    status = 'cancelada', observacao = left(trim(p_motivo), 300),
    registrado_por = auth.uid(), registrado_em = now(), updated_at = now()
  where id = p_id and status = 'aberta'
  returning * into v;
  if not found then raise exception 'Só mensalidade em aberto pode ser cancelada.'; end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. O que a empresa logada deve (aviso e bloqueio)
-- ---------------------------------------------------------------------------
create or replace function public.minha_cobranca()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_cfg public.plataforma_config;
  v_hoje date := public.app_hoje_brasilia();
  v_admin boolean;
  v_atraso integer;
  v_abertas jsonb;
  v_pagas jsonb;
begin
  select p.organizacao_id into v_org from public.perfis p where p.id = auth.uid();
  if v_org is null then return null; end if;
  select * into v_cfg from public.plataforma_config where id = 1;
  v_admin := public.app_is_org_admin(v_org);

  select max(v_hoje - m.vencimento) into v_atraso
  from public.plataforma_mensalidades m
  where m.organizacao_id = v_org and m.status = 'aberta' and m.vencimento < v_hoje;

  if v_admin then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'competencia', m.competencia, 'descricao', m.descricao,
             'valor', m.valor, 'vencimento', m.vencimento, 'link_pagamento', m.link_pagamento) order by m.vencimento), '[]'::jsonb)
      into v_abertas
    from public.plataforma_mensalidades m
    where m.organizacao_id = v_org and m.status = 'aberta';
    select coalesce(jsonb_agg(x order by x ->> 'competencia' desc), '[]'::jsonb) into v_pagas
    from (
      select jsonb_build_object('competencia', m.competencia, 'pago_em', m.pago_em, 'valor_pago', m.valor_pago, 'forma', m.forma) x
      from public.plataforma_mensalidades m
      where m.organizacao_id = v_org and m.status = 'paga'
      order by m.competencia desc limit 6
    ) t;
  end if;

  return jsonb_build_object(
    'hoje', v_hoje,
    'admin', v_admin,
    'dias_aviso', v_cfg.dias_aviso,
    'dias_bloqueio', v_cfg.dias_bloqueio,
    'atraso_dias', coalesce(v_atraso, 0),
    'bloqueado', coalesce(v_atraso, 0) >= v_cfg.dias_bloqueio,
    'abertas', coalesce(v_abertas, '[]'::jsonb),
    'pagas', coalesce(v_pagas, '[]'::jsonb),
    'pix_chave', case when v_admin then v_cfg.pix_chave end,
    'pix_tipo', case when v_admin then v_cfg.pix_tipo end,
    'pix_titular', case when v_admin then v_cfg.pix_titular end,
    'pix_cidade', case when v_admin then v_cfg.pix_cidade end,
    'whatsapp_suporte', v_cfg.whatsapp_suporte
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Cadastro sozinho: o usuario recem-criado cria a propria empresa (uma so)
-- ---------------------------------------------------------------------------
-- O trigger de protecao do perfil passa a aceitar a mudanca feita por autoassinar_plano
-- (marcada com app.autocadastro nesta transacao). O resto da regra continua igual (019).
create or replace function public.proteger_perfil_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' or public.app_is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Nao e permitido alterar o id do perfil';
  end if;

  if coalesce(current_setting('app.autocadastro', true), '') = 'on'
     and old.organizacao_id is null and new.id = auth.uid()
     and new.cargo is distinct from 'super_admin' then
    return new;
  end if;

  if new.organizacao_id is distinct from old.organizacao_id then
    if not (
      new.organizacao_id is null
      and old.organizacao_id is not null
      and new.id is distinct from auth.uid()
      and old.cargo is distinct from 'super_admin'
      and public.app_is_org_admin(old.organizacao_id)
    ) then
      raise exception 'Nao e permitido alterar a organizacao do perfil';
    end if;
  end if;

  if new.cargo = 'super_admin' and old.cargo is distinct from 'super_admin' then
    raise exception 'Nao e permitido conceder super_admin';
  end if;

  if auth.uid() = old.id and not public.app_is_org_admin(old.organizacao_id) then
    if new.cargo is distinct from old.cargo
       or new.is_admin is distinct from old.is_admin
       or new.permissoes is distinct from old.permissoes
       or new.unidade_id is distinct from old.unidade_id
       or new.email is distinct from old.email
    then
      raise exception 'Usuario so pode alterar o proprio nome';
    end if;
  end if;

  return new;
end;
$$;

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
  values (v_nome, nullif(v_doc, ''), nullif(v_tel, ''), v_plano.modulos, v_plano.id, 'trial',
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

-- ---------------------------------------------------------------------------
-- 8. Permissoes das funcoes
-- ---------------------------------------------------------------------------
revoke all on function public.admin_cobranca_config(jsonb) from public, anon;
revoke all on function public.admin_mensalidades_gerar(date, jsonb) from public, anon;
revoke all on function public.admin_mensalidade_pagar(uuid, jsonb) from public, anon;
revoke all on function public.admin_mensalidade_cancelar(uuid, text) from public, anon;
revoke all on function public.minha_cobranca() from public, anon;
revoke all on function public.autoassinar_plano(jsonb) from public, anon;
grant execute on function public.admin_cobranca_config(jsonb) to authenticated;
grant execute on function public.admin_mensalidades_gerar(date, jsonb) to authenticated;
grant execute on function public.admin_mensalidade_pagar(uuid, jsonb) to authenticated;
grant execute on function public.admin_mensalidade_cancelar(uuid, text) to authenticated;
grant execute on function public.minha_cobranca() to authenticated;
grant execute on function public.autoassinar_plano(jsonb) to authenticated;
grant execute on function public.app_hoje_brasilia() to anon, authenticated;

commit;
