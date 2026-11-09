# CRM SaaS Sales Board
> CRM simples em formato Kanban para gerenciar vendas de SaaS em software houses, resolvendo o problema de ferramentas complexas com baixa adoção pela equipe comercial.

## Stack
| Camada | Tecnologia |
|--------|------------|
| Framework | Next.js (App Router) |
| Frontend | React via Next.js + Tailwind CSS + shadcn/ui |
| Backend | Next.js API Routes (Route Handlers) |
| Banco de dados | Supabase (PostgreSQL) via Prisma (SQLite local para dev) |
| ORM | Prisma |
| Autenticação | JWT (implementação própria via API Routes) |
| Estado/Cache | TanStack Query (React Query) |
| Hospedagem | Vercel |

## Estrutura de pastas

```
/
├── prisma/
│   ├── schema.prisma          # Schema do banco, modelos e relações
│   ├── seed.ts                # Seed do admin@admin.com.br
│   └── migrations/            # Migrations geradas pelo Prisma
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Layout raiz com providers
│   │   ├── page.tsx           # Landing/redirect pós-login
│   │   ├── login/
│   │   │   └── page.tsx       # Tela de login
│   │   ├── board/
│   │   │   └── page.tsx       # Kanban board de pipeline
│   │   ├── dashboard/
│   │   │   └── page.tsx       # Dashboard de métricas
│   │   ├── vendedores/
│   │   │   └── page.tsx       # Gestão de vendedores
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── login/route.ts     # POST login, gera JWT
│   │       │   └── register/route.ts  # POST registro (protegido)
│   │       ├── leads/
│   │       │   ├── route.ts           # GET lista, POST cria
│   │       │   └── [id]/route.ts      # GET, PATCH, DELETE lead
│   │       ├── leads/move/
│   │       │   └── route.ts           # PATCH mover lead de etapa
│   │       ├── vendedores/
│   │       │   ├── route.ts           # GET lista, POST cria
│   │       │   └── [id]/route.ts      # GET, PATCH vendedor
│   │       └── metrics/
│   │           └── route.ts           # GET métricas do dashboard
│   ├── components/
│   │   ├── ui/                # Componentes shadcn/ui
│   │   ├── kanban/            # Coluna, Card, Board
│   │   ├── dashboard/         # Cards de métricas, gráficos
│   │   ├── vendedores/        # Formulários e tabelas
│   │   └── layout/            # Sidebar, Header, AuthGuard
│   ├── lib/
│   │   ├── prisma.ts          # Instância singleton do Prisma Client
│   │   ├── auth.ts            # Helpers JWT (sign, verify, middleware)
│   │   └── utils.ts           # Funções utilitárias
│   ├── hooks/                 # Custom hooks (useAuth, useLeads, etc.)
│   ├── types/                 # Tipagens TypeScript (Lead, User, etc.)
│   └── constants/             # Etapas do pipeline, roles, etc.
├── __tests__/
│   ├── api/                   # Testes de integração das rotas
│   │   ├── auth.test.ts
│   │   ├── leads.test.ts
│   │   ├── vendedores.test.ts
│   │   └── metrics.test.ts
│   └── lib/                   # Testes unitários (auth helpers, utils)
│       ├── auth.test.ts
│       └── utils.test.ts
├── .env                       # Variáveis de ambiente (DATABASE_URL, JWT_SECRET)
├── .env.example               # Template das variáveis
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
├── SPEC.md
└── AGENTS.md
```

## Como rodar localmente

```bash
# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com DATABASE_URL e JWT_SECRET

# Rodar migrations e seed
npx prisma migrate dev
npx prisma db seed

# Rodar em modo desenvolvimento
npm run dev
```

## Padrões de código

- Nomenclatura de arquivos: kebab-case para componentes (`lead-card.tsx`), camelCase para utilitários (`auth.ts`)
- Nomenclatura de variáveis e funções: camelCase para variáveis e funções, PascalCase para componentes React e tipos/interfaces
- Estrutura de endpoints: `/api/{recurso}` para lista/criação, `/api/{recurso}/[id]` para item específico, verbos HTTP semânticos (GET, POST, PATCH, DELETE)
- Estrutura de componentes: um componente por arquivo, export default para páginas, export nomeado para componentes reutilizáveis
- Tipagem: TypeScript strict mode, todas as props e retornos de API tipados, usar tipos do Prisma gerados (`Prisma.Lead`)

## TDD

- Framework backend: Jest
- Framework frontend: Jest + React Testing Library
- Onde ficam os testes: `__tests__/api/` (integração), `__tests__/lib/` (unitários)
- Regra: todo endpoint de API e helper de auth deve ter pelo menos 1 teste antes da implementação
- Testes críticos deste projeto:
  - [ ] Login com credenciais válidas retorna JWT; credenciais inválidas retornam 401
  - [ ] Lead criado sem nome ou email retorna erro de validação; criado com dados válidos é persistido
  - [ ] Vendedor faz GET /api/leads e recebe apenas leads atribuídos a ele; Dono/Gestor recebe todos
  - [ ] PATCH /api/leads/move atualiza etapa do lead; etapa inválida retorna erro
  - [ ] GET /api/metrics retorna funil, valor total, taxa de conversão e performance por vendedor corretos

## Nunca fazer

- Nunca implementar drag-and-drop sem biblioteca — usar `@dnd-kit/core` + `@dnd-kit/sortable` para o Kanban
- Nunca usar estado em memória para dados persistentes — tudo vai para o banco via Prisma
- Nunca permitir que vendedores acessem dados de outros vendedores — middleware deve filtrar por userId
- Nunca comitar `.env` com credenciais reais — usar `.env.example` como template
- Nunca adicionar notificações, upload de arquivos, integrações externas ou app mobile — fora do escopo da v1

## Regras por submódulo

### M1 — Autenticação (backend-auth, frontend-auth)
- **JWT**: token em `Authorization: Bearer` header; `localStorage` chave `crm_token`
- **Hash**: bcryptjs com 10 rounds — nunca md5, sha1 ou plain text
- **Registro**: só DONO/GESTOR podem criar usuários; VENDEDOR não pode criar outros vendedores
- **Logout**: apenas limpar `localStorage` e redirect — sem invalidar token no backend (JWT stateless)

### M2 — Pipeline & Leads (backend-crud, frontend-kanban, frontend-core)
- **Leads**: VENDEDOR cria lead com `userId` próprio; DONO/GESTOR podem escolher o vendedor
- **Movimentação**: `PATCH /api/leads/move` valida `targetStage` em `PIPELINE_STAGES`; VENDEDOR só move leads próprios
- **Pipeline**: 7 etapas fixas na ordem do array `PIPELINE_STAGES` — não reordenar
- **Soft delete**: vendedores usam `active: false`; DONO/GESTOR nunca são deletados/desativados via API

### M3 — Dashboard & Métricas (backend-metrics, frontend-admin)
- **Acesso**: rota e páginas exclusivas para DONO/GESTOR — VENDEDOR recebe 403 ou redirect
- **Cálculos**: `totalValue` soma `estimatedValue` onde stage ≠ FECHADO_PERDIDO; `conversionRate` = ganhos / (ganhos + perdidos)
- **Cache**: dashboard pode ter `staleTime` maior (30s+) por ser menos crítico em tempo real

### Infra & Setup (infra)
- **Banco**: SQLite em dev (`file:./dev.db`), PostgreSQL/Supabase em prod via `DATABASE_URL`
- **Seed**: `admin@admin.com.br` / `admin` com role DONO — hasheado com bcryptjs
- **Migrations**: versionadas com `npx prisma migrate dev`; nunca editar SQL gerado manualmente
- **Deploy**: Vercel + Supabase; `DATABASE_URL` configurada como env var no projeto Vercel

### RAG — Sistema de Memória (aprendizado contínuo)
- **Banco**: SQLite em `.claude/rag.db` via `better-sqlite3`
- **Scripts em `.claude/scripts/`**:
  - `embedding.ts` — Funções `computeEmbedding` (bigram hash 128d) e `cosineSimilarity`
  - `rag-db.ts` — Singleton SQLite, schema `knowledge`, funções `insertKnowledge`, `searchSimilar`, `getAllKnowledge`
  - `summarize.ts` — Extrai aprendizados de docs (.md) em 4 categorias (bug, decisao_arquitetura, padrao_time, nao_funcionou) e insere no RAG
  - `embed.ts` — Lê diretório/arquivo, chunk, embedding, INSERT (dedup por path)
  - `search.ts` — `npx ts-node -P tsconfig.rag.json .claude/scripts/search.ts <query>` — busca top-5 similar
- **Plugin hooks** (`.opencode/plugin/agent-hooks.ts`):
  - `event` → monitora sessões e mensagens assistant completadas
  - `experimental.session.compacting` → injeta 3 chunks RAG relevantes como contexto de compactação
- **Como usar**: `npx ts-node -P tsconfig.rag.json .claude/scripts/embed.ts <dir|file>` para popular; `search.ts` para consultar
- **`.gitignore`**: `*.db` já cobre `rag.db`

## Decisões em aberto

- [ ] Nome do sistema e logo/branding
