-- ============================================================================
-- 003 — FINANCEIRO CORE: contas, títulos, baixas, recorrências, taxas,
-- transferências, log, fechamentos + triggers/RPCs de consistência.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS unaccent;

-- ----------------------------------------------------------------------------
-- CONTAS FINANCEIRAS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contas_financeiras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'banco' CHECK (tipo IN ('caixa','banco')),
  saldo_inicial NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (saldo_inicial >= 0),
  ativa BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, nome)
);

-- ----------------------------------------------------------------------------
-- CATEGORIAS (tabela pode já existir no banco prod; só completamos)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financeiro_categorias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  nome TEXT NOT NULL,
  grupo_dre TEXT CHECK (grupo_dre IN (
    'receita_bruta','deducao','cmv','despesa_fixa','despesa_variavel',
    'despesa_financeira','imposto')),
  meta_percentual NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, nome)
);
ALTER TABLE financeiro_categorias ADD COLUMN IF NOT EXISTS grupo_dre TEXT;
ALTER TABLE financeiro_categorias ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE financeiro_categorias DROP CONSTRAINT IF EXISTS financeiro_categorias_grupo_dre_check;
ALTER TABLE financeiro_categorias ADD CONSTRAINT financeiro_categorias_grupo_dre_check
  CHECK (grupo_dre IN ('receita_bruta','deducao','cmv','despesa_fixa','despesa_variavel',
                       'despesa_financeira','imposto') OR grupo_dre IS NULL);

-- ----------------------------------------------------------------------------
-- TÍTULOS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS titulos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('receita','despesa')),
  valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  taxa NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa >= 0),
  descricao TEXT,
  vencimento DATE,
  competencia DATE NOT NULL,
  categoria_id UUID REFERENCES financeiro_categorias(id) ON DELETE SET NULL,
  centro_custo TEXT,
  status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','parcial','quitado','cancelado')),
  origem TEXT NOT NULL CHECK (origem IN ('pdv','contrato','laboratorio','manual','recorrencia')),
  origem_id TEXT NOT NULL,
  conta_id UUID REFERENCES contas_financeiras(id) ON DELETE SET NULL,
  contraparte TEXT,
  parcela_numero INTEGER,
  parcela_total INTEGER,
  observacao TEXT,
  dados_extras JSONB,
  contrato_id UUID,
  venda_id UUID,
  created_by UUID,
  cancelado_em TIMESTAMPTZ,
  cancelado_por UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, origem, origem_id),
  UNIQUE (id, organizacao_id),
  CHECK (competencia = (date_trunc('month', competencia))::date)
);
CREATE INDEX IF NOT EXISTS idx_titulos_org_comp ON titulos (organizacao_id, competencia);
CREATE INDEX IF NOT EXISTS idx_titulos_org_venc ON titulos (organizacao_id, vencimento);
CREATE INDEX IF NOT EXISTS idx_titulos_org_status ON titulos (organizacao_id, status);
CREATE INDEX IF NOT EXISTS idx_titulos_venda ON titulos (venda_id) WHERE venda_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_titulos_contrato ON titulos (contrato_id) WHERE contrato_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- BAIXAS (imutáveis; estorno só via RPC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS titulo_baixas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  titulo_id UUID NOT NULL,
  valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  data DATE NOT NULL,
  forma_pagamento TEXT,
  conta_id UUID NOT NULL REFERENCES contas_financeiras(id),
  taxa NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxa >= 0),
  origem_baixa_id TEXT,
  estornada_em TIMESTAMPTZ,
  estornada_por UUID,
  estorno_motivo TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (titulo_id, origem_baixa_id),
  FOREIGN KEY (organizacao_id, titulo_id) REFERENCES titulos(organizacao_id, id)
);
CREATE INDEX IF NOT EXISTS idx_baixas_org_data ON titulo_baixas (organizacao_id, data);
CREATE INDEX IF NOT EXISTS idx_baixas_titulo ON titulo_baixas (titulo_id) WHERE estornada_em IS NULL;

-- ----------------------------------------------------------------------------
-- RECORRÊNCIAS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recorrencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  descricao TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('receita','despesa')),
  valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  dia_vencimento INTEGER NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
  mes_inicio DATE,
  categoria_id UUID REFERENCES financeiro_categorias(id) ON DELETE SET NULL,
  centro_custo TEXT,
  conta_id UUID REFERENCES contas_financeiras(id) ON DELETE SET NULL,
  ativa BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- TAXAS DE PAGAMENTO (cartão etc.)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS taxas_pagamento (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  forma TEXT NOT NULL,
  parcelas_de INTEGER NOT NULL DEFAULT 1 CHECK (parcelas_de >= 1),
  parcelas_ate INTEGER NOT NULL DEFAULT 1 CHECK (parcelas_ate >= parcelas_de),
  percentual NUMERIC(7,4) NOT NULL CHECK (percentual >= 0),
  dias_recebimento INTEGER NOT NULL DEFAULT 0 CHECK (dias_recebimento >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, forma, parcelas_de, parcelas_ate)
);

-- ----------------------------------------------------------------------------
-- TRANSFERÊNCIAS ENTRE CONTAS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transferencias_contas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  conta_origem_id UUID NOT NULL REFERENCES contas_financeiras(id),
  conta_destino_id UUID NOT NULL REFERENCES contas_financeiras(id),
  valor NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  data DATE NOT NULL,
  descricao TEXT,
  baixa_origem_id UUID,
  baixa_destino_id UUID,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (conta_origem_id <> conta_destino_id)
);

-- ----------------------------------------------------------------------------
-- LOG E FECHAMENTOS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financeiro_log (
  id BIGSERIAL PRIMARY KEY,
  organizacao_id UUID,
  tabela TEXT NOT NULL,
  acao TEXT NOT NULL CHECK (acao IN ('insert','update','delete')),
  registro_id UUID,
  usuario UUID,
  antes JSONB,
  depois JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fin_log_org ON financeiro_log (organizacao_id, created_at DESC);

CREATE TABLE IF NOT EXISTS financeiro_fechamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL,
  competencia DATE,
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  criado_por UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (data_fim >= data_inicio),
  UNIQUE (organizacao_id, data_inicio)
);

-- Registros ignorados pelo backfill (auditoria)
CREATE TABLE IF NOT EXISTS _backfill_ignorados (
  id BIGSERIAL PRIMARY KEY,
  organizacao_id UUID,
  tabela TEXT NOT NULL,
  registro_id TEXT NOT NULL,
  motivo TEXT NOT NULL,
  detalhe JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tabela, registro_id, motivo)
);

-- ============================================================================
-- FUNÇÕES AUXILIARES
-- ============================================================================

CREATE OR REPLACE FUNCTION financeiro_hoje_fortaleza() RETURNS DATE
LANGUAGE sql STABLE AS $$
  SELECT (now() AT TIME ZONE 'America/Fortaleza')::date;
$$;

CREATE OR REPLACE FUNCTION financeiro_org_atual() RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organizacao_id FROM perfis WHERE id = auth.uid();
$$;

-- Escrita só com permissão 'financeiro' (ou cargo gestor/dono/admin/super_admin)
CREATE OR REPLACE FUNCTION financeiro_tem_permissao() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM perfis p
    WHERE p.id = auth.uid()
      AND (
        p.cargo IN ('super_admin','dono','admin','gestor')
        OR CASE jsonb_typeof(p.permissoes::jsonb)
             WHEN 'array'  THEN EXISTS (SELECT 1 FROM jsonb_array_elements_text(p.permissoes::jsonb) x WHERE x = 'financeiro')
             WHEN 'object' THEN (p.permissoes::jsonb -> 'financeiro')::boolean IS TRUE
             ELSE p.permissoes::text ILIKE '%financeiro%'
           END
      )
  );
$$;

-- Fechamento: período fechado bloqueia baixa/edição, exceto backfill/sync (flag de sessão)
CREATE OR REPLACE FUNCTION financeiro_tem_skip_fechamento() RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.skip_fechamento', true) = 'on', false);
$$;

CREATE OR REPLACE FUNCTION financeiro_periodo_fechado(p_organizacao_id UUID, p_data DATE)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM financeiro_fechamentos f
    WHERE f.organizacao_id = p_organizacao_id
      AND p_data BETWEEN f.data_inicio AND f.data_fim
  );
$$;

-- Normaliza texto de categoria: lower + sem acento + trim
CREATE OR REPLACE FUNCTION financeiro_norm_texto(t TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(trim(unaccent(coalesce(t, ''))));
$$;

-- Normaliza forma de pagamento: dinheiro→caixa; pix/cartão/boleto/transferência→banco
CREATE OR REPLACE FUNCTION financeiro_conta_por_forma(p_organizacao_id UUID, p_forma TEXT)
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_nome TEXT;
BEGIN
  IF financeiro_norm_texto(p_forma) = 'dinheiro' OR coalesce(p_forma,'') = '' THEN
    v_nome := 'Caixa';
  ELSE
    v_nome := 'Banco/Pix';
  END IF;
  RETURN (SELECT id FROM contas_financeiras
          WHERE organizacao_id = p_organizacao_id AND nome = v_nome LIMIT 1);
END $$;

-- Texto de despesa/venda → categoria_id (cria 'Não classificado' se necessário)
CREATE OR REPLACE FUNCTION financeiro_achar_categoria(p_organizacao_id UUID, p_nome TEXT)
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_norm TEXT := financeiro_norm_texto(p_nome);
  v_grupo TEXT;
  v_nome_cat TEXT;
BEGIN
  IF v_norm IS NULL OR v_norm = '' THEN v_norm := 'geral'; END IF;
  v_grupo := CASE
    WHEN v_norm IN ('aluguel','salarios','salário','salários','agua','água','luz','internet','telefonia') THEN 'despesa_fixa'
    WHEN v_norm IN ('fornecedores','comissoes','comissão','comissões','manutencao','manutenção','material') THEN 'despesa_variavel'
    WHEN v_norm IN ('impostos','imposto','taxas') THEN 'imposto'
    WHEN v_norm IN ('taxas de cartao','taxas de cartão','taxa cartão','taxa cartao','taxas de cartao de credito') THEN 'despesa_financeira'
    WHEN v_norm IN ('receita','vendas','venda','laboratorio','laboratório','entradas') THEN 'receita_bruta'
    ELSE NULL END;
  IF v_grupo IS NULL THEN
    v_nome_cat := 'Não classificado';
  ELSE
    v_nome_cat := initcap(v_norm);
  END IF;
  INSERT INTO financeiro_categorias (organizacao_id, nome, grupo_dre)
  VALUES (p_organizacao_id, v_nome_cat, v_grupo)
  ON CONFLICT (organizacao_id, nome) DO NOTHING;
  RETURN (SELECT id FROM financeiro_categorias
          WHERE organizacao_id = p_organizacao_id AND nome = v_nome_cat LIMIT 1);
END $$;

-- Grupo DRE de uma categoria
CREATE OR REPLACE FUNCTION financeiro_grupo_categoria(p_categoria_id UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT grupo_dre FROM financeiro_categorias WHERE id = p_categoria_id;
$$;

-- Recalcula status do título a partir das baixas não estornadas.
-- Título cancelado mantém baixas no fluxo, mas o status permanece 'cancelado'.
CREATE OR REPLACE FUNCTION financeiro_recalcular_titulo(p_organizacao_id UUID, p_titulo_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_valor NUMERIC(12,2);
  v_pago NUMERIC(12,2);
  v_statusAtual TEXT;
  v_novo TEXT;
BEGIN
  SELECT valor, status INTO v_valor, v_statusAtual
  FROM titulos WHERE organizacao_id = p_organizacao_id AND id = p_titulo_id FOR UPDATE;
  IF v_valor IS NULL THEN RETURN; END IF;
  IF v_statusAtual = 'cancelado' THEN RETURN; END IF;
  SELECT coalesce(sum(valor),0) INTO v_pago
  FROM titulo_baixas
  WHERE organizacao_id = p_organizacao_id AND titulo_id = p_titulo_id AND estornada_em IS NULL;
  IF v_pago <= 0 THEN v_novo := 'aberto';
  ELSIF v_pago >= v_valor THEN v_novo := 'quitado';
  ELSE v_novo := 'parcial'; END IF;
  IF v_novo <> v_statusAtual THEN
    UPDATE titulos SET status = v_novo
    WHERE organizacao_id = p_organizacao_id AND id = p_titulo_id;
  END IF;
END $$;

-- ============================================================================
-- TRIGGERS DE CONSISTÊNCIA DAS BAIXAS
-- ============================================================================

-- 1) INSERT de baixa: bloqueia fechamento, título cancelado e baixa > saldo
CREATE OR REPLACE FUNCTION trg_baixa_before_insert() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_status TEXT; v_valor NUMERIC(12,2); v_pago NUMERIC(12,2);
BEGIN
  IF financeiro_periodo_fechado(NEW.organizacao_id, NEW.data)
     AND NOT financeiro_tem_skip_fechamento() THEN
    RAISE EXCEPTION 'Período fechado: baixa de % bloqueada', NEW.data;
  END IF;
  SELECT status, valor INTO v_status, v_valor
  FROM titulos WHERE organizacao_id = NEW.organizacao_id AND id = NEW.titulo_id FOR UPDATE;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Título % não encontrado', NEW.titulo_id;
  END IF;
  IF v_status = 'cancelado' THEN
    RAISE EXCEPTION 'Baixa em título cancelado não é permitida';
  END IF;
  SELECT coalesce(sum(valor),0) INTO v_pago FROM titulo_baixas
  WHERE organizacao_id = NEW.organizacao_id AND titulo_id = NEW.titulo_id
    AND estornada_em IS NULL AND id <> NEW.id;
  IF NEW.valor > (v_valor - v_pago) THEN
    RAISE EXCEPTION 'Baixa (%) maior que o saldo do título (%)',
      NEW.valor, (v_valor - v_pago);
  END IF;
  RETURN NEW;
END $$;

-- 2) UPDATE: baixas imutáveis — só campos de estorno podem mudar
CREATE OR REPLACE FUNCTION trg_baixa_before_update() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.valor      IS DISTINCT FROM OLD.valor
     OR NEW.data    IS DISTINCT FROM OLD.data
     OR NEW.conta_id IS DISTINCT FROM OLD.conta_id
     OR NEW.taxa    IS DISTINCT FROM OLD.taxa
     OR NEW.forma_pagamento IS DISTINCT FROM OLD.forma_pagamento
     OR NEW.titulo_id IS DISTINCT FROM OLD.titulo_id
     OR NEW.organizacao_id IS DISTINCT FROM OLD.organizacao_id
     OR NEW.origem_baixa_id IS DISTINCT FROM OLD.origem_baixa_id THEN
    RAISE EXCEPTION 'Baixas são imutáveis: estorne via RPC estornar_baixa()';
  END IF;
  IF OLD.estornada_em IS NOT NULL AND NEW.estornada_em IS NULL THEN
    RAISE EXCEPTION 'Baixa estornada não pode ser reativada';
  END IF;
  RETURN NEW;
END $$;

-- 3) DELETE: bloqueado (estorno é UPDATE)
CREATE OR REPLACE FUNCTION trg_baixa_before_delete() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'DELETE de baixa bloqueado: use RPC estornar_baixa()';
END $$;

-- 4) Após INSERT/UPDATE de baixa: recalcula status do título
CREATE OR REPLACE FUNCTION trg_baixa_recalculo() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM financeiro_recalcular_titulo(NEW.organizacao_id, NEW.titulo_id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_baixa_ins ON titulo_baixas;
CREATE TRIGGER trg_baixa_ins BEFORE INSERT ON titulo_baixas
  FOR EACH ROW EXECUTE FUNCTION trg_baixa_before_insert();
DROP TRIGGER IF EXISTS trg_baixa_upd ON titulo_baixas;
CREATE TRIGGER trg_baixa_upd BEFORE UPDATE ON titulo_baixas
  FOR EACH ROW EXECUTE FUNCTION trg_baixa_before_update();
DROP TRIGGER IF EXISTS trg_baixa_del ON titulo_baixas;
CREATE TRIGGER trg_baixa_del BEFORE DELETE ON titulo_baixas
  FOR EACH ROW EXECUTE FUNCTION trg_baixa_before_delete();
DROP TRIGGER IF EXISTS trg_baixa_recalc_ins ON titulo_baixas;
CREATE TRIGGER trg_baixa_recalc_ins AFTER INSERT ON titulo_baixas
  FOR EACH ROW EXECUTE FUNCTION trg_baixa_recalculo();
DROP TRIGGER IF EXISTS trg_baixa_recalc_upd ON titulo_baixas;
CREATE TRIGGER trg_baixa_recalc_upd AFTER UPDATE OF estornada_em, estornada_por, estorno_motivo
  ON titulo_baixas FOR EACH ROW EXECUTE FUNCTION trg_baixa_recalculo();

-- 5) Título: bloqueia edição de valor/vencimento/competência em período fechado
CREATE OR REPLACE FUNCTION trg_titulo_before_update() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (NEW.valor IS DISTINCT FROM OLD.valor
      OR NEW.vencimento IS DISTINCT FROM OLD.vencimento
      OR NEW.competencia IS DISTINCT FROM OLD.competencia
      OR NEW.tipo IS DISTINCT FROM OLD.tipo)
     AND financeiro_periodo_fechado(OLD.organizacao_id, OLD.competencia)
     AND NOT financeiro_tem_skip_fechamento() THEN
    RAISE EXCEPTION 'Competência % está fechada', OLD.competencia;
  END IF;
  IF NEW.tipo IS DISTINCT FROM OLD.tipo OR NEW.origem IS DISTINCT FROM OLD.origem
     OR NEW.origem_id IS DISTINCT FROM OLD.origem_id THEN
    RAISE EXCEPTION 'tipo/origem/origem_id do título são imutáveis';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_titulo_upd ON titulos;
CREATE TRIGGER trg_titulo_upd BEFORE UPDATE ON titulos
  FOR EACH ROW EXECUTE FUNCTION trg_titulo_before_update();

-- ============================================================================
-- TRIGGER DE LOG
-- ============================================================================
CREATE OR REPLACE FUNCTION trg_financeiro_log() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO financeiro_log (organizacao_id, tabela, acao, registro_id, usuario, antes, depois)
    VALUES (OLD.organizacao_id, TG_TABLE_NAME, 'delete', OLD.id, auth.uid(), to_jsonb(OLD), NULL);
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO financeiro_log (organizacao_id, tabela, acao, registro_id, usuario, antes, depois)
    VALUES (NEW.organizacao_id, TG_TABLE_NAME, 'insert', NEW.id, auth.uid(), NULL, to_jsonb(NEW));
    RETURN NEW;
  ELSE
    INSERT INTO financeiro_log (organizacao_id, tabela, acao, registro_id, usuario, antes, depois)
    VALUES (NEW.organizacao_id, TG_TABLE_NAME, 'update', NEW.id, auth.uid(), to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  END IF;
END $$;
DROP TRIGGER IF EXISTS trg_titulos_log ON titulos;
CREATE TRIGGER trg_titulos_log AFTER INSERT OR UPDATE OR DELETE ON titulos
  FOR EACH ROW EXECUTE FUNCTION trg_financeiro_log();
DROP TRIGGER IF EXISTS trg_baixas_log ON titulo_baixas;
CREATE TRIGGER trg_baixas_log AFTER INSERT OR UPDATE OR DELETE ON titulo_baixas
  FOR EACH ROW EXECUTE FUNCTION trg_financeiro_log();

-- ============================================================================
-- RPCs (SECURITY DEFINER, search_path fixo)
-- ============================================================================

CREATE OR REPLACE FUNCTION registrar_baixa(
  p_organizacao_id UUID, p_titulo_id UUID, p_valor NUMERIC, p_data DATE,
  p_forma_pagamento TEXT DEFAULT NULL, p_conta_id UUID DEFAULT NULL,
  p_taxa NUMERIC DEFAULT 0, p_origem_baixa_id TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_conta UUID; v_baixa_id UUID; v_titulo UUID;
BEGIN
  SELECT id INTO v_titulo FROM titulos
  WHERE organizacao_id = p_organizacao_id AND id = p_titulo_id;
  IF v_titulo IS NULL THEN
    RAISE EXCEPTION 'Título não encontrado nesta organização';
  END IF;
  v_conta := coalesce(p_conta_id, financeiro_conta_por_forma(p_organizacao_id, p_forma_pagamento));
  IF v_conta IS NULL THEN
    RAISE EXCEPTION 'Conta não encontrada para a forma de pagamento';
  END IF;
  INSERT INTO titulo_baixas
    (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, taxa,
     origem_baixa_id, created_by)
  VALUES
    (p_organizacao_id, p_titulo_id, p_valor, p_data, p_forma_pagamento, v_conta, p_taxa,
     p_origem_baixa_id, auth.uid())
  RETURNING id INTO v_baixa_id;
  RETURN v_baixa_id;
END $$;

CREATE OR REPLACE FUNCTION estornar_baixa(
  p_organizacao_id UUID, p_baixa_id UUID, p_motivo TEXT
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_baixa RECORD; v_titulo_status TEXT;
BEGIN
  SELECT b.*, t.status AS titulo_status INTO v_baixa
  FROM titulo_baixas b JOIN titulos t ON t.id = b.titulo_id
  WHERE b.organizacao_id = p_organizacao_id AND b.id = p_baixa_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Baixa não encontrada nesta organização';
  END IF;
  IF v_baixa.estornada_em IS NOT NULL THEN RETURN; -- já estornada: idempotente
  END IF;
  IF financeiro_periodo_fechado(p_organizacao_id, v_baixa.data)
     AND NOT financeiro_tem_skip_fechamento() THEN
    RAISE EXCEPTION 'Período fechado: estorno da baixa de % bloqueado', v_baixa.data;
  END IF;
  UPDATE titulo_baixas
  SET estornada_em = now(), estornada_por = auth.uid(), estorno_motivo = p_motivo
  WHERE id = v_baixa.id;
  PERFORM financeiro_recalcular_titulo(p_organizacao_id, v_baixa.titulo_id);
END $$;

CREATE OR REPLACE FUNCTION cancelar_titulo(
  p_organizacao_id UUID, p_titulo_id UUID, p_motivo TEXT
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status TEXT;
BEGIN
  SELECT status INTO v_status FROM titulos
  WHERE organizacao_id = p_organizacao_id AND id = p_titulo_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Título não encontrado nesta organização';
  END IF;
  IF v_status = 'cancelado' THEN RETURN; -- idempotente
  END IF;
  UPDATE titulos
  SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid(),
      observacao = coalesce(observacao,'') || CASE WHEN observacao IS NULL THEN '' ELSE ' | ' END
                   || 'cancelado: ' || p_motivo
  WHERE organizacao_id = p_organizacao_id AND id = p_titulo_id;
END $$;

CREATE OR REPLACE FUNCTION criar_transferencia(
  p_organizacao_id UUID, p_conta_origem_id UUID, p_conta_destino_id UUID,
  p_valor NUMERIC, p_data DATE, p_descricao TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tr_id UUID; v_b_origem UUID; v_b_destino UUID; v_desc TEXT;
BEGIN
  IF financeiro_periodo_fechado(p_organizacao_id, p_data)
     AND NOT financeiro_tem_skip_fechamento() THEN
    RAISE EXCEPTION 'Período fechado: transferência de % bloqueada', p_data;
  END IF;
  SELECT descricao INTO v_desc FROM contas_financeiras
  WHERE organizacao_id = p_organizacao_id AND id = p_conta_destino_id;
  INSERT INTO transferencias_contas
    (organizacao_id, conta_origem_id, conta_destino_id, valor, data, descricao, created_by)
  VALUES
    (p_organizacao_id, p_conta_origem_id, p_conta_destino_id, p_valor, p_data,
     p_descricao, auth.uid())
  RETURNING id INTO v_tr_id;

  -- Saída na conta de origem
  INSERT INTO titulos (organizacao_id, tipo, valor, descricao, vencimento, competencia,
                       status, origem, origem_id, conta_id, observacao)
  VALUES (p_organizacao_id, 'despesa', p_valor,
          'Transferência para ' || coalesce(v_desc,'conta'), p_data,
          (date_trunc('month', p_data))::date,
          'aberto', 'manual', 'transferencia:' || v_tr_id || ':origem', p_conta_origem_id,
          'gerada por criar_transferencia');
  INSERT INTO titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                             conta_id, origem_baixa_id, created_by)
  SELECT organizacao_id, id, p_valor, p_data, 'transferencia', p_conta_origem_id,
         'transferencia:' || v_tr_id || ':origem', auth.uid()
  FROM titulos WHERE organizacao_id = p_organizacao_id
    AND origem = 'manual' AND origem_id = 'transferencia:' || v_tr_id || ':origem'
  RETURNING id INTO v_b_origem;

  -- Entrada na conta de destino
  INSERT INTO titulos (organizacao_id, tipo, valor, descricao, vencimento, competencia,
                       status, origem, origem_id, conta_id, observacao)
  VALUES (p_organizacao_id, 'receita', p_valor,
          'Transferência de ' || coalesce(p_descricao,'conta'), p_data,
          (date_trunc('month', p_data))::date,
          'aberto', 'manual', 'transferencia:' || v_tr_id || ':destino', p_conta_destino_id,
          'gerada por criar_transferencia');
  INSERT INTO titulo_baixas (organizacao_id, titulo_id, valor, data, forma_pagamento,
                             conta_id, origem_baixa_id, created_by)
  SELECT organizacao_id, id, p_valor, p_data, 'transferencia', p_conta_destino_id,
         'transferencia:' || v_tr_id || ':destino', auth.uid()
  FROM titulos WHERE organizacao_id = p_organizacao_id
    AND origem = 'manual' AND origem_id = 'transferencia:' || v_tr_id || ':destino'
  RETURNING id INTO v_b_destino;

  UPDATE transferencias_contas
  SET baixa_origem_id = v_b_origem, baixa_destino_id = v_b_destino
  WHERE id = v_tr_id;

  RETURN v_tr_id;
END $$;

-- Geração idempotente de títulos recorrentes.
-- origem_id = recorrencia_id:YYYY-MM ; dia 31 em mês curto → último dia do mês.
-- Alterar valor só afeta meses futuros (ON CONFLICT DO NOTHING).
CREATE OR REPLACE FUNCTION gerar_titulos_recorrencia(
  p_organizacao_id UUID, p_ate DATE DEFAULT NULL
) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_limite DATE := coalesce(p_ate, financeiro_hoje_fortaleza());
  v_mes DATE;
  v_mes_fim DATE;
  v_fim DATE;
  v_r RECORD;
  v_ultimo DATE;
  v_gerados INTEGER := 0;
  v_dia DATE;
  v_origem_id TEXT;
BEGIN
  v_fim := (date_trunc('month', v_limite))::date;
  FOR v_r IN
    SELECT * FROM recorrencias
    WHERE organizacao_id = p_organizacao_id AND ativa
  LOOP
    SELECT max(origem_id) INTO v_ultimo
    FROM titulos
    WHERE organizacao_id = p_organizacao_id
      AND origem = 'recorrencia'
      AND origem_id LIKE v_r.id::text || ':%';
    IF v_ultimo IS NOT NULL THEN
      v_mes := (date_trunc('month',
        (substring(v_ultimo from 37)::date + interval '1 month')))::date;
      -- origem_id = '<uuid>:YYYY-MM' → 37 é a posição de 'YYYY-MM'
    ELSE
      v_mes := (date_trunc('month', coalesce(v_r.mes_inicio,
        (v_r.created_at AT TIME ZONE 'America/Fortaleza')::date)))::date;
    END IF;
    v_mes_fim := v_fim;
    WHILE v_mes <= v_mes_fim LOOP
      v_origem_id := v_r.id::text || ':' || to_char(v_mes, 'YYYY-MM');
      v_dia := make_date(
        extract(year from v_mes)::int, extract(month from v_mes)::int,
        least(v_r.dia_vencimento,
              extract(day from ((date_trunc('month', v_mes) + interval '1 month - 1 day'))::date)::int)
      );
      INSERT INTO titulos
        (organizacao_id, tipo, valor, descricao, vencimento, competencia,
         categoria_id, centro_custo, status, origem, origem_id, conta_id, created_by)
      VALUES
        (p_organizacao_id, v_r.tipo, v_r.valor, v_r.descricao, v_dia, v_mes,
         v_r.categoria_id, v_r.centro_custo, 'aberto', 'recorrencia', v_origem_id,
         v_r.conta_id, auth.uid())
      ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;
      v_gerados := v_gerados + 1;
      v_mes := (v_mes + interval '1 month')::date;
    END LOOP;
  END LOOP;
  RETURN v_gerados;
END $$;

GRANT EXECUTE ON FUNCTION registrar_baixa(UUID,UUID,NUMERIC,DATE,TEXT,UUID,NUMERIC,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION estornar_baixa(UUID,UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION cancelar_titulo(UUID,UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION criar_transferencia(UUID,UUID,UUID,NUMERIC,DATE,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION gerar_titulos_recorrencia(UUID,DATE) TO authenticated;
REVOKE EXECUTE ON FUNCTION registrar_baixa(UUID,UUID,NUMERIC,DATE,TEXT,UUID,NUMERIC,TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION estornar_baixa(UUID,UUID,TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION cancelar_titulo(UUID,UUID,TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION criar_transferencia(UUID,UUID,UUID,NUMERIC,DATE,TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION gerar_titulos_recorrencia(UUID,DATE) FROM anon;

-- ============================================================================
-- RLS — isolamento por organizacao_id derivado do perfil
-- ============================================================================

ALTER TABLE contas_financeiras     ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro_categorias  ENABLE ROW LEVEL SECURITY;
ALTER TABLE titulos                ENABLE ROW LEVEL SECURITY;
ALTER TABLE titulo_baixas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE recorrencias           ENABLE ROW LEVEL SECURITY;
ALTER TABLE taxas_pagamento        ENABLE ROW LEVEL SECURITY;
ALTER TABLE transferencias_contas  ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro_log         ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro_fechamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE _backfill_ignorados    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cf_sel ON contas_financeiras;
CREATE POLICY cf_sel ON contas_financeiras FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS cf_ins ON contas_financeiras;
CREATE POLICY cf_ins ON contas_financeiras FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS cf_upd ON contas_financeiras;
CREATE POLICY cf_upd ON contas_financeiras FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS cf_del ON contas_financeiras;
CREATE POLICY cf_del ON contas_financeiras FOR DELETE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS fc_sel ON financeiro_categorias;
CREATE POLICY fc_sel ON financeiro_categorias FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS fc_ins ON financeiro_categorias;
CREATE POLICY fc_ins ON financeiro_categorias FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS fc_upd ON financeiro_categorias;
CREATE POLICY fc_upd ON financeiro_categorias FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS fc_del ON financeiro_categorias;
CREATE POLICY fc_del ON financeiro_categorias FOR DELETE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS tt_sel ON titulos;
CREATE POLICY tt_sel ON titulos FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS tt_ins ON titulos;
CREATE POLICY tt_ins ON titulos FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS tt_upd ON titulos;
CREATE POLICY tt_upd ON titulos FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
-- SEM policy de DELETE em titulos

DROP POLICY IF EXISTS tb_sel ON titulo_baixas;
CREATE POLICY tb_sel ON titulo_baixas FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS tb_ins ON titulo_baixas;
CREATE POLICY tb_ins ON titulo_baixas FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS tb_upd ON titulo_baixas;
CREATE POLICY tb_upd ON titulo_baixas FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
-- SEM policy de DELETE em titulo_baixas

DROP POLICY IF EXISTS rc_sel ON recorrencias;
CREATE POLICY rc_sel ON recorrencias FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS rc_ins ON recorrencias;
CREATE POLICY rc_ins ON recorrencias FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS rc_upd ON recorrencias;
CREATE POLICY rc_upd ON recorrencias FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS rc_del ON recorrencias;
CREATE POLICY rc_del ON recorrencias FOR DELETE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS tx_sel ON taxas_pagamento;
CREATE POLICY tx_sel ON taxas_pagamento FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS tx_ins ON taxas_pagamento;
CREATE POLICY tx_ins ON taxas_pagamento FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS tx_upd ON taxas_pagamento;
CREATE POLICY tx_upd ON taxas_pagamento FOR UPDATE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao())
  WITH CHECK (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS tx_del ON taxas_pagamento;
CREATE POLICY tx_del ON taxas_pagamento FOR DELETE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS tr_sel ON transferencias_contas;
CREATE POLICY tr_sel ON transferencias_contas FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS tr_ins ON transferencias_contas;
CREATE POLICY tr_ins ON transferencias_contas FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS fl_sel ON financeiro_log;
CREATE POLICY fl_sel ON financeiro_log FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
-- INSERT só por triggers (security definer)

DROP POLICY IF EXISTS ff_sel ON financeiro_fechamentos;
CREATE POLICY ff_sel ON financeiro_fechamentos FOR SELECT
  USING (organizacao_id = financeiro_org_atual());
DROP POLICY IF EXISTS ff_ins ON financeiro_fechamentos;
CREATE POLICY ff_ins ON financeiro_fechamentos FOR INSERT
  WITH CHECK (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());
DROP POLICY IF EXISTS ff_del ON financeiro_fechamentos;
CREATE POLICY ff_del ON financeiro_fechamentos FOR DELETE
  USING (organizacao_id = financeiro_org_atual() AND financeiro_tem_permissao());

DROP POLICY IF EXISTS bi_sel ON _backfill_ignorados;
CREATE POLICY bi_sel ON _backfill_ignorados FOR SELECT
  USING (organizacao_id = financeiro_org_atual());

-- ============================================================================
-- TEMP: TRIGGERS DE SYNC legado → títulos/baixas (REMOVER na Fase 3, migration 007)
-- despesas, contrato_itens, vendas → títulos/baixas.
-- valor_pago é acumulado: aumento→baixa do delta (data de hoje em America/Fortaleza);
-- redução→estorno; mudança de valor atualiza o título; DELETE legado→cancela título.
-- ============================================================================

-- Despesa/categoria do título de uma despesa legada
CREATE OR REPLACE FUNCTION trg_despesas_sync() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_origem TEXT;
  v_tipo_titulo TEXT;
  v_venc DATE;
  v_comp DATE;
  v_pago_ant NUMERIC(12,2);
  v_pago NUMERIC(12,2);
  v_valor NUMERIC(12,2);
  v_delta NUMERIC(12,2);
  v_titulo UUID;
  v_baixa_valor NUMERIC(12,2);
  v_baixa_data DATE;
  v_estornar NUMERIC(12,2);
  v_b RECORD;
  v_oi TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE titulos SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
    WHERE organizacao_id = OLD.organizacao_id
      AND origem IN ('manual','laboratorio')
      AND origem_id = OLD.id::text;
    RETURN OLD;
  END IF;

  v_valor := NEW.valor;
  v_pago := NEW.valor_pago;
  IF NEW.pago = true AND coalesce(v_pago,0) = 0 THEN v_pago := v_valor; END IF; -- compat legado
  v_pago_ant := 0;
  IF TG_OP = 'UPDATE' THEN
    v_pago_ant := OLD.valor_pago;
    IF OLD.pago = true AND coalesce(v_pago_ant,0) = 0 THEN v_pago_ant := OLD.valor; END IF;
  END IF;

  IF v_valor IS NULL OR v_valor <= 0 THEN RETURN NEW; END IF;

  IF financeiro_norm_texto(NEW.categoria) = 'laboratorio' THEN v_origem := 'laboratorio';
  ELSE v_origem := 'manual'; END IF;
  IF NEW.tipo = 'entrada' THEN v_tipo_titulo := 'receita'; ELSE v_tipo_titulo := 'despesa'; END IF;

  v_venc := NEW.data_vencimento;
  IF v_venc IS NULL THEN v_venc := NEW.data_pagamento; END IF;
  IF v_venc IS NULL THEN v_venc := (NEW.created_at AT TIME ZONE 'America/Fortaleza')::date; END IF;
  IF v_venc IS NULL THEN RETURN NEW; END IF; -- sem data nenhuma
  v_comp := (date_trunc('month', v_venc))::date;

  -- Upsert do título
  INSERT INTO titulos
    (organizacao_id, tipo, valor, descricao, vencimento, competencia, categoria_id,
     status, origem, origem_id, dados_extras, created_by)
  VALUES
    (NEW.organizacao_id, v_tipo_titulo, v_valor, NEW.descricao, v_venc, v_comp,
     financeiro_achar_categoria(NEW.organizacao_id, NEW.categoria),
     'aberto', v_origem, NEW.id::text, NEW.dados_extras, auth.uid())
  ON CONFLICT (organizacao_id, origem, origem_id) DO UPDATE
    SET valor = excluded.valor,
        descricao = excluded.descricao,
        vencimento = excluded.vencimento,
        competencia = excluded.competencia;

  SELECT id, status INTO v_titulo
  FROM titulos
  WHERE organizacao_id = NEW.organizacao_id
    AND origem = v_origem AND origem_id = NEW.id::text;

  -- Baixas (valor_pago acumulado → delta)
  v_oi := v_origem || ':' || NEW.id::text;
  v_baixa_valor := least(v_pago, v_valor);
  IF v_baixa_valor > 0 THEN
    v_baixa_data := coalesce(NEW.data_pagamento, NEW.data_vencimento,
                             (NEW.created_at AT TIME ZONE 'America/Fortaleza')::date,
                             financeiro_hoje_fortaleza());
    IF TG_OP = 'INSERT' OR v_pago IS DISTINCT FROM v_pago_ant THEN
      IF v_pago > coalesce(v_pago_ant,0) THEN
        v_delta := v_pago - coalesce(v_pago_ant,0);
        -- baixa do delta: se nenhuma baixa anterior existe (UPDATE antigo sem baixas),
        -- baixa o acumulado inteiro
        IF NOT EXISTS (SELECT 1 FROM titulo_baixas
                       WHERE titulo_id = v_titulo AND origem_baixa_id LIKE v_oi || ':%'
                         AND estornada_em IS NULL) THEN
          v_delta := v_baixa_valor;
        END IF;
        INSERT INTO titulo_baixas
          (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
           origem_baixa_id, created_by)
        VALUES
          (NEW.organizacao_id, v_titulo, v_delta,
           coalesce(NEW.data_pagamento, v_baixa_data),
           NEW.forma_pagamento,
           financeiro_conta_por_forma(NEW.organizacao_id, NEW.forma_pagamento),
           v_oi || ':' || v_pago, auth.uid())
        ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;
      ELSIF v_pago < coalesce(v_pago_ant,0) THEN
        -- estorno: reduzir baixas LIFO até o total = v_pago
        v_estornar := coalesce(v_pago_ant,0) - v_pago;
        FOR v_b IN
          SELECT id, valor FROM titulo_baixas
          WHERE titulo_id = v_titulo AND origem_baixa_id LIKE v_oi || ':%'
            AND estornada_em IS NULL
          ORDER BY valor DESC, created_at DESC
        LOOP
          EXIT WHEN v_estornar <= 0;
          UPDATE titulo_baixas
          SET estornada_em = now(), estornada_por = auth.uid(),
              estorno_motivo = 'reducao valor_pago (despesa ' || NEW.id::text || ')'
          WHERE id = v_b.id;
          v_estornar := v_estornar - v_b.valor;
        END LOOP;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_despesas_sync ON despesas;
CREATE TRIGGER trg_despesas_sync AFTER INSERT OR UPDATE OR DELETE ON despesas
  FOR EACH ROW EXECUTE FUNCTION trg_despesas_sync();

-- Parcela de contrato → título origem 'contrato'
CREATE OR REPLACE FUNCTION trg_contrato_itens_sync() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_valor NUMERIC(12,2);
  v_pago NUMERIC(12,2);
  v_pago_ant NUMERIC(12,2);
  v_titulo UUID;
  v_delta NUMERIC(12,2);
  v_oi TEXT;
  v_estornar NUMERIC(12,2);
  v_b RECORD;
  v_venc DATE;
  v_comp DATE;
  v_status_contrato TEXT;
  v_contraparte TEXT;
  v_contrato_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE titulos SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
    WHERE organizacao_id = OLD.organizacao_id
      AND origem = 'contrato' AND origem_id = OLD.id::text;
    RETURN OLD;
  END IF;

  v_valor := NEW.valor;
  v_pago := coalesce(NEW.valor_pago,0);
  v_pago_ant := 0;
  IF TG_OP = 'UPDATE' THEN v_pago_ant := coalesce(OLD.valor_pago,0); END IF;
  IF v_valor IS NULL OR v_valor <= 0 THEN RETURN NEW; END IF;

  SELECT c.status, c.id, coalesce(c.razao_social, c.cliente)
    INTO v_status_contrato, v_contrato_id, v_contraparte
  FROM contratos c WHERE c.id = NEW.contrato_id;

  v_venc := coalesce(NEW.data_vencimento, NEW.data_execucao);
  IF v_venc IS NULL THEN RETURN NEW; END IF;
  v_comp := (date_trunc('month', coalesce(NEW.data_execucao, v_venc)))::date;

  -- Upsert título (cancelado se o contrato pai estiver cancelado/concluído e sem baixas)
  INSERT INTO titulos
    (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
     status, origem, origem_id, contraparte, contrato_id, created_by)
  VALUES
    (NEW.organizacao_id, 'receita', v_valor, 0, NEW.descricao, v_venc, v_comp,
     CASE WHEN v_status_contrato IN ('cancelado','concluido') THEN 'cancelado' ELSE 'aberto' END,
     'contrato', NEW.id::text, v_contraparte, v_contrato_id, auth.uid())
  ON CONFLICT (organizacao_id, origem, origem_id) DO UPDATE
    SET valor = excluded.valor,
        descricao = excluded.descricao,
        vencimento = excluded.vencimento,
        competencia = excluded.competencia,
        contraparte = excluded.contraparte;

  SELECT id INTO v_titulo
  FROM titulos
  WHERE organizacao_id = NEW.organizacao_id
    AND origem = 'contrato' AND origem_id = NEW.id::text;

  -- Contrato pai cancelado/concluído: título sem baixas → cancelar
  IF v_status_contrato IN ('cancelado','concluido') THEN
    IF NOT EXISTS (SELECT 1 FROM titulo_baixas
                   WHERE titulo_id = v_titulo AND estornada_em IS NULL) THEN
      UPDATE titulos SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
      WHERE id = v_titulo AND status <> 'quitado';
    END IF;
    RETURN NEW;
  END IF;

  -- Baixas por delta de valor_pago (inclusive situacao DEVEDOR)
  v_oi := 'contrato_item:' || NEW.id::text;
  IF v_pago > v_pago_ant THEN
    v_delta := v_pago - v_pago_ant;
    IF NOT EXISTS (SELECT 1 FROM titulo_baixas
                   WHERE titulo_id = v_titulo AND origem_baixa_id LIKE v_oi || ':%'
                     AND estornada_em IS NULL) THEN
      v_delta := least(v_pago, v_valor);
    END IF;
    INSERT INTO titulo_baixas
      (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
       origem_baixa_id, created_by)
    VALUES
      (NEW.organizacao_id, v_titulo, least(v_delta, v_valor),
       coalesce(NEW.data_pagamento, financeiro_hoje_fortaleza()),
       NULL,
       financeiro_conta_por_forma(NEW.organizacao_id, NULL),
       v_oi || ':' || v_pago, auth.uid())
    ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;
  ELSIF v_pago < v_pago_ant THEN
    v_estornar := v_pago_ant - v_pago;
    FOR v_b IN
      SELECT id, valor FROM titulo_baixas
      WHERE titulo_id = v_titulo AND origem_baixa_id LIKE v_oi || ':%'
        AND estornada_em IS NULL
      ORDER BY valor DESC, created_at DESC
    LOOP
      EXIT WHEN v_estornar <= 0;
      UPDATE titulo_baixas
      SET estornada_em = now(), estornada_por = auth.uid(),
          estorno_motivo = 'reducao valor_pago (contrato_item ' || NEW.id::text || ')'
      WHERE id = v_b.id;
      v_estornar := v_estornar - v_b.valor;
    END LOOP;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_contrato_itens_sync ON contrato_itens;
CREATE TRIGGER trg_contrato_itens_sync AFTER INSERT OR UPDATE OR DELETE ON contrato_itens
  FOR EACH ROW EXECUTE FUNCTION trg_contrato_itens_sync();

-- Venda → título(s): à vista quitado+baixa; cartão parcelado → N títulos abertos
CREATE OR REPLACE FUNCTION trg_vendas_sync() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_total NUMERIC(12,2);
  v_data DATE;
  v_forma TEXT;
  v_tipo_pgto TEXT;
  v_parcelas INT;
  v_percentual NUMERIC(7,4);
  v_base NUMERIC(12,2);
  v_valor_parcela NUMERIC(12,2);
  v_taxa_parcela NUMERIC(12,2);
  v_n INT;
  v_oi TEXT;
  v_titulo UUID;
  v_conta UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE titulos SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
    WHERE organizacao_id = OLD.organizacao_id
      AND origem = 'pdv'
      AND (origem_id = OLD.id::text OR origem_id LIKE OLD.id::text || ':p%');
    RETURN OLD;
  END IF;

  v_total := NEW.total;
  v_forma := NEW.forma_pagamento;
  v_tipo_pgto := financeiro_norm_texto(NEW.tipo_pagamento);
  v_parcelas := coalesce(NEW.parcelas, 1);
  v_data := coalesce(NEW.data_venda, (NEW.created_at AT TIME ZONE 'America/Fortaleza')::date,
                     financeiro_hoje_fortaleza());
  v_conta := financeiro_conta_por_forma(NEW.organizacao_id, v_forma);

  -- concluida → cancelada: cancela títulos e estorna baixas
  IF TG_OP = 'UPDATE' AND OLD.status = 'concluida' AND NEW.status = 'cancelada' THEN
    WITH t AS (
      SELECT id FROM titulos
      WHERE organizacao_id = NEW.organizacao_id AND origem = 'pdv'
        AND (origem_id = NEW.id::text OR origem_id LIKE NEW.id::text || ':p%')
    )
    UPDATE titulo_baixas b
    SET estornada_em = now(), estornada_por = auth.uid(),
        estorno_motivo = 'venda cancelada (' || NEW.id::text || ')'
    FROM t WHERE b.titulo_id = t.id AND b.estornada_em IS NULL;
    UPDATE titulos SET status = 'cancelado', cancelado_em = now(), cancelado_por = auth.uid()
    WHERE organizacao_id = NEW.organizacao_id AND origem = 'pdv'
      AND (origem_id = NEW.id::text OR origem_id LIKE NEW.id::text || ':p%');
    RETURN NEW;
  END IF;

  -- valor da à vista mudou: atualiza título e recalcula
  IF TG_OP = 'UPDATE' AND OLD.status = 'concluida' AND NEW.status = 'concluida'
     AND v_total IS DISTINCT FROM OLD.total THEN
    UPDATE titulos SET valor = v_total
    WHERE organizacao_id = NEW.organizacao_id AND origem = 'pdv'
      AND origem_id = NEW.id::text;
    PERFORM financeiro_recalcular_titulo(NEW.organizacao_id,
      (SELECT id FROM titulos WHERE organizacao_id = NEW.organizacao_id
       AND origem = 'pdv' AND origem_id = NEW.id::text));
    RETURN NEW;
  END IF;

  -- Só gera título na conclusão (à vista); pendente/pendente_aprovacao → nada
  IF NEW.status <> 'concluida' THEN RETURN NEW; END IF;
  IF v_total IS NULL OR v_total <= 0 THEN RETURN NEW; END IF;

  IF v_tipo_pgto LIKE '%cart%' AND v_parcelas > 1 THEN
    -- CARTÃO PARCELADO: N títulos, abertos, taxa por parcela
    SELECT percentual INTO v_percentual
    FROM taxas_pagamento
    WHERE organizacao_id = NEW.organizacao_id
      AND financeiro_norm_texto(forma) = v_tipo_pgto
      AND v_parcelas BETWEEN parcelas_de AND parcelas_ate
    ORDER BY parcelas_de DESC LIMIT 1;
    v_percentual := coalesce(v_percentual, 0);
    v_base := round(v_total / v_parcelas, 2);
    FOR v_n IN 1..v_parcelas LOOP
      v_oi := NEW.id::text || ':p' || v_n;
      IF v_n = v_parcelas THEN
        v_valor_parcela := v_total - v_base * (v_parcelas - 1);
      ELSE
        v_valor_parcela := v_base;
      END IF;
      IF v_valor_parcela <= 0 THEN CONTINUE; END IF;
      v_taxa_parcela := round(v_valor_parcela * v_percentual / 100, 2);
      INSERT INTO titulos
        (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
         status, origem, origem_id, conta_id, parcela_numero, parcela_total,
         contraparte, venda_id, created_by)
      VALUES
        (NEW.organizacao_id, 'receita', v_valor_parcela, v_taxa_parcela,
         'Venda parcelada ' || v_n || '/' || v_parcelas,
         v_data + (v_n - 1) * 30,
         (date_trunc('month', v_data))::date,
         'aberto', 'pdv', v_oi, v_conta, v_n, v_parcelas,
         NEW.cliente_nome, NEW.id, auth.uid())
      ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;
    END LOOP;
  ELSE
    -- À VISTA: título quitado + baixa
    SELECT percentual INTO v_percentual
    FROM taxas_pagamento
    WHERE organizacao_id = NEW.organizacao_id
      AND financeiro_norm_texto(forma) = v_tipo_pgto
      AND 1 BETWEEN parcelas_de AND parcelas_ate
    ORDER BY parcelas_de DESC LIMIT 1;
    v_percentual := coalesce(v_percentual, 0);
    INSERT INTO titulos
      (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
       status, origem, origem_id, conta_id, contraparte, venda_id, created_by)
    VALUES
      (NEW.organizacao_id, 'receita', v_total, round(v_total * v_percentual / 100, 2),
       'Venda PDV', v_data, (date_trunc('month', v_data))::date,
       'aberto', 'pdv', NEW.id::text, v_conta, NEW.cliente_nome, NEW.id, auth.uid())
    ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

    v_titulo := (SELECT id FROM titulos
                 WHERE organizacao_id = NEW.organizacao_id
                   AND origem = 'pdv' AND origem_id = NEW.id::text);
    INSERT INTO titulo_baixas
      (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
       origem_baixa_id, taxa, created_by)
    VALUES
      (NEW.organizacao_id, v_titulo, v_total, v_data, v_forma, v_conta,
       'venda:' || NEW.id::text, round(v_total * v_percentual / 100, 2), auth.uid())
    ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_vendas_sync ON vendas;
CREATE TRIGGER trg_vendas_sync AFTER INSERT OR UPDATE OR DELETE ON vendas
  FOR EACH ROW EXECUTE FUNCTION trg_vendas_sync();
-- FIM TEMP (remover na Fase 3)
