-- ============================================================================
-- 004 — BACKFINANCEIRO: cria contas, categorias e migra despesas,
-- contrato_itens e vendas para titulos/titulo_baixas.
-- IDEMPOTENTE (ON CONFLICT DO NOTHING) e em TRANSACAO UNICA.
--
-- ── BLOCO DE SIMULAÇÃO (comentado) ─────────────────────────────────────────
-- Rode em uma CÓPIA do banco, em uma única transação, e rode o 005 antes do
-- rollback:
--   BEGIN;
--   set local app.skip_fechamento = 'on';
--   \i supabase/migrations/003_financeiro_core.sql   (se ainda não aplicado)
--   \i supabase/migrations/004_financeiro_backfill.sql
--   \i supabase/migrations/005_financeiro_conferencia.sql  (rodar e salvar output)
--   ROLLBACK;
-- ============================================================================
BEGIN;

-- sinaliza ao 003 que fechamentos não devem bloquear o backfill
SELECT set_config('app.skip_fechamento', 'on', false);

-- ----------------------------------------------------------------------------
-- 1. CONTAS (Caixa / Banco/Pix), saldo_inicial = 0
-- ----------------------------------------------------------------------------
INSERT INTO contas_financeiras (organizacao_id, nome, tipo)
SELECT id, 'Caixa', 'caixa' FROM organizacoes
ON CONFLICT (organizacao_id, nome) DO NOTHING;

INSERT INTO contas_financeiras (organizacao_id, nome, tipo)
SELECT id, 'Banco/Pix', 'banco' FROM organizacoes
ON CONFLICT (organizacao_id, nome) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIAS (mapa texto → grupo_dre é aplicado em financeiro_achar_categoria)
-- ----------------------------------------------------------------------------
INSERT INTO financeiro_categorias (organizacao_id, nome, grupo_dre)
SELECT o.id, c.nome, c.grupo FROM organizacoes o
CROSS JOIN (VALUES
  ('Aluguel','despesa_fixa'),
  ('Salários','despesa_fixa'),
  ('Água','despesa_fixa'),
  ('Luz','despesa_fixa'),
  ('Internet','despesa_fixa'),
  ('Fornecedores','despesa_variavel'),
  ('Comissões','despesa_variavel'),
  ('Manutenção','despesa_variavel'),
  ('Impostos','imposto'),
  ('Taxas de cartão','despesa_financeira'),
  ('Vendas','receita_bruta'),
  ('Laboratório','receita_bruta'),
  ('Não classificado', NULL)
) AS c(nome, grupo)
ON CONFLICT (organizacao_id, nome) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. REGISTROS IGNORADOS (auditoria) — antes dos inserts válidos
-- ----------------------------------------------------------------------------
INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'recebimento_contrato_absorvido'
FROM despesas d
WHERE d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%'
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='recebimento_contrato_absorvido');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'valor_nao_positivo'
FROM despesas d
WHERE coalesce(d.valor,0) <= 0
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='valor_nao_positivo');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'sem_data'
FROM despesas d
WHERE coalesce(d.data_vencimento, d.data_pagamento,
      (d.created_at AT TIME ZONE 'America/Fortaleza')::date) IS NULL
  AND coalesce(d.valor,0) > 0
  AND NOT (d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%')
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='sem_data');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT i.organizacao_id, 'contrato_itens', i.id::text, 'valor_nao_positivo'
FROM contrato_itens i
WHERE coalesce(i.valor,0) <= 0
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='contrato_itens' AND b.registro_id = i.id::text
                    AND b.motivo='valor_nao_positivo');

-- ----------------------------------------------------------------------------
-- 4. DESPESAS → TÍTULOS (manual / laboratorio via integracao_lab)
-- ----------------------------------------------------------------------------
INSERT INTO titulos
  (organizacao_id, tipo, valor, descricao, vencimento, competencia,
   categoria_id, status, origem, origem_id, dados_extras)
SELECT
  d.organizacao_id,
  CASE WHEN d.tipo = 'entrada' THEN 'receita' ELSE 'despesa' END,
  d.valor, d.descricao, v.venc, (date_trunc('month', v.venc))::date,
  financeiro_achar_categoria(d.organizacao_id, d.categoria),
  'aberto',
  CASE WHEN EXISTS (SELECT 1 FROM integracao_lab il WHERE il.financeiro_id = d.id)
       THEN 'laboratorio' ELSE 'manual' END,
  d.id::text,
  d.dados_extras
FROM despesas d
CROSS JOIN LATERAL (
  SELECT coalesce(d.data_vencimento, d.data_pagamento,
                  (d.created_at AT TIME ZONE 'America/Fortaleza')::date) AS venc
) v
WHERE d.valor > 0
  AND v.venc IS NOT NULL
  AND NOT (d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%')
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- Baixas de despesas: TODA despesa paga (pago=true OU valor_pago>0) gera baixa.
-- compat legado: pago=true com valor_pago=0 → vale o valor integral.
-- data = data_pagamento, fallback vencimento (data estimada → observação).
INSERT INTO titulo_baixas
  (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, origem_baixa_id)
SELECT
  t.organizacao_id, t.id,
  least(CASE WHEN d.pago = true AND coalesce(d.valor_pago,0) = 0
             THEN t.valor ELSE coalesce(d.valor_pago,0) END, t.valor),
  coalesce(d.data_pagamento, t.vencimento),
  d.forma_pagamento,
  financeiro_conta_por_forma(t.organizacao_id, d.forma_pagamento),
  'backfill:despesa:' || d.id::text
FROM titulos t
JOIN despesas d
  ON d.organizacao_id = t.organizacao_id
 AND d.id::text = t.origem_id
WHERE t.origem IN ('manual','laboratorio')
  AND (d.pago = true OR coalesce(d.valor_pago,0) > 0)
  AND least(CASE WHEN d.pago = true AND coalesce(d.valor_pago,0) = 0
             THEN t.valor ELSE coalesce(d.valor_pago,0) END, t.valor) > 0
ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;

-- Marca baixas com data estimada (sem data_pagamento)
UPDATE titulos t
SET observacao = coalesce(t.observacao,'') || ' [backfill: data estimada]'
FROM despesas d
WHERE d.organizacao_id = t.organizacao_id
  AND d.id::text = t.origem_id
  AND t.origem IN ('manual','laboratorio')
  AND d.data_pagamento IS NULL
  AND EXISTS (SELECT 1 FROM titulo_baixas b
              WHERE b.titulo_id = t.id AND b.origem_baixa_id = 'backfill:despesa:' || d.id::text)
  AND (t.observacao IS NULL OR t.observacao NOT LIKE '%[backfill: data estimada]%');

-- ----------------------------------------------------------------------------
-- 5. CONTRATO_ITENS → TÍTULOS (parcelas)
-- ----------------------------------------------------------------------------
INSERT INTO titulos
  (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
   status, origem, origem_id, contraparte, contrato_id, parcela_numero, parcela_total)
SELECT
  i.organizacao_id, 'receita', i.valor, 0, i.descricao,
  coalesce(i.data_vencimento, i.data_execucao),
  (date_trunc('month', coalesce(i.data_execucao, i.data_vencimento)))::date,
  CASE WHEN c.status IN ('cancelado','concluido') AND coalesce(i.valor_pago,0) = 0
       THEN 'cancelado' ELSE 'aberto' END,
  'contrato', i.id::text,
  coalesce(c.razao_social, c.cliente),
  c.id, pn, pt
FROM (
  SELECT i.*,
         row_number() OVER (
           PARTITION BY i.contrato_id
           ORDER BY coalesce(i.data_execucao, i.data_vencimento), i.id) AS pn,
         count(*) OVER (PARTITION BY i.contrato_id) AS pt
  FROM contrato_itens i
) i
JOIN contratos c ON c.id = i.contrato_id
WHERE i.valor > 0
  AND coalesce(i.data_vencimento, i.data_execucao) IS NOT NULL
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- Baixas de contrato_itens: sempre que valor_pago > 0 (inclusive DEVEDOR)
-- valor = LEAST(valor_pago, valor)
INSERT INTO titulo_baixas
  (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, origem_baixa_id)
SELECT
  t.organizacao_id, t.id,
  least(coalesce(i.valor_pago,0), t.valor),
  coalesce(i.data_pagamento, t.vencimento, financeiro_hoje_fortaleza()),
  NULL,
  financeiro_conta_por_forma(t.organizacao_id, NULL),
  'backfill:contrato_item:' || i.id::text
FROM titulos t
JOIN contrato_itens i
  ON i.organizacao_id = t.organizacao_id AND i.id::text = t.origem_id
WHERE t.origem = 'contrato'
  AND coalesce(i.valor_pago,0) > 0
  AND least(coalesce(i.valor_pago,0), t.valor) > 0
ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. VENDAS → TÍTULOS
-- concluida à vista → título quitado + baixa (data local de created_at/data_venda)
-- parcelado (cartão) → N títulos origem_id = id||':p'||n, 'aberto' sem baixa
-- cancelada → título 'cancelado' sem baixa
-- pendente/pendente_aprovacao → nada
-- ----------------------------------------------------------------------------
-- 6a. À vista (concluida)
INSERT INTO titulos
  (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
   status, origem, origem_id, conta_id, contraparte, venda_id)
SELECT
  v.organizacao_id, 'receita', v.total, 0, 'Venda (backfill)',
  x.v_data, (date_trunc('month', x.v_data))::date,
  'aberto', 'pdv', v.id::text,
  financeiro_conta_por_forma(v.organizacao_id, v.forma_pagamento),
  v.cliente_nome, v.id
FROM vendas v
CROSS JOIN LATERAL (
  SELECT coalesce(v.data_venda,
         (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
         financeiro_hoje_fortaleza()) AS v_data
) x
WHERE v.status = 'concluida' AND coalesce(v.total,0) > 0
  AND NOT (financeiro_norm_texto(v.tipo_pagamento) LIKE '%cart%'
           AND coalesce(v.parcelas,1) > 1)
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- 6b. Baixa à vista
INSERT INTO titulo_baixas
  (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, origem_baixa_id)
SELECT
  t.organizacao_id, t.id, t.valor,
  coalesce(v.data_venda, (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
           financeiro_hoje_fortaleza()),
  v.forma_pagamento,
  financeiro_conta_por_forma(v.organizacao_id, v.forma_pagamento),
  'backfill:venda:' || v.id::text
FROM titulos t
JOIN vendas v ON v.id = t.venda_id
WHERE t.origem = 'pdv' AND t.origem_id = v.id::text
  AND v.status = 'concluida'
  AND NOT (financeiro_norm_texto(v.tipo_pagamento) LIKE '%cart%'
           AND coalesce(v.parcelas,1) > 1)
ON CONFLICT (titulo_id, origem_baixa_id) DO NOTHING;

-- 6c. Parcelado cartão: N títulos, abertos, taxa por parcela (percentual default 0)
INSERT INTO titulos
  (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
   status, origem, origem_id, conta_id, parcela_numero, parcela_total, venda_id)
SELECT
  v.organizacao_id, 'receita',
  CASE WHEN n = v.parcelas
       THEN v.total - round(v.total / v.parcelas, 2) * (v.parcelas - 1)
       ELSE round(v.total / v.parcelas, 2) END,
  round(CASE WHEN n = v.parcelas
             THEN v.total - round(v.total / v.parcelas, 2) * (v.parcelas - 1)
             ELSE round(v.total / v.parcelas, 2) END * coalesce(tx.percentual,0) / 100, 2),
  'Venda parcelada (backfill) ' || n || '/' || v.parcelas,
  x.v_data + (n - 1) * 30,
  (date_trunc('month', x.v_data))::date,
  'aberto', 'pdv', v.id::text || ':p' || n,
  financeiro_conta_por_forma(v.organizacao_id, v.forma_pagamento),
  n, v.parcelas, v.id
FROM vendas v
CROSS JOIN LATERAL (
  SELECT coalesce(v.data_venda,
         (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
         financeiro_hoje_fortaleza()) AS v_data
) x
CROSS JOIN generate_series(1, greatest(coalesce(v.parcelas,1), 1)) AS n
LEFT JOIN LATERAL (
  SELECT percentual FROM taxas_pagamento
  WHERE organizacao_id = v.organizacao_id
    AND financeiro_norm_texto(forma) = financeiro_norm_texto(v.tipo_pagamento)
    AND coalesce(v.parcelas,1) BETWEEN parcelas_de AND parcelas_ate
  ORDER BY parcelas_de DESC LIMIT 1
) tx ON true
WHERE v.status = 'concluida' AND coalesce(v.total,0) > 0
  AND financeiro_norm_texto(v.tipo_pagamento) LIKE '%cart%'
  AND coalesce(v.parcelas,1) > 1
  AND CASE WHEN n = v.parcelas
       THEN v.total - round(v.total / v.parcelas, 2) * (v.parcelas - 1)
       ELSE round(v.total / v.parcelas, 2) END > 0
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- 6d. Canceladas: título 'cancelado' sem baixa
INSERT INTO titulos
  (organizacao_id, tipo, valor, taxa, descricao, vencimento, competencia,
   status, origem, origem_id, conta_id, contraparte, venda_id, cancelado_em)
SELECT
  v.organizacao_id, 'receita', v.total, 0, 'Venda cancelada (backfill)',
  x.v_data, (date_trunc('month', x.v_data))::date,
  'cancelado', 'pdv', v.id::text,
  financeiro_conta_por_forma(v.organizacao_id, v.forma_pagamento),
  v.cliente_nome, v.id, now()
FROM vendas v
CROSS JOIN LATERAL (
  SELECT coalesce(v.data_venda,
         (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
         financeiro_hoje_fortaleza()) AS v_data
) x
WHERE v.status = 'cancelada' AND coalesce(v.total,0) > 0
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. RECALCULAR STATUS de todos os títulos (rede de segurança)
-- ----------------------------------------------------------------------------
SELECT financeiro_recalcular_titulo(t.organizacao_id, t.id)
FROM titulos t;

COMMIT;
