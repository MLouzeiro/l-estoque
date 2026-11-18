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
-- 0. achar_categoria v2 — a tabela financeiro_categorias pré-existia no banco
--    de produção (com slug NOT NULL e índice UNIQUE (organizacao_id, slug)),
--    diferente do schema da 003. A versão da 003 (STABLE + INSERT sem slug)
--    quebraria em runtime. Resolve por slug primeiro (reaproveita categorias
--    criadas pelo app), depois por nome, e só então insere (com fallback em
--    unique_violation). Volátil: faz INSERT.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION financeiro_achar_categoria(p_organizacao_id UUID, p_nome TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_norm TEXT := financeiro_norm_texto(p_nome);
  v_grupo TEXT;
  v_nome_cat TEXT;
  v_slug TEXT;
  v_id UUID;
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
  v_slug := btrim(lower(regexp_replace(unaccent(trim(v_nome_cat)), '[^a-zA-Z0-9]+', '_', 'g')), '_');
  IF coalesce(v_slug, '') = '' THEN v_slug := 'categoria'; END IF;

  SELECT id INTO v_id FROM financeiro_categorias
   WHERE organizacao_id = p_organizacao_id AND slug = v_slug LIMIT 1;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;

  SELECT id INTO v_id FROM financeiro_categorias
   WHERE organizacao_id = p_organizacao_id AND nome = v_nome_cat LIMIT 1;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;

  BEGIN
    INSERT INTO financeiro_categorias (organizacao_id, nome, slug, grupo_dre)
    VALUES (p_organizacao_id, v_nome_cat, v_slug, v_grupo)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    SELECT id INTO v_id FROM financeiro_categorias
     WHERE organizacao_id = p_organizacao_id
       AND (slug = v_slug OR nome = v_nome_cat)
     ORDER BY (slug = v_slug) DESC LIMIT 1;
  END;
  RETURN v_id;
END $$;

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
--    slug no formato do app (lower, sem acento, não-alfanumérico → '_')
-- ----------------------------------------------------------------------------
INSERT INTO financeiro_categorias (organizacao_id, nome, slug, grupo_dre)
SELECT o.id, c.nome,
       btrim(lower(regexp_replace(unaccent(trim(c.nome)), '[^a-zA-Z0-9]+', '_', 'g')), '_'),
       c.grupo FROM organizacoes o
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
ON CONFLICT (organizacao_id, slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. REGISTROS IGNORADOS (auditoria) — antes dos inserts válidos
-- ----------------------------------------------------------------------------
INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'recebimento_contrato_absorvido'
FROM despesas d
WHERE d.organizacao_id IS NOT NULL
  AND d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%'
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='recebimento_contrato_absorvido');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'valor_nao_positivo'
FROM despesas d
WHERE d.organizacao_id IS NOT NULL
  AND coalesce(d.valor,0) <= 0
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='valor_nao_positivo');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT d.organizacao_id, 'despesas', d.id::text, 'sem_data'
FROM despesas d
WHERE d.organizacao_id IS NOT NULL
  AND coalesce(d.data_vencimento, d.data_pagamento,
      (d.created_at AT TIME ZONE 'America/Fortaleza')::date) IS NULL
  AND coalesce(d.valor,0) > 0
  AND NOT (d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%')
  AND NOT EXISTS (SELECT 1 FROM _backfill_ignorados b
                  WHERE b.tabela='despesas' AND b.registro_id = d.id::text
                    AND b.motivo='sem_data');

INSERT INTO _backfill_ignorados (organizacao_id, tabela, registro_id, motivo)
SELECT i.organizacao_id, 'contrato_itens', i.id::text, 'valor_nao_positivo'
FROM contrato_itens i
WHERE i.organizacao_id IS NOT NULL
  AND coalesce(i.valor,0) <= 0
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
WHERE d.organizacao_id IS NOT NULL
  AND d.valor > 0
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
  i.data_execucao,
  (date_trunc('month', i.data_execucao))::date,
  CASE WHEN c.status IN ('cancelado','concluido') AND coalesce(i.valor_pago,0) = 0
       THEN 'cancelado' ELSE 'aberto' END,
  'contrato', i.id::text,
  coalesce(c.razao_social, c.cliente),
  c.id, pn, pt
FROM (
  SELECT i.*,
         row_number() OVER (
           PARTITION BY i.contrato_id
           ORDER BY i.data_execucao, i.id) AS pn,
          count(*) OVER (PARTITION BY i.contrato_id) AS pt
  FROM contrato_itens i
) i
JOIN contratos c ON c.id = i.contrato_id
WHERE i.organizacao_id IS NOT NULL
  AND i.valor > 0
  AND i.data_execucao IS NOT NULL
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- Baixas de contrato_itens: sempre que valor_pago > 0 (inclusive DEVEDOR)
-- valor = LEAST(valor_pago, valor)
INSERT INTO titulo_baixas
  (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, origem_baixa_id)
SELECT
  t.organizacao_id, t.id,
  least(coalesce(i.valor_pago,0), t.valor),
  coalesce(i.data_recebimento, t.vencimento, financeiro_hoje_fortaleza()),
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
  SELECT coalesce(
         (v.data_venda AT TIME ZONE 'America/Fortaleza')::date,
         (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
         financeiro_hoje_fortaleza()) AS v_data
) x
WHERE v.organizacao_id IS NOT NULL
  AND v.status = 'concluida' AND coalesce(v.total,0) > 0
  AND NOT (financeiro_norm_texto(v.tipo_pagamento) LIKE '%cart%'
           AND coalesce(v.parcelas,1) > 1)
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- 6b. Baixa à vista
INSERT INTO titulo_baixas
  (organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id, origem_baixa_id)
SELECT
  t.organizacao_id, t.id, t.valor,
  coalesce(
    (v.data_venda AT TIME ZONE 'America/Fortaleza')::date,
    (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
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
  SELECT coalesce(
         (v.data_venda AT TIME ZONE 'America/Fortaleza')::date,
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
WHERE v.organizacao_id IS NOT NULL
  AND v.status = 'concluida' AND coalesce(v.total,0) > 0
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
  SELECT coalesce(
         (v.data_venda AT TIME ZONE 'America/Fortaleza')::date,
         (v.created_at AT TIME ZONE 'America/Fortaleza')::date,
         financeiro_hoje_fortaleza()) AS v_data
) x
WHERE v.organizacao_id IS NOT NULL
  AND v.status = 'cancelada' AND coalesce(v.total,0) > 0
ON CONFLICT (organizacao_id, origem, origem_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. RECALCULAR STATUS de todos os títulos (rede de segurança)
-- ----------------------------------------------------------------------------
SELECT financeiro_recalcular_titulo(t.organizacao_id, t.id)
FROM titulos t;

COMMIT;
