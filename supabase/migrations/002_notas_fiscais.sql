-- ============================================================
-- MIGRATION: Emissão de NFS-e (Notas Fiscais de Serviço)
-- L-ESTOQUE PRO Modular — totalmente aditiva
-- ============================================================

-- 1. TABELA DE EMITENTES FISCAIS (quem emite: empresa MEI/PJ ou profissional PF)
CREATE TABLE IF NOT EXISTS emitentes_fiscais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  tipo_pessoa TEXT NOT NULL CHECK (tipo_pessoa IN ('MEI', 'PJ', 'PF')),
  cpf TEXT,
  cnpj TEXT,
  razao_social TEXT NOT NULL,
  nome_fantasia TEXT,
  inscricao_municipal TEXT,
  endereco TEXT,
  numero TEXT,
  complemento TEXT,
  bairro TEXT,
  municipio TEXT,
  municipio_codigo TEXT, -- código IBGE 7 dígitos
  uf TEXT,
  cep TEXT,
  telefone TEXT,
  email TEXT,
  codigo_servico TEXT, -- código NBS padrão do emitente
  item_lista_servico TEXT,
  aliquota_iss DECIMAL(5,2) NOT NULL DEFAULT 0,
  regime_tributario TEXT NOT NULL DEFAULT 'mei' CHECK (regime_tributario IN ('mei', 'simples', 'presumido', 'real', 'isento')),
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT emitentes_doc_chk CHECK (
    (tipo_pessoa IN ('MEI', 'PJ') AND cnpj IS NOT NULL) OR
    (tipo_pessoa = 'PF' AND cpf IS NOT NULL)
  )
);

-- 2. TABELA DE NOTAS FISCAIS DE SERVIÇO
CREATE TABLE IF NOT EXISTS notas_fiscais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  emitente_id UUID REFERENCES emitentes_fiscais(id) ON DELETE SET NULL,
  origem TEXT NOT NULL CHECK (origem IN ('financeiro', 'contrato', 'pdv', 'manual')),
  origem_id TEXT,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'emitida', 'cancelada', 'erro', 'simulada')),
  numero TEXT,
  serie TEXT DEFAULT '1',
  identificador_dps TEXT,
  codigo_verificacao TEXT,
  chave_acesso TEXT,
  tipo_tomador TEXT CHECK (tipo_tomador IN ('fisica', 'juridica')),
  tomador_nome TEXT,
  tomador_documento TEXT,
  tomador_email TEXT,
  tomador_endereco TEXT,
  tomador_municipio_codigo TEXT,
  tomador_uf TEXT,
  tomador_cep TEXT,
  descricao_servico TEXT,
  codigo_servico TEXT,
  aliquota_iss DECIMAL(5,2) DEFAULT 0,
  valor_servicos DECIMAL(12,2) NOT NULL DEFAULT 0,
  valor_deducoes DECIMAL(12,2) NOT NULL DEFAULT 0,
  valor_iss DECIMAL(12,2) NOT NULL DEFAULT 0,
  valor_liquido DECIMAL(12,2) NOT NULL DEFAULT 0,
  competencia DATE,
  data_emissao TIMESTAMPTZ DEFAULT NOW(),
  data_autorizacao TIMESTAMPTZ,
  xml_url TEXT,
  pdf_url TEXT,
  payload_json JSONB,
  resposta_json JSONB,
  erro TEXT,
  simulada BOOLEAN NOT NULL DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. ÍNDICES
CREATE INDEX IF NOT EXISTS idx_emitentes_fiscais_org ON emitentes_fiscais(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_emitentes_fiscais_ativo ON emitentes_fiscais(ativo);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_org ON notas_fiscais(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_status ON notas_fiscais(status);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_origem ON notas_fiscais(organizacao_id, origem, origem_id);
CREATE INDEX IF NOT EXISTS idx_notas_fiscais_chave ON notas_fiscais(chave_acesso);

-- Impede emissão duplicada da mesma origem (ex.: mesmo lançamento financeiro)
CREATE UNIQUE INDEX IF NOT EXISTS idx_notas_fiscais_origem_unica
  ON notas_fiscais(organizacao_id, origem, origem_id)
  WHERE origem_id IS NOT NULL AND status IN ('emitida', 'simulada', 'pendente');

-- 4. TRIGGERS de updated_at (reusa update_updated_at_column do migration 001)
DROP TRIGGER IF EXISTS trigger_emitentes_fiscais_updated_at ON emitentes_fiscais;
CREATE TRIGGER trigger_emitentes_fiscais_updated_at
  BEFORE UPDATE ON emitentes_fiscais
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_notas_fiscais_updated_at ON notas_fiscais;
CREATE TRIGGER trigger_notas_fiscais_updated_at
  BEFORE UPDATE ON notas_fiscais
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 5. RLS POLICIES
ALTER TABLE emitentes_fiscais ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_fiscais ENABLE ROW LEVEL SECURITY;

-- emitentes_fiscais: membros da organização veem/editam; super_admin vê tudo
CREATE POLICY "emitentes_fiscais_select" ON emitentes_fiscais FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "emitentes_fiscais_insert" ON emitentes_fiscais FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "emitentes_fiscais_update" ON emitentes_fiscais FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "emitentes_fiscais_delete" ON emitentes_fiscais FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- notas_fiscais
CREATE POLICY "notas_fiscais_select" ON notas_fiscais FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "notas_fiscais_insert" ON notas_fiscais FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "notas_fiscais_update" ON notas_fiscais FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "notas_fiscais_delete" ON notas_fiscais FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');
