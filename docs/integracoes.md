# Sistemas do L-Sistema e como eles se comunicam

Cada sistema fica em `src/sistemas/<nome>/` e tem duas entradas públicas:
- `index.js`: telas e componentes.
- `regras.js`: serviços e cálculos sem tela. O core e os outros sistemas usam esta entrada para não puxar telas nem criar dependência circular.

Os sistemas conversam de duas formas:
1. **Pelo banco** (fonte única da verdade): RPCs e tabelas do Supabase, com RLS. É o contrato oficial.
2. **Pelo `index.js` ou pelo `regras.js`**, quando um sistema precisa mostrar um componente ou usar uma regra de outro dentro do mesmo app.

Regras:
- Nunca importar arquivo interno de outro sistema: use só `index.js` ou `regras.js`. Telas antigas que ninguém abre mais (`src/pages/Produtos.jsx`, `NotasFiscais.jsx`, `Financeiro.jsx`) também já usam `regras.js`.
- O core (`src/lib`, `src/contexts`, `src/core`, `src/components/v2`, `src/services` compartilhados) não importa telas de sistemas.
- Mudou um contrato abaixo? Crie uma migration nova e atualize esta página.

## Mapa

| Sistema | Pasta | Telas | Agente |
|---|---|---|---|
| Portal | `src/sistemas/portal` | `/` (visitante), `/login`, `/quero-assinar`, `/admin` | `ls-portal` |
| Lanchonete | `src/sistemas/lanchonete` | `/mesas`, `/cozinha`, componentes de lanchonete no `/pdv` | `ls-lanchonete` |
| Estoque/PDV | `src/sistemas/estoque-pdv` | `/pdv`, `/produtos` | `ls-estoque-pdv` |
| Financeiro | `src/sistemas/financeiro` | `/financeiro`, `/saude`, `/notas-fiscais`, modal de NFS-e | `ls-financeiro` |
| Ainda no core (`src/pages`) | — | `/pedidos`, `/catalogo/:slug`, Contratos, OS, CRM, Dashboard, Equipe | — |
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
| `organizacoes.chave_pix`, `pix_tipo`, `pix_titular`, `pix_banco`, `catalogo_pagamentos` | colunas (031/034) | Gestão > Pagamentos e Pix (`/configuracoes/pagamentos`), só admin; PDV edita só a chave | Catálogo, QR da mesa, acompanhamento |
| `catalogo_formas_pagamento`, `catalogo_dados_pix`, `catalogo_informar_pagamento` | RPC (anon) | Catálogo / QR da mesa | Pedidos ("Cliente informou Pix"), nunca marca pago |
| `vendas.agendado_para`, `organizacoes.catalogo_agendamento`/`catalogo_agendamento_horas` | colunas (035) | Catálogo & Pedidos > "Data de retirada no catálogo"; catálogo (`criar_pedido_catalogo_v3`); painel (`pedido_definir_agendamento`) | Painel, cozinha (também encomendas com mais de 24 h), cupom, `/pedido/:id` |
| `catalogo_opcoes_agendamento` | RPC (anon) | Catálogo | modo e antecedência; sem a 035 o catálogo segue na v2 |
| `conciliacoes_bancarias`, `titulo_baixas.conciliacao_id` | tabela + colunas (036) | Financeiro > Conciliação bancária (`financeiro_salvar_conciliacao`, `financeiro_desfazer_conciliacao`) | Financeiro (baixa já conciliada não volta como pendência); sem a 036 a conciliação funciona sem salvar |
| `vendas.sinal_*`, `organizacoes.catalogo_sinal_percentual` | colunas + RPCs (037) | Catálogo & Pedidos (Sinal da encomenda, Confirmar sinal), catálogo e /pedido/:id (`catalogo_informar_sinal`) | Financeiro (título "Sinal de encomenda"; venda lança só o restante); sem a 037 a opção não aparece |
| `admin_uso_empresas()` | RPC somente leitura (038) | Super Admin > Uso e alertas | Lê vendas, estoque, financeiro, CRM, contratos, OS e logins de todas as empresas; só super_admin; sem a 038 a aba pede a migration |
| `caixa_sessoes`, `caixa_movimentos` + `caixa_abrir`/`caixa_movimentar`/`caixa_fechar`/`caixa_sessao_atual` | tabelas só leitura + RPCs (039) | PDV > Frente de caixa (`ControleCaixa`) | Dashboard do PDV (`PainelGestor`, últimos fechamentos); lê `vendas` pagas no período; sem a 039 o botão some |
| `acompanhar_pedido_publico` + broadcast Realtime `pedido:<id>` (evento `pedido_atualizado`, só id/status) | RPC (anon) + gatilho 034 | banco (ao mudar a venda online) | `/pedido/:id` recarrega pela RPC; polling de 10 s como reserva |

## Integrações externas

| Integração | Onde fica | Observação |
|---|---|---|
| MCP para o Claude | `integracao/mcp-l-sistema` | Entra com o login do usuário (respeita a RLS), sem `service_role` |
| Assistente Lia | `integracao/lia` | `npm run lia:exportar` sincroniza os guias |
| NFS-e | `api/nfse.js` + `server/nfse` | Função serverless na Vercel (ver AGENTS.md) |

## Próximas etapas da separação

1. ~~Mover Estoque/PDV e Financeiro para pastas próprias~~ (feito). Depois: Contratos/OS/CRM e Pedidos/Catálogo.
2. **Uma entrada de build por sistema:** cada sistema ganha um `vite.config` próprio ou uma página com só as suas rotas, e é publicado num projeto Vercel próprio. O login continua único, porque todos usam o mesmo Supabase.
3. **O Portal vira o ponto de entrada:** ele mostra os atalhos para os sistemas que a empresa contratou e abre cada um no seu próprio endereço.
