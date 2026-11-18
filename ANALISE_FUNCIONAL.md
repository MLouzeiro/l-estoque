# ANÁLISE FUNCIONAL — L-ESTOQUE PRO (l-sistema)

> Análise somente leitura gerada em 16/11/2026. Foco: **Dashboard** e **Financeiro** (fórmulas exatas), com apoio de Estoque e Banco de Dados. Todas as citações usam `arquivo:linha`.

---

## 1. VISÃO GERAL

### Stack

| Camada | Tecnologia |
|---|---|
| Linguagem | JavaScript (JSX), **sem TypeScript** |
| Front-end | React 19.2 + Vite 7 (SPA), react-router-dom 7 |
| UI | Tailwind CSS 4 + CSS próprio (`src/styles/mockup-v2.css`), Recharts 3 (gráficos), lucide-react |
| Backend | **Não há backend próprio** — tudo no front via Supabase JS 2.9 (queries diretas do navegador) + Edge Functions Deno |
| Banco | PostgreSQL (Supabase) + Auth + Realtime + Storage |
| ORM | Nenhum (sem Prisma) — cliente `supabase-js` direto em `src/lib/supabaseClient.js` |
| Extras | jsPDF, xlsx, tesseract.js (OCR), html5-qrcode/jsqr, node-forge/xml-crypto (NFS-e) |
| Multi-tenant | `organizacao_id` em todas as tabelas de negócio + RLS no Supabase |
| Deploy | Vercel (projeto `l-sistema`, https://l-sistema.vercel.app) |

### Como rodar

```bash
npm install
# .env precisa de: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (ver .env.example)
npm run dev        # desenvolvimento
npm run build      # build de produção (Vite)
```

Migrations locais em `supabase/migrations/` (aplicáveis via Supabase CLI). O schema principal do negócio **não está versionado no repo** — foi criado direto no Supabase e está documentado em `docs/BANCO_DE_DADOS.md`.

### Árvore de pastas (resumida)

```
/
├── src/
│   ├── App.jsx                    # Rotas + guards (ModuloRoute/PermissaoRoute/AdminRoute)
│   ├── lib/supabaseClient.js      # Cliente Supabase (env VITE_SUPABASE_*)
│   ├── contexts/                  # AuthContext, EmpresaContext, ThemeContext
│   ├── core/                      # editions, featureFlags, moduleRegistry (SaaS)
│   ├── pages/v2/                  # TELAS ATUAIS (DashboardV2, FinanceiroV2, ProdutosV2, ContratosV2…)
│   ├── pages/                     # Telas legadas + ainda em uso (Pdv.jsx, ContratoDetalhesV2, Relatorios…)
│   ├── services/                  # Queries Supabase + cálculos (financeiroResumo.js é a fonte única)
│   ├── components/v2/             # Shell (AppShell) e UI (ui.jsx: Modal, KpiCard, toast…)
│   ├── components/                # Componentes legados (Header, DashboardEstoque, ImportacaoProdutos)
│   └── modules/*/index.js         # Registro de módulos por plano
├── supabase/
│   ├── migrations/                # 001_planos_assinaturas.sql, 002_notas_fiscais.sql
│   └── functions/                 # webhook-lab, mercadopago-webhook, asaas-cobranca
├── docs/                          # BANCO_DE_DADOS.md, RESUMO_PROJETO_FINANCEIRO.md, etc.
└── ANALISE_FUNCIONAL.md           # Este arquivo
```

**Importante:** as telas `src/pages/v2/*` são as roteadas para os módulos principais (`src/App.jsx:216-251`). As telas legadas `src/pages/Dashboard.jsx`, `src/pages/Financeiro.jsx`, `src/pages/Contratos.jsx` **não estão mais nas rotas** (referências mortas), mas seguem no código e são citadas onde relevante. `src/pages/Pdv.jsx` **está** roteada (`src/App.jsx:295-297`).

---

## 2. BANCO DE DADOS

### Origem do schema

- **Versionado no repo** (`supabase/migrations/`): apenas `planos`, `assinaturas`, `cobranca_asaas`, `assinatura_historico` (`001_planos_assinaturas.sql`) e `emitentes_fiscais`, `notas_fiscais` (`002_notas_fiscais.sql`).
- **Não versionado**: todas as tabelas de negócio (criadas no Supabase). Documentação em `docs/BANCO_DE_DADOS.md`, complementada abaixo com colunas que o código usa e a doc não lista.

### Tabelas de negócio (campos relevantes a cálculos)

**`produtos`** — `src/services/produtoService.js`, `src/pages/v2/ProdutosV2.jsx:9`
| Coluna | Tipo | Observação |
|---|---|---|
| id | UUID PK | |
| nome, codigo, categoria, marca, unidade | TEXT | `categoria`/`marca` são TEXT livre (a doc menciona FKs, o código não usa FK) |
| preco | DECIMAL(12,2) | preço de venda |
| custo | DECIMAL(12,2) | preço de custo |
| **estoque** | INTEGER | **saldo gravado** (denormalizado), recalculado de `estoque_unidade` |
| estoque_minimo | INTEGER | alerta (default 5 — `ProdutosV2.jsx:9`) |
| validade | DATE | |
| organizacao_id | UUID FK → organizacoes | tenant |
| updated_at | TIMESTAMPTZ | `produtoService.js:58` |

**`estoque_unidade`** — saldo por unidade/filial: `organizacao_id`, `produto_id`, `unidade_id`, `quantidade` INTEGER, `updated_at` (`produtoService.js:39-64`, chave de conflito `organizacao_id,produto_id,unidade_id`).

**`historico_estoque`** — movimentações: `produto_id`, `quantidade` INTEGER, `tipo` TEXT ('entrada'/'saida'/'ajuste'), `motivo`, `unidade_origem_id`, `unidade_destino_id`, `created_at` (`src/pages/Produtos.jsx:733-740,771-779`).

**`lotes`** — usada em `estoqueService.js:62-72` (`produto_id`, `validade`) mas **não documentada** em BANCO_DE_DADOS.md.

**`despesas`** (na prática: todos os lançamentos financeiros manuais) — `src/services/financeiroService.js`, `src/pages/Financeiro.jsx:345-384`
| Coluna | Tipo | Observação |
|---|---|---|
| id | SERIAL PK | |
| descricao | TEXT | |
| **valor** | DECIMAL(12,2) | valor total do lançamento |
| **valor_pago** | DECIMAL(12,2) | pago acumulado (**legado: linhas antigas têm `valor_pago=0` mesmo pagas**) |
| tipo | TEXT | 'entrada' ou 'saida' |
| categoria | TEXT | livre ('geral','aluguel',…,'Laboratório','vendas') |
| pago | BOOLEAN | quitado? |
| data_vencimento | DATE | base de vencimento |
| data_pagamento | DATE | quando efetivamente pagou |
| forma_pagamento | TEXT | 'pix','dinheiro',… |
| cnpj, dados_extras (JSONB: url_nota, chave_acesso) | — | `Financeiro.jsx:359,380-381` |
| organizacao_id | UUID FK | tenant |

> **Monetário:** banco em DECIMAL(12,2); front converte para `Number` (float64) — ver suspeita 6.4.

**`vendas`** — `src/pages/Pdv.jsx:244-248`, `src/pages/Catalogo.jsx:99-118`
`total` DECIMAL(12,2), `status` TEXT ('concluida' | 'pendente' | 'cancelada' | **'pendente_aprovacao'** para pedidos online), `origem` ('pdv'|'online'), `cliente`/`cliente_nome`, `forma_pagamento`, `tipo_pagamento`, `parcelas`, `data_venda`, `created_at`, `organizacao_id`, `pix_id`, entrega/observações.

**`venda_itens`** — `venda_id`, `produto_id`, `qtd`, `preco_unitario`, `subtotal`, `nome_produto`, `organizacao_id` (`Pdv.jsx:251`, `Catalogo.jsx:123-133`).

**`contratos`** — `cliente`, `razao_social`, `cnpj`, **`valor_total` DECIMAL(12,2)**, `valor_mensal`, `status` ('ativo','pendente','atrasado','cancelado','concluido','vigente'), `data_inicio`, `endereco`, `contato`, `admin_responsavel`, `financeiro_contato`, `organizacao_id` (`src/pages/Contratos.jsx:45,254-258`, `ContratosV2.jsx:18`).

**`contrato_itens`** (parcelas) — `contrato_id` FK, `descricao`, `valor` DECIMAL(12,2), **`valor_pago`** DECIMAL(12,2), `situacao` TEXT ('PAGO' | 'PENDENTE' | 'PARCIAL' | 'DEVEDOR' — atualizado em `src/pages/ContratoDetalhesV2.jsx:455-473`), `data_execucao` DATE, `data_vencimento` DATE (usada com fallback em `financeiroResumo.js:35`), `data_pagamento`, `percentual_pago`, `link_boleto`, `organizacao_id`.

**`pedidos`** (catálogo antigo/PIX) — `total`, `status` ('pendente','pago','concluido'), `pix_id`, `paid_at` — webhooks (`supabase/functions/mercadopago-webhook`).

**`integracao_lab`** — log idempotente do webhook de laboratório: `lab_atendimento_id` UNIQUE lógico, `financeiro_id` FK → despesas, `valor_total`, `paciente_nome`, `payload_json` (`supabase/functions/webhook-lab/index.ts:75-82`).

**`ordens_servico`** + `ordem_servico_itens` + `ordem_servico_historico` — `valor_total`, `desconto`, `status` ('aberta','em_andamento','concluida','cancelada','aguardando_assinatura','assinada'), assinatura (`src/services/ordemServicoService.js:52-96,124-181`).

**`financeiro_categorias`** — categorias com `meta_percentual` (tela legada `Financeiro.jsx:749-761`).

**`organizacoes`** / **`perfis`** — tenant e usuários; `modulos` TEXT[], `plano_id`, `status_assinatura`, `token_integracao` (webhook lab), `chave_pix` (`ContratoDetalhesV2.jsx:345`).

### Migrations / seeds / dados fictícios

- `supabase/migrations/001_planos_assinaturas.sql:166-178`: **INSERT real** dos 4 planos (gratuito/básico/profissional/enterprise) — dado de configuração do SaaS, não fictício.
- **Não há seeds, fixtures ou geradores de dados de exemplo** no repo. Nenhum mock de financeiro/estoque.
- A tela Admin **deleta** dados por organização em cascata manual (`src/pages/Admin.jsx:127-132`: `historico_estoque`, `vendas`, `despesas`; `src/pages/v2/AdminV2.jsx:80`).

### Soft delete / status que alteram contagem

| Tabela | Mecanismo | Quem filtra |
|---|---|---|
| `produtos` | **DELETE físico** (`produtoService.js:34-37`) — sem soft delete | — |
| `despesas` | **DELETE físico** (`financeiroService.js:46-49`) | — |
| `vendas` | status `cancelada` existe | **Filtrado**: `financeiroResumo.js:124` e `Dashboard.jsx:390`. **NÃO filtrado**: `Relatorios.jsx:53-59` |
| `vendas` | status `pendente_aprovacao` (pedido online não pago) | **NÃO filtrado em lugar nenhum** → entra no caixa (suspeita 6.3) |
| `contrato_itens` | `situacao` ('PAGO','PENDENTE','PARCIAL','DEVEDOR') + `valor_pago` | `financeiroResumo.js:37` |
| `contratos` | `status` 'cancelado' — **itens de contrato cancelado continuam sendo somados nos recebíveis** (o service não junta o status do pai) (suspeita 6.9) | |
| `despesas.pago` | regra de compat: `pago=true && valor_pago=0` → vale valor integral (`financeiroResumo.js:15`) | |

---

## 3. REGRAS DE ESTOQUE

### Como cada movimentação é registrada

| Evento | Onde registra | Efeito no saldo |
|---|---|---|
| **Entrada manual** | Tela clássica Produtos → `ModalMovimento.salvar` admin (`src/pages/Produtos.jsx:767-781`): `upsertEstoqueUnidade` (+qtd na unidade) + `historico_estoque` tipo 'entrada' (`:771-779`) + `recalcularTotalProduto` | Soma |
| **Saída manual / baixa** | Mesmo modal: não-admin só tem saída (`:725-743`); admin saída com delta −qtd + histórico | Diminui |
| **Transferência entre unidades** | RPC **`transferir_estoque`** no Postgres (`Produtos.jsx:752-759`) + `recalcularTotalProduto` (`:762`) — total da org não muda | Não muda total |
| **Venda no PDV** | `finalizarVenda` (`src/pages/Pdv.jsx:239-261`): insert `vendas` + `venda_itens`, depois decrementa `produtos.estoque` **lendo o array em memória** (`:254-257`) | Diminui (ver suspeita 6.2) |
| **Pedido online aceito** | `aceitarPedidoOnline` (`Pdv.jsx:263-278`): lê `venda_itens`, decrementa `produtos.estoque` lendo do banco, marca venda 'concluida' | Diminui |
| **Venda do Catálogo (criação)** | `Catalogo.jsx:99-134`: cria `vendas` status **'pendente_aprovacao'** + `venda_itens` — **não baixa estoque** na criação | Não muda |
| **Ajuste** | Não existe modal dedicado; ajuste = editar o produto e digitar o estoque novo (`ProdutosV2.jsx:71` via `atualizarProduto`) — **sem histórico e sem tocar `estoque_unidade`** (suspeita 6.8) | Sobrescreve |
| **Devolução** | Não há fluxo dedicado — simulável como movimentação 'entrada' manual | Soma |
| **Compra (módulo Compras)** | **Não implementado** — `src/pages/Compras.jsx:1-3` é placeholder vazio | — |
| **Importação CSV** | `estoqueService.js:145-170` faz insert de produtos com estoque inicial | Define |

### Onde o saldo é calculado

- **Saldo = campo gravado** `produtos.estoque` (não é calculado na hora das movimentações).
- Fonte de verdade por unidade: `estoque_unidade.quantidade`. O total é sincronizado por `recalcularTotalProduto` (`src/services/produtoService.js:66-82`): soma as quantidades das unidades e faz `UPDATE produtos SET estoque = total`.
- Quem atualiza: `Produtos.jsx` (movimentações), `Pdv.jsx` (vendas — **direto em `produtos`, sem passar por unidades nem histórico**), `ProdutosV2`/`produtoService.atualizarProduto` (edição manual), `ImportacaoProdutos`/`estoqueService.importarProdutos`.
- **Risco:** três escritores diferentes do mesmo campo, dois deles sem registrar `historico_estoque` (PDV e edição manual) — o histórico fica incompleto e o saldo pode divergir de `estoque_unidade`.

---

## 4. DASHBOARD

Tela ativa: **`src/pages/v2/DashboardV2.jsx`** (rota `/`, `src/App.jsx:217`). Sem backend próprio — as queries são feitas no próprio componente + service compartilhado. **Sem cache** (sem React Query): `useEffect` refaz tudo a cada montagem/troca de empresa (`DashboardV2.jsx:26-95`); botão "Atualizar" dá `window.location.reload()` (`:114`).

Busca única (paralela) — `DashboardV2.jsx:35-39`:
```js
const [fin, resProdutos, resContratos] = await Promise.all([
  buscarFinanceiro(oid),                                   // vendas + despesas + contrato_itens
  supabase.from('produtos').select('*').eq('organizacao_id', oid),
  supabase.from('contratos').select('status').eq('organizacao_id', oid),
])
```
`buscarFinanceiro` (`src/services/financeiroResumo.js:122-137`):
```js
supabase.from('vendas').select('total, created_at, status').eq('organizacao_id', oid).neq('status', 'cancelada'),
supabase.from('despesas').select('*').eq('organizacao_id', oid),
supabase.from('contrato_itens').select('*, contratos(*)').eq('organizacao_id', oid),
```
Filtros: apenas `organizacao_id`; vendas excluem só `status='cancelada'` (**inclui 'pendente_aprovacao' e 'pendente'**); despesas sem filtro de pago/data; itens de contrato **sem considerar status do contrato pai**.

### Cards (KPIs) — `DashboardV2.jsx:120-125`

| # | Indicador | Componente / linha | Service | Fórmula exata | Tabelas / filtros |
|---|---|---|---|---|---|
| 1 | **Faturamento hoje** | `DashboardV2.jsx:121`, cálculo `:56-62` | `financeiroResumo.buscarFinanceiro` (vendas) | `vendas.filter(v => dataLocal(v.created_at) === hoje).reduce((a,v)=>a+Number(v.total||0),0)` + contagem de transações | `vendas` da org, `status ≠ 'cancelada'`, dia comparado **no fuso local** |
| 2 | **Dinheiro em caixa** | `DashboardV2.jsx:122`, cálculo `:44,72-73` | `calcularResumo` (`financeiroResumo.js:42-99`) | `saldo = Σ vendas.total + Σ despesas[entrada].pagoEfetivo − Σ despesas[saida].pagoEfetivo`, onde `pagoEfetivo = min(valorPago, valor)`; **parcelas de contrato NÃO entram** | `vendas` (≠cancelada) + `despesas` (todas, paga ou não — o que não foi pago não altera saldo) |
| 3 | **Vou receber (contratos)** | `DashboardV2.jsx:123`, cálculo `:77` | `calcularResumo` (`financeiroResumo.js:93,74-77`) | `aReceber = ctAReceber + aReceberManualTotal`; `ctAReceber = max(0, Σ contrato_itens.valor − Σ min(valor_pago, valor))`; `aReceberManualTotal` = restante de despesas tipo entrada não pagas | `contrato_itens` (**sem filtrar contrato cancelado**) + `despesas` entrada pendente |
| 4 | **Contas a pagar do mês** | `DashboardV2.jsx:124`, cálculo `:79-80` | `calcularResumo` (`financeiroResumo.js:70-73`) | `aPagarMes` = Σ restante de **saídas** com `data_vencimento` no mês atual; `aPagarAtrasado` = restante com vencimento `< mês atual` (delta do card) | `despesas` tipo 'saida', `pago=false` (restante > 0), mês **local** |

### Faixa de alertas — `DashboardV2.jsx:127-140`

| Indicador | Cálculo exato | Fonte |
|---|---|---|
| Produtos com estoque crítico | `if (qtd <= 0) zerados++; else if (qtd < 5) criticos++` — **limite fixo 5, ignora `estoque_minimo`** | `DashboardV2.jsx:64-70` |
| Recebimentos de contrato atrasados | `Σ restante` das parcelas com `data_vencimento < hoje` (local) e restante > 0 | `financeiroResumo.js:89` via `resumo.ctAtrasado` |
| Contratos ativos + previsto no mês | conta `status in ('ativo','vigente', true)` (`:46-50`); previsto = `resumo.ctAReceberMes` (parcelas pendentes com vencimento no mês atual, `financeiroResumo.js:88`) | `contratos` + `contrato_itens` |

### Gráficos e tabelas

| Painel | Componente/linha | Cálculo | Observações |
|---|---|---|---|
| **Fluxo de caixa · 6 meses** (barras entradas × saídas) | `DashboardV2.jsx:85,142-169` | `montarGraficoCaixa` (`financeiroResumo.js:101-120`): vendas no mês de `created_at` (local); despesas no mês de `data_pagamento` (ou vencimento se pago) com `pagoEfetivo > 0`; últimos 6 meses | Só caixa realizado (vendidos + pagos) |
| **Composição do estoque** (barras saudáveis/críticos/zerados + valor) | `DashboardV2.jsx:171-195` | `totalItens − criticos − zerados`; valor = `Σ custo × estoque` (`:64-70`) | Mesmo limite fixo 5 |
| **Recebimentos · contratos** (lista atrasados/próximos) | `DashboardV2.jsx:198-225` | `pendentes = parcelas com restante > 0`; atrasado se `data_vencimento < hoje`, senão próximo; exibe `valor − min(valorPago, valor)` (`:212,220`) | Máx. 6 + 3 itens |

### Dashboard legado (referência — fora das rotas)

`src/pages/Dashboard.jsx:389-543` tem a **fórmula antiga e divergente**: saldo = vendas + despesas pagas + **parcelas de contrato com `situacao='PAGO' || valor_pago>0`** (`:470-473`, contava `valor_pago || valor` — linha 471), datas em **UTC** (`:375-376` `hoje.toISOString()`), fluxo misturando vendas+contratos+entradas (`:489-504`). Esta é a origem das divergências históricas (ver `docs/RESUMO_PROJETO_FINANCEIRO.md` §6).

---

## 5. FINANCEIRO

Tela ativa: **`src/pages/v2/FinanceiroV2.jsx`** (rota `/financeiro`, `src/App.jsx:228`). Todo o cálculo vem do service compartilhado **`src/services/financeiroResumo.js`** (mesma fonte do Dashboard — decisão registrada em `docs/RESUMO_PROJETO_FINANCEIRO.md` §6, decisão 4).

Carregamento — `FinanceiroV2.jsx:35-47` chama `buscarFinanceiro(oid)` (queries idênticas às do Dashboard, §4). Resumo — `FinanceiroV2.jsx:49`:
```js
const resumo = useMemo(() => calcularResumo({ vendas, movs, parcelas }), [vendas, movs, parcelas])
```

### Indicadores e fórmulas exatas

**`calcularResumo` (`financeiroResumo.js:42-99`)** — passo a passo:

```js
// 1. VENDAS PDV (financeiroResumo.js:49-58) — caixa à vista
vendasTotal += Number(v.total || 0); saldo += t
if (mêsLocal(v.created_at) === mesAtual) movimentoMes += t

// 2. DESPESAS/LANÇAMENTOS MANUAIS (financeiroResumo.js:60-78)
pagoEfetivo = Math.min(l.valorPago, l.valor)            // teto: nunca paga mais que o valor
restante    = Math.max(0, l.valor - pagoEfetivo)
saldo       += ehEntrada ? +pagoEfetivo : -pagoEfetivo  // só o que foi pago muda caixa
entradasPagas / saidasPagas += pagoEfetivo
movimentoMes += pagoEfetivo se mesPago(data_pagamento || vencimento se pago) === mesAtual
aPagarMes     += restante (saída, venc. mês atual)
aPagarAtrasado+= restante (saída, venc. < mês atual)
aReceberManualTotal/Mes += restante (entrada)

// 3. CONTRATOS — RECEBÍVEIS (financeiroResumo.js:80-93)
ctTotal += p.valor; ctRecebido += min(valorPago, valor)
ctPendentes++, ctAReceberMes += restante (venc. mês atual), ctAtrasado += restante (venc. < hoje)
ctAReceber = Math.max(0, ctTotal - ctRecebido)
```

Mapeamentos de entrada:
- `mapearDespesa` (`financeiroResumo.js:12-24`): normaliza `valor_pago` com **compat legado** `pago===true && valor_pago===0 → valor` (linha 15).
- `mapearParcela` (`financeiroResumo.js:26-40`): join `contrato_itens.*, contratos(*)`; `pago = situacao==='PAGO' || valorPago>=valor`; vencimento = `data_vencimento || data_execucao`.

| Indicador na tela | KPI (linha FinanceiroV2) | Fórmula |
|---|---|---|
| **Dinheiro em caixa (hoje)** | `FinanceiroV2.jsx` card 1 (render ~linhas 200-208) | `resumo.saldo` = vendas PDV + entradas manuais pagas − saídas manuais pagas. Deltas exibem `entradasPagas + vendasTotal` e `saidasPagas` |
| **Vou receber (contratos)** | card 2 | `resumo.ctAReceber` (+ delta "previsto no mês" = `ctAReceberMes`) |
| **Contas a pagar do mês** | card 3 | `resumo.aPagarMes` |
| **Contas atrasadas** | card 4 | `resumo.aPagarAtrasado` (vencimentos de meses passados não pagos) |
| **Painel Contratos · recebíveis** | 5 boxes (~linhas 210-240) | `ctTotal`, `ctRecebido`, `ctAReceber`, `ctAReceberMes`, `ctAtrasado`, `ctPendentes` |
| **Gráfico Entradas × Saídas 6 meses** | `FinanceiroV2.jsx:50-57` + render | `montarGraficoCaixa` (idêntico ao Dashboard) |
| **Despesas por categoria (mês atual)** | `FinanceiroV2.jsx:58-76` | agrupa saídas pagas do mês por `categoria` com % do total (considera mês de `data_pagamento` ou vencimento) |
| **Lista de movimentação** | `FinanceiroV2.jsx:77-94` | só lançamentos manuais (`despesas`); filtros tipo/pago/mês (default mês atual local) |

### Como vendas/compras geram lançamentos financeiros (e riscos de duplicação)

| Origem | Gera lançamento financeiro? | Onde |
|---|---|---|
| **Venda PDV** | **Não** cria linha em `despesas`. Entra no saldo/aritmética do caixa via service (§4/#2) | `Pdv.jsx:244-257` (só `vendas`+`venda_itens`) |
| **Venda Catálogo** | Não. Só `vendas` status 'pendente_aprovacao' | `Catalogo.jsx:99-134` |
| **Laboratório (webhook)** | **Sim** — cria `despesas` tipo 'entrada', `categoria='Laboratório'`, `pago=true`, idempotente por `integracao_lab.lab_atendimento_id` | `supabase/functions/webhook-lab/index.ts:38-67` |
| **Recebimento de contrato** | **Não automaticamente.** Fica só em `contrato_itens`. O botão **"⇩ Lançar recebimentos já recebidos no caixa"** cria 1 entrada em `despesas` por parcela já recebida, com dedup por descrição | `FinanceiroV2.jsx:158-198` |
| **Compra / OS** | Não geram lançamento (Compras não existe; OS tem `valor_total` próprio, apenas contabilizada em `getKPIs.totalFaturado` status 'concluida' — `ordemServicoService.js:194-196`) | |

**Riscos de duplicação identificados:**
1. **Recebimento importado + lançamento manual**: se um recebimento já foi lançado como entrada manual e depois o botão de importação roda, **não há dedup contra esse lançamento manual** — só contra descrições `Recebimento contrato — …` (`FinanceiroV2.jsx:166-172`) → entrada conta 2× no caixa.
2. **Dedup fraca do importador**: dedupe pela string `descRecebimento(p)` que inclui só os **8 primeiros caracteres** do id da parcela (`FinanceiroV2.jsx:158`) — colisão teoricamente possível.
3. **JOIN sem multiplicação**: o único join usado é N:1 (`contrato_itens → contratos`, `financeiroResumo.js:126`) — não multiplica linhas. Não há soma simultânea de "itens + total".
4. **Dupla contagem entre telas**: resolvida — Dashboard e Financeiro usam o mesmo service (antes, `Dashboard.jsx:470-473` somava parcelas pagas no saldo e o Financeiro não; ver §4 legado).
5. **Regra de compat** (`pago && valor_pago==0 → valor integral`, `financeiroResumo.js:15`): corrige linhas legadas, mas se um dia `valor_pago` real for 0 com `pago=true` de verdade, vira falso positivo.

---

## 6. SUSPEITAS DE INCONSISTÊNCIA

> Ordenadas por impacto. Cada item cita arquivo e linha.

**6.1 — BLOQUEANTE · Vendas online não pagas entram no caixa.** `buscarFinanceiro` só exclui `status='cancelada'` (`src/services/financeiroResumo.js:124`), mas o Catálogo cria vendas `status='pendente_aprovacao'` antes do pagamento (`src/pages/Catalogo.jsx:110`) e PDV aceita depois (`Pdv.jsx:273`). Enquanto pendente, o valor **soma no "Dinheiro em caixa", no Faturamento hoje e no Fluxo** de ambas as telas.

**6.2 — BLOQUEANTE · Baixa de estoque do PDV não é atômica nem registrada.** `Pdv.jsx:254-257` decrementa `produtos.estoque` usando o **array em memória** (`prod` do estado, não lido do banco) e **não grava `historico_estoque`**. Duas vendas concorrentes podem perder decremento (read-then-write) e o histórico fica sem as saídas do PDV.

**6.3 — IMPORTANTE · Limite de estoque crítico inconsistente.** Dashboard v2 usa fixo `< 5` (`DashboardV2.jsx:69` e `:88`), o service de estoque usa `estoque_minimo || 5` (`src/services/estoqueService.js:92,228`) e o PDV usa `< 5` (`Pdv.jsx:201`). O mesmo produto pode aparecer crítico numa tela e normal na outra.

**6.4 — IMPORTANTE · Dinheiro em float (Number) em todo o front.** Todos os somatórios usam `Number(...)` com aritmética float (`financeiroResumo.js:13-15,50,61,82`; `DashboardV2.jsx:62,67`). O banco é DECIMAL(12,2), mas agregações no cliente podem gerar centavos quebrados (0.1+0.2). Não há biblioteca de centavos.

**6.5 — IMPORTANTE · Fuso horário (UTC) nas telas legadas e módulos vivos.** Comparação de "hoje/mês" via `toISOString()`: `src/pages/Dashboard.jsx:375-376,492,506` (legado), **`src/pages/v2/ContratosV2.jsx:57`** (ativa! atraso por `data_execucao` em UTC), `src/pages/Relatorios.jsx:16-17`, `src/pages/Pdv.jsx:193`, `src/pages/CrmTarefas.jsx:61`. Entre 21h–23h59 (UTC−3) o dia/mês vira o seguinte. As telas v2 de Dashboard/Financeiro já usam fuso local (`financeiroResumo.js:3-10`) — **ContratosV2 não**.

**6.6 — IMPORTANTE · `estoque` editável manualmente sem histórico nem sincronização com unidades.** `ProdutosV2.jsx:71` grava `estoque` digitado direto (`produtoService.atualizarProduto`, `produtoService.js:23-32`), sem `historico_estoque` e sem atualizar `estoque_unidade` → `produtos.estoque` pode divergir de `Σ estoque_unidade.quantidade`.

**6.7 — IMPORTANTE · Relatório de lucro mistura regimes e inclui canceladas.** `Relatorios.jsx:27-29`: `lucroLiquido = Σ vendas.total − Σ despesas.valor` — despesas **não pagas** contam como saída (sem filtro `pago`, query `:64-70`), vendas **não excluem `cancelada`** nem 'pendente_aprovacao' (`:53-59`), e receita não inclui contratos. Diverge do Dashboard/Financeiro para o mesmo conceito de "lucro".

**6.8 — IMPORTANTE · Itens de contrato cancelado continuam como recebível.** `mapearParcela`/`calcularResumo` somam **todas** as parcelas da org (`financeiroResumo.js:126,80-91`) sem join do `status` do contrato pai ('cancelado' em `Contratos.jsx:285`). Igualmente, `DashboardV2.jsx:52-54` lista atrasados de contrato cancelado.

**6.9 — MODERADO · Fallbacks `|| 0` mascaram erros de dado.** `Number(d.valor || 0)` (`financeiroResumo.js:13,27`), `Number(p.custo || 0)` (`DashboardV2.jsx:67`), `Number(v.total || 0)` (`financeiroResumo.js:50`). Se uma coluna vier nula/inexistente, o valor simplesmente desaparece da conta sem alerta.

**6.10 — MODERADO · `Math.max(0, …)` esconde sobrepagamento.** `ctAReceber = max(0, ctTotal − ctRecebido)` (`financeiroResumo.js:93`) e `restante = max(0, …)` (`:62,83`): se `valor_pago > valor` (dados inconsistentes), o excesso some dos "a receber" mas **entrou integralmente no caixa** (`ctRecebido += min(valorPago, valor)` na linha 85, embora `saldo` das despesas use o mesmo teto `:61`). Saldos podem não fechar com a realidade.

**6.11 — MODERADO · Componente financeiro legado morto com coluna inexistente.** `src/components/DashboardFinanceiro.jsx:48-52` consulta `despesas.data` (coluna real é `data_vencimento`) e soma **sem filtrar `pago`** (`:59-66`). Hoje não é importado em lugar nenhum, mas é uma bomba se alguém reusar.

**6.12 — MENOR · Dedup do importador de recebimentos por prefixo de 8 chars.** `FinanceiroV2.jsx:158` (`String(p.id).substring(0, 8)`) — colisão improvável, porém possível; dedupe também não cobre lançamentos manuais de recebimento (ver §5).

**6.13 — MENOR · Sem cache/estado servidor.** Nenhuma tela usa React Query/SWR: cada navegação refaz 3+ queries (`DashboardV2.jsx:26-95`, `FinanceiroV2.jsx:35-47`), e o "Atualizar" do Dashboard é `window.location.reload()` (`:114`). Tela legada Financeiro tinha Realtime (`Financeiro.jsx:320-322`); a v2 não.

**6.14 — MENOR · Divergência entre `contratos.valor_total` e Σ dos itens.** A lista de contratos exibe o campo `valor_total` (`ContratosV2.jsx:81`), mas os agregados de recebíveis vêm de `contrato_itens` (`ContratosV2.jsx:47-60`, `financeiroResumo.js:84`) — se divergirem, a tela mostra um "total" e outro "a receber" que não somam.

**6.15 — MENOR · localStorage só para tema/espionagem admin** (`ThemeContext.jsx:7`, `EmpresaContext.jsx:62`, `utils/authHelper.js:12,24`) — não afeta números; sessão fica no Supabase Auth.

**6.16 — INFO · Diferença dashboard × financeiro hoje.** Após a unificação no service, `saldo`, `aReceber`, `aPagar`, `fluxo` usam exatamente as mesmas funções (`DashboardV2.jsx:44,77-85` vs `FinanceiroV2.jsx:49-57`) — sem divergência estrutural. Divergências restantes são de **cobertura**: Dashboard mostra `ctAReceber + aReceberManualTotal` (`DashboardV2.jsx:77`) enquanto o card do Financeiro mostra só contratos; e o estoque crítico (6.3).

---

## 7. COMO VALIDAR

Rode no **SQL Editor do Supabase** (Postgres). Substitua `:org` pelo `organizacao_id` da empresa. Comparações de data usam o fuso do servidor — as telas v2 comparam no fuso do navegador; se o banco estiver em UTC, ajuste com `AT TIME ZONE 'America/Sao_Paulo'`.

### 7.1 Dinheiro em caixa (card "Dinheiro em caixa")

```sql
-- Vendas PDV (o service exclui só 'cancelada' — inclui pendentes de propósito, ver 6.1)
SELECT COALESCE(SUM(total),0) AS vendas_total
FROM vendas WHERE organizacao_id = :org AND status <> 'cancelada';

-- Entradas e saídas manuais pagas (com a regra de compat do service)
SELECT
  COALESCE(SUM(CASE WHEN tipo='entrada' THEN LEAST(CASE WHEN pago AND COALESCE(valor_pago,0)=0 THEN valor ELSE valor_pago END, valor) END),0) AS entradas_pagas,
  COALESCE(SUM(CASE WHEN tipo='saida'   THEN LEAST(CASE WHEN pago AND COALESCE(valor_pago,0)=0 THEN valor ELSE valor_pago END, valor) END),0) AS saidas_pagas
FROM despesas WHERE organizacao_id = :org;

-- SALDO ESPERADO = vendas_total + entradas_pagas - saidas_pagas
```

### 7.2 Contas a pagar (mês atual e atrasadas)

```sql
SELECT
  COALESCE(SUM(CASE WHEN to_char(data_vencimento,'YYYY-MM') = to_char(now(),'YYYY-MM')
               THEN GREATEST(valor - LEAST(CASE WHEN pago AND COALESCE(valor_pago,0)=0 THEN valor ELSE valor_pago END, valor),0) END),0) AS a_pagar_mes,
  COALESCE(SUM(CASE WHEN data_vencimento < date_trunc('month',now())
               THEN GREATEST(valor - LEAST(CASE WHEN pago AND COALESCE(valor_pago,0)=0 THEN valor ELSE valor_pago END, valor),0) END),0) AS a_pagar_atrasado
FROM despesas
WHERE organizacao_id = :org AND tipo = 'saida';
```

### 7.3 Contratos · recebíveis (painel do Financeiro)

```sql
SELECT
  SUM(i.valor) AS total,
  SUM(LEAST(COALESCE(i.valor_pago,0), i.valor)) AS recebido,
  SUM(GREATEST(i.valor - LEAST(COALESCE(i.valor_pago,0), i.valor),0)) AS a_receber,
  SUM(CASE WHEN to_char(COALESCE(i.data_vencimento, i.data_execucao),'YYYY-MM') = to_char(now(),'YYYY-MM')
        AND i.valor > COALESCE(i.valor_pago,0)
        THEN i.valor - LEAST(COALESCE(i.valor_pago,0), i.valor) END) AS previsto_mes,
  SUM(CASE WHEN COALESCE(i.data_vencimento, i.data_execucao) < CURRENT_DATE
        AND i.valor > COALESCE(i.valor_pago,0)
        THEN i.valor - LEAST(COALESCE(i.valor_pago,0), i.valor) END) AS em_atraso,
  COUNT(*) FILTER (WHERE i.valor > COALESCE(i.valor_pago,0)) AS parcelas_pendentes
FROM contrato_itens i
WHERE i.organizacao_id = :org;
-- NOTA: o service NÃO filtra por status do contrato (suspeita 6.8).
-- Para o valor "correto", adicione: AND EXISTS (SELECT 1 FROM contratos c
--   WHERE c.id = i.contrato_id AND c.status NOT IN ('cancelado'));
```

### 7.4 Faturamento hoje (com fuso correto)

```sql
SELECT COALESCE(SUM(total),0) AS faturamento_hoje, COUNT(*) AS transacoes
FROM vendas
WHERE organizacao_id = :org
  AND status <> 'cancelada'
  AND (created_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date;
```

### 7.5 Auditorias rápidas (achar os problemas do item 6)

```sql
-- 6.1 Vendas pendentes somando no caixa:
SELECT status, COUNT(*), SUM(total) FROM vendas
WHERE organizacao_id = :org AND status <> 'cancelada' GROUP BY status;

-- 6.4/6.10 Pagamentos acima do valor ou pago=true sem valor_pago:
SELECT id, descricao, valor, valor_pago, pago FROM despesas
WHERE organizacao_id = :org AND (valor_pago > valor OR (pago AND COALESCE(valor_pago,0)=0));

SELECT i.id, i.valor, i.valor_pago FROM contrato_itens i
WHERE i.organizacao_id = :org AND i.valor_pago > i.valor;

-- 6.12 Recebimentos importados (verificar duplicidade):
SELECT descricao, COUNT(*) FROM despesas
WHERE organizacao_id = :org AND descricao LIKE 'Recebimento contrato —%'
GROUP BY descricao HAVING COUNT(*) > 1;

-- 6.6 Estoque gravado x soma das unidades:
SELECT p.id, p.nome, p.estoque AS estoque_gravado,
       COALESCE(SUM(eu.quantidade),0) AS soma_unidades
FROM produtos p LEFT JOIN estoque_unidade eu
  ON eu.produto_id = p.id AND eu.organizacao_id = p.organizacao_id
WHERE p.organizacao_id = :org
GROUP BY p.id, p.nome, p.estoque
HAVING p.estoque <> COALESCE(SUM(eu.quantidade),0);

-- 6.14 Valor_total do contrato x soma das parcelas:
SELECT c.id, c.valor_total, COALESCE(SUM(i.valor),0) AS soma_itens
FROM contratos c LEFT JOIN contrato_itens i ON i.contrato_id = c.id
WHERE c.organizacao_id = :org
GROUP BY c.id, c.valor_total
HAVING c.valor_total <> COALESCE(SUM(i.valor),0);
```

### 7.6 Comando front-end (sem SQL)

No console do navegador, logado no sistema, é possível conferir os mesmos números com:
```js
const { buscarFinanceiro, calcularResumo } = await import('/src/services/financeiroResumo.js')
const { empresa } = JSON.parse(localStorage.getItem('sb-<ref>-auth-token') ?? '{}') // ou pegue o oid no AuthContext
const fin = await buscarFinanceiro(oid); console.table(calcularResumo(fin))
```

---

## OS 10 ARQUIVOS MAIS IMPORTANTES PARA ENTENDER DASHBOARD E FINANCEIRO

| # | Arquivo | Papel |
|---|---|---|
| 1 | `src/services/financeiroResumo.js` | **Fonte única** de todos os cálculos de saldo/recebíveis/fluxo (`calcularResumo`, `montarGraficoCaixa`, `buscarFinanceiro`, `mapearDespesa`, `mapearParcela`) |
| 2 | `src/pages/v2/DashboardV2.jsx` | Tela do Dashboard: como cada KPI/painel consome o service |
| 3 | `src/pages/v2/FinanceiroV2.jsx` | Tela do Financeiro: KPIs, painel de recebíveis, gráficos, `importarRecebimentos` (linha 160) |
| 4 | `docs/BANCO_DE_DADOS.md` | Schema real das tabelas de negócio (colunas, tipos, relações) |
| 5 | `src/pages/Pdv.jsx` | Como a venda é criada e como o estoque é baixado (`finalizarVenda` 239, `aceitarPedidoOnline` 263) |
| 6 | `src/pages/Catalogo.jsx` | Venda online `pendente_aprovacao` (linha 99-134) — origem de vendas não pagas no caixa |
| 7 | `src/pages/Financeiro.jsx` | Tela legada: lista unificada original (345-410) e regra de pagamento parcial (790-793) — origem da regra de compat |
| 8 | `src/pages/Dashboard.jsx` | Dashboard legado com a fórmula antiga divergente (389-543) — referência de por que os números eram diferentes |
| 9 | `src/services/produtoService.js` + `src/services/estoqueService.js` | Estoque: `upsertEstoqueUnidade` (39), `recalcularTotalProduto` (66), `calcularEstatisticas` (76) |
| 10 | `supabase/functions/webhook-lab/index.ts` | Única integração que cria lançamento financeiro automaticamente (55-67), com idempotência (38-48) |

*Menção honrosa:* `docs/RESUMO_PROJETO_FINANCEIRO.md` (decisões de cálculo registradas) e `src/pages/v2/ContratosV2.jsx` (agregados por contrato, com o bug de fuso na linha 57).
