-- =====================================================================
-- 016_emitente_certificados.sql - Certificado digital A1 por emitente
--
-- ADITIVA. Permite que cada organização/emitente tenha o próprio
-- certificado A1 (.pfx + senha) para emissão real na Sefin Nacional.
--
-- Segredos ficam criptografados (AES-256-GCM) pela API /api/nfse.
-- Acesso apenas por membros da própria organização (ou super_admin) via
-- RLS; o ciphertext não é utilizável sem NFSE_CERT_MASTER_KEY (só servidor).
-- Metadados (titular/validade/ativo) ficam em emitentes_fiscais, visíveis
-- para os membros da organização via policies já existentes.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS emitente_certificados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id UUID NOT NULL REFERENCES organizacoes(id) ON DELETE CASCADE,
  emitente_id UUID NOT NULL UNIQUE REFERENCES emitentes_fiscais(id) ON DELETE CASCADE,
  pfx_cifrado TEXT NOT NULL,
  senha_cifrada TEXT NOT NULL,
  algoritmo TEXT NOT NULL DEFAULT 'aes-256-gcm',
  titular TEXT,
  validade DATE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emitente_certificados_org
  ON emitente_certificados(organizacao_id);

DROP TRIGGER IF EXISTS trigger_emitente_certificados_updated_at ON emitente_certificados;
CREATE TRIGGER trigger_emitente_certificados_updated_at
  BEFORE UPDATE ON emitente_certificados
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE emitente_certificados ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "emitente_certificados_select" ON emitente_certificados;
CREATE POLICY "emitente_certificados_select" ON emitente_certificados FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

DROP POLICY IF EXISTS "emitente_certificados_insert" ON emitente_certificados;
CREATE POLICY "emitente_certificados_insert" ON emitente_certificados FOR INSERT
  WITH CHECK (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

DROP POLICY IF EXISTS "emitente_certificados_update" ON emitente_certificados;
CREATE POLICY "emitente_certificados_update" ON emitente_certificados FOR UPDATE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

DROP POLICY IF EXISTS "emitente_certificados_delete" ON emitente_certificados;
CREATE POLICY "emitente_certificados_delete" ON emitente_certificados FOR DELETE
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');

ALTER TABLE emitentes_fiscais
  ADD COLUMN IF NOT EXISTS certificado_titular TEXT,
  ADD COLUMN IF NOT EXISTS certificado_validade DATE,
  ADD COLUMN IF NOT EXISTS certificado_ativo BOOLEAN NOT NULL DEFAULT false;

COMMIT;
