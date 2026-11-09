-- ============================================================
-- MIGRATION: CRM + Enhanced OS + Audit Log
-- Codemed Software Lab
-- ============================================================

-- 1. CRM - CLIENTES
CREATE TABLE IF NOT EXISTS crm_clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  razao_social TEXT NOT NULL,
  nome_fantasia TEXT,
  cnpj_cpf TEXT,
  inscricao_estadual TEXT,
  segmento TEXT CHECK (segmento IN ('laboratorio_clinico', 'hospital', 'clinica', 'outro')),
  endereco TEXT,
  cidade TEXT,
  estado TEXT,
  cep TEXT,
  telefone TEXT,
  email TEXT,
  site TEXT,
  responsavel_nome TEXT,
  responsavel_cargo TEXT,
  responsavel_telefone TEXT,
  responsavel_email TEXT,
  observacoes TEXT,
  status TEXT DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo', 'prospect')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CRM - CONTATOS / INTERACOES
CREATE TABLE IF NOT EXISTS crm_contatos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES crm_clientes(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('ligacao', 'visita', 'email', 'whatsapp', 'reuniao', 'outro')),
  descricao TEXT,
  data_contato TIMESTAMPTZ DEFAULT NOW(),
  responsavel TEXT,
  resultado TEXT,
  proximo_passo TEXT,
  data_proximo_contato DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CRM - OPORTUNIDADES (Pipeline de Vendas)
CREATE TABLE IF NOT EXISTS crm_oportunidades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES crm_clientes(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descricao TEXT,
  valor DECIMAL(12,2) DEFAULT 0,
  etapa TEXT NOT NULL DEFAULT 'prospeccao' CHECK (etapa IN ('prospeccao', 'proposta', 'negociacao', 'fechado_ganho', 'fechado_perdido')),
  probabilidade INTEGER DEFAULT 10 CHECK (probabilidade BETWEEN 0 AND 100),
  data_prevista_fechamento DATE,
  motivo_perda TEXT,
  responsavel TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. CRM - TAREFAS / FOLLOW-UPS
CREATE TABLE IF NOT EXISTS crm_tarefas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  cliente_id UUID REFERENCES crm_clientes(id) ON DELETE CASCADE,
  oportunidade_id UUID REFERENCES crm_oportunidades(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  descricao TEXT,
  tipo TEXT DEFAULT 'follow_up' CHECK (tipo IN ('follow_up', 'ligacao', 'visita', 'email', 'proposta', 'outro')),
  prioridade TEXT DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta', 'urgente')),
  status TEXT DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluida', 'cancelada')),
  data_vencimento DATE,
  responsavel TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ENHANCED OS - Token de Assinatura
ALTER TABLE ordens_servico
  ADD COLUMN IF NOT EXISTS cliente_id UUID REFERENCES crm_clientes(id),
  ADD COLUMN IF NOT EXISTS signature_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS signature_token_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assinante_ip TEXT,
  ADD COLUMN IF NOT EXISTS assinante_nome TEXT,
  ADD COLUMN IF NOT EXISTS assinante_cpf TEXT,
  ADD COLUMN IF NOT EXISTS assinante_cargo TEXT,
  ADD COLUMN IF NOT EXISTS assinado_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS responsavel_cpf TEXT,
  ADD COLUMN IF NOT EXISTS responsavel_ip TEXT,
  ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- 6. AUDIT LOG
CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID REFERENCES organizacoes(id) ON DELETE CASCADE,
  usuario_id UUID REFERENCES perfis(id),
  tabela TEXT NOT NULL,
  registro_id TEXT,
  acao TEXT NOT NULL CHECK (acao IN ('criar', 'atualizar', 'excluir', 'assinar', 'visualizar')),
  dados_anteriores JSONB,
  dados_novos JSONB,
  ip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. INDICES
CREATE INDEX IF NOT EXISTS idx_crm_clientes_org ON crm_clientes(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_crm_clientes_status ON crm_clientes(status);
CREATE INDEX IF NOT EXISTS idx_crm_clientes_segmento ON crm_clientes(segmento);
CREATE INDEX IF NOT EXISTS idx_crm_contatos_cliente ON crm_contatos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_crm_contatos_org ON crm_contatos(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_crm_oportunidades_cliente ON crm_oportunidades(cliente_id);
CREATE INDEX IF NOT EXISTS idx_crm_oportunidades_org ON crm_oportunidades(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_crm_oportunidades_etapa ON crm_oportunidades(etapa);
CREATE INDEX IF NOT EXISTS idx_crm_tarefas_cliente ON crm_tarefas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_crm_tarefas_org ON crm_tarefas(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_crm_tarefas_status ON crm_tarefas(status);
CREATE INDEX IF NOT EXISTS idx_crm_tarefas_vencimento ON crm_tarefas(data_vencimento);
CREATE INDEX IF NOT EXISTS idx_ordens_servico_token ON ordens_servico(signature_token);
CREATE INDEX IF NOT EXISTS idx_audit_log_org ON audit_log(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_tabela ON audit_log(tabela);

-- 8. TRIGGERS
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_crm_clientes_updated_at ON crm_clientes;
CREATE TRIGGER trigger_crm_clientes_updated_at
  BEFORE UPDATE ON crm_clientes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_crm_oportunidades_updated_at ON crm_oportunidades;
CREATE TRIGGER trigger_crm_oportunidades_updated_at
  BEFORE UPDATE ON crm_oportunidades
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_crm_tarefas_updated_at ON crm_tarefas;
CREATE TRIGGER trigger_crm_tarefas_updated_at
  BEFORE UPDATE ON crm_tarefas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 9. RLS POLICIES
ALTER TABLE crm_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_contatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_oportunidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_tarefas ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- crm_clientes
CREATE POLICY "crm_clientes_select" ON crm_clientes FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_clientes_insert" ON crm_clientes FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_clientes_update" ON crm_clientes FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_clientes_delete" ON crm_clientes FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- crm_contatos
CREATE POLICY "crm_contatos_select" ON crm_contatos FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_contatos_insert" ON crm_contatos FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_contatos_update" ON crm_contatos FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_contatos_delete" ON crm_contatos FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- crm_oportunidades
CREATE POLICY "crm_oportunidades_select" ON crm_oportunidades FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_oportunidades_insert" ON crm_oportunidades FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_oportunidades_update" ON crm_oportunidades FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_oportunidades_delete" ON crm_oportunidades FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- crm_tarefas
CREATE POLICY "crm_tarefas_select" ON crm_tarefas FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_tarefas_insert" ON crm_tarefas FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_tarefas_update" ON crm_tarefas FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin')
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "crm_tarefas_delete" ON crm_tarefas FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- Public policies for signature token (acesso anonimo)
CREATE POLICY "ordens_servico_select_public" ON ordens_servico
  FOR SELECT
  USING (signature_token IS NOT NULL);

CREATE POLICY "ordens_servico_update_public" ON ordens_servico
  FOR UPDATE
  USING (signature_token IS NOT NULL)
  WITH CHECK (signature_token IS NOT NULL);

CREATE POLICY "itens_select_public" ON ordem_servico_itens
  FOR SELECT
  USING (ordem_servico_id IN (SELECT id FROM ordens_servico WHERE signature_token IS NOT NULL));

-- audit_log: apenas INSERT e SELECT (imutavel)
CREATE POLICY "audit_log_insert" ON audit_log FOR INSERT
  WITH CHECK (true);

CREATE POLICY "audit_log_select" ON audit_log FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- 8. USUARIO_EMPRESAS (vinculo muitos-para-muitos)
CREATE TABLE IF NOT EXISTS usuario_empresas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES perfis(id) ON DELETE CASCADE,
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(usuario_id, organizacao_id)
);

ALTER TABLE usuario_empresas DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_usuario_empresas_usuario ON usuario_empresas(usuario_id);
CREATE INDEX IF NOT EXISTS idx_usuario_empresas_org ON usuario_empresas(organizacao_id);

-- Backfill: vincula usuarios existentes que tem organizacao_id direto no perfil
INSERT INTO usuario_empresas (usuario_id, organizacao_id)
  SELECT id, organizacao_id FROM perfis
  WHERE organizacao_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM usuario_empresas ue
      WHERE ue.usuario_id = perfis.id AND ue.organizacao_id = perfis.organizacao_id
    );
