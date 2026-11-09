-- ============================================================
-- MIGRATION: Sistema de Planos e Assinaturas
-- L-ESTOQUE PRO Modular
-- ============================================================

-- 1. TABELA DE PLANOS
CREATE TABLE IF NOT EXISTS planos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL, -- 'gratuito', 'basico', 'profissional', 'enterprise'
  nome TEXT NOT NULL,
  descricao TEXT,
  valor_mensal DECIMAL(10,2) NOT NULL DEFAULT 0,
  valor_anual DECIMAL(10,2) NOT NULL DEFAULT 0,
  modulos TEXT[] NOT NULL DEFAULT '{}',
  limite_usuarios INTEGER NOT NULL DEFAULT 1,
  limite_produtos INTEGER NOT NULL DEFAULT 50,
  limite_vendas_mes INTEGER NOT NULL DEFAULT 100,
  suporte TEXT DEFAULT 'comunidade' CHECK (suporte IN ('comunidade', 'email', 'prioritario', 'dedicado')),
  ativo BOOLEAN DEFAULT true,
  ordem INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. TABELA DE ASSINATURAS
CREATE TABLE IF NOT EXISTS assinaturas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  plano_id UUID NOT NULL REFERENCES planos(id),
  status TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'suspensa', 'cancelada', 'trial', 'pendente')),
  data_inicio DATE NOT NULL DEFAULT CURRENT_DATE,
  data_fim DATE,
  data_proximo_pagamento DATE,
  valor_atual DECIMAL(10,2) NOT NULL DEFAULT 0,
  asaas_customer_id TEXT,
  asaas_subscription_id TEXT,
  asaas_payment_method TEXT,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organizacao_id) -- Uma assinatura por organização
);

-- 3. TABELA DE COBRANÇAS ASAAS
CREATE TABLE IF NOT EXISTS cobranca_asaas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  cliente_id UUID,
  asaas_payment_id TEXT UNIQUE NOT NULL,
  valor DECIMAL(10,2) NOT NULL,
  data_vencimento DATE NOT NULL,
  data_pagamento DATE,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago', 'atrasado', 'cancelado')),
  tipo TEXT NOT NULL DEFAULT 'PIX' CHECK (tipo IN ('PIX', 'BOLETO', 'CARTAO')),
  descricao TEXT,
  boleto_url TEXT,
  pix_qr_code TEXT,
  pix_copia_cola TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABELA DE HISTÓRICO DE ASSINATURAS
CREATE TABLE IF NOT EXISTS assinatura_historico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assinatura_id UUID NOT NULL REFERENCES assinaturas(id) ON DELETE CASCADE,
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  acao TEXT NOT NULL CHECK (acao IN ('criada', 'alterada', 'suspensa', 'reativada', 'cancelada', 'renovada')),
  plano_anterior UUID REFERENCES planos(id),
  plano_novo UUID REFERENCES planos(id),
  status_anterior TEXT,
  status_novo TEXT,
  motivo TEXT,
  usuario_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ADICIONAR COLUNAS NA TABELA ORGANIZAÇÕES
ALTER TABLE organizacoes 
  ADD COLUMN IF NOT EXISTS plano_id UUID REFERENCES planos(id),
  ADD COLUMN IF NOT EXISTS modulos TEXT[] DEFAULT ARRAY['dashboard', 'estoque'],
  ADD COLUMN IF NOT EXISTS limite_usuarios INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS limite_produtos INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS trial_inicio DATE,
  ADD COLUMN IF NOT EXISTS trial_fim DATE,
  ADD COLUMN IF NOT EXISTS asaas_customer_id TEXT;

-- 6. ÍNDICES
CREATE INDEX IF NOT EXISTS idx_planos_slug ON planos(slug);
CREATE INDEX IF NOT EXISTS idx_planos_ativo ON planos(ativo);
CREATE INDEX IF NOT EXISTS idx_assinaturas_org ON assinaturas(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_assinaturas_status ON assinaturas(status);
CREATE INDEX IF NOT EXISTS idx_assinaturas_plano ON assinaturas(plano_id);
CREATE INDEX IF NOT EXISTS idx_cobranca_asaas_org ON cobranca_asaas(organizacao_id);
CREATE INDEX IF NOT EXISTS idx_cobranca_asaas_status ON cobranca_asaas(status);
CREATE INDEX IF NOT EXISTS idx_cobranca_asaas_asaas_id ON cobranca_asaas(asaas_payment_id);
CREATE INDEX IF NOT EXISTS idx_assinatura_historico_assinatura ON assinatura_historico(assinatura_id);

-- 7. TRIGGERS
DROP TRIGGER IF EXISTS trigger_planos_updated_at ON planos;
CREATE TRIGGER trigger_planos_updated_at
  BEFORE UPDATE ON planos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_assinaturas_updated_at ON assinaturas;
CREATE TRIGGER trigger_assinaturas_updated_at
  BEFORE UPDATE ON assinaturas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_cobranca_asaas_updated_at ON cobranca_asaas;
CREATE TRIGGER trigger_cobranca_asaas_updated_at
  BEFORE UPDATE ON cobranca_asaas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 8. RLS POLICIES
ALTER TABLE planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE assinaturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE cobranca_asaas ENABLE ROW LEVEL SECURITY;
ALTER TABLE assinatura_historico ENABLE ROW LEVEL SECURITY;

-- planos (todos podem ler, apenas super_admin escreve)
CREATE POLICY "planos_select" ON planos FOR SELECT
  USING (true);

CREATE POLICY "planos_insert" ON planos FOR INSERT
  WITH CHECK ((SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "planos_update" ON planos FOR UPDATE
  USING ((SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- assinaturas (organização vê a sua, super_admin vê todas)
CREATE POLICY "assinaturas_select" ON assinaturas FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "assinaturas_insert" ON assinaturas FOR INSERT
  WITH CHECK ((SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "assinaturas_update" ON assinaturas FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- cobranca_asaas
CREATE POLICY "cobranca_asaas_select" ON cobranca_asaas FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "cobranca_asaas_insert" ON cobranca_asaas FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "cobranca_asaas_update" ON cobranca_asaas FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- assinatura_historico
CREATE POLICY "assinatura_historico_select" ON assinatura_historico FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

CREATE POLICY "assinatura_historico_insert" ON assinatura_historico FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

-- 9. INSERIR PLANOS PADRÃO
INSERT INTO planos (slug, nome, descricao, valor_mensal, valor_anual, modulos, limite_usuarios, limite_produtos, limite_vendas_mes, suporte, ordem)
VALUES 
  ('gratuito', 'Gratuito', 'Para quem está começando', 0, 0, 
   ARRAY['dashboard', 'estoque'], 1, 50, 100, 'comunidade', 1),
  ('basico', 'Básico', 'Para pequenas empresas', 49.90, 479.04, 
   ARRAY['dashboard', 'estoque', 'financeiro', 'pdv'], 3, 200, 500, 'email', 2),
  ('profissional', 'Profissional', 'Para empresas em crescimento', 99.90, 959.04, 
   ARRAY['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos'], 
   10, 1000, -1, 'prioritario', 3),
  ('enterprise', 'Enterprise', 'Para grandes empresas', 199.90, 1919.04, 
   ARRAY['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos', 'relatorios'], 
   -1, -1, -1, 'dedicado', 4)
ON CONFLICT (slug) DO NOTHING;

-- 10. FUNÇÃO PARA ATIVAR MÓDULO
CREATE OR REPLACE FUNCTION ativar_modulo(
  p_organizacao_id UUID,
  p_modulo TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_modulos TEXT[];
BEGIN
  -- Buscar módulos atuais
  SELECT modulos INTO v_modulos
  FROM organizacoes
  WHERE id = p_organizacao_id;
  
  -- Adicionar módulo se não existir
  IF NOT (p_modulo = ANY(v_modulos)) THEN
    v_modulos := array_append(v_modulos, p_modulo);
    
    UPDATE organizacoes
    SET modulos = v_modulos
    WHERE id = p_organizacao_id;
    
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 11. FUNÇÃO PARA DESATIVAR MÓDULO
CREATE OR REPLACE FUNCTION desativar_modulo(
  p_organizacao_id UUID,
  p_modulo TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_modulos TEXT[];
BEGIN
  -- Buscar módulos atuais
  SELECT modulos INTO v_modulos
  FROM organizacoes
  WHERE id = p_organizacao_id;
  
  -- Remover módulo se existir
  IF (p_modulo = ANY(v_modulos)) THEN
    v_modulos := array_remove(v_modulos, p_modulo);
    
    UPDATE organizacoes
    SET modulos = v_modulos
    WHERE id = p_organizacao_id;
    
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. FUNÇÃO PARA VERIFICAR SE MÓDULO ESTÁ ATIVO
CREATE OR REPLACE FUNCTION modulo_ativo(
  p_organizacao_id UUID,
  p_modulo TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_modulos TEXT[];
BEGIN
  SELECT modulos INTO v_modulos
  FROM organizacoes
  WHERE id = p_organizacao_id;
  
  RETURN (p_modulo = ANY(v_modulos));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 13. FUNÇÃO PARA OBTER ASSINATURA COMPLETA
CREATE OR REPLACE FUNCTION obter_assinatura(p_organizacao_id UUID)
RETURNS TABLE (
  plano_nome TEXT,
  plano_valor DECIMAL,
  status TEXT,
  data_inicio DATE,
  data_fim DATE,
  modulos TEXT[]
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.nome,
    p.valor_mensal,
    a.status,
    a.data_inicio,
    a.data_fim,
    o.modulos
  FROM assinaturas a
  JOIN planos p ON a.plano_id = p.id
  JOIN organizacoes o ON a.organizacao_id = o.id
  WHERE a.organizacao_id = p_organizacao_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
