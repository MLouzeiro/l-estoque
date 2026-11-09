# Regras de Backend (API Routes, Prisma, Auth)

Aplica para: `src/app/api/**`, `src/lib/**`, `prisma/**`

## Tenant isolation (nunca esquecer)
- Toda query Prisma em leads DEVE ter `where` filtrando por userId quando o perfil for VENDEDOR
- DONO/GESTOR ignoram o filtro e veem tudo
- O filtro é aplicado DEPOIS de confirmar a role via JWT, nunca antes

## Validação de stage
- `targetStage` no PATCH /api/leads/move deve existir em `PIPELINE_STAGES` — validar com `PIPELINE_STAGES.includes(targetStage)`
- A ordem do array `PIPELINE_STAGES` é a ordem canônica do pipeline

## Soft delete
- Usuários (vendedores) nunca são deletados do banco — usar `PATCH { active: false }`
- Leads atualmente não têm soft delete; se for adicionar, é TAMBÉM soft delete

## Email validation
- Validar email com regex básico NO BACKEND antes de salvar: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
- Frontend pode validar também, mas backend NUNCA confia na validação do cliente
