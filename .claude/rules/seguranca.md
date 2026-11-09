# Regras de Segurança (valem para qualquer agente)

## Nunca expor segredos
- Nunca logar JWT tokens, senhas ou dados sensíveis no console ou em responses de erro
- `console.log(req.headers)` ou similar em API routes expõe o token no log serverless — proibido
- Apenas o hash da senha (`password_hash`) pode ser armazenado; a senha em texto puro nunca

## Nunca confiar no cliente
- `userId` enviado no body da request NUNCA deve ser usado para autorização — sempre extrair do JWT via `getAuthUser()`
- A única excessão: DONO/GESTOR criando um lead para outro vendedor, mas ainda assim validar que o userId alvo existe e é VENDEDOR

## Nunca vazar detalhes internos
- Erros de banco (`PrismaClientKnownRequestError`) nunca devem ser retornados ao cliente — sempre cair no `catch` genérico com 500
- Stack traces nunca aparecem em responses de API, nem em desenvolvimento

## Privilege escalation
- Nenhum endpoint pode permitir que um usuário altere sua própria role para DONO ou GESTOR
- Vendedores desativados (`active: false`) não podem fazer login nem usar a API
