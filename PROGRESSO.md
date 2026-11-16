# PROGRESSO — Financeiro Profissional (Fases 1-3)

## Status geral
- [x] FASE 1 — Migrations (003, 004, 005 + money.js) — aguardando usuário rodar simulação e enviar resultado do 005
- [ ] FASE 2 — Serviços e automações (aguardando "fase 2")
- [ ] FASE 3 — Telas (aguardando "fase 2" → "fase 3")

## Fase 1 — concluída
### Arquivos criados
- `src/utils/money.js` — toCents/fromCents/sumCents/centsToBRL (aritmética em centavos, erros em null/NaN/vazio)
- `src/utils/data.js` — diaFortaleza/mesFortaleza (America/Fortaleza via Intl, sem toISOString)
- `supabase/migrations/003_financeiro_core.sql` — contas_financeiras, titulos, titulo_baixas, recorrencias, taxas_pagamento, transferencias_contas, financeiro_log, financeiro_fechamentos, _backfill_ignorados; trigger recalcular_titulo (trava FOR UPDATE, status derivado, rejeita baixa > saldo e baixa nova em cancelado); baixas imutáveis (bloqueia UPDATE de valor/data/conta e DELETE); RPCs security definer com set search_path (registrar_baixa, estornar_baixa, cancelar_titulo, criar_transferencia, gerar_titulos_recorrencia idempotente); fechamento bloqueia baixa/edição exceto flag `app.skip_fechamento`; RLS por organizacao_id (org derivado do perfil), escrita com permissão 'financeiro' (financeiro_tem_permissao), SEM policy DELETE em titulos/baixas; financeiro_log por trigger; triggers TEMP de sync (despesas, contrato_itens, vendas → títulos/baixas) marcadas -- TEMP p/ remover na Fase 3
- `supabase/migrations/004_financeiro_backfill.sql` — idempotente, transação única, bloco de simulação comentado; contas Caixa/Banco-Pix; categorias + mapa texto→grupo_dre; despesas→títulos (laboratorio via integracao_lab; TODA despesa paga gera baixa com compat pago&&valor_pago=0→valor; data estimada marcada em observacao); 'Recebimento contrato —%' não vira título (→_backfill_ignorados); contrato_itens→títulos (competência=data_execucao||venc; parcela n/total; cancelado/concluido sem pagamento→cancelado; baixa sempre valor_pago>0, LEAST(valor_pago,valor)); vendas: à vista→quitado+baixa, cartão parcelado→N títulos id:p{n} abertos, cancelada→cancelado, pendentes→nada; origem_baixa_id='backfill:<id>'; recálculo final
- `supabase/migrations/005_financeiro_conferencia.sql` — antes×depois por mês/origem; auditorias (DEVEDOR pago, ignorados, pendentes>30d, sobrepagamento, data estimada, parcelas vencidas, parcelado não-cartão, não classificado, contrato valor_total×Σitens, quitado sem baixa, quitado com Σ≠valor); saldo novo×antigo com decomposição (pendentes, parcelado sem baixa, recebimentos de contrato, despesas absorvidas, residual)

### Decisões tomadas
- origem_id das baixas do sync usa acumulado de valor_pago (`origem:<id>:<valor_pago>`) para idempotência
- parcelado: vencimento = data venda + (n-1)×30 dias; última parcela absorve arredondamento
- 'Não classificado' categoria com grupo_dre NULL; unaccent precisa do ext instalado (003 faz CREATE EXTENSION)

### Pendências
- USUÁRIO: rodar 003+004 em CÓPIA do banco em simulação (begin; set local app.skip_fechamento='on'; 003; 004; 005; rollback) e enviar resultado do 005
- Extensão `unaccent` pode exigir confirmação no Supabase (superuser)

### Próxima ação
Aguardar "fase 2" → Fase 2: reescrever src/services/financeiroResumo.js (fonte única), automação de origens (contrato, PDV, pedido online, webhook-lab), RPC estoque (migration 006), testes vitest.
