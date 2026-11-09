# SPEC.md — CRM SaaS Sales Board

## Problema

A software house utiliza uma ferramenta de CRM complexa demais, o que resulta em baixa adoção pela equipe comercial. Não existe uma ferramenta simples e direta para acompanhar a evolução das vendas, causando perda de visibilidade sobre o pipeline e a performance dos vendedores.

## Usuários

| Perfil | Acesso |
|--------|--------|
| **Dono** | Vê todos os leads, negociações e métricas de todos os vendedores |
| **Gestor do time comercial** | Mesmo acesso do Dono — visão completa do pipeline |
| **Vendedor** | Vê apenas leads e negociações atribuídos a ele mesmo |

## Funcionalidades

### Essenciais

- **Autenticação** — Login com email/senha (JWT), controle de perfil (Dono, Gestor, Vendedor)
- **Board Kanban de Pipeline** — Colunas: Novo Lead → Qualificação → Reunião Agendada → Proposta Enviada → Negociação → Fechado (Ganho) / Fechado (Perdido)
- **Gestão de Leads** — CRUD com campos: nome, empresa, email, telefone, valor estimado, plano/SaaS de interesse, etapa do pipeline, vendedor responsável
- **Gestão de Vendedores** — CRUD de vendedores (Dono/Gestor podem criar, editar, desativar)
- **Atribuição de Leads** — Dono/Gestor atribuem leads a vendedores; vendedor pode ser reatribuído
- **Movimentação no Pipeline** — Mover leads entre etapas via botões (não drag-and-drop na v1)
- **Dashboard de Métricas** — Funil de vendas visual, valor total em negociação, taxa de conversão (ganho vs. perdido), performance por vendedor, tempo médio por etapa
- **Controle de Acesso** — Vendedores veem apenas seus dados; Dono/Gestor veem tudo

### Fora do escopo (v2+)

- Notificações (email/push)
- Upload de arquivos/propostas
- Integrações (WhatsApp, email, calendário)
- Aplicativo mobile
- Drag-and-drop com implementação customizada (usar sempre biblioteca `@dnd-kit`)
- Histórico/auditoria de mudanças
- Relatórios exportáveis (Excel/PDF)

## Módulos

### M1 — Autenticação & Usuários

- Registro e login com email/senha
- Geração e validação de JWT
- Middleware de proteção de rotas
- Perfis: Dono, Gestor, Vendedor
- CRUD de vendedores (apenas Dono/Gestor)

### M2 — Pipeline & Leads (Board Kanban)

- CRUD de leads com todos os campos
- Listagem em formato Kanban por etapa
- Movimentação de leads entre etapas (botões "Mover para próxima etapa" / "Mover para etapa anterior")
- Atribuição de vendedor a lead
- Filtros por vendedor e por etapa
- Vendedor só enxerga leads onde é responsável

### M3 — Dashboard & Métricas

- Visão de funil: quantidade de leads por etapa
- Valor total em negociação (soma dos valores estimados dos leads ativos)
- Taxa de conversão: leads ganhos vs. perdidos
- Performance por vendedor: leads no pipeline, valor negociando, taxa de conversão individual
- Tempo médio de permanência em cada etapa do pipeline
- Acesso restrito a Dono e Gestor

## Stack

| Camada | Tecnologia | Justificativa |
|--------|-----------|---------------|
| **Framework** | Next.js (App Router) | Fullstack, API Routes nativas, deploy simples na Vercel |
| **Frontend** | React via Next.js + Tailwind CSS + shadcn/ui | Componentes prontos, estilização rápida |
| **Backend** | Next.js API Routes (Route Handlers) | Serverless, nativo da Vercel |
| **Banco de dados** | Supabase (PostgreSQL) | Hosted, auth opcional, SQL direto, escala quando precisar |
| **ORM** | Prisma | Schema declarativo, migrations, tipagem, fácil migração entre bancos |
| **Autenticação** | JWT (implementação própria via API Routes) | Login simples email/senha |
| **Estado/Cache** | TanStack Query (React Query) | Cache e refetch automático para dashboard |
| **Hospedagem** | Vercel | Deploy integrado, HTTPS, domínio |

## Constraints técnicas

- **Deploy na Vercel** — sistema deve estar acessível publicamente até o fim da imersão
- **Banco via Prisma** — usar Prisma desde o início para facilitar migração futura (Supabase é o alvo; se Supabase não estiver disponível na hora, usar SQLite localmente com mesmo schema Prisma e migrar depois)
- **Serverless** — rotas são serverless functions na Vercel, evitar state em memória, usar banco para tudo
- **Sem drag-and-drop** — usar botões para mover leads entre etapas (reduz complexidade)
- **Responsivo** — interface deve funcionar em desktop (mobile não é prioridade da v1, mas não deve quebrar)

## Critérios de aceitação

### Autenticação

- [ ] Dono/Gestor consegue fazer login e ver todos os dados
- [ ] Vendedor consegue fazer login e ver apenas seus leads
- [ ] Token JWT é validado em todas as rotas protegidas
- [ ] Rota não autenticada retorna 401

### Pipeline & Leads

- [ ] Board Kanban exibe leads organizados por etapa
- [ ] Lead pode ser criado com todos os campos obrigatórios
- [ ] Lead pode ser movido entre etapas via botão
- [ ] Lead pode ser atribuído a um vendedor (Dono/Gestor)
- [ ] Lead não pode ser criado sem nome e email (validação)
- [ ] Vendedor só visualiza leads atribuídos a ele
- [ ] Etapas do pipeline são fixas: Novo Lead, Qualificação, Reunião Agendada, Proposta Enviada, Negociação, Fechado (Ganho), Fechado (Perdido)

### Dashboard

- [ ] Funil exibe contagem de leads por etapa
- [ ] Valor total em negociação está correto (soma dos leads ativos)
- [ ] Taxa de conversão reflete ganhos vs. perdidos
- [ ] Métricas por vendedor estão corretas
- [ ] Tempo médio por etapa é calculado corretamente
- [ ] Dashboard é visível apenas para Dono e Gestor

### Gestão de Vendedores

- [ ] Dono/Gestor pode criar novo vendedor
- [ ] Dono/Gestor pode desativar vendedor (sem deletar)
- [ ] Vendedor desativado não aparece na listagem de atribuição
- [ ] Vendedor não pode acessar gestão de vendedores

## Decisões em aberto

- **Logo/branding:** definir nome do sistema e se terá logo customizado

## Decisões tomadas

- **Seed data:** não — banco inicia vazio
- **Primeiro usuário:** seed script cria `admin@admin.com.br` com senha `admin` e perfil Dono. Rotas de registro são protegidas — apenas Dono/Gestor podem criar novos usuários
