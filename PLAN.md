# PLAN.md

---

## Sprint 1 — Usuário consegue fazer login e ver o board vazio

### Fase 1 — Scaffolding & Database
> Dependências: nenhuma
> Paralelismo: sequencial (Task 1.1 → 1.2)

#### Task 1.1 — Inicialização do projeto
- Agent: Infra
- Input: AGENTS.md com stack e estrutura de pastas
- Output: Projeto Next.js (App Router) inicializado com `package.json` contendo todas as dependências (next, react, tailwindcss, @dnd-kit/core, @dnd-kit/sortable, @tanstack/react-query, prisma, @prisma/client, jsonwebtoken, bcryptjs, jest, @testing-library/react, ts-jest), arquivos `next.config.ts`, `tailwind.config.ts`, `tsconfig.json`, `jest.config.ts`, `.env.example` com `DATABASE_URL` e `JWT_SECRET`, e estrutura completa de pastas vazias conforme AGENTS.md
- Testes críticos:
  - [ ] `npm run dev` sobe sem erros em localhost:3000
  - [ ] `npm test` executa sem quebrar (suite vazia, exit code 0)

#### Task 1.2 — Prisma schema, migration & seed
- Agent: Backend
- Input: Task 1.1 concluída, SPEC.md com modelos e campos
- Output: `prisma/schema.prisma` com modelos `User` (id, email, password, name, role enum [DONO, GESTOR, VENDEDOR], active) e `Lead` (id, name, company, email, phone, estimatedValue Decimal, saasPlan, stage enum [NOVO_LEAD, QUALIFICACAO, REUNIAO_AGENDADA, PROPOSTA_ENVIADA, NEGOCIACAO, FECHADO_GANHO, FECHADO_PERDIDO], userId FK → User, createdAt, updatedAt), `prisma/seed.ts` que cria `admin@admin.com.br` com senha hasheada `admin` e role DONO, migration gerada e aplicada
- Testes críticos:
  - [ ] `npx prisma migrate dev` executa sem erros e cria tabela Users e Leads
  - [ ] `npx prisma db seed` insere admin@admin.com.br com role DONO e senha hasheada

---

### Fase 2 — Core libraries
> Dependências: Fase 1
> Paralelismo: Tasks 2.1, 2.2 e 2.3 em paralelo

#### Task 2.1 — Prisma singleton
- Agent: Backend
- Input: Task 1.2 concluída
- Output: `src/lib/prisma.ts` exportando instância singleton do PrismaClient
- Testes críticos:
  - [ ] Importação retorna instância válida de PrismaClient
  - [ ] Múltiplas importações retornam a mesma instância (singleton)

#### Task 2.2 — JWT auth helpers
- Agent: Backend
- Input: SPEC.md com regras de autenticação JWT
- Output: `src/lib/auth.ts` exportando funções `signToken(payload: {userId: string, role: string}): string`, `verifyToken(token: string): payload | null`, `hashPassword(password: string): Promise<string>`, `comparePassword(password: string, hash: string): Promise<boolean>`, `getAuthUser(request: Request): {userId: string, role: string} | null`
- Testes críticos:
  - [ ] `signToken` gera JWT válido que `verifyToken` decodifica com userId e role corretos
  - [ ] `verifyToken` retorna null para token inválido ou expirado
  - [ ] `hashPassword` + `comparePassword` hasheia e valida senha corretamente

#### Task 2.3 — Constants & types
- Agent: Frontend
- Input: SPEC.md com etapas do pipeline e roles
- Output: `src/constants/pipeline.ts` exportando array `PIPELINE_STAGES` com os 7 estágios na ordem correta e objeto `PIPELINE_STAGE_LABELS` com labels legíveis, `src/constants/roles.ts` exportando enum `ROLES` (DONO, GESTOR, VENDEDOR), `src/types/index.ts` exportando interfaces `Lead`, `User`, `AuthUser`, `MetricsData`, `VendedorPerformance` tipadas conforme campos do schema Prisma
- Testes críticos:
  - [ ] `PIPELINE_STAGES` contém exatamente 7 estágios na ordem do SPEC
  - [ ] Tipos `Lead` e `User` cobrem todos os campos definidos no schema

---

### Fase 3 — M1 Auth API
> Dependências: Fase 2
> Paralelismo: Tasks 3.1 e 3.2 em paralelo

#### Task 3.1 — POST /api/auth/login
- Agent: Backend
- Input: Tasks 2.1, 2.2 concluídas
- Output: `src/app/api/auth/login/route.ts` com POST handler que valida email/senha, retorna `{token, user}` com status 200 ou erro 401, usa `comparePassword` e `signToken` das libs
- Testes críticos:
  - [ ] POST com `admin@admin.com.br` / `admin` retorna 200 com token JWT e user com role DONO
  - [ ] POST com email inexistente ou senha errada retorna 401 com mensagem de erro

#### Task 3.2 — POST /api/auth/register
- Agent: Backend
- Input: Tasks 2.1, 2.2 concluídas
- Output: `src/app/api/auth/register/route.ts` com POST handler protegido (requer token de DONO ou GESTOR), cria usuário com email, senha hasheada, name e role, retorna 201 com user criado ou erro 403/400
- Testes críticos:
  - [ ] DONO ou GESTOR autenticado consegue criar vendedor via POST — retorna 201
  - [ ] Vendedor autenticado tenta criar usuário — retorna 403
  - [ ] POST sem email ou senha — retorna 400 com erro de validação

---

### Fase 4 — M1 Auth Frontend
> Dependências: Fase 3
> Paralelismo: Tasks 4.1 e 4.2 em paralelo

#### Task 4.1 — Login page
- Agent: Frontend
- Input: Task 3.1 concluída, shadcn/ui disponível
- Output: `src/app/login/page.tsx` com formulário de email/senha, validação client-side, chamada POST /api/auth/login, armazenamento do token no localStorage, redirect para /board após login, estilizado com Tailwind + shadcn/ui Input e Button
- Testes críticos:
  - [ ] Formulário renderiza campos de email e senha e botão de submit
  - [ ] Submit com credenciais válidas redireciona para /board
  - [ ] Submit com credenciais inválidas exibe mensagem de erro

#### Task 4.2 — AuthGuard + useAuth hook + providers
- Agent: Frontend
- Input: Tasks 3.1, 3.2 concluídas, Task 2.3 (types)
- Output: `src/hooks/use-auth.ts` com hook que lê token do localStorage e retorna `{user, token, login, logout, isAuthenticated}`, `src/components/layout/auth-guard.tsx` que verifica autenticação e redireciona para /login se não autenticado, `src/app/layout.tsx` atualizado com QueryClientProvider envolvendo children
- Testes críticos:
  - [ ] AuthGuard redireciona para /login quando não há token no localStorage
  - [ ] useAuth retorna user válido quando token está presente no localStorage

---

## Sprint 2 — Dono/Gestor consegue gerenciar leads e vendedores no board Kanban

### Fase 5 — M2 Leads API
> Dependências: Fase 2 (auth middleware)
> Paralelismo: Tasks 5.1, 5.2 e 5.3 em paralelo

#### Task 5.1 — GET/POST /api/leads
- Agent: Backend
- Input: Tasks 2.1, 2.2, 2.3 concluídas
- Output: `src/app/api/leads/route.ts` com GET (lista leads — vendedor vê só os seus via filtro userId, DONO/GESTOR vê todos) e POST (cria lead com validação de nome e email obrigatórios, stage default NOVO_LEAD)
- Testes críticos:
  - [ ] POST com dados válidos retorna 201 com lead criado e stage NOVO_LEAD
  - [ ] POST sem nome ou email retorna 400 com erro de validação
  - [ ] GET de vendedor retorna apenas leads onde userId corresponde ao token

#### Task 5.2 — GET/PATCH/DELETE /api/leads/[id]
- Agent: Backend
- Input: Tasks 2.1, 2.2 concluídas
- Output: `src/app/api/leads/[id]/route.ts` com GET (retorna lead por id — vendedor só acessa se for dono), PATCH (atualiza campos do lead — vendedor só edita os seus), DELETE (remove lead — apenas DONO/GESTOR)
- Testes críticos:
  - [ ] GET por id retorna lead correto para DONO/GESTOR
  - [ ] Vendedor tenta GET de lead de outro vendedor — retorna 403
  - [ ] PATCH atualiza campos com sucesso, retorna lead atualizado

#### Task 5.3 — PATCH /api/leads/move
- Agent: Backend
- Input: Tasks 2.1, 2.2, 2.3 concluídas
- Output: `src/app/api/leads/move/route.ts` com PATCH handler que recebe `{leadId, targetStage}`, valida que targetStage existe em PIPELINE_STAGES, atualiza stage do lead, vendedor só move leads próprios
- Testes críticos:
  - [ ] PATCH com leadId e targetStage válido atualiza stage do lead e retorna 200
  - [ ] PATCH com targetStage inválido retorna 400 com erro
  - [ ] Vendedor tenta mover lead de outro — retorna 403

---

### Fase 6 — M2 Vendedores API
> Dependências: Fase 2 (auth middleware)
> Paralelismo: Tasks 6.1 e 6.2 em paralelo (roda em paralelo com Fase 5)

#### Task 6.1 — GET/POST /api/vendedores
- Agent: Backend
- Input: Tasks 2.1, 2.2 concluídas
- Output: `src/app/api/vendedores/route.ts` com GET (lista vendedores ativos — apenas DONO/GESTOR) e POST (cria vendedor — apenas DONO/GESTOR, usa mesma lógica de registro)
- Testes críticos:
  - [ ] DONO/GESTOR faz GET e recebe lista de vendedores ativos
  - [ ] Vendedor faz GET — retorna 403
  - [ ] POST cria vendedor ativo corretamente

#### Task 6.2 — GET/PATCH /api/vendedores/[id]
- Agent: Backend
- Input: Tasks 2.1, 2.2 concluídas
- Output: `src/app/api/vendedores/[id]/route.ts` com GET (retorna vendedor por id — apenas DONO/GESTOR) e PATCH (atualiza dados ou toggle active — apenas DONO/GESTOR, desativar não deleta)
- Testes críticos:
  - [ ] PATCH com `{active: false}` desativa vendedor sem deletar do banco
  - [ ] Vendedor desativado não aparece em GET /api/vendedores
  - [ ] Vendedor autenticado tenta PATCH — retorna 403

---

### Fase 7 — M2 Frontend (Kanban + Vendedores)
> Dependências: Fases 4, 5, 6
> Paralelismo: Tasks 7.1, 7.2, 7.3 em paralelo → Task 7.4 após 7.1 e 7.3

#### Task 7.1 — Kanban components (Board, Column, Card)
- Agent: Frontend
- Input: shadcn/ui disponível, `@dnd-kit/core` + `@dnd-kit/sortable` instalados
- Output: `src/components/kanban/kanban-board.tsx` com board usando `DndContext` do @dnd-kit, `src/components/kanban/kanban-column.tsx` com coluna droppável com título da etapa e lista de cards, `src/components/kanban/lead-card.tsx` com card exibindo nome, empresa, valor estimado, plano e botões de ação
- Testes críticos:
  - [ ] KanbanBoard renderiza 7 colunas correspondentes aos PIPELINE_STAGES
  - [ ] LeadCard renderiza nome e empresa do lead
  - [ ] Drag de card entre colunas dispara callback com leadId e targetStage

#### Task 7.2 — Vendedores components + page
- Agent: Frontend
- Input: Task 6 concluída, shadcn/ui disponível
- Output: `src/components/vendedores/vendedor-form.tsx` com formulário de criação/edição, `src/components/vendedores/vendedor-table.tsx` com tabela de vendedores e botão desativar, `src/app/vendedores/page.tsx` integrando componentes com proteção AuthGuard (apenas DONO/GESTOR)
- Testes críticos:
  - [ ] Página de vendedores redireciona vendedor para /board
  - [ ] Formulário de criação envia POST /api/vendedores com dados válidos
  - [ ] Botão desativar envia PATCH com `{active: false}`

#### Task 7.3 — Hooks (useLeads + useVendedores)
- Agent: Frontend
- Input: Fases 5, 6 concluídas
- Output: `src/hooks/use-leads.ts` com TanStack Query hooks `useLeads(filters?)` → GET /api/leads, `useCreateLead()` → mutation POST, `useMoveLead()` → mutation PATCH /api/leads/move, `useDeleteLead()` → mutation DELETE, `src/hooks/use-vendedores.ts` com `useVendedores()` → GET /api/vendedores, `useCreateVendedor()` → mutation POST
- Testes críticos:
  - [ ] `useLeads()` retorna lista de leads do endpoint
  - [ ] `useMoveLead().mutate({leadId, targetStage})` chama PATCH /api/leads/move
  - [ ] Mutations invalidam cache relevante após sucesso

#### Task 7.4 — Board page
- Agent: Frontend
- Input: Tasks 7.1, 7.3 concluídas
- Output: `src/app/board/page.tsx` integrando KanbanBoard + useLeads + useMoveLead, com diálogo/modal de criação de lead, attribuição de vendedor via select, drag-and-drop funcional via @dnd-kit movendo leads entre colunas
- Testes críticos:
  - [ ] Board renderiza leads organizados por etapa nas colunas corretas
  - [ ] Drag de card para outra coluna move o lead e atualiza o board
  - [ ] Criar lead via formulário adiciona card na coluna Novo Lead

---

## Sprint 3 — Dono/Gestor consegue ver métricas no dashboard

### Fase 8 — M3 Metrics API
> Dependências: Fases 5, 6
> Paralelismo: nenhum (task única)

#### Task 8.1 — GET /api/metrics
- Agent: Backend
- Input: Fases 5, 6 concluídas
- Output: `src/app/api/metrics/route.ts` com GET protegido (apenas DONO/GESTOR) retornando `{funnel: [{stage, count}], totalValue: number, conversionRate: number, vendedorPerformance: [{vendedorId, vendedorName, leadsCount, totalValue, conversionRate}], avgTimePerStage: [{stage, avgDays}]}` calculados via queries Prisma agregadas
- Testes críticos:
  - [ ] GET com token de DONO retorna objeto com funnel, totalValue, conversionRate, vendedorPerformance e avgTimePerStage
  - [ ] Funnel conta leads corretamente por etapa
  - [ ] Vendedor faz GET — retorna 403
  - [ ] TotalValue é soma correta dos estimatedValue dos leads ativos

---

### Fase 9 — M3 Dashboard Frontend
> Dependências: Fase 8
> Paralelismo: Tasks 9.1 e 9.2 em paralelo

#### Task 9.1 — Dashboard components
- Agent: Frontend
- Input: Task 8.1 concluída, shadcn/ui disponível
- Output: `src/components/dashboard/funnel-chart.tsx` com visualização horizontal do funil por etapa, `src/components/dashboard/metrics-cards.tsx` com cards de totalValue e conversionRate, `src/components/dashboard/performance-table.tsx` com tabela de performance por vendedor
- Testes críticos:
  - [ ] FunnelChart renderiza 7 barras com labels das etapas
  - [ ] MetricsCards exibe totalValue e conversionRate formatados
  - [ ] PerformanceTable renderiza uma linha por vendedor com métricas

#### Task 9.2 — Dashboard page + useMetrics hook
- Agent: Frontend
- Input: Task 8.1 concluída
- Output: `src/hooks/use-metrics.ts` com `useMetrics()` → GET /api/metrics via TanStack Query, `src/app/dashboard/page.tsx` protegida (apenas DONO/GESTOR) integrando FunnelChart, MetricsCards e PerformanceTable com dados do hook
- Testes críticos:
  - [ ] Página de dashboard redireciona vendedor para /board
  - [ ] Dashboard renderiza dados reais do endpoint /api/metrics

---

## Sprint 4 — Sistema integrado e acessível publicamente na Vercel

### Fase 10 — Layout & Navegação
> Dependências: Fases 4, 7, 9
> Paralelismo: nenhum (task única)

#### Task 10.1 — Sidebar, Header & routing
- Agent: Frontend
- Input: Fases 4, 7, 9 concluídas
- Output: `src/components/layout/sidebar.tsx` com links para Board, Dashboard, Vendedores (Dashboard e Vendedores visíveis apenas para DONO/GESTOR), `src/components/layout/header.tsx` com nome do usuário e botão logout, `src/app/page.tsx` atualizado como redirect inteligente (logado → /board, não logado → /login)
- Testes críticos:
  - [ ] Sidebar de DONO mostra Board, Dashboard e Vendedores
  - [ ] Sidebar de Vendedor mostra apenas Board
  - [ ] Logout remove token e redireciona para /login

---

### Fase 11 — Deploy & Validação Final
> Dependências: Fase 10
> Paralelismo: nenhum (task única)

#### Task 11.1 — Deploy na Vercel + validação
- Agent: Infra
- Input: Fase 10 concluída, SPEC.md com constraints de deploy
- Output: Projeto configurado para deploy na Vercel com `vercel.json` (se necessário), DATABASE_URL apontando para Supabase em produção, seed executado no banco de produção, sistema acessível publicamente com HTTPS
- Testes críticos:
  - [ ] `vercel deploy --prod` completa sem erros
  - [ ] Login com admin@admin.com.br funciona em produção
  - [ ] Fluxo completo (login → criar lead → mover no board → ver dashboard) funciona em produção

---

## Resumo de paralelismo e agents

### Tasks que rodam em paralelo

| Momento | Tasks em paralelo |
|---------|------------------|
| Fase 2 | 2.1 (Prisma singleton) + 2.2 (JWT helpers) + 2.3 (Constants & types) |
| Fase 3 | 3.1 (Login route) + 3.2 (Register route) |
| Fase 4 | 4.1 (Login page) + 4.2 (AuthGuard + useAuth) |
| Fases 5+6 | 5.1 + 5.2 + 5.3 (Leads API) + 6.1 + 6.2 (Vendedores API) — **5 tasks simultâneas** |
| Fase 7 (batch 1) | 7.1 (Kanban components) + 7.2 (Vendedores page) + 7.3 (Hooks) |
| Fase 9 | 9.1 (Dashboard components) + 9.2 (Dashboard page) |

### Agents necessários

| Tipo | Quantidade | Responsabilidade |
|------|-----------|-----------------|
| **Infra** | 1 | Scaffolding, deploy, configuração |
| **Backend** | 2 | API routes, auth, Prisma queries, testes de integração |
| **Frontend** | 2 | Componentes, páginas, hooks, testes de renderização |
| **Total** | **5 agents** | Pico de 5 tasks simultâneas nas Fases 5+6 |

### Critérios de conclusão por sprint (comando de verificação)

| Sprint | Critério | Comando |
|--------|---------|---------|
| 1 | Login funcional | `curl -X POST localhost:3000/api/auth/login -d '{"email":"admin@admin.com.br","password":"admin"}'` retorna 200 |
| 2 | CRUD leads/vendedores + board | `npm test` com todos os testes de leads e vendedores passando |
| 3 | Dashboard com métricas | `curl localhost:3000/api/metrics -H "Authorization: Bearer <token>"` retorna funil + métricas |
| 4 | Deploy público | URL pública da Vercel acessível com fluxo completo funcionando |
