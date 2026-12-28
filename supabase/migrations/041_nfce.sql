-- 041 - NFC-e (cupom fiscal eletronico, modelo 65).
-- Aditiva e idempotente.
--  * emitentes_fiscais ganha IE e configuracao da NFC-e (serie, ambiente,
--    numero inicial, CSC cifrado pela API /api/nfce, padroes fiscais).
--  * produtos ganha NCM/CEST/CFOP/CSOSN/origem (opcionais: sem eles vale o
--    padrao do emitente).
--  * nfce_emissoes guarda cada NFC-e (numero, chave, protocolo, XML).
--    So leitura via RLS; escrita apenas pelas RPCs abaixo (security definer).

begin;

-- ---------------------------------------------------------------------------
-- 1. Configuracao no emitente fiscal
-- ---------------------------------------------------------------------------
alter table public.emitentes_fiscais
  add column if not exists inscricao_estadual text,
  add column if not exists nfce_ativa boolean not null default false,
  add column if not exists nfce_ambiente text not null default 'homologacao',
  add column if not exists nfce_serie integer not null default 1,
  add column if not exists nfce_numero_inicial integer not null default 1,
  add column if not exists nfce_csc_id text,
  add column if not exists nfce_csc_cifrado text,
  add column if not exists nfce_qr_versao integer not null default 2,
  add column if not exists nfce_ncm_padrao text,
  add column if not exists nfce_cfop_padrao text not null default '5102',
  add column if not exists nfce_csosn_padrao text not null default '102';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'emitentes_nfce_ambiente_chk') then
    alter table public.emitentes_fiscais
      add constraint emitentes_nfce_ambiente_chk check (nfce_ambiente in ('homologacao', 'producao'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'emitentes_nfce_serie_chk') then
    alter table public.emitentes_fiscais
      add constraint emitentes_nfce_serie_chk check (nfce_serie between 0 and 999
        and nfce_numero_inicial between 1 and 999999999
        and nfce_qr_versao in (2, 3));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Dados fiscais do produto (opcionais)
-- ---------------------------------------------------------------------------
alter table public.produtos
  add column if not exists ncm text,
  add column if not exists cest text,
  add column if not exists cfop text,
  add column if not exists csosn text,
  add column if not exists origem smallint;

-- ---------------------------------------------------------------------------
-- 3. Emissoes
-- ---------------------------------------------------------------------------
create table if not exists public.nfce_emissoes (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  emitente_id uuid not null references public.emitentes_fiscais(id) on delete restrict,
  venda_id uuid references public.vendas(id) on delete set null,
  venda_ids uuid[] not null default '{}',
  ambiente text not null check (ambiente in ('homologacao', 'producao')),
  serie integer not null,
  numero integer not null,
  cnf text not null,
  status text not null default 'processando'
    check (status in ('processando', 'autorizada', 'rejeitada', 'erro', 'cancelada')),
  chave text,
  protocolo text,
  cstat text,
  motivo text,
  valor_total numeric(12,2),
  cpf_consumidor text,
  qrcode_url text,
  url_chave text,
  xml_autorizado text,
  cancelamento_protocolo text,
  cancelamento_justificativa text,
  tentativas integer not null default 1,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  autorizada_em timestamptz,
  cancelada_em timestamptz
);

create unique index if not exists nfce_emissoes_numero_uk
  on public.nfce_emissoes (emitente_id, ambiente, serie, numero);
create unique index if not exists nfce_emissoes_venda_ativa_uk
  on public.nfce_emissoes (venda_id)
  where venda_id is not null and status in ('processando', 'autorizada', 'rejeitada', 'erro');
create index if not exists nfce_emissoes_venda_ids_idx
  on public.nfce_emissoes using gin (venda_ids);
create index if not exists nfce_emissoes_org_idx
  on public.nfce_emissoes (organizacao_id, created_at desc);

alter table public.nfce_emissoes enable row level security;

drop policy if exists nfce_emissoes_select on public.nfce_emissoes;
create policy nfce_emissoes_select on public.nfce_emissoes
  for select using (public.app_can_access_org(organizacao_id));

revoke insert, update, delete on public.nfce_emissoes from anon, authenticated;
grant select on public.nfce_emissoes to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Reservar numero (reaproveita o numero de tentativa rejeitada/pendente)
-- ---------------------------------------------------------------------------
create or replace function public.nfce_reservar(
  p_venda_ids uuid[],
  p_emitente_id uuid,
  p_cpf text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_emit public.emitentes_fiscais%rowtype;
  v_qtd integer;
  v_total numeric;
  v_ids uuid[];
  v_atual public.nfce_emissoes%rowtype;
  v_numero integer;
  v_cpf text := nullif(regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g'), '');
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;

  select * into v_emit from public.emitentes_fiscais where id = p_emitente_id;
  if not found or not public.app_can_access_org(v_emit.organizacao_id) then
    raise exception 'Emitente fiscal nao encontrado';
  end if;
  if not v_emit.nfce_ativa then
    raise exception 'NFC-e nao esta ativada para este emitente';
  end if;
  v_org := v_emit.organizacao_id;

  select array_agg(distinct x order by x) into v_ids from unnest(coalesce(p_venda_ids, '{}')) x where x is not null;
  if v_ids is null or array_length(v_ids, 1) is null then
    raise exception 'Informe a venda';
  end if;
  if array_length(v_ids, 1) > 50 then
    raise exception 'Muitos pedidos para uma NFC-e';
  end if;

  select count(*), sum(total) into v_qtd, v_total
    from public.vendas
   where id = any(v_ids) and organizacao_id = v_org
     and lower(coalesce(status, '')) not in ('cancelado', 'cancelada');
  if v_qtd <> array_length(v_ids, 1) then
    raise exception 'Venda nao encontrada ou cancelada';
  end if;

  perform pg_advisory_xact_lock(hashtext('nfce:' || p_emitente_id::text));

  select * into v_atual from public.nfce_emissoes
   where venda_ids && v_ids
     and status in ('processando', 'autorizada', 'rejeitada', 'erro')
   limit 1;

  if found then
    if v_atual.status = 'autorizada' then
      raise exception 'Esta venda ja tem NFC-e autorizada (numero %)', v_atual.numero;
    end if;
    if v_atual.ambiente <> v_emit.nfce_ambiente or v_atual.emitente_id <> p_emitente_id
       or v_atual.venda_ids <> v_ids then
      -- mudou de ambiente/emitente: a tentativa antiga vira erro definitivo
      update public.nfce_emissoes set status = 'cancelada', motivo = 'Tentativa descartada (ambiente ou pedidos alterados)',
             updated_at = now()
       where id = v_atual.id;
    else
      update public.nfce_emissoes
         set status = 'processando', tentativas = tentativas + 1,
             cpf_consumidor = coalesce(v_cpf, cpf_consumidor), valor_total = v_total, updated_at = now()
       where id = v_atual.id
       returning * into v_atual;
      return jsonb_build_object('id', v_atual.id, 'numero', v_atual.numero, 'serie', v_atual.serie,
        'cnf', v_atual.cnf, 'ambiente', v_atual.ambiente, 'chave', v_atual.chave,
        'cpf_consumidor', v_atual.cpf_consumidor, 'reaproveitada', true);
    end if;
  end if;

  select greatest(coalesce(max(numero), 0) + 1, v_emit.nfce_numero_inicial) into v_numero
    from public.nfce_emissoes
   where emitente_id = p_emitente_id and ambiente = v_emit.nfce_ambiente and serie = v_emit.nfce_serie;

  insert into public.nfce_emissoes (organizacao_id, emitente_id, venda_id, venda_ids, ambiente, serie, numero, cnf,
                                    valor_total, cpf_consumidor, created_by)
  values (v_org, p_emitente_id, v_ids[1], v_ids, v_emit.nfce_ambiente, v_emit.nfce_serie, v_numero,
          lpad(((floor(random() * 99999998) + 1)::bigint)::text, 8, '0'),
          v_total, v_cpf, auth.uid())
  returning * into v_atual;

  -- cNF nao pode ser igual ao numero
  if v_atual.cnf = lpad(v_numero::text, 8, '0') then
    update public.nfce_emissoes set cnf = lpad(((v_numero % 99999998) + 1)::text, 8, '0')
     where id = v_atual.id returning * into v_atual;
  end if;

  return jsonb_build_object('id', v_atual.id, 'numero', v_atual.numero, 'serie', v_atual.serie,
    'cnf', v_atual.cnf, 'ambiente', v_atual.ambiente, 'chave', null,
    'cpf_consumidor', v_atual.cpf_consumidor, 'reaproveitada', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Registrar resultado da Sefaz
-- ---------------------------------------------------------------------------
create or replace function public.nfce_registrar(p_id uuid, p_status text, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_atual public.nfce_emissoes%rowtype;
  v_dados jsonb := coalesce(p_dados, '{}'::jsonb);
begin
  if auth.uid() is null then
    raise exception 'Autenticacao obrigatoria';
  end if;
  select * into v_atual from public.nfce_emissoes where id = p_id for update;
  if not found or not public.app_can_access_org(v_atual.organizacao_id) then
    raise exception 'NFC-e nao encontrada';
  end if;

  if p_status in ('autorizada', 'rejeitada', 'erro') then
    if v_atual.status not in ('processando', 'rejeitada', 'erro') then
      raise exception 'NFC-e nao esta aguardando retorno da Sefaz';
    end if;
    update public.nfce_emissoes set
      status = p_status,
      chave = coalesce(nullif(v_dados ->> 'chave', ''), chave),
      protocolo = coalesce(nullif(v_dados ->> 'protocolo', ''), protocolo),
      cstat = nullif(v_dados ->> 'cstat', ''),
      motivo = left(nullif(v_dados ->> 'motivo', ''), 500),
      valor_total = coalesce((v_dados ->> 'valor_total')::numeric, valor_total),
      qrcode_url = coalesce(nullif(v_dados ->> 'qrcode_url', ''), qrcode_url),
      url_chave = coalesce(nullif(v_dados ->> 'url_chave', ''), url_chave),
      xml_autorizado = case when p_status = 'autorizada' then nullif(v_dados ->> 'xml', '') else xml_autorizado end,
      autorizada_em = case when p_status = 'autorizada' then now() else autorizada_em end,
      updated_at = now()
    where id = p_id;
  elsif p_status = 'cancelada' then
    if v_atual.status <> 'autorizada' then
      raise exception 'So NFC-e autorizada pode ser cancelada';
    end if;
    if not public.app_is_org_admin(v_atual.organizacao_id) then
      raise exception 'Somente o administrador pode cancelar NFC-e';
    end if;
    update public.nfce_emissoes set
      status = 'cancelada',
      cancelamento_protocolo = nullif(v_dados ->> 'protocolo', ''),
      cancelamento_justificativa = left(nullif(v_dados ->> 'justificativa', ''), 255),
      cstat = nullif(v_dados ->> 'cstat', ''),
      motivo = left(nullif(v_dados ->> 'motivo', ''), 500),
      cancelada_em = now(),
      updated_at = now()
    where id = p_id;
  else
    raise exception 'Status invalido';
  end if;
end;
$$;

revoke all on function public.nfce_reservar(uuid[], uuid, text) from public, anon;
revoke all on function public.nfce_registrar(uuid, text, jsonb) from public, anon;
grant execute on function public.nfce_reservar(uuid[], uuid, text) to authenticated;
grant execute on function public.nfce_registrar(uuid, text, jsonb) to authenticated;

commit;
