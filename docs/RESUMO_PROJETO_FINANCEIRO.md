# Resumo do Projeto — L-ESTOQUE PRO (foco: módulo Financeiro)

> Documento de contexto para IA. Objetivo: dar visão geral do projeto e mapear exatamente onde os cálculos financeiros acontecem, para corrigi-los sem quebrar o resto.

---

## 1. O que é

SaaS **multi-tenant** de gestão para pequenas empresas (comércio + serviço): estoque, PDV, financeiro, ordens de serviço, contratos, notas fiscais (NFS-e), CRM e relatórios. Cada empresa (`organizacao`) é um tenant isolado.

## 2. Stack e arquitetura

| Camada | Tecnologia |
|---|---|
| Build | Vite 7 |
| UI | React 19 (JSX, sem TS) + react-router-dom v6 |
| Backend/Banco | Supabase (Postgres + Auth + RLS) |
| Estilo | CSS próprio escopado em `.lsys-v2` (`src/styles/mockup-v2.css`, tema dark) nas telas v2; Tailwind só nas telas antigas |
| Estado | Contexts React (`AuthContext`, `EmpresaContext`) — sem React Query |

- **Multi-tenancy**: TODA consulta filtra por `organizacao_id`. `useAuth()` fornece `{ user, empresa, permissoes, isSuperAdmin, empresasDisponiveis }`. Serviços recebem `organizacaoId` como 1º parâmetro.
- **Shell v2**: `src/components/v2/AppShell.jsx` (sidebar + topbar) e biblioteca UI em `src/components/v2/ui.jsx` (Modal, Drawer, PageHead, Badge, toast...).
- **Rotas** (`src/App.jsx`): telas novas em `src/pages/v2/` usando `<LayoutV2>`; telas antigas (`/perfil`, `/pdv`, detalhes etc.) ainda no header clássico.
- **Sem testes automatizados** no frontend — validação é manual/Playwright.

## 3. Fontes de dados financeiras (Supabase)

| Tabela | Campos usados nos cálculos | Origem |
|---|---|---|
| `despesas` | `valor`, `tipo` ('entrada'\|'saida'), `categoria`, `data_vencimento`, `forma_pagamento`, `pago` (bool), `data_pagamento` | CRUD manual na tela Financeiro (`financeiroService.js`) |
| `vendas` | `total`, `status` ('cancelada' excluída), `created_at` | Criadas pelo PDV (`/pdv`) |
| `contratos` | `valor_total`, `status` ('ativo'...) | Tela Contratos |
| `contrato_itens` | `contrato_id`, `valor`, `valor_pago`, `situacao` ('PAGO'...), `data_execucao` | Parcelas/mês de execução do contrato |
| `notas_fiscais` | `valor_servicos`, `valor_iss`, `status` | Emitidas por PDV/Financeiro/Contrato/Manual |

**Ponto-chave**: não existe entidade unificada de "lançamento". Entradas manuais vivem em `despesas` (tipo='entrada'), vendas do PDV vivem em `vendas`, recebimentos de contrato vivem em `contrato_itens`. Cada tela calcula por cima dessas fontes de forma **independente e inconsistente**.

## 4. Onde ficam os cálculos (mapa exato)

### 4.1 Tela Financeiro — `src/pages/v2/FinanceiroV2.jsx`
- `resumo` (linhas ~36-53): percorre **somente `despesas`**.
  - `saldo` = entradas pagas − saídas pagas
  - `aPagar` / `aReceber` = pendentes por `tipo`
  - `pagoMes` ("Movimento do mês") = líquido pago no mês de `data_vencimento`
- Filtros: tipo, pago/pendente, mês (por `data_vencimento`).

### 4.2 Dashboard — `src/pages/v2/DashboardV2.jsx`
- `saldo` (linhas ~48-80) = **todas as `vendas`** + entradas pagas − saídas pagas + itens de contrato pagos (`situacao==='PAGO' || valor_pago>0`).
- `aReceber` = entradas pendentes + restante de contratos (`valor - valor_pago`).
- `previsaoTotal` = pendências cuja data cai no mês atual (despesas por `data_vencimento`, contratos por `data_execucao`).
- Fluxo de caixa 6 meses (linhas ~82-92): por mês, entradas = vendas (por `created_at`) + contratos pagos (por `data_execucao`) + entradas pagas (por `data_vencimento`); saídas = despesas pagas (por `data_vencimento`).

### 4.3 Contratos — `src/pages/v2/ContratosV2.jsx`
- Agregados por contrato (linhas ~50-55): `total` = Σ itens `valor`; `pago` = Σ `valor_pago`; `pendente` = `max(0, valor − pago)`; `atrasado` = pendente com `data_execucao` passada.

### 4.4 Outros
- Notas (`NotasV2.jsx`): Σ `valor_servicos` e `valor_iss` de notas não canceladas.
- Estoque (`ProdutosV2.jsx`, Dashboard): valor = Σ `custo × estoque`; crítico = `estoque < 5` (dashboard usa fixo 5, ignorando `estoque_minimo`).

## 5. Suspeitas de erro nos cálculos (já identificadas)

1. **Inconsistência de saldo entre telas**: Dashboard inclui `vendas` + contratos pagos; tela Financeiro inclui **apenas** `despesas`. O mesmo "saldo" mostra valores diferentes.
2. **Dupla contagem possível**: se um recebimento de contrato também for lançado manualmente como entrada paga em `despesas`, ele entra 2× no saldo/fluxo do Dashboard.
3. **Mistura de regimes**: vendas entram no caixa na data de criação (`created_at`), despesas pagas na `data_vencimento` (não na `data_pagamento`), contratos na `data_execucao`. Um pagamento fora do mês do vencimento cai no mês errado.
4. **Fuso horário**: "hoje"/"mês atual" via `new Date().toISOString()` (UTC). No Brasil (UTC−3), entre ~21h e 23h59 o ISO cai no dia/mês seguinte → vendas de hoje à noite são classificadas como amanhã.
5. **`pagoMes` rotulado de "Movimento do mês"** é um valor líquido (entradas − saídas), enquanto o sub-título diz "previsão do mês" — rótulos confusos.
6. **`aReceber` do Financeiro** ignora contratos e vendas a prazo (só entradas manuais pendentes).
7. **`contratos.valor_total` pode divergir** da soma dos `contrato_itens` (agregados usam os itens; a tabela exibe `valor_total`).
8. Crítico de estoque no Dashboard usa `< 5` fixo em vez de `estoque_minimo` do produto.

## 6. Perguntas em aberto (decidir antes de corrigir)

> **RESOLVIDAS em 16/11/2026 — decisões:**

1. **Causa do saldo -R$ 44.016,80**: a tela v2 (`FinanceiroV2`) somava somente a tabela `despesas` com o valor integral (`valor`) quando `pago=true`. As receitas reais da empresa vêm de **parcelas de contrato** (`contrato_itens`) e da **API de laboratório** — nenhuma das duas entrava na conta. Resultado: saldo = só despesas pagas, fortemente negativo.
2. **Recebimento de contrato NÃO gera lançamento em `despesas` por padrão** — permanece em `contrato_itens` (com `valor_pago` e `situacao` 'PAGO'/'PENDENTE'). Para o caixa refletir o que já caiu na conta, a tela Financeiro tem o botão "⇩ Lançar recebimentos já recebidos no caixa", que cria uma entrada em `despesas` por parcela já recebida (dedup pela descrição `Recebimento contrato — …`).
3. **Vendas do PDV são à vista e entram no SALDO EM CAIXA** (somadas às entradas pagas), mas não aparecem na lista de movimentação do Financeiro — aparecem no "Faturamento hoje" do Dashboard.
4. **Fonte única de verdade**: todos os cálculos financeiros vivem em `src/services/financeiroResumo.js`, consumido por `FinanceiroV2.jsx` e `DashboardV2.jsx` (mesmo saldo nas duas telas). `calcularResumo({vendas, movs, parcelas})` + `montarGraficoCaixa` + `buscarFinanceiro(oid)`, com `valor_pago` efetivo (compat: `pago=true && valor_pago=0` → considera valor integral).

**Regras de cálculo implementadas (service `financeiroResumo.js`):**
- `saldo` = vendas PDV (não canceladas) + entradas manuais pagas − saídas manuais pagas (parcelas de contrato NÃO entram no caixa até serem lançadas pelo botão de importação)
- `aPagarMes` = saídas com vencimento no mês atual; `aPagarAtrasado` = vencimentos de meses passados não pagos
- `ctTotal/ctRecebido/ctAReceber/ctAReceberMes/ctAtrasado` = painel "Contratos · recebíveis" (fuso local via `hojeStr()`/`mesAtualStr()`, nunca UTC)

**Ainda pendente (não portado para v2):** OCR de cupom (Tesseract), leitor de QR Code NFC-e, gerenciador de categorias com metas (%), modal de detalhes da integração Lab, emissão de NFS-e a partir do Financeiro e atualização em tempo real (Postgres channels). Esses recursos existiam na tela antiga (`src/pages/Financeiro.jsx`, hoje fora das rotas).

## 7. Como rodar

```bash
npm run dev      # http://localhost:5173
npm run build    # verificado sem erros
```

Variáveis em `.env` (Supabase URL/anon key, `VITE_MASTER_PASSWORD` para deletar empresa no admin). Migrações SQL manuais em `supabase/migrations/` (não há CLI/local do banco — schema vive no Supabase remoto).

## 8. Convenções para qualquer alteração

- Sempre filtrar por `organizacao_id` da `empresa` do `AuthContext`.
- Telas v2: usar componentes de `components/v2/ui.jsx` e classes do `mockup-v2.css` (escopo `.lsys-v2`).
- Serviços novos vão em `src/services/` (um por domínio).
- Não alterar telas antigas nem mover rotas — mudanças de cálculo devem ficar na camada de serviço/cálculo, mantendo as duas telas consistentes.
- Monetário: guardar como número decimal no Postgres; formatar com `toLocaleString('pt-BR', { style:'currency', currency:'BRL' })` só na exibição.
