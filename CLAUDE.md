# CLAUDE.md — L-Estoque / L-Sistema

Leia isto primeiro. Detalhes de NFS-e, tema v2 e pendências estão em `AGENTS.md`; histórico das rodadas em `PROGRESSO.md` (ler só o final).

## Stack
SPA React 19 + Vite 7 + React Router 7, Tailwind 4, Supabase (Postgres + Auth + Storage + RLS), Vitest 5, Playwright (só prints da Autoajuda). Deploy Vercel (SPA rewrite + função `api/nfse.js`). JS/JSX puro, sem TypeScript.

> ⚠️ `.claude/rules/backend|frontend|tests` falam de Next.js/Prisma/Jest/JWT — herdadas de outro projeto, **não se aplicam**. Valem `convencoes-gerais.md` (autoajuda, formato) e `seguranca.md` no espírito (sem segredos em log, nunca confiar no cliente).

## Comandos
```bash
npm run dev                 # Vite
npm test                    # vitest run (≈20 arquivos / 179 testes)
npx vitest run <arquivo>    # teste focado
npm run build && npm run lint   # lint tem erros pré-existentes em telas antigas
npm run ajuda:prints        # Playwright; exige app rodando + .env.test
npm run lia:exportar        # sincroniza guias -> integracao/lia
```

## Arquitetura
- `src/main.jsx` → `src/App.jsx` (rotas). Telas novas usam `LayoutV2`/`src/components/v2/AppShell.jsx` (menu) + `ModuloRoute modulo="..."`. Cartão "Como funciona sua loja" (`components/v2/FluxoLoja.jsx`, dados em `src/data/fluxosLoja.js`) no Dashboard (escondível) e na Apresentação pública.
- **Sistemas separados** em `src/sistemas/<nome>/`: `portal`, `lanchonete`, `estoque-pdv` (Pdv, Produtos, produto/estoque services, pdvCalculos), `financeiro` (Financeiro, Notas, saude/, financeiro*/nota*/IR/saúde, ModalEmitirNfse, useSaudeDados). Entradas públicas: `index.js` (telas/componentes) e `regras.js` (serviços/cálculos sem tela). Fora do sistema importe só delas. Contratos em `docs/integracoes.md`.
- Lanchonete (`src/sistemas/lanchonete`): modalidades em `foodConfig.js` (pdv=venda direta, consumo_local=balcão, retirada=viagem, mesa, comanda, delivery), config por empresa em `organizacoes.food_config`; cozinha em `/cozinha` (`telas/CozinhaV2.jsx`, fora do AppShell), mesas em `telas/MesasV2.jsx`, componentes do PDV em `pdv/`, cupom térmico em `cozinha/impressao.js` (`imprimirHtml`) e conferência de conta/comprovante (não fiscal) em `pdv/contaImpressao.js`. Pedido de balcão no caixa: `pdv/TipoPedidoBar.jsx` ("Como o cliente vai receber"; sem formas configuradas mostra Venda direta + Balcão), bloco Cliente (nome/telefone/observação vão em `cliente`/`telefone`/`observacoes` do payload) e "pagar na retirada" (040: RPC `pdv_pedido_pagar_na_retirada`, continua Balcão/Para viagem com senha e cai em Contas abertas como "Balcão · nome · senha"). Menu: grupos "Atendimento" e "Relatórios e ajuda". Caixa do turno e indicadores do gestor: `estoque-pdv/caixa/` (`ControleCaixa` no topo da Frente de caixa, `PainelGestor` no Dashboard do PDV só para admin), `caixaService.js`, `caixaCalculos.js` e `lanchonete/indicadoresGestor.js`.
- Landing de food service (HTML estático, fora do React): `public/landing/` → `/landing` (rewrite em `vercel.json`). Refazer: `scripts/landing/gera-landing.cjs` (textos/pacotes) e `scripts/landing/capturar-prints-landing.mjs` (prints com dados fictícios por interceptação, sem gravar no banco).
- Rotas públicas: `/` (visitante vê `sistemas/portal/telas/Apresentacao.jsx`), `/login`, `/reset-senha`, `/quero-assinar` (pedido de adesão), `/catalogo/:organizacaoSlug` (aceita `?mesa=<token>`), `/pedido/:id` (cliente acompanha o pedido; aceita `?mesa=<token>` para "Pedir mais itens"), `/assinar-os/:token`.
- `src/pages/` (legado) e `src/pages/v2/` (atual: Dashboard, Produtos, Financeiro, Contratos, Notas, OS, CRM, Mesas, Equipe, Ajuda, saude/).
- `src/services/*Service.js` — único lugar que fala com Supabase (`src/lib/supabaseClient.js`). Funções nomeadas em PT (`listarX`, `criarX`, `atualizarX`), validam entrada e lançam `Error("mensagem PT")`.
- `src/utils/` — cálculos puros e testáveis (pdv, financeiro, IR, saúde, PDFs, `produtoForm`, `permissoes`).
- `src/core/` — `moduleRegistry.js`, `ModuleGuard.jsx`, `featureFlags.js`, `editions.js`, `tenantContext.js`.
- `src/contexts/` — `AuthContext` (perfil: `organizacao_id`, `cargo`; `super_admin`), `EmpresaContext`, `ThemeContext`.
- Super Admin (`cargo = super_admin`, só via SQL): `/admin` (`src/sistemas/portal/telas/AdminV2.jsx` + `adminService.js` + `precificacao.js`) edita empresa, módulos, usuários e solicitações; vê todos os módulos. Aba "Uso e alertas" (`telas/UsoEmpresas.jsx` + regras em `usoEmpresas.js`): situação, engajamento, adoção por módulo, alertas e estratégias. Teste grátis: `src/core/periodoTeste.js` usa `organizacoes.trial_inicio/trial_fim` (sem migration; só super_admin altera); `temModulo` libera todos os módulos até `trial_fim` inclusive (Brasília); aviso para o dono em `components/v2/AvisoPeriodoTeste.jsx`.
- Visitas: Vercel Web Analytics (`<Analytics>` em `main.jsx`), com `utils/analyticsPrivacidade.js` tirando ids/tokens da URL (mantém só `utm_`). Precisa ligar Web Analytics no painel da Vercel.
- MCP para o Claude: `integracao/mcp-l-sistema` (login do usuário, RLS). Skill `l-sistema` e agentes `ls-*` por sistema em `.claude/`.
- `api/nfse.js` + `server/nfse/` — emissão NFS-e no servidor (ver AGENTS.md).

## Banco (supabase/migrations, 001–040)
- 001 planos · 002 notas · 003–008 financeiro · 009–015 saúde financeira/IR/comprovantes · 016 certificado A1 · 017 comprovantes financeiro · 018 opções de cardápio
- 019 RLS multi-tenant · 020 catálogo público seguro · 021 RPCs transacionais · 022 pedidos+vendas unificados (`modalidade`, `mesa_ref`, `comanda_ref`) · 023 mesas/QR · 024 libera mesa ao finalizar/cancelar · 025 segurança (storage, mesas, rate limit, catálogo por slug) + pedido de mesa sem pagamento antecipado · 026 lanchonete: `food_config`, senha de chamada, contas abertas e `fechar_conta` · 027 mesa vira Ocupada em qualquer pedido aberto · 028 `solicitacoes_adesao` + RPC pública `solicitar_adesao` · 029 `modulos_precos`, plano Personalizado, `organizacoes.valor_mensal_fixo` · 030 leitura pública de `modulos_precos` para anon · 031 pagamento no catálogo (`organizacoes.catalogo_pagamentos`, RPCs anon `catalogo_formas_pagamento`, `catalogo_informar_pagamento`, `acompanhar_pedido_publico`; rota pública `/pedido/:id`) · 032 contas financeiras padrão (Caixa, Banco/Pix) para toda empresa + trigger em organizações; `financeiro_conta_por_forma` nunca devolve NULL · 033 trigger `trg_baixa_00_conta_padrao` preenche `conta_id` nulo em `titulo_baixas` · 034 Pix da empresa (`organizacoes.pix_tipo/pix_titular/pix_banco`), RPC anon `catalogo_dados_pix`, acompanhamento com titular/banco e broadcast Realtime `pedido:<id>` (trigger `trg_vendas_avisar_pedido_publico`) · 035 data de retirada/entrega: `vendas.agendado_para`, `organizacoes.catalogo_agendamento`/`_horas`, RPCs `catalogo_opcoes_agendamento` (anon), `criar_pedido_catalogo_v3` (v2 + data, validada no servidor), `pedido_definir_agendamento` (equipe) · Financeiro → aba "Importar débitos" (`telas/ImportarDebitos.jsx`, regras em `debitosImport.js`, PDF lido no navegador por `leitorPdf.js`/pdfjs-dist; sem migration, grava em `despesas`) · 036 conciliação bancária: tabela `conciliacoes_bancarias` (só leitura via RLS), `titulo_baixas.conciliacao_id/conciliado_em`, RPCs `financeiro_salvar_conciliacao` / `financeiro_desfazer_conciliacao` · 037 sinal da encomenda: `organizacoes.catalogo_sinal_percentual`, `vendas.sinal_valor/sinal_informado_em/sinal_pago_em/sinal_forma` (só mudam por RPC), RPCs `catalogo_informar_sinal` (anon) e `pedido_confirmar_sinal` (título `<venda>:sinal` no Financeiro); `sync_vendas_para_titulo`, `pedido_confirmar_pagamento` e `aceitar_pedido_online` descontam o sinal pago · 038 painel de uso: RPC `admin_uso_empresas()` (só super_admin, somente leitura; conta atividade por módulo e último login; tabela ausente vai em `ausentes`) · 039 controle de caixa: tabelas `caixa_sessoes` (um aberto por empresa) e `caixa_movimentos` (sangria/reforço), só leitura via RLS; RPCs `caixa_sessao_atual`, `caixa_abrir`, `caixa_movimentar`, `caixa_fechar` (esperado por forma calculado no servidor a partir das vendas pagas no período) · 040 pagar na retirada: RPC `pdv_pedido_pagar_na_retirada` (Balcão/Para viagem com senha, sem pagamento, direto em preparo, `comanda_ref` = nome); `listar_contas_abertas` devolve tipo `retirada` (+ `senhas`, `modalidade`) e `fechar_conta` aceita `retirada`
- Helpers RLS (SQL): `app_can_access_org`, `app_is_org_admin`, `app_is_super_admin`, `app_pode_financeiro`, `app_can_see_pedido/venda/profile`. Políticas novas devem reutilizá-los.
- Escrita sensível (venda, pedido, estoque) vai por RPC `security definer` (`app_criar_venda_unificada`, `criar_pedido_catalogo_*`), não por insert direto.
- Nunca editar migration aplicada; criar a próxima numerada (`041_...`).

## Convenções
- Todo dado filtrado por `organizacao_id`; RLS é a defesa final, mas o service também filtra.
- Dinheiro: `Number`, 2 casas (`src/utils/money.js`).
- UI, mensagens, nomes de função e commits em português.
- Testes em `__tests__/{lib,services,utils,server}/*.test.js`, com `describe`/`it` e mock do supabase quando é service.
- **Autoajuda obrigatória**: qualquer mudança de tela/fluxo → `src/data/autoajudaGuias.js` + prints + `npx vitest run __tests__/lib/autoajuda.test.js __tests__/utils/assistenteConhecimento.test.js`.
- Ignorar no contexto: `dist/`, `mockup*/`, `v2-shots/`, `*.pdf/*.png` na raiz, `_expxagents/`, `squads/`, `agents/`, `mcps/`, `sql_*.sql` (legado).
