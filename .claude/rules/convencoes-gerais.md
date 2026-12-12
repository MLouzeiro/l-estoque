# Convenções Gerais (valem para qualquer agente)

## Formato de response
- Erros: `{ error: "mensagem descritiva em português" }`
- Sucesso: JSON direto sem wrapper — `{ id, name, ... }` ou array `[{...}]`
- Status codes já definidos nos agents (400, 401, 403, 404, 500)

## Datas e números
- Datas sempre em ISO string (`2026-05-30T16:00:00.000Z`) no JSON
- Valores monetários (`estimatedValue`) sempre como `number`, nunca `string`

## Imports
- Sempre usar alias `@/` — nunca caminhos relativos (`../../`)
- Caminhos válidos: `@/lib/prisma`, `@/lib/auth`, `@/constants/*`, `@/types`, `@/components/*`, `@/hooks/*`

## Estrutura de arquivos Next.js
- Route Handlers: `route.ts` com exports nomeados (`GET`, `POST`, `PATCH`, `DELETE`)
- Páginas: `page.tsx` com `export default`
- Layouts: `layout.tsx` com `export default`
- Nunca misturar Pages Router (`_app.tsx`, `_document.tsx`) com App Router

## Async
- Toda chamada Prisma deve ser `await`ed — esquecer `await` causa erros silenciosos
- Route Handlers podem ser `async` diretamente (Next.js suporta)

## Autoajuda (Regra obrigatória)
- Qualquer alteração em telas, botões, rotas ou fluxos do sistema deve atualizar `src/data/autoajudaGuias.js` e, quando houver mudança visual/de tela, regerar os prints em `public/ajuda/prints/` com `npm run ajuda:prints`.
