-- ============================================================================
-- 005 — CONFERÊNCIA do backfill (004): antes × depois, contagens e amostras.
-- Consultas somente leitura. Rodar (preferencialmente em simulação, antes do
-- rollback) após 003 + 004 e salvar o resultado.
-- ============================================================================

-- ── 1. ANTES × DEPOIS por mês/origem ────────────────────────────────────────
WITH antes AS (
  -- vendas (≠ cancelada) no mês de created_at (fuso local antigo do service)
  SELECT 'venda' AS origem,
         to_char((v.created_at AT TIME ZONE 'America/Fortaleza')::date, 'YYYY-MM') AS mes,
         sum(v.total) AS valor_antes
  FROM vendas v WHERE v.status <> 'cancelada' GROUP BY 1,2
  UNION ALL
  -- despesas: pagoEfetivo no mês de pagamento (fallback vencimento)
  SELECT CASE WHEN d.tipo = 'entrada' THEN 'despesa_entrada' ELSE 'despesa_saida' END,
         to_char(coalesce(d.data_pagamento, d.data_vencimento,
                 (d.created_at AT TIME ZONE 'America/Fortaleza')::date), 'YYYY-MM'),
         sum(least(CASE WHEN d.pago AND coalesce(d.valor_pago,0)=0 THEN d.valor
                        ELSE coalesce(d.valor_pago,0) END, d.valor))
  FROM despesas d
  WHERE coalesce(d.valor,0) > 0 AND (d.pago = true OR coalesce(d.valor_pago,0) > 0)
  GROUP BY 1,2
  UNION ALL
  -- recebimentos de contrato antes importados como despesa entrada
  SELECT 'contrato',
         to_char(coalesce(d.data_pagamento, d.data_vencimento,
                 (d.created_at AT TIME ZONE 'America/Fortaleza')::date), 'YYYY-MM'),
         sum(least(CASE WHEN d.pago AND coalesce(d.valor_pago,0)=0 THEN d.valor
                        ELSE coalesce(d.valor_pago,0) END, d.valor))
  FROM despesas d
  WHERE d.tipo = 'entrada' AND d.descricao LIKE 'Recebimento contrato%'
    AND coalesce(d.valor,0) > 0 AND (d.pago = true OR coalesce(d.valor_pago,0) > 0)
  GROUP BY 1,2
),
depois AS (
  SELECT t.origem,
         to_char(b.data, 'YYYY-MM') AS mes,
         sum(b.valor) AS valor_depois
  FROM titulo_baixas b JOIN titulos t
    ON t.id = b.titulo_id AND t.organizacao_id = b.organizacao_id
  WHERE b.estornada_em IS NULL
  GROUP BY 1,2
)
SELECT coalesce(a.origem, d.origem) AS origem,
       coalesce(a.mes, d.mes) AS mes,
       a.valor_antes, d.valor_depois,
       round(coalesce(d.valor_depois,0) - coalesce(a.valor_antes,0), 2) AS diferenca
FROM antes a
FULL JOIN depois d ON d.origem = a.origem AND d.mes = a.mes
ORDER BY origem, mes;

-- ── 2. AUDITORIAS ───────────────────────────────────────────────────────────

-- 2.1 Parcelas DEVEDOR com valor_pago > 0 (amostra até 20)
SELECT i.id, i.contrato_id, i.situacao, i.valor, i.valor_pago
FROM contrato_itens i
WHERE i.situacao = 'DEVEDOR' AND coalesce(i.valor_pago,0) > 0
LIMIT 20;

-- 2.2 Registros ignorados pelo backfill, por motivo
SELECT tabela, motivo, count(*) FROM _backfill_ignorados GROUP BY 1,2 ORDER BY 1,2;

-- 2.3 Vendas pendentes há mais de 30 dias (KPI "Pedidos aguardando pagamento")
SELECT count(*) AS qtd, sum(total) AS valor_total
FROM vendas
WHERE status IN ('pendente','pendente_aprovacao')
  AND (created_at AT TIME ZONE 'America/Fortaleza')::date
      < (now() AT TIME ZONE 'America/Fortaleza')::date - 30;

-- 2.4 Sobrepagamento no legado (valor_pago > valor)
SELECT 'despesas' AS tabela, count(*) FROM despesas WHERE valor_pago > valor
UNION ALL
SELECT 'contrato_itens', count(*) FROM contrato_itens WHERE valor_pago > valor;

-- 2.5 Baixas com data estimada (vencimento usado no lugar de data_pagamento)
SELECT count(*) FROM titulos
WHERE observacao LIKE '%[backfill: data estimada]%';

-- 2.6 Parcelas de cartão já vencidas em aberto
SELECT count(*), sum(valor)
FROM titulos
WHERE origem = 'pdv' AND parcela_total > 1
  AND status IN ('aberto','parcial')
  AND vencimento < financeiro_hoje_fortaleza();

-- 2.7 Vendido parcelado que NÃO é cartão (gerou título à vista inteiro)
SELECT id, total, tipo_pagamento, parcelas
FROM vendas
WHERE status = 'concluida' AND coalesce(parcelas,1) > 1
  AND coalesce(financeiro_norm_texto(tipo_pagamento), '') NOT LIKE '%cart%';

-- 2.8 Títulos sem categoria (não classificado)
SELECT count(*) AS nao_classificados
FROM titulos t
LEFT JOIN financeiro_categorias c ON c.id = t.categoria_id
WHERE c.id IS NULL OR c.nome = 'Não classificado';

-- 2.9 Divergência valor_total do contrato × Σ itens
SELECT c.id, c.valor, coalesce(sum(i.valor),0) AS soma_itens,
       round(c.valor - coalesce(sum(i.valor),0), 2) AS diferenca
FROM contratos c
LEFT JOIN contrato_itens i ON i.contrato_id = c.id
GROUP BY c.id, c.valor
HAVING round(c.valor - coalesce(sum(i.valor),0), 2) <> 0;

-- 2.10 Título quitado sem baixa (esperado 0)
SELECT count(*) FROM titulos t
WHERE t.status = 'quitado'
  AND NOT EXISTS (SELECT 1 FROM titulo_baixas b
                  WHERE b.titulo_id = t.id AND b.estornada_em IS NULL);

-- 2.11 Título quitado com Σ baixas ≠ valor (esperado 0)
SELECT count(*) FROM titulos t
WHERE t.status = 'quitado'
  AND (SELECT coalesce(sum(b.valor),0) FROM titulo_baixas b
       WHERE b.titulo_id = t.id AND b.estornada_em IS NULL) <> t.valor;

-- ── 3. SALDO NOVO × SALDO ANTIGO (Dashboard), diferença decomposta ─────────
WITH pago_efetivo AS (
  SELECT id, least(CASE WHEN pago AND coalesce(valor_pago,0)=0 THEN valor
                    ELSE coalesce(valor_pago,0) END, valor) AS pe, tipo, valor,
         coalesce(data_pagamento, data_vencimento,
                  (created_at AT TIME ZONE 'America/Fortaleza')::date) AS d,
         descricao
  FROM despesas
),
saldo_antigo AS (
  SELECT
    (SELECT coalesce(sum(total),0) FROM vendas WHERE status <> 'cancelada')
    +
    (SELECT coalesce(sum(CASE WHEN tipo='entrada' THEN pe ELSE -pe END),0)
     FROM pago_efetivo WHERE pe > 0 AND d IS NOT NULL) AS valor
),
saldo_novo AS (
  SELECT
    (SELECT coalesce(sum(b.valor),0) FROM titulo_baixas b JOIN titulos t
      ON t.id = b.titulo_id AND t.organizacao_id = b.organizacao_id
     WHERE b.estornada_em IS NULL AND t.tipo = 'receita')
    -
    (SELECT coalesce(sum(b.valor),0) FROM titulo_baixas b JOIN titulos t
      ON t.id = b.titulo_id AND t.organizacao_id = b.organizacao_id
     WHERE b.estornada_em IS NULL AND t.tipo = 'despesa') AS valor
),
componentes AS (
  SELECT
    -- vendas pendentes que o antigo somava no caixa (agora KPI separado)
    (SELECT coalesce(sum(total),0) FROM vendas
      WHERE status IN ('pendente','pendente_aprovacao')) AS vendas_pendentes_excluidas,
    -- vendas com status desconhecido do antigo (ex.: pre_venda): antigo somava
    (SELECT coalesce(sum(total),0) FROM vendas
      WHERE status NOT IN ('concluida','cancelada','pendente','pendente_aprovacao'))
     AS vendas_outras_excluidas,
    -- vendas parceladas: antigo somava total; agora sem baixa (parcelas em aberto)
    (SELECT coalesce(sum(total),0) FROM vendas
      WHERE status = 'concluida' AND coalesce(parcelas,1) > 1
        AND financeiro_norm_texto(tipo_pagamento) LIKE '%cart%') AS vendas_parcelado_sem_baixa,
    -- recebimentos de contrato: baixas novas − despesas 'Recebimento contrato%' antigas
    -- (os recebimentos antigos são exatamente os registros absorvidos, então o d4
    --  separado seria dupla contagem — já está líquido aqui)
    (SELECT coalesce(sum(b.valor),0) FROM titulo_baixas b JOIN titulos t
      ON t.id = b.titulo_id AND t.organizacao_id = b.organizacao_id
     WHERE b.estornada_em IS NULL AND t.origem = 'contrato')
    -
    (SELECT coalesce(sum(pe),0) FROM pago_efetivo
      WHERE pe > 0 AND d IS NOT NULL AND tipo='entrada'
        AND descricao LIKE 'Recebimento contrato%')
     AS recebimentos_contrato
)
SELECT
  round(saldo_antigo.valor, 2) AS saldo_antigo,
  round(saldo_novo.valor, 2) AS saldo_novo,
  round(saldo_novo.valor - saldo_antigo.valor, 2) AS diferenca_total,
  -- decomposição (sinal = quanto cada componente alterou o saldo novo vs antigo)
  -round(componentes.vendas_pendentes_excluidas, 2) AS d1_pendentes_excluidas,
  -round(componentes.vendas_outras_excluidas, 2) AS d2_outras_excluidas,
  -round(componentes.vendas_parcelado_sem_baixa, 2) AS d3_parcelado_sem_baixa,
  round(componentes.recebimentos_contrato, 2) AS d4_recebimentos_contrato,
  round(
    saldo_novo.valor - saldo_antigo.valor
    + componentes.vendas_pendentes_excluidas
    + componentes.vendas_outras_excluidas
    + componentes.vendas_parcelado_sem_baixa
    - componentes.recebimentos_contrato
  , 2) AS d5_residual
FROM saldo_antigo, saldo_novo, componentes;
