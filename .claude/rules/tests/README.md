# Regras de Testes (Jest, RTL)

Aplica para: `__tests__/**`

## Organização
- `__tests__/api/` → testes de integração das API Routes
- `__tests__/lib/` → testes unitários de libs (auth.ts, utils.ts)
- `__tests__/hooks/` → testes de hooks React
- Nomes de arquivo: `{modulo}.test.ts` (backend) ou `{modulo}.test.tsx` (frontend)

## Estrutura dos testes
- Usar `describe` + `it` blocks — nunca `test()` no nível superior
- `describe("/api/leads")` para agrupar por endpoint, `it("retorna 401 sem token")` para cenários

## Auth em testes de API
- Gerar JWT real com `signToken({ userId, role })` de `@/lib/auth` — NUNCA mockar
- Incluir header `Authorization: Bearer ${token}` nas requests
- Testar com tokens de DONO, GESTOR e VENDEDOR para validar RBAC

## Cleanup
- Deletar ou desativar registros criados entre testes (`afterEach` ou `afterAll`)
- Nunca assumir que o banco está vazio — limpar dados de seed também se necessário

## Cobertura mínima por endpoint
1. Não autenticado → 401
2. VENDEDOR acessando recurso alheio → 403
3. VENDEDOR acessando próprio recurso → 200
4. DONO/GESTOR acessando qualquer recurso → 200
5. Dados inválidos → 400
