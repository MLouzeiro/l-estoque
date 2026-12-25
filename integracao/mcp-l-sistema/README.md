# MCP do L-Sistema

Servidor MCP para usar o L-Sistema pelo Claude (Claude Desktop ou Claude Code).

O servidor entra com um usuário comum do sistema, usando a chave pública do Supabase. Por isso o Claude só vê e altera o que esse usuário já veria nas telas, porque as regras de segurança do banco (RLS) valem igual. Ele não usa chave mestra.

## Ferramentas

| Ferramenta | O que faz | Quem pode usar |
|---|---|---|
| `quem_sou_eu` | Mostra o usuário, o cargo e a empresa | todos |
| `resumo_vendas` | Total, quantidade, ticket médio e vendas por modalidade (hoje, 7d ou 30d) | todos |
| `pedidos_abertos` | Pedidos aguardando, em preparo, prontos ou em entrega | todos |
| `contas_abertas` | Contas de mesa e comanda ainda não fechadas | todos |
| `estoque_baixo` | Produtos no estoque mínimo ou abaixo | todos |
| `buscar_produtos` | Busca produtos pelo nome, com preço e estoque | todos |
| `criar_empresa` | Cria uma empresa cliente com os módulos escolhidos (recusa nome repetido) | só Super Admin |
| `criar_usuario_empresa` | Cria o usuário de uma empresa com senha aleatória (a pessoa define a senha em "Esqueci minha senha") | só Super Admin |
| `liberar_teste` | Libera o teste grátis (todos os módulos) por N dias a partir de hoje (padrão 7) | só Super Admin |
| `uso_empresas` | Situação de uso de cada empresa (ativa, esfriando, em risco, parada, nunca usou), última atividade, usuários e logins | só Super Admin (migration 038) |
| `listar_empresas` | Lista as empresas clientes | Super Admin vê todas |
| `atualizar_empresa` | Muda o status da assinatura ou bloqueia/libera a empresa | só Super Admin |
| `listar_solicitacoes` | Mostra quem pediu para assinar | só Super Admin |
| `atualizar_solicitacao` | Muda o status ou a observação de uma solicitação | só Super Admin |

## Instalação (uma vez)

```bash
cd integracao/mcp-l-sistema
npm install
```

Depois, copie `exemplo.env` para `.env` nesta pasta e preencha os quatro campos:
- **URL e chave pública:** opcionais; se ficarem de fora, o servidor lê `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do `.env` do app.
- **E-mail e senha:** do usuário que o Claude vai usar.

O `.env` fica fora do git.

## Claude Code

Na extensão do VS Code (sem a CLI), crie `.mcp.json` na raiz do projeto (fica fora do git) com `{"mcpServers":{"l-sistema":{"command":"node","args":["integracao/mcp-l-sistema/servidor.mjs"]}}}` e abra uma nova sessão. Com a CLI, rode na raiz do projeto:

```bash
claude mcp add l-sistema -- node integracao/mcp-l-sistema/servidor.mjs
```

## Claude Desktop

No `claude_desktop_config.json` (Configurações → Desenvolvedor → Editar configuração), adicione:

```json
{
  "mcpServers": {
    "l-sistema": {
      "command": "node",
      "args": ["C:/Users/SEU_USUARIO/Documents/Louzeiro/Projeto/l-estoque/integracao/mcp-l-sistema/servidor.mjs"]
    }
  }
}
```

Em seguida, reinicie o Claude Desktop.

## Exemplos de perguntas

- "Quanto vendi nos últimos 7 dias e em qual modalidade?"
- "Tem alguém novo querendo assinar? Marque a solicitação da Joana como em contato."
- "Quais produtos estão acabando?"
- "Suspenda a empresa X por atraso."

## Segurança

- Use um usuário com só as permissões necessárias. O Super Admin tem acesso a tudo.
- A senha fica só no `.env` local. O servidor não grava nada em log.
- Para revogar o acesso, troque a senha do usuário.
