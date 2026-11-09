-- ============================================================
-- SCRIPT: Ordens de Serviço - L-ESTOQUE PRO
-- Execute no SQL Editor do Supabase (Dashboard > SQL Editor)
-- ============================================================

-- 1. Tabela principal
CREATE TABLE IF NOT EXISTS ordens_servico (
  id SERIAL PRIMARY KEY,
  organizacao_id UUID REFERENCES organizacoes(id) ON DELETE CASCADE,
  cliente_nome TEXT,
  cliente_telefone TEXT,
  cliente_documento TEXT,
  descricao TEXT,
  status TEXT DEFAULT 'aberta',
  prioridade TEXT DEFAULT 'normal',
  tecnico_responsavel TEXT,
  data_abertura TIMESTAMPTZ DEFAULT NOW(),
  data_prevista DATE,
  data_conclusao TIMESTAMPTZ,
  valor_total DECIMAL(12,2) DEFAULT 0,
  desconto DECIMAL(12,2) DEFAULT 0,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Itens da OS
CREATE TABLE IF NOT EXISTS ordem_servico_itens (
  id SERIAL PRIMARY KEY,
  ordem_servico_id INTEGER REFERENCES ordens_servico(id) ON DELETE CASCADE,
  tipo TEXT DEFAULT 'servico',
  descricao TEXT,
  quantidade DECIMAL(10,2) DEFAULT 1,
  valor_unitario DECIMAL(12,2) DEFAULT 0,
  valor_total DECIMAL(12,2) DEFAULT 0,
  produto_id UUID REFERENCES produtos(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Histórico de status
CREATE TABLE IF NOT EXISTS ordem_servico_historico (
  id SERIAL PRIMARY KEY,
  ordem_servico_id INTEGER REFERENCES ordens_servico(id) ON DELETE CASCADE,
  status_anterior TEXT,
  status_novo TEXT,
  alterado_por TEXT,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Índices
CREATE INDEX IF NOT EXISTS idx_ordens_servico_org ON ordens_servico(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_ordens_servico_status ON ordens_servico(status);
CREATE INDEX IF NOT EXISTS idx_ordens_servico_cliente ON ordens_servico(cliente_nome);
CREATE INDEX IF NOT EXISTS idx_ordem_servico_itens_os ON ordem_servico_itens(ordem_servico_id);
CREATE INDEX IF NOT EXISTS idx_ordem_servico_historico_os ON ordem_servico_historico(ordem_servico_id);

-- 5. Trigger updated_at
CREATE OR REPLACE FUNCTION update_ordens_servico_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_ordens_servico_updated_at ON ordens_servico;
CREATE TRIGGER trigger_ordens_servico_updated_at
  BEFORE UPDATE ON ordens_servico
  FOR EACH ROW
  EXECUTE FUNCTION update_ordens_servico_updated_at();

-- 6. Trigger log de status
CREATE OR REPLACE FUNCTION log_ordem_servico_status()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO ordem_servico_historico (ordem_servico_id, status_anterior, status_novo, alterado_por)
    VALUES (NEW.id, OLD.status, NEW.status, COALESCE(NEW.tecnico_responsavel, 'sistema'));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_ordem_servico_status ON ordens_servico;
CREATE TRIGGER trigger_ordem_servico_status
  AFTER UPDATE OF status ON ordens_servico
  FOR EACH ROW
  EXECUTE FUNCTION log_ordem_servico_status();

-- 7. RLS (deve ser executado DEPOIS das tabelas existirem)
ALTER TABLE ordens_servico ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordem_servico_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordem_servico_historico ENABLE ROW LEVEL SECURITY;

-- ordens_servico: SELECT
CREATE POLICY "ordens_servico_select" ON ordens_servico
  FOR SELECT
  USING (
    organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin'
  );

-- ordens_servico: INSERT
CREATE POLICY "ordens_servico_insert" ON ordens_servico
  FOR INSERT
  WITH CHECK (
    organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin'
  );

-- ordens_servico: UPDATE
CREATE POLICY "ordens_servico_update" ON ordens_servico
  FOR UPDATE
  USING (
    organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin'
  )
  WITH CHECK (
    organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin'
  );

-- ordens_servico: DELETE
CREATE POLICY "ordens_servico_delete" ON ordens_servico
  FOR DELETE
  USING (
    organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin'
  );

-- ordem_servico_itens: acesso cascateia por ordens_servico (RLS nela já filtra)
CREATE POLICY "itens_select" ON ordem_servico_itens FOR SELECT
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "itens_insert" ON ordem_servico_itens FOR INSERT
  WITH CHECK (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "itens_update" ON ordem_servico_itens FOR UPDATE
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico))
  WITH CHECK (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "itens_delete" ON ordem_servico_itens FOR DELETE
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico));

-- ordem_servico_historico: acesso cascateia por ordens_servico
CREATE POLICY "historico_select" ON ordem_servico_historico FOR SELECT
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "historico_insert" ON ordem_servico_historico FOR INSERT
  WITH CHECK (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "historico_update" ON ordem_servico_historico FOR UPDATE
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico))
  WITH CHECK (ordem_servico_id IN (SELECT id FROM ordens_servico));

CREATE POLICY "historico_delete" ON ordem_servico_historico FOR DELETE
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico));
