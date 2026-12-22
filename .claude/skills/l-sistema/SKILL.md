---
name: l-sistema
description: Roteiros prontos do L-Sistema (criar migration, criar/alterar tela com Autoajuda e prints, deploy, usar o MCP, trabalhar num sistema separado). Use ao começar qualquer tarefa no projeto l-estoque para seguir o caminho mais curto e economizar token.
---

# L-Sistema: roteiros

Leia `CLAUDE.md` primeiro e não releia o projeto inteiro. Use grep e offset, e abra só os arquivos citados no roteiro.

## Qual agente chamar
| Assunto | Agente |
|---|---|
| Lanchonete (PDV de food, mesas, comanda, cozinha, catálogo) | `ls-lanchonete` |
| Estoque, produtos, PDV de varejo | `ls-estoque-pdv` |
| Financeiro, saúde financeira, IR, NFS-e | `ls-financeiro` |
| Portal, apresentação, Super Admin, planos e adesão | `ls-portal` |
| Contratos entre sistemas, MCP, core compartilhado | `ls-integracao` |
| Banco/RLS · tela · segurança · QA clicando · git | `ls-backend` · `ls-frontend` · `ls-seguranca` · `ls-cliente` · `ls-versionamento` |

## Roteiro: nova migration
1. Veja o próximo número em `CLAUDE.md` (seção Banco) e crie `supabase/migrations/NNN_nome.sql`, idempotente, dentro de `begin; … commit;`.
2. RPC sensível: use `security definer` com `set search_path = ''`, `revoke … from public` e grant mínimo. Políticas novas reutilizam `app_is_super_admin`, `app_is_org_admin` e `app_can_access_org`.
3. Quando der, valide em PGlite (no scratchpad). Nunca edite uma migration aplicada.
4. Atualize a linha da migration em `CLAUDE.md` com **pendente no remoto** e passe o passo a passo ao usuário (SQL Editor → colar → Run → consulta de conferência).

## Roteiro: tela nova ou alterada
1. Tela de um sistema separado fica em `src/sistemas/<nome>/telas/`, com service na própria pasta e exportada pelo `index.js`. Telas ainda não separadas ficam em `src/pages/v2/`, com service em `src/services/`. Contratos entre sistemas: `docs/integracoes.md`. Cálculos puros vão em `src/utils/`, com teste.
2. Registre a rota em `src/App.jsx` com `ModuloRoute modulo="…"` e o item de menu em `src/components/v2/AppShell.jsx`.
3. Autoajuda é obrigatória: guia em `src/data/autoajudaGuias.js`, print em `public/ajuda/prints/` (Playwright em `.qa-tmp/` ou `npm run ajuda:prints`) e depois `npx vitest run __tests__/lib/autoajuda.test.js __tests__/utils/assistenteConhecimento.test.js`.
4. Verificação: `npx vitest run`, `npm run build`, `npx eslint <arquivos tocados>` (o lint tem erros antigos: compare com `git stash`).

## Roteiro: deploy
1. A árvore precisa estar limpa, com testes e build verdes. Confirme que as migrations novas já foram aplicadas no remoto.
2. `git push -u origin <branch>`. Se `origin/main` for ancestral, rode também `git push origin HEAD:main`.
3. `npx vercel --prod --yes` (projeto `l-sistema`). O push não dispara deploy sozinho; se a permissão bloquear o comando, peça ao usuário para rodá-lo. Depois, rode um smoke test com Playwright em https://l-sistema.vercel.app (login e `/quero-assinar`).

## Roteiro: MCP (Claude usando o sistema)
- O código fica em `integracao/mcp-l-sistema/` (ferramentas em `ferramentas.mjs`, testes em `__tests__/server/mcpFerramentas.test.js`).
- Ele entra com o usuário do `.env` local e respeita a RLS. Ferramenta nova: lógica em `ferramentas.mjs` e registro em `servidor.mjs`.

## Regras fixas
- Dados de teste sempre com prefixo `QA-`, só na org de QA (`.env.test`), e limpos no fim.
- Nunca commitar `.env*` nem `.qa-tmp/`, e nunca logar token ou senha.
- UI, mensagens e commits em português. Respostas curtas.
