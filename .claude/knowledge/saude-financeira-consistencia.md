# Saúde Financeira — consistência de saldo e despesas

Data: 2026-11-19

## Sintoma

No módulo Saúde Financeira, o KPI "Saldo em contas" divergia do "Dinheiro em caixa" do Financeiro. As "Despesas do mês" também não batiam com o realizado do motor de inteligência.

## Causa raiz

1. `calcularResumoTitulos()` em `src/services/financeiroCalculos.js` retornava `saldoTotal` apenas com baixas não estornadas, ignorando `saldo_inicial` das contas. `saldoPorConta` incluía o saldo inicial.
2. `FinanceiroV2` e `DashboardV2` exibiam `resumo.saldoTotal` como caixa. O Saúde Empresarial também. O Saúde Pessoal já usava `saldoContas`, que inclui saldo inicial.
3. `resumoPeriodo()` em `src/utils/saudeCalculos.js` não filtrava `efetivada === false`, enquanto `realizadoMes()` em `saudeInteligencia.js` filtrava. Por isso despesas previstas entravam nos KPIs do dashboard pessoal.

## Decisão

- Manter `saldoTotal` com o significado antigo de movimento realizado de baixas, para não quebrar relatórios/testes existentes.
- Criar `saldoContasTotal` = soma de `saldo_inicial + entradas - saídas` por conta. Esse é o valor exibido como "Saldo em contas" no Financeiro, Dashboard e Saúde Empresarial.
- `resumoPeriodo()` passa a ignorar lançamentos com `efetivada === false`, alinhado a `realizadoMes()`.
- Criar `calcularCaixaPeriodo({ titulos, baixas, de, ate })` para recebido/pago por intervalo inclusivo de data da baixa, ignorando estornadas.
- Dashboards do Saúde ganharam filtro De/Até com presets "Mês atual" e "Últimos 30 dias". Saldo em contas permanece posição atual; receitas/despesas/resultado usam o período.

## Arquivos-chave

- `src/services/financeiroCalculos.js`
- `src/services/financeiroResumo.js`
- `src/pages/v2/FinanceiroV2.jsx`
- `src/pages/v2/DashboardV2.jsx`
- `src/pages/v2/saude/SaudeDashboard.jsx`
- `src/pages/v2/saude/SaudePage.jsx`
- `src/utils/saudeCalculos.js`
- `__tests__/services/financeiroCalculos.test.js`
- `__tests__/lib/saudeCalculos.test.js`

## Validação

- `npm test -- --run`: 51 testes passando.
- `npm run build`: ok.
- ESLint dos arquivos alterados: sem erros; resta apenas warning pré-existente de exhaustive-deps em `FinanceiroV2`.
- Deploy produção: https://l-sistema-naxp3xekr-louzeiro.vercel.app (protegido pelo login da Vercel)
- Alias produção: https://l-sistema.vercel.app (HTTP 200; bundle servido contém `saldoContasTotal`, "Saldo em contas" e "Despesas do período").
