-- Adiciona campos de assinatura na tabela ordens_servico
ALTER TABLE ordens_servico
  ADD COLUMN IF NOT EXISTS responsavel_nome TEXT,
  ADD COLUMN IF NOT EXISTS responsavel_cargo TEXT,
  ADD COLUMN IF NOT EXISTS responsavel_assinatura TEXT;
