# PROGRESSO — Financeiro Profissional (Fases 1-3)

## Status geral
- [x] FASE 1 — Migrations (003, 004, 005 + money.js)
- [x] FASE 2 — Serviços e automações (código pronto)
- [x] Migrations 003–006 APLICADAS no Supabase de produção (16/11/2026) + backfill validado com 005 (reconciliação fecha a zero)
- [x] FASE 3 — Telas: FinanceiroV2/DashboardV2 consomem `financeiroResumo`; Relatórios/Contratos revisados; triggers TEMP removidos na 007; 008 (case-insensitive de contratos) aplicada
- [x] Deploy na Vercel produção: https://l-sistema.vercel.app (16/11/2026)

## Deploy do banco de produção (16/11/2026)
- `npx supabase db push --remote --yes` (token via $env:SUPABASE_ACCESS_TOKEN) — 003/004/005/006 aplicadas
- **Correções na 004 durante o push** (003/005/006 passaram sem mudança):
  - `financeiro_categorias` pré-existia com schema diferente (slug NOT NULL + índice UNIQUE (organizacao_id, slug), sem unique org+nome) → INSERT de categorias usa ON CONFLICT (organizacao_id, slug)
  - `financeiro_achar_categoria` redefinida na 004: VOLATILE (STABLE + INSERT = erro 0A000 em runtime), resolve categoria por slug primeiro (reaproveita as do app), depois por nome, com fallback em unique_violation, e grava slug no formato do app
  - filtros `organizacao_id IS NOT NULL` em todos os backfills (1 despesa legada sem organização)
  - contrato_itens: não tem `data_vencimento` → vencimento/competência por `data_execucao`; baixa por `data_recebimento`
  - vendas.data_venda é timestamptz → datas convertidas no fuso America/Fortaleza antes do +30 dias das parcelas
- **005 corrigida no repositório** (aplicada manualmente por queries): coluna `contratos.valor` (não `valor_total`); decomposição do saldo refeita (d4 absorvidas era dupla contagem do d3; componente `pre_venda` adicionado)

### Resultado da conferência (dados reais)
- 328 títulos, 287 baixas; quitado sem baixa = 0; quitado com Σ baixas ≠ valor = 0
- saldo antigo 32.205,35 → saldo novo 36.137,35 (Δ +3.932,00):
  - +4.069,00 contratos (baixas novas 48.369,00 − recebimentos antigos 44.300,00)
  - −137,00 duas vendas `pre_venda` que o saldo antigo somava (agora fora do caixa)
  - residual 0,00 ✓
- 34 despesas 'Recebimento contrato%' absorvidas nos contratos (esperado); 0 pendentes >30d; 0 parcelas cartão vencidas; 115 títulos 'Não classificado' (legado, classificável pelo app)

## Fase 1 — concluída
### Arquivos criados
- `src/utils/money.js` — toCents/fromCents/sumCents/centsToBRL (aritmética em centavos, erros em null/NaN/vazio)
- `src/utils/data.js` — diaFortaleza/mesFortaleza (America/Fortaleza via Intl, sem toISOString)
- `supabase/migrations/003_financeiro_core.sql` — contas_financeiras, titulos, titulo_baixas, recorrencias, taxas_pagamento, transferencias_contas, financeiro_log, financeiro_fechamentos, _backfill_ignorados; trigger financeiro_recalcular_titulo (trava FOR UPDATE, status derivado, rejeita baixa > saldo e baixa nova em cancelado); baixas imutáveis (bloqueia UPDATE de valor/data/conta e DELETE); RPCs security definer com set search_path (registrar_baixa, estornar_baixa, cancelar_titulo, criar_transferencia, gerar_titulos_recorrencia idempotente); fechamento bloqueia baixa/edição exceto flag `app.skip_fechamento`; RLS por organizacao_id (org derivado do perfil), escrita com permissão 'financeiro' (financeiro_tem_permissao), SEM policy DELETE em titulos/baixas; financeiro_log por trigger; triggers TEMP de sync (despesas, contrato_itens, vendas → títulos/baixas) marcadas -- TEMP p/ remover na Fase 3
- `supabase/migrations/004_financeiro_backfill.sql` — idempotente, transação única, bloco de simulação comentado; contas Caixa/Banco-Pix; categorias + mapa texto→grupo_dre; despesas→títulos (laboratorio via integracao_lab; TODA despesa paga gera baixa com compat pago&&valor_pago=0→valor; data estimada marcada em observacao); 'Recebimento contrato —%' não vira título (→_backfill_ignorados); contrato_itens→títulos (competência=data_execucao||venc; parcela n/total; cancelado/concluido sem pagamento→cancelado; baixa sempre valor_pago>0, LEAST(valor_pago,valor)); vendas: à vista→quitado+baixa, cartão parcelado→N títulos id:p{n} abertos, cancelada→cancelado, pendentes→nada; origem_baixa_id='backfill:<id>'; recálculo final
- `supabase/migrations/005_financeiro_conferencia.sql` — antes×depois por mês/origem; auditorias (DEVEDOR pago, ignorados, pendentes>30d, sobrepagamento, data estimada, parcelas vencidas, parcelado não-cartão, não classificado, contrato valor_total×Σitens, quitado sem baixa, quitado com Σ≠valor); saldo novo×antigo com decomposição (pendentes, parcelado sem baixa, recebimentos de contrato, despesas absorvidas, residual)

### Decisões tomadas
- origem_id das baixas do sync usa acumulado de valor_pago (`origem:<id>:<valor_pago>`) para idempotência
- parcelado: vencimento = data venda + (n-1)×30 dias; última parcela absorve arredondamento
- 'Não classificado' categoria com grupo_dre NULL; unaccent precisa do ext instalado (003 faz CREATE EXTENSION)

### Pendências
- ✅ RESOLVIDO: extensão `unaccent` instalada no schema public (003 rodou sem erros); simulação substituída por push direto + conferência com 005

## Fase 2 — concluída (código)
### Arquivos criados/alterados
- `src/services/financeiroCalculos.js` — funções PURAS em centavos: mapearTitulo/mapearBaixa (banco→centavos, categoria/grupo_dre), indexarBaixas (ignora estornadas, soma pago/taxa), calcularResumoTitulos (saldo por conta a partir de baixas + saldo inicial; a receber/pagar mês/atrasado; previsto×realizado), calcularAging, montarFluxoCaixa (por data de baixa), saldoPorContaMes, calcularDre (competência por grupo_dre; taxa de cartão = despesa financeira), calcularCmvPorMes (custo×qtd de vendas concluídas), calcularProjecao (títulos em aberto + recorrências)
- `src/services/financeiroResumo.js` — FONTE ÚNICA: carregarFinanceiro (titulos+baixas+contas+categorias+vendas pendentes+venda_itens+recorrencias) e resumoCompleto (resumo+aging+fluxo+projeção+DRE). Consumido por FinanceiroV2.jsx e DashboardV2.jsx
- `__tests__/services/financeiroCalculos.test.js` — 19 testes vitest, TODOS passando
- `src/pages/Pdv.jsx` — finalizarVenda usa RPC `finalizar_venda_pdv` (venda+itens+estoque atômicos)
- `supabase/migrations/006_financeiro_etapa2.sql` — automação de origens:
  1. `sync_despesas_para_titulo` v2 substitui o trigger TEMP `trg_despesas_sync` da 003 (trigger recriado apontando p/ v2) + resolve categoria_id pelo texto (DRE)
  2. contrato cancelado → títulos 'contrato' → 'cancelado' (baixas preservadas)
  3. taxa de pagamento: venda concluída + `taxas_pagamento` → despesa 'Taxa de pagamento — venda <id>' (categoria 'Taxas de cartão'); venda cancelada/delete → remove a taxa
  4. RPC `finalizar_venda_pdv` — venda + itens + baixa de estoque atômicas (títulos via triggers de sync)
  5. pedido online: trigger em `pedidos` → título origem 'pedido_online'; status 'pago'/'concluido' → baixa (conta por `new.pagamento`); DELETE → cancela título; CHECK de `titulos.origem` expandido

### Bugs corrigidos nesta sessão
- `indexarBaixas` somava valores JÁ em centavos com `sumCents` (dupla conversão ×100) → inflava pago/taxa/saldos
- Testes com expectativas erradas (150→15000; 106000→142000) ajustados à aritmética correta
- 006: flag errado `app.bypass_fechamento`/`app.financeiro_system` → `app.skip_fechamento` (nome real da 003)
- 006: função inexistente `fn_conta_por_forma` → `financeiro_conta_por_forma`; `recalcular_titulo(t_id)` → `financeiro_recalcular_titulo(org, t_id)`; `motivo_estorno` → `estorno_motivo`; `fn_tz()` → literal 'America/Fortaleza'
- 006: trigger de despesas não era re-atrelado à função v2 (duplicaria baixas com o trigger TEMP da 003) → drop/create
- 006: busca de baixa existente por prefixo 'despesa:<id>' não casava com 'backfill:despesa:<id>' (004) nem 'manual:<id>:<seq>' (003) → agora pega qualquer baixa não estornada do título (título manual/lab é 1:1 com a despesa)
- 006: trigger de taxa acessava `new.id` em DELETE (record NEW não atribuído → erro runtime) → branch DELETE reestruturada
- lint limpo nos arquivos novos (financeiroCalculos/financeiroResumo/money/data); erros restantes do `npm run lint` são pré-existentes em telas antigas

### Próxima ação
- ✅ CONCLUÍDO (ver seções Fase 3 e Etapa 3b abaixo). Restam apenas melhorias opcionais: telas de detalhe do título/baixa e reclassificação dos 115 títulos 'Não classificado' (legado) pelo próprio app.

## Fase 3 — concluída (16/11/2026)
- `supabase/migrations/007_financeiro_etapa3.sql` — APLICADA:
  - trigger v2 `sync_contrato_item_para_titulo` (colunas reais `data_execucao`/`data_recebimento`; corrige o trigger TEMP da 003 que usava colunas inexistentes → INSERT/UPDATE de contrato_itens quebrado em produção)
  - trigger v2 `sync_vendas_para_titulo` (fuso Fortaleza; sem taxa; `app.skip_fechamento`)
  - taxa zerada em `titulos.taxa`/`titulo_baixas.taxa` (fonte única do custo = despesa 'Taxas de cartão' da 006 §3; exigiu `ALTER TABLE titulo_baixas DISABLE TRIGGER trg_baixa_upd` só na transação)
  - funções TEMP `trg_contrato_itens_sync()`/`trg_vendas_sync()` removidas
  - verificado: triggers ativos apontando p/ v2; 0 títulos/baixas com taxa ≠ 0
- Telas Relatórios/Contratos revisadas:
  - `src/pages/Relatorios.jsx` — vendas: apenas `status='concluida'`; janela por `data_venda` (timestamptz) filtrada pelo DIA de America/Fortaleza (±1 dia frouxo no servidor, filtro exato client-side); exibição de datas sem deslocamento de fuso (`dataBR` p/ DATE, `diaFortaleza` p/ timestamptz)
  - `src/pages/RelatorioContratos.jsx` — CORRIGIDO (estava quebrado em produção): join inexistente com `clientes` removido (contratos.cliente é TEXT, sem FK); campos `valor_mensal`/`status_financeiro`/`descricao` inexistentes → `valor`/`titulo`/`razao_social||cliente`; status UPPERCASE ('ATIVO'/'CANCELADO') normalizado; card 'Inadimplência' (sem fonte de dados) → 'Contratos Cancelados'
- Build OK + `vercel --prod --yes` → https://l-sistema.vercel.app

## Etapa 3b — 008 (16/11/2026)
- **Descoberta**: `contratos.status` é gravado UPPERCASE ('ATIVO'/'CANCELADO') no banco → os triggers da 006 §2 e 007 §1 comparavam `'cancelado'` minúsculo e NUNCA disparariam
- `supabase/migrations/008_financeiro_etapa3b.sql` — APLICADA:
  - `sync_contrato_cancelado` e `sync_contrato_item_para_titulo` redefinidas com `lower(new.status)` (v2b)
  - sanitização defensiva: títulos abertos de contratos cancelados (baixas preservadas) — hoje 0 casos, residual zero
- Impacto atual: contrato CANCELADO tem 0 títulos abertos (nenhum dado errado); correção é preventiva para futuras edições
- Deploy Vercel refeito com as telas corrigidas (lint: 0 erros; testes 19/19 passando)

## Marca M Louzeiro e personagem da Lia (13/12/2026)
- Nova marca (M geométrico ciano/laranja/azul) e novo personagem da assistente (consultor com polo, crachá, tablet e mão acenando).
- Fontes únicas de arte:
  - `src/components/marca/marcaMlouzeiroSvg.js` — `MARCA_MLOUZEIRO_CONTEUDO` / `MARCA_MLOUZEIRO_SVG`
  - `src/components/assistente/mascoteLiaSvg.js` — `MASCOTE_LIA_SVG`
- Consumidores: `MarcaDesenvolvedor.jsx`, `AssistenteLia.jsx`, widget portátil (`integracao/lia/lia.js`), favicon `public/marca-mlouzeiro.svg` e `integracao/lia/logo-mlouzeiro.svg`.
- `npm run lia:exportar` agora injeta mascote/marca no widget via marcadores (`// <lia-mascote>`, `// <lia-marca>`) e regenera os SVGs estáticos e o conhecimento.
- **Lição (bug encontrado):** SVG inline duplicado (botão + mini-avatar do painel) com os **mesmos ids de gradiente** faz o Chrome resolver `url(#id)` para a primeira instância (oculta, 0×0) e não pintar o preenchimento → personagem "desmontado". Corrigido removendo `linearGradient`/`defs` e usando fills sólidos nas duas artes (sem ids). Vale para qualquer SVG inline repetido no projeto.
- Validação visual (widget em `http://localhost:8766/integracao/lia/exemplo.html`): personagem completo, mini-avatar no cabeçalho do painel e logo no rodapé; logo pública nítida.
- Testes 115/115 e build OK; ESLint limpo nos arquivos alterados (restante são erros pré-existentes em telas antigas).
- Pendente: regenerar `public/ajuda/prints/assistente-lia.png` com `npm run ajuda:prints` (exige app rodando/login).

## Produtos/cardápio e Mesas com QR — 21/12/2026
- Branch: `feat/food-service-orders-unification` (commits anteriores `21aa88e` e `2c2891b`; alterações desta rodada ainda não commitadas).
- **Produtos/cardápio (concluído):**
  - `ProdutosV2.jsx`: remove referências a `unidade`, usa `sigla`; integra `listarCategorias`/`listarMarcas` em vez de arrays fixos.
  - Upload de imagem própria e URL em `produtoImagemService.js` (bucket assumido `imagens-produtos`, ainda sem validação de RLS/upload real); busca Openverse normalizada em `normalizarImagemOpenverse`.
  - Normalização de formulário/payload em `src/utils/produtoForm.js` (`normalizarSiglaProduto`, `imagemProduto`, `produtoParaForm`, `montarPayloadProduto`).
  - Botão `+ Pizza completa` em `EditorCardapioProduto.jsx`.
  - Testes: `__tests__/utils/produtoForm.test.js` e `__tests__/services/produtoImagemService.test.js`.
- **Migration 022:** já aplicada em produção; suporta `modalidade`, `mesa_ref`, `comanda_ref` e RPCs de catálogo/PDV.
- **Mesas/QR Code (implementado, banco pendente):**
  - `supabase/migrations/023_mesas_qr.sql`: tabela `public.mesas` (token UUID único, status `livre|ocupada|reservada`, `ativa`), RLS por `app_can_access_org`, RPCs públicas `obter_mesa_publica` e `criar_pedido_catalogo_mesa`. Pedido por mesa usa `modalidade='mesa'`, `mesa_ref=<nome>`, `origem='online'`, `forma_entrega='retirada'`, `forma_pagamento='pix'` e marca a mesa como `ocupada` (sem retorno automático para `livre` ao finalizar/cancelar).
  - **NÃO APLICADA no Supabase remoto:** não há `SUPABASE_DB_PASSWORD`/conexão Postgres disponível neste ambiente. Runtime retorna `PGRST205: Could not find the table 'public.mesas' in the schema cache`. Aplicar manualmente ou disponibilizar credencial.
  - `src/services/mesaService.js`: CRUD, link público `/catalogo/{orgId}?mesa={token}`, regeneração de token e consulta pública.
  - `src/pages/v2/MesasV2.jsx`: tela administrativa com resumo, busca, criação/edição, ativação de QR, cópia/abertura do link e modal de QR.
  - `src/pages/Catalogo.jsx`: lê `?mesa=`, valida token via RPC, exibe banner/erro, bloqueia checkout quando inválido, oculta entrega/endereço e usa `criarPedidoCatalogoMesa`.
  - `src/pages/GerenciarPedidos.jsx`: exibe `Mesa: ...` e oculta “Retirada no balcão” quando há `mesa_ref`.
  - `src/App.jsx`: rota `/mesas` criada inicialmente no layout antigo; **corrigido** para `LayoutV2`/`AppShell` sob `ModuloRoute modulo="catalogo"`. O print havia saído sem estilos por causa do layout errado; `mesas.png` foi recapturado e validado visualmente.
  - `src/components/v2/AppShell.jsx`: ícone e item de menu `Mesas & QR`. O usuário QA não vê o item porque não tem permissão no módulo `catalogo`; owner/admin com acesso deve ver.
  - `__tests__/services/mesaService.test.js`: 4 testes passando.
- **Autoajuda/Lia:** novo guia `mesas-qr` e rota mapeada em `src/data/autoajudaGuias.js`; guia `pedidos-relatorios` atualizado; `scripts/ajuda/capturar-prints.mjs` captura `/mesas`; `npm run ajuda:prints` gerou `public/ajuda/prints/mesas.png` (demais prints recapturados; aviso pré-existente de `modal-corrida-uber.png` permanece); `npm run lia:exportar` atualizado (16 guias, 11 sugestões).
- **Validação final desta rodada:** `npm test` — 20 arquivos / 179 testes passando; `npm run build` — sucesso (warnings pré-existentes de bundle/supabaseClient); ESLint limpo nos arquivos novos (erros restantes em `App.jsx`/`AppShell.jsx` são pré-existentes).
- **Próximos passos:**
  1. Aplicar `supabase/migrations/023_mesas_qr.sql` no Supabase e validar `/mesas`, QR público, criação de pedido, status `ocupada` e exibição em `/pedidos`.
  2. Confirmar bucket/RLS de `imagens-produtos` para upload real de produtos.
  3. Validar QA com usuário não-admin/owner e, se desejado, definir retorno automático da mesa para `livre` ao concluir/cancelar pedido.
  4. Commitar as alterações quando aprovado (nada commitado nesta rodada).

## Liberação automática de mesas — 21/12/2026
- Commits: `6f4a453` (produtos), `c4621de` (mesas/QR), `7add330` (autoajuda + CLAUDE.md).
- `supabase/migrations/024_mesas_liberacao_automatica.sql`: trigger `trg_vendas_liberar_mesa` (AFTER UPDATE de `status`/`status_operacional` em `vendas`) chama `app_liberar_mesa_apos_pedido()` (security definer). Volta a mesa `ocupada` → `livre` quando o pedido fica `finalizado`/`entregue`/`cancelado` (ou `status` cancelada) e não resta outro pedido aberto com o mesmo `mesa_ref` na org. `reservada` não é alterada. Índice parcial `idx_vendas_org_mesa_ref`.
- Validada em Postgres real (PGlite, fora do repo) com 8 cenários: só a coluna certa dispara, isolamento entre orgs, múltiplos pedidos, reservada, cancelamento, reexecução idempotente.
- Limitação: vínculo por nome (`mesa_ref = mesas.nome`); renomear mesa com pedido aberto impede a liberação. Documentado na Autoajuda.
- 023 e 024 aplicadas no Supabase remoto em 21/12/2026 e validadas pelo QA (ocupa/libera ok).

## Equipe de agentes + segurança + melhorias de Mesas — 21/12/2026
- Equipe em `.claude/agents/ls-*.md` (analista, segurança, cliente, marketing, design, frontend, backend, versionamento). Painel ao vivo local: `node .qa-tmp/painel.mjs <dir-do-workflow>` (porta 5200; `.qa-tmp/` é gitignored).
- **Migration 025** (`025_seguranca_mesas_storage_catalogo.sql`, NÃO aplicada): bucket `imagens-produtos` com 5 MB e só jpeg/png/webp/gif, gravar/apagar só na pasta da própria org e sem listagem entre orgs; mesas com insert/delete só para admin; limite de 5 pedidos por mesa a cada 10 min; limites no carrinho; `venda_itens.opcoes` até 4 KB; catálogo público por uuid/slug (não aceita mais CNPJ) e estoque mascarado; `vendas.mesa_id`; RPC `listar_mesas_salao`; `organizacoes.slug`; pedido de mesa pode ir para Em preparo/Pronto sem pagamento (Finalizar exige pagamento) e receber pagamento não faz o status voltar.
- Front: aviso de catálogo desligado em /mesas, impressão de QR (1 ou todos), filtros do salão e recarga a cada 20 s, erros amigáveis, valores em BRL, tela "Pedido enviado!" no catálogo, aceitar e receber pagamento separados em /pedidos, Esc fecha os modais, etiqueta e filtro de mesa.
- Admin: removida a senha mestra `VITE_MASTER_PASSWORD` (ia no bundle, com padrão fraco). Apagar empresa agora pede que se digite o nome dela.
- Pendentes: aplicar a 025 ANTES do deploy (o "Aceitar pedido" de mesa depende dela); apagar os 3 arquivos `QA-probe` do bucket; apagar `VITE_MASTER_PASSWORD` da Vercel; o front ainda vai usar `listar_mesas_salao`/realtime e a rota `/c/:slug`; o QA não vê "Mesas & QR" no menu.

## Lanchonete / food service — 21/12/2026
- Permissões (`75b8915`): admin da org (dono/admin/gestor/is_admin) vê todos os módulos contratados; `ModuloRoute` passou a checar a permissão do usuário (antes, qualquer um abria telas pelo endereço). Tela nova "Sem permissão para esta tela".
- **Migration 026** (`026_food_service_modalidades.sql`, NÃO aplicada; depende da 025): `organizacoes.food_config` (validado, só admin altera), `vendas.senha_chamada` + `senhas_chamada` (diária, fuso de SP, só balcão/viagem), status por modalidade (só `pdv` finaliza na hora), conta = mesa/comanda paga no fim, `listar_contas_abertas`, `fechar_conta` (paga tudo e finaliza os prontos), realtime em `vendas`. PGlite: 38/38.
- PDV: seletor de atendimento (aparece só depois de configurado), senha grande com impressão do cupom, lançar na mesa/comanda, gaveta "Contas abertas" com Fechar conta, configuração "Lanchonete / Restaurante".
- Cozinha `/cozinha`: kanban Novos/Em preparo/Prontos, cronômetro (âmbar >10 min, vermelho >20), som, tela cheia, realtime com polling de reserva, impressão 80/58 mm (automática opcional; silenciosa exige Chrome `--kiosk-printing`). `/pedidos` mostra senha e modalidade. Lia oculta em /cozinha.
- Limitação: "Servido" na cozinha só esconde o card naquele aparelho; o pedido de conta fica `pronto` até `fechar_conta`.
- Pendentes: aplicar 025 → 026; depois o agente Cliente testa ponta a ponta (balcão com senha, mesa/comanda + fechar conta, cozinha ao vivo, impressão) e recapturar `pdv.png`/`cozinha.png` com dados.

## 2026-12-21 — Teste ponta a ponta da lanchonete, mesas ao vivo e Super Admin
- E2E real (org QA) com 025/026: balcão/viagem com senha, cozinha ao vivo, mesa sem pagamento antecipado, comanda, contas abertas com troco, segurança anon/cross-org OK. Dados QA limpos.
- 027: pedido aberto em mesa (PDV ou QR) marca a mesa Ocupada; 024 passa a liberar mesas do PDV. Validado no banco real.
- Número do pedido único (#8 primeiros do id) em PDV, cupom, cozinha e /pedidos; senha sempre com 3 dígitos; cozinha mostra "Conta paga" e o número do pedido no card.
- /mesas ao vivo (realtime mesas + vendas, listar_mesas_salao, fallback 20s).
- Super Admin refeito: editar empresa (dados, plano, status, módulos), usuários/cargos/permissões, solicitações de adesão; página pública /quero-assinar (028). Super Admin vê todos os módulos.
- Pendências: aplicar 028; promover o usuário master a super_admin via SQL; regerar pdv.png (script agora abre a aba Caixa) quando houver dados de exemplo.

## 2026-12-21 — Planos/preços, apresentação, MCP e início da separação em sistemas
- 029: `modulos_precos`, plano Personalizado, `valor_mensal_fixo`; Super Admin com aba Planos e preços e resumo de mensalidade. Corrigido erro uuid ao trocar plano (telas antigas /admin/empresas e /admin/planos redirecionam para /admin).
- Raiz "/" para visitante: página de apresentação com módulos, planos e simulador "Monte o seu".
- MCP `integracao/mcp-l-sistema` (10 ferramentas, login do usuário, testado com a org QA). Skill `l-sistema` e agentes ls-lanchonete/estoque-pdv/financeiro/portal/integracao.
- Separação etapa 1: `src/sistemas/portal` e `src/sistemas/lanchonete` com index.js público; contratos em docs/integracoes.md. Próximo: estoque-pdv e financeiro, depois build/deploy por sistema.
- Pendente: aplicar 029 no remoto e então deploy.

## 2026-12-22 — Pagamento no catálogo, upgrade do PDV/pedidos, Pix por empresa e data de retirada
- Separação etapa 2 (`20fa4a3`): `src/sistemas/estoque-pdv` e `src/sistemas/financeiro` com `index.js`/`regras.js`.
- 030: `modulos_precos` legível por anon. 031: pagamento no catálogo (`catalogo_pagamentos`, RPCs anon de formas/informar pagamento/acompanhar) e rota pública `/pedido/:id`.
- Tour de boas-vindas no primeiro acesso; P1/P2 do caixa do PDV (categorias, mais vendidos, contas abertas no topo) e do /pedidos (período Hoje, contadores, colunas, pagamento recolhido).
- 032/033: contas padrão Caixa e Banco/Pix para toda empresa e trigger que preenche `conta_id` nulo em `titulo_baixas` (corrige o erro ao dar baixa no Financeiro).
- 034: tela Pagamentos e Pix (chave, tipo, titular, banco), pagamento pelo QR da mesa e acompanhamento em tempo real (broadcast `pedido:<id>`).
- Caixa: calculadora de troco com valores rápidos; Pix do PDV usa os dados da empresa.
- 035: data de retirada/entrega (`vendas.agendado_para`, Não usar/Opcional/Obrigatório + antecedência), validada no servidor; aparece no painel, cozinha e acompanhamento, e a equipe pode alterar.
- Manual interativo com guia para confeitaria/bolo de pote (artifact privado do dono).

## 2026-12-23 — Analista financeiro, conciliação bancária e merge na main
- Financeiro ganhou abas: Lançamentos · Saúde e alertas (analista) · Conciliação bancária.
- Analista (`analistaFinanceiro.js`): nota 0–100 por 5 pilares (limitada quando há alerta crítico), 14 indicadores (margens, ponto de equilíbrio, liquidez, cobertura de caixa, runway, inadimplência, atraso médio), DRE gerencial, projeção de 3 meses, alertas com ação e perguntas por palavra-chave. Não substitui o contador.
- Conciliação (`conciliacaoBancaria.js`): extrato OFX/CSV × baixas da conta, tolerância de 3 dias, sugestões (data distante ou líquido de taxa), "Lançar no sistema" preenche o lançamento, diagnóstico de saldo e exportação CSV para o contador.
- 036: `conciliacoes_bancarias` (só leitura via RLS), `titulo_baixas.conciliacao_id/conciliado_em`, RPCs `financeiro_salvar_conciliacao`/`financeiro_desfazer_conciliacao`. Baixa conciliada não volta como pendência; histórico por conta com Desfazer. Sem a 036 o botão Salvar fica desativado.
- 035 e 036 aplicadas no remoto e validadas por E2E (desktop e celular); prints da Autoajuda regerados; 300 testes, build ok. Publicado em produção pelo dono; `main` atualizada por fast-forward até `5ad1b14`.
- Resíduo de QA: um registro `desfeita` em `conciliacoes_bancarias` da org QA (tabela sem política de delete).
- Próximos: validade/lote por produto, apontado como limite no manual.
## 2026-12-23 — Sinal da encomenda (037)
- 037: `organizacoes.catalogo_sinal_percentual` (Sem sinal/30/50/100%), `vendas.sinal_valor/sinal_informado_em/sinal_pago_em/sinal_forma` protegidos por trigger (só RPC), RPCs `catalogo_informar_sinal` (anon) e `pedido_confirmar_sinal`. Sinal vira título "Sinal de encomenda" (`<venda>:sinal`) já quitado; `sync_vendas_para_titulo`, `pedido_confirmar_pagamento` e `aceitar_pedido_online` lançam só o restante; cancelar estorna os dois.
- Telas: opção "Sinal da encomenda" no bloco de data de retirada; aviso do sinal no checkout; Pix do sinal + "Já paguei o sinal" no /pedido/:id; no painel, etiqueta do sinal, alerta e botão "Confirmar sinal" antes de aceitar.
- SQL validado com parser e compilação em Postgres local; 037 aplicada no remoto e E2E completo OK (config, checkout, aviso, confirmação, Financeiro, restante, cancelamento, bloqueios de segurança). Prints regerados; 308 testes.
- Em aberto: "Aceitar sem sinal" não existe (só confirmar sinal ou cancelar); "troco para" ainda é conferido contra o total.
## 2026-12-23 — Painel de uso das empresas (038)
- Super Admin ganhou a aba "Uso e alertas": empresas ativas/esfriando/em risco/paradas/nunca usaram, engajamento 0–100 (recência 40, volume 25, módulos em uso 20, pessoas 15), adoção por módulo (usam/contratam em 30 dias), alertas com estratégias de ação (parada, queda >50%, módulo sem uso, inadimplência, 1 usuário, oportunidade de upsell), WhatsApp e detalhe por empresa.
- 038: RPC `admin_uso_empresas()` somente leitura, só super_admin (checagem com coalesce), conta atividade por tabela em SQL dinâmico com nomes fixos e ignora tabela/coluna ausente. Validada em Postgres local com tabelas de exemplo (bloqueio de não-admin, tabelas ausentes, filtro do catálogo, logins sem o super_admin).
- Visual conferido com prévia local e dados de exemplo (o usuário QA não é super_admin). Pendente: aplicar a 038 e conferir com dados reais logado como Super Admin.
- Limitação: "último login" só muda no login; quem fica com a sessão aberta aparece pela atividade, não pelo login.
## 2026-12-24 — Teste grátis, landing de food service, caixa do turno e indicadores do gestor (039)
- Teste grátis de 7 dias (`src/core/periodoTeste.js`, usa `organizacoes.trial_inicio/trial_fim` sem migration): `temModulo` libera todos os módulos até o fim do teste (Brasília); Super Admin libera, renova ou encerra o teste e pode criar empresa já em teste; aviso com "Quero continuar" para o dono; alertas "teste acabando/vencido" no painel de uso.
- Visitas: Vercel Web Analytics no SPA, com ids/tokens tirados da URL (`analyticsPrivacidade.js`); precisa ligar no painel da Vercel.
- Landing de food service (squad ExpxAgents) em `/landing` (`public/landing`, rewrite no `vercel.json`): pacotes Lanchonete, Pizzaria, Restaurante e Confeitaria com os menus explicados; prints com dados fictícios por interceptação, sem gravar no banco (`scripts/landing/`).
- 039 controle de caixa: `caixa_sessoes` (um aberto por empresa) e `caixa_movimentos` (sangria/reforço), só leitura via RLS; RPCs `caixa_sessao_atual`, `caixa_abrir`, `caixa_movimentar`, `caixa_fechar`. Esperado por forma calculado no servidor (vendas pagas no período, sinal considerado); sangria não passa do dinheiro esperado.
- Telas: botão "Abrir caixa / Caixa aberto desde" no topo da Frente de caixa (painel, sangria, reforço, fechamento com diferença ao vivo: Bateu/Sobrou/Faltou); "Indicadores do gestor" no Dashboard do PDV só para admin (hoje vs mesma semana passada, ticket, 7 dias vs anteriores, mês, tempo de cozinha, em aberto, mais vendidos, pico, canais, jeitos de atender, formas, cancelados, últimos fechamentos). Landing: Pizzaria e Restaurante com "Indicadores do gestor".
- 039 validada em Postgres local e, depois de aplicada, por E2E real na org QA (abrir 100, reforço 20, sangria 500 recusada, sangria 30, venda 59,90 em dinheiro, esperado 149,90, fechamento "Bateu", fechamento no dashboard). Corrigido "R$ 120.00" nas mensagens do banco. Prints da Autoajuda regerados; 330 testes, build ok.
- Publicado em produção pelo dono; manual da confeitaria atualizado (caixa do turno e indicadores); `main` atualizada por fast-forward até `e73c4b2`.
- Resíduo de QA: um caixa fechado ("QA-fechamento e2e") na org QA (tabela sem delete); a venda de teste foi cancelada e o estoque voltou.
- Pendentes: confirmar a 038 no remoto e conferir o painel de uso logado como Super Admin; ligar o Web Analytics na Vercel; em aberto da 037 ("Aceitar sem sinal", "troco para").
## 2026-12-24 — 038 aplicada e MCP com painel de uso
- 038 aplicada no remoto e conferida: visitante (anon) recebe "permission denied" e usuário comum recebe "Somente o Super Admin pode ver o uso das empresas."; `/admin` devolve não-super_admin para "/". A aba "Uso e alertas" está no bundle de produção.
- O dono não viu a aba: o usuário master (`marcio.louzeiro@icloud.com`) provavelmente ainda não tem `cargo = super_admin`. Promoção só por SQL e com `set_config('request.jwt.claims', '{"role":"service_role"}', true)` na mesma transação, porque o gatilho `proteger_perfil_update` (019) bloqueia conceder super_admin.
- MCP (`integracao/mcp-l-sistema`): nova ferramenta `uso_empresas` (só Super Admin: situação, última atividade, atividades em 30 dias, usuários e logins por empresa); URL e chave pública lidas de `VITE_SUPABASE_*` do `.env` do app quando faltam no `.env` do MCP; mensagem diz quais variáveis faltam. Testado por stdio com o usuário QA (11 ferramentas, `uso_empresas` bloqueada).
- Registro local: `.mcp.json` na raiz e `integracao/mcp-l-sistema/.env` com o e-mail do master (ambos fora do git). Sem a CLI `claude` neste computador; a extensão do VS Code lê o `.mcp.json` em nova sessão.
- `main` atualizada por fast-forward até `b42be27`.
- Pendentes: dono colocar a senha no `.env` do MCP e abrir nova sessão; confirmar/promover o master a super_admin e conferir "Uso e alertas" com dados reais; ligar o Web Analytics na Vercel; em aberto da 037.
## 2026-12-24 — Super Admin mais claro, pedido de balcão no caixa e primeira cliente pelo MCP
- Master confirmado como `super_admin` pelo MCP (senha no `.env` do MCP, fora do git); `uso_empresas` listou 10 empresas. Sete aparecem com última atividade em 16/11/2026, provavelmente data de importação, então "parada" pode estar errado para elas.
- Super Admin (`3fe1e54`): as abas apareciam como texto solto porque a classe `.seg` não existia; agora têm estilo, ícones e contadores, e "Uso e alertas" é a primeira e padrão. KPIs da aba Empresas filtram por situação. Aba de uso: resumo "Saúde da base de clientes" com barra por situação, KPIs e legenda clicáveis, ordenação e atualização automática a cada 60 s (com "Atualizado às").
- Pedido de balcão no caixa (`370aee9`, prévia aprovada antes): faixa "Como o cliente vai receber" (`pdv/TipoPedidoBar.jsx`; sem formas configuradas mostra Venda direta + Balcão), bloco Cliente (nome, telefone, observação no payload) e botão "Enviar para a cozinha · pagar na retirada" (vira `comanda` com o nome do cliente e cai em Contas abertas; só com comanda liberada; avisa se já existe conta com o mesmo nome). Menu: "Extras" virou "Atendimento" e "Relatórios e ajuda". E2E na org QA (pedido pago com senha 001 e pedido para pagar depois, ambos na cozinha e cancelados depois); prints regerados; 334 testes, build ok.
- MCP: ferramentas `criar_empresa` (`1e9ff49`; recusa nome repetido) e `liberar_teste` (`c20564b`; mesma regra de `periodoTeste.js`), as duas só para Super Admin.
- Cliente nova: **Pudim da Juju** (venda de pudim), id `0c9962e6-90be-41f3-abd8-bbb0d3c9e196`, módulos dashboard, pdv, estoque, financeiro e catálogo (pacote Confeitaria), teste grátis de 24/12 a 30/12/2026.
- `main` atualizada por fast-forward até `c20564b`. Balcão e Super Admin novo ainda não publicados (dono roda `npx vercel --prod`).
- Pendentes: usuário da Juju (falta o e-mail) e configuração inicial (Pix, catálogo, encomenda com data e sinal); opcional: migration 040 para o "pagar na retirada" aparecer como Balcão com senha em vez de "Comanda <nome>"; marcar no painel a anomalia de 16/11; ligar o Web Analytics na Vercel; em aberto da 037.
## 2026-12-25 — Publicação e manual com pedido de balcão
- Super Admin novo, pedido de balcão no caixa e menu "Atendimento" publicados em produção pelo dono (`main` em `0ad426d`).
- Manual da confeitaria (artifact privado do dono) atualizado: no Caixa (PDV), "Como o cliente vai receber", bloco Cliente e "pagar na retirada" (vai para Contas abertas com o nome do cliente); caminhos do menu com "Atendimento"; Super Admin com "Uso e alertas" primeiro, resumo, filtros e atualização a cada 60 s; rotina do dia com encomenda feita no balcão.
- Pendentes: usuário e configuração inicial da Pudim da Juju; 040 opcional (pagar na retirada como Balcão com senha); anomalia de 16/11 no painel de uso; ligar o Web Analytics na Vercel; em aberto da 037.
## 2026-12-25 — Usuária da Pudim da Juju e cargo Dono trocado por Administrador
- MCP: nova ferramenta `criar_usuario_empresa` (`477b345`, só Super Admin). Faz convite, cadastro e vínculo como o "Criar usuário" do Super Admin, mas com senha aleatória que ninguém vê; a pessoa cria a própria senha em "Esqueci minha senha". Usa um cliente sem sessão para o cadastro não trocar a sessão do Super Admin.
- Usuária criada: Julia (julia@pudimdajuju.com), Administradora da Pudim da Juju.
- Achado: o banco recusa o cargo `dono` no cadastro ("Database error saving new user"); com `admin` funciona. A regra não está nas migrations do repositório, então deve ser restrição ou gatilho antigo no remoto.
- Correção no app (`bab63d2`): Super Admin só oferece Administrador, Gestor e Vendedor ao criar usuário e ao trocar cargo (`CARGOS_ATRIBUIVEIS`); quem já é Dono continua aparecendo como Dono (opção desativada). O convite da adesão passa a ser `admin`; Autoajuda e Lia atualizadas. 334 testes, build ok.
- Publicado em produção pelo dono (`main` em `bab63d2`); manual da confeitaria atualizado com o passo "Crie o usuário do responsável".
- Pendentes: confirmar o primeiro acesso da Julia ("Esqueci minha senha") e a configuração inicial (Pix, catálogo, encomenda com data e sinal); se quiser o cargo Dono de volta, ver a restrição no remoto e criar a 040; 040 opcional do pagar na retirada; anomalia de 16/11; Web Analytics; em aberto da 037.
## 2026-12-28 — Pagar na retirada com senha (040), conta impressa, importar débitos e manual da pizzaria
- 040 (`bd92cdb`, `c63fd98`): RPC `pdv_pedido_pagar_na_retirada` mantém Balcão/Para viagem com senha, sem pagamento, direto em preparo e `comanda_ref` = nome; `listar_contas_abertas` devolve tipo `retirada` (+ `senhas`, `modalidade`) e `fechar_conta` aceita `retirada` sem misturar com a comanda de mesmo nome. Não precisa mais ligar a Comanda. Validada em Postgres local e, aplicada pelo dono, por E2E na org QA ("Balcão · QA-Bia · senha 003", fechada com troco; recusas de segurança ok). Corrigido o mapeamento que mostrava a conta como "Mesa".
- Lanchonete (`6ef048d`): em Contas abertas, ícone de impressora abre "Imprimir conta" (conferência com todos os itens dos pedidos, total e "Dividir por" N pessoas); "Fechar conta" imprime o comprovante (forma, recebido, troco). Cupons não fiscais, mesma largura de papel da cozinha. `pdv/contaImpressao.js`, `imprimirHtml` reutilizável em `cozinha/impressao.js`, `obterPedidosConta` no `pedidoService`. E2E na org QA: conferência "Dividido por 2 · R$ 59,90 cada" e comprovante com R$ 200 recebidos e R$ 80,20 de troco.
- Financeiro (`27bdc29`): aba "Importar débitos" para o CPF/CNPJ. Mostra onde baixar cada relatório oficial (e-CAC/Regularize, Registrato, Serasa, Detran/Sefaz), lê PDF ou texto colado no navegador (`pdfjs-dist`, nova dependência carregada sob demanda), ignora totais e não guarda CPF/CNPJ, permite revisar e grava contas a pagar (saída pendente, boleto); reimportação marca "Já lançado". Sem migration. E2E na org QA com PDF fictício no formato do e-CAC (3 débitos lidos e gravados, depois removidos). Leitura de relatórios reais ainda não testada.
- NFC-e (cupom fiscal) não feita: depende do estado da empresa, do credenciamento na Sefaz (CSC) e do certificado A1. Busca automática de débitos só por serviços pagos (Open Finance, birôs).
- Publicado em produção pelo dono (`main` em `27bdc29`); 348 testes, build ok; Autoajuda, Lia e prints atualizados.
- Manual (artifact privado do dono, agora "Manual L-Sistema confeitaria e pizzaria"): pagar na retirada sem Comanda, imprimir conta e comprovante, importar débitos e nova seção **Pizzaria** com fluxo interativo por canal (Mesa com QR, Garçom na mesa, Balcão e viagem, Delivery: quem faz o quê e em que tela), cadastro da pizza com "+ Pizza completa", uma noite na pizzaria e limitações (sem taxa de entrega automática, fechamento numa forma só, cupom não fiscal).
- Avaliado: mostrar esse fluxo na tela inicial do sistema é viável sem migration (componente React com os dados do fluxo em `src/data/`, num cartão do Dashboard para empresas novas e reaproveitado na Apresentação pública e na Autoajuda). Aguardando decisão do dono.
- Pendentes: estado da empresa para a NFC-e; testar "Importar débitos" com relatórios reais; configuração da Pudim da Juju (o dono fará); anomalia de 16/11; Web Analytics; em aberto da 037.
## 2026-12-28 — Cartão "Como funciona sua loja" no Dashboard e na Apresentação
- Pedido do dono: levar o passo a passo do manual para dentro do sistema, no mesmo formato da confeitaria (escolha em cartões grandes e passo a passo embaixo).
- `69efc3e`: componente `components/v2/FluxoLoja.jsx`, com os dados em `src/data/fluxosLoja.js`. O usuário escolhe o negócio (Pizzaria e restaurante, Lanchonete, Confeitaria) e o canal: Mesa com QR, Garçom na mesa, Balcão e viagem, Delivery, Balcão com senha, Pagar na retirada, Comanda, Pote pronto na vitrine, Encomenda pelo catálogo ou Encomenda no balcão. Cada passo traz o papel (Cliente, Garçom, Cozinha, Caixa, Atendimento, com cor), a tela e "Próximo passo / Anterior / Recomeçar".
- Dashboard: cartão no topo; "Esconder" recolhe (preferência salva no navegador) e o botão "Como funciona sua loja" reabre com a última escolha. Apresentação pública: seção "Veja como sua loja funcionaria" e link "Como funciona" no topo.
- Validado no navegador (Apresentação no desktop e no celular de 390 px sem rolagem para o lado; Dashboard logado na org QA; esconder → recarregar → reabrir). Sem erros de JS, 351 testes, build ok, sem migration. Autoajuda do Dashboard, Lia e prints atualizados.
- Achado do ambiente: com o Vite de desenvolvimento ligado, o vitest e o `ajuda:prints` falham ao carregar ("reading 'config'", 0 prints); desligado o servidor, passa tudo. Rodar os testes e os prints com o servidor desligado.
- Publicado em produção pelo dono (`main` em `7241830`); manual atualizado com o passo "Veja 'Como funciona sua loja'" em Primeiros passos.
- Pendentes: estado da empresa para a NFC-e; testar "Importar débitos" com relatórios reais; configuração da Pudim da Juju (o dono fará); anomalia de 16/11; Web Analytics; em aberto da 037.
## 2026-12-28 — NFC-e para o Maranhão (041)
- `dc40c27`: NFC-e modelo 65 (Simples/MEI, Maranhão via SVRS). `api/nfce.js` + `server/nfce/` (XML, chave, QR, SOAP, assinatura e mTLS), aba NFC-e em Notas Fiscais, `EmitirNfceModal` no fim da venda e ao fechar a conta, DANFE em `financeiro/nfceDanfe.js`. 041: dados fiscais do emitente e dos produtos (NCM, CFOP, CSOSN), `nfce_emissoes` só leitura e RPCs `nfce_reservar` / `nfce_registrar`. Aplicada e testada pelo dono; `main` atualizada.
- Parado por decisão do dono: CPF não emite NFC-e (precisa CNPJ, como MEI), e falta o certificado A1, o CSC e um teste real na Sefaz. As URLs de QR do Maranhão ainda não foram confirmadas.
## 2026-12-29 — Caixa da pizzaria e delivery pelo caixa (042)
- Prévia aprovada antes (canvas com 4 telas: pizzaria, lanchonete, confeitaria e restaurante); aplicada só a da pizzaria.
- `02dcff3`: `food_config.tipo_loja = "pizzaria"` e `taxa_entrega`. No caixa, o quadro `pdv/MontadorPizza.jsx` (regras em `pdv/pizza.js`): tamanho, Inteira ou 2/3/4 sabores com frações, borda, desenho das fatias e preço na hora. Delivery por telefone em `pdv/ClienteDelivery.jsx` e `pdv/delivery.js`: busca pelo telefone, "Repetir último pedido" (confere o estoque), taxa no total, "Cobrar agora e enviar" ou "pagar na entrega" com troco. Em Pedidos, "Receber pagamento" no caminho até a entrega.
- 042: RPCs `pdv_pedido_delivery`, `pdv_cliente_por_telefone` e `pedido_atualizar_status`, que deixa esse delivery ir até `em_entrega` sem pagar. Testada na org QA depois de aplicada: pago agora (65 = 60 + 5 de taxa, baixa o estoque), pagar na entrega (não baixa até receber), "entregue" bloqueado sem pagamento, preço forjado de R$ 1 cobrado em R$ 60, recusas sem endereço, com telefone curto e com taxa de 5000. Pedidos cancelados e dados restaurados.
- Publicado pelo dono; manual atualizado com o canal "Delivery por telefone" e o "Ligue o caixa da pizzaria". Ainda faltam os caixas de lanchonete, confeitaria e restaurante do protótipo.
## 2026-12-29 — Comercialização: pacotes, preços e estoque profissional (043, 044)
- Decisão do dono: o L-Sistema (`l-sistema.vercel.app`) continua com todos os módulos e um só painel `/admin` para administrar todas as empresas. Sites por pacote (L-Estoque, L-Financeiro, L-Varejo, L-Food, Completo) usam o mesmo código e o mesmo banco; muda só nome, cor e menus. Sempre SaaS: cada empresa vê só o que é dela.
- Preços propostos depois de pesquisa de concorrentes, ainda **não aplicados**: Estoque R$ 49,90 (Bling R$ 60, Olist ERP/Tiny R$ 66) · Financeiro R$ 59,90 (Conta Azul R$ 179,90, Nibo R$ 208) · Varejo R$ 89,90 · Food R$ 149,90 (Goomer R$ 99,90 a 184,90, Saipos R$ 240) · Completo R$ 229,90. Anual = 10 mensalidades. Protótipo (canvas privado do dono) com as telas do estoque e os pacotes.
- Estoque (`7da2e3c`): cartões de valor em estoque, no mínimo, lotes vencendo em 30 dias e parados há 60 dias. Abas Movimentações, Inventário, Fornecedores e Relatórios (lista de compra, validade, parados, curva ABC, valor por categoria, exportação CSV com `;`). Modal "Entrada / saída" (Entrada, Saída, Perda, Ajuste; custo médio; lote e validade; conta a pagar opcional no Financeiro), histórico por produto e importação de planilha CSV. Depois de salvo, a quantidade só muda por movimentação. Código em `estoque-pdv/estoque/`, `estoqueCalculos.js` e `movimentacaoService.js`.
- 043: `estoque_fornecedores` (RLS por empresa; a `fornecedores` legada não tem `organizacao_id` e segue bloqueada), `produtos.fornecedor_id`, `historico_estoque` com natureza, usuário, saldo antes e depois, custo, lote e documento (editar e apagar só admin), RPC `estoque_movimentar` (ajuste só admin), inventário (`estoque_inventarios` / `_itens` só leitura + RPCs abrir, contar, aplicar e cancelar, com a diferença aplicada sobre o saldo atual), `estoque_resumo_movimentos` e gatilho de saldo inicial.
- 044 (`bd6ef2f`): o teste da 043 mostrou `produtos.estoque` inteiro (perda de 1,5 virou 16); colunas de quantidade passam a `numeric(14,3)`.
- Testado na org QA depois de aplicadas:
  - entrada 10 a R$ 7 sobre 10 a R$ 5 dá custo médio R$ 6, com lote, validade e fornecedor;
  - saída, perda decimal (10 → 8,5 → 8,75) e ajuste dão os saldos certos;
  - recusas: estoque insuficiente, quantidade zero, tipo inválido, ajuste igual, outra empresa ("Sem acesso"), gravar fornecedor em outra empresa e inventário direto;
  - inventário: o segundo aberto é recusado, a venda durante a contagem não virou diferença falsa (7,75 − 1,5 = 6,25), os outros produtos ficaram intactos, aplicar uma segunda vez é recusado, e cancelar não mexe no estoque.
- Dados de teste apagados, exceto 2 inventários "QA-" na org QA (sem permissão de apagar pelo app); para remover: `delete from estoque_inventarios where descricao like 'QA-%';`.
- 46 arquivos e 401 testes, build ok, sem erro de lint novo; Autoajuda (passos, dúvidas e prints `estoque-movimentar.png`, `estoque-inventario.png`, gerados por interceptação), Lia e CLAUDE.md atualizados. Publicado em produção pelo dono; manual atualizado com o estoque e o módulo "Inventário, fornecedores e relatórios".
- Pendentes: sites por pacote e aplicar os preços (planos, Super Admin, landing, "Quero assinar"); merge na `main`; caixas de lanchonete, confeitaria e restaurante do protótipo; NFC-e parada; testar "Importar débitos" com relatórios reais; anomalia de 16/11; Web Analytics; em aberto da 037.
## 2026-12-29 — Saída do estoque com autorização (045) e caixa da lanchonete com cupom
- 045 (`1e86f27`): saída e perda do estoque só para administrador/gestor ou para quem tiver a permissão `estoque_saida` (Equipe → "Lançar saídas do estoque"); helper SQL `app_tem_permissao(chave)`. Entrada continua liberada para quem usa o estoque; ajuste segue só para administrador. Testada depois de aplicada, como admin (saída, perda decimal, entrada e ajuste; recusas de estoque insuficiente, outra empresa e anon) e com o funcionário QA `qa.funcionario.estoque@lsistema-qa.com.br` (vendedor, permissões estoque e PDV): sem a permissão a saída e a perda são recusadas e o botão Saída some (entrada ok, ajuste recusado); com a permissão funcionam. Permissão retirada depois; o funcionário fica na org QA (o app não apaga usuários).
- Caixa da lanchonete (`ec930e5`): produto com opções abre o painel na própria tela do caixa (`pdv/PainelOpcoesInline.jsx`; fora do food continua o modal) e o seletor "Cupom do cliente" (`pdv/CupomClienteSeletor.jsx` + `pdv/cupomCliente.js`): sem cupom, comprovante não fiscal ou NFC-e (desativada sem emitente), com a escolha salva por empresa no navegador. O comprovante sai depois da venda paga (venda direta, balcão/viagem com senha e delivery pago); a NFC-e só abre quando escolhida. F8 também cobra; Esc fecha o painel. 409 testes, prints `lanchonete-caixa.png` regerados.
- Detalhe cosmético para depois: a mensagem de estoque insuficiente mostra "9.000" (formatação da 044).
## 2026-12-30 — Cobrança dos assinantes, cadastro sozinho (046, 047) e vitrine da página inicial
- Pedido do dono: ver quem assinou, quem está em teste, quem usa e quem parou, quem está em dia ou atrasado, ranking, lembretes na tela, lançar pagamento e gerar cobrança. Escolhas: Asaas para boleto (fase 2), avisar e bloquear depois, prévia antes (canvas privado com as telas). Aprovado "entrada sozinha e esses preços".
- Preços aplicados (046, upsert por slug; planos antigos intactos): Estoque R$ 49,90 · Financeiro R$ 59,90 · Varejo R$ 89,90 · Food R$ 149,90 · Completo R$ 229,90; anual = 10 mensalidades.
- 046 (`eed0518`): `plataforma_config` (linha única: dias de aviso 5, bloqueio com 10 dias de atraso, vencimento dia 10, Pix e WhatsApp da plataforma; leitura pública) e `plataforma_mensalidades` (só leitura: Super Admin ou admin da própria empresa). RPCs só Super Admin: `admin_cobranca_config`, `admin_mensalidades_gerar`, `admin_mensalidade_pagar` (tira do teste/suspensão), `admin_mensalidade_cancelar`. `minha_cobranca()` para a empresa e `autoassinar_plano` (cadastro sozinho: empresa em teste de 7 dias, perfil Administrador, vínculo e 1ª mensalidade no último dia do teste; `proteger_perfil_update` aceita o flag `app.autocadastro` só dentro da RPC).
- Telas:
  - `/quero-assinar` (`QueroAssinar.jsx`): 5 planos, `?plano=`, cadastro com nome, WhatsApp, e-mail, empresa, CPF/CNPJ opcional e senha; quem já tem login sem empresa vê só os campos da empresa. Sem sessão (confirmação de e-mail), guarda o pedido e `SemEmpresa.jsx` termina no primeiro login.
  - Super Admin → aba **Cobrança** (`CobrancaAdmin.jsx`, regras em `portal/cobranca.js`, service `cobrancaService.js`, exportados em `portal/regras.js`): KPIs (receita do mês, recebido e falta, assinantes, em teste, em dia, vence em breve, em atraso, bloqueadas), filtros por mês e situação, "Pagou", "Cancelar" com motivo, "Lembrar" no WhatsApp, "Gerar mensalidades" com prévia, ranking (quem mais pagou em 12 meses e mais pontuais), régua de lembretes e "Configurar cobrança".
  - Cliente: faixa `AvisoMensalidade.jsx` (azul antes, amarela no dia, vermelha no atraso, sem fechar), modal `PagamentoMensalidade.jsx` (QR e Pix copia e cola, "Já paguei · enviar comprovante", histórico) e `Bloqueio.jsx` com "Pagar com Pix" depois do prazo. `AuthContext` expõe `cobranca` e `semEmpresa`; sem a 046, `minha_cobranca` devolve null e ninguém é bloqueado.
- 047 (`1799aa5`): o teste real achou `organizacoes.modulos` em jsonb e `planos.modulos` em text[]; o cadastro sozinho falhava. A 047 recria só `autoassinar_plano` com `to_jsonb`.
- Testado no banco depois de aplicadas:
  - anon: lê planos e configuração; não lê mensalidades nem chama as RPCs nem altera a configuração;
  - admin QA: vê só a própria cobrança; RPCs de Super Admin recusadas; segunda empresa recusada; insert direto recusado;
  - cadastro sozinho de ponta a ponta com `qa.autocadastro.046@lsistema-qa.com.br`: tela "sem empresa" → `/quero-assinar` logado → empresa **QA-Lanchonete Autocadastro** (Food, teste de 30/12/2026 a 06/01/2027, 6 módulos, dono e Administrador) com a 1ª mensalidade de R$ 149,90 vencendo em 06/01/2027. Empresa e login ficam no banco para os testes de aviso e bloqueio.
  - Falta testar com o login do Super Admin: aba Cobrança, gerar, "Pagou" e bloqueio.
- Vitrine na página inicial (`d5eca4e`): "Veja cada sistema por dentro" (`telas/VitrineSistemas.jsx`, dados em `portal/vitrineSistemas.js`) com Pizzaria, Lanchonete e restaurante, Confeitaria e encomendas, Mercado e loja, Estoque, Financeiro e Serviços. Cada um com público, chamada, recursos, preço do plano, galeria (setas, miniaturas, tela cheia com teclado) e "Testar 7 dias grátis" no plano certo. Link direto `/#sistema-<id>`. A seção Planos passou a mostrar os 5 planos de venda. 19 prints com a loja fictícia "Sabor da Casa" em `public/vitrine/`, gerados por `scripts/landing/capturar-prints-vitrine.mjs` (interceptação, nenhuma escrita no banco; troca nomes reais). Os prints da Autoajuda não serviam (alguns com "Empresa Teste QA", dados pessoais ou "Carregando…").
- Bug corrigido no caminho: a Saúde Financeira mostrava "Empresa (Louzeiro TI)" fixo no código para todos os clientes; agora usa o nome da empresa logada.
- 430 testes, build ok, lint limpo nos arquivos novos; Autoajuda (Super Admin, Perfil & Assinatura), prints `quero-assinar.png` e `apresentacao.png`, Lia e CLAUDE.md atualizados. Publicado em produção pelo dono. Manual (artifact privado) atualizado: contratar sozinho, tela "Assinatura e mensalidade", aba Cobrança no Super Admin, links da vitrine e o boleto em "O que o sistema ainda não faz".
- Pendentes: dono configurar Pix e WhatsApp em Cobrança → "Configurar cobrança" e testar com o Super Admin; fase 2 Asaas (função em `api/` com a chave em variável da Vercel, webhook marcando pago, boleto e Pix com baixa sozinha); merge na `main`; caixas de confeitaria e restaurante do protótipo; sites por pacote; NFC-e parada; formatação "9.000"; testar "Importar débitos" com relatórios reais; anomalia de 16/11; Web Analytics; em aberto da 037.

## 2026-12-30 — Manual interativo, POPs e controle de versão
- `docs/manual/index.html` (abre direto no navegador): 54 telas com pontos clicáveis e checklist, 18 POPs no molde de 7 campos e controle de versão. Textos em `docs/manual/conteudo.mjs` e na Autoajuda; `node scripts/ajuda/gerar-manual.mjs` gera `dados.js`, `docs/POPS.md` e `docs/CONTROLE_DE_VERSAO.md`.
- Prints: `scripts/ajuda/tour-manual.mjs`, chamado pelo script da vitrine com `MANUAL=1` (login QA, dados fictícios, sem gravar no banco).
- Corrigidos acentos quebrados no guia de Contratos (Autoajuda e Lia) e numa mensagem da Equipe.
- Achados em aberto: `/crm/clientes` sem botão de novo cliente (a tela antiga que criava não está nas rotas); em Equipe, "Vendas (PDV)" grava `vendas`, mas a rota do PDV exige `pdv` (visto no código, falta testar com um vendedor).
- Pendentes: dono definir o responsável de cada POP e aprovar a versão 1.0.
