# Sistemas do L-Sistema e como eles se comunicam

Cada sistema fica em `src/sistemas/<nome>/` e expõe **só** o que outros podem usar pelo `index.js`.

Os sistemas conversam de duas formas:
1. **Pelo banco** (fonte única da verdade): RPCs e tabelas do Supabase, com RLS. É o contrato oficial.
2. **Pelo `index.js`**, quando um sistema precisa mostrar um componente ou usar uma regra de outro dentro do mesmo app.

Regras:
- Nunca importar arquivo interno de outro sistema. A exceção são as regras puras, sem tela, que o core pode importar direto. Por exemplo, `foodConfig.js` é importado por `src/services/empresaService.js`.
- O core (`src/lib`, `src/contexts`, `src/core`, `src/components/v2`, `src/services` compartilhados) não importa telas de sistemas.
- Mudou um contrato abaixo? Crie uma migration nova e atualize esta página.

## Mapa

| Sistema | Pasta | Telas | Agente |
|---|---|---|---|
| Portal | `src/sistemas/portal` | `/` (visitante), `/login`, `/quero-assinar`, `/admin` | `ls-portal` |
| Lanchonete | `src/sistemas/lanchonete` | `/mesas`, `/cozinha`, componentes de lanchonete no `/pdv` | `ls-lanchonete` |
| Estoque/PDV (ainda em `src/pages`) | — | `/pdv`, `/produtos`, `/pedidos`, `/catalogo/:slug` | `ls-estoque-pdv` |
| Financeiro (ainda em `src/pages`) | — | `/financeiro`, `/saude`, `/notas-fiscais` | `ls-financeiro` |
| Core compartilhado | `src/lib`, `src/contexts`, `src/core`, `src/components/v2`, `src/services` | menu, login, tema | `ls-integracao` |

## Contratos pelo banco

| Contrato | Tipo | Quem escreve | Quem lê / reage |
|---|---|---|---|
| `criar_pedido_unificado` / `app_criar_venda_unificada` | RPC | PDV, Lanchonete | Cozinha (realtime em `vendas`), Financeiro |
| `criar_pedido_catalogo_v2` / `_mesa` | RPC (anon, com rate limit) | Catálogo público, QR da mesa | Pedidos, Cozinha |
| `pedido_atualizar_status`, `pedido_confirmar_pagamento`, `pedido_cancelar` | RPC | Cozinha, Pedidos, PDV | todos, via realtime em `vendas` |
| `listar_contas_abertas`, `fechar_conta` | RPC | PDV (Lanchonete) | Mesas (o gatilho libera a mesa) |
| `vendas` (insert/update) → `mesas.status` | gatilhos 024/027 | banco | Mesas (realtime em `mesas`) |
| `listar_mesas_salao` | RPC | — | Mesas |
| `organizacoes.food_config` | coluna jsonb | Lanchonete (`ConfigLanchonete`), só admin | PDV, Cozinha, Pedidos |
| `organizacoes.modulos`, `plano_id`, `valor_mensal_fixo` | colunas | Portal (Super Admin) | menu de todos (`temModulo`), cobrança |
| `solicitar_adesao` → `solicitacoes_adesao` | RPC (anon) + tabela | Portal (`/quero-assinar`) | Portal (Super Admin), MCP |
| `planos`, `modulos_precos` | tabelas | Portal (Super Admin) | Portal (apresentação, cobrança) |

## Integrações externas

| Integração | Onde fica | Observação |
|---|---|---|
| MCP para o Claude | `integracao/mcp-l-sistema` | Entra com o login do usuário (respeita a RLS), sem `service_role` |
| Assistente Lia | `integracao/lia` | `npm run lia:exportar` sincroniza os guias |
| NFS-e | `api/nfse.js` + `server/nfse` | Função serverless na Vercel (ver AGENTS.md) |

## Próximas etapas da separação

1. **Mover para pastas próprias:** Estoque/PDV e Financeiro para `src/sistemas/estoque-pdv` e `src/sistemas/financeiro`, cada um com seu `index.js`.
2. **Uma entrada de build por sistema:** cada sistema ganha um `vite.config` próprio ou uma página com só as suas rotas, e é publicado num projeto Vercel próprio. O login continua único, porque todos usam o mesmo Supabase.
3. **O Portal vira o ponto de entrada:** ele mostra os atalhos para os sistemas que a empresa contratou e abre cada um no seu próprio endereço.
