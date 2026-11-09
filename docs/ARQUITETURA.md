# Arquitetura do L-ESTOQUE PRO

## 1. Providers (Ordem de aninhamento)

```
main.jsx
  └── AuthProvider           (user, empresa, permissoes, bloqueado, signOut)
      └── EmpresaProvider    (empresaAtiva, listaEmpresas, loading)
          └── ThemeProvider  (theme, toggleTheme)
              └── App.jsx    (Router + Routes)
```

### AuthProvider (`src/contexts/AuthContext.jsx`)
- Gerencia usuário logado via Supabase Auth
- Carrega perfil ( `perfis` ), permissões, empresa e status de bloqueio
- Expõe: `user`, `empresa`, `loading`, `bloqueado`, `permissoes`, `signOut`

### EmpresaProvider (`src/contexts/EmpresaContext.jsx`)
- Carrega lista de empresas ( `organizacoes` )
- Usuários comuns veem apenas sua empresa; super admins veem todas
- Super admin pode usar "modo espião" via `localStorage`
- Expõe: `empresaAtiva`, `setEmpresaAtiva`, `listaEmpresas`, `loading`

## 2. Sistema de Rotas

```
PÚBLICAS (sem login):
  /login                          → Login.jsx
  /reset-senha                    → ResetSenha.jsx
  /catalogo/:organizacaoSlug      → Catalogo.jsx (público)

PROTEGIDAS (requer login):
  /sem-empresa                    → SemEmpresa.jsx (sem header)
  /                               → Dashboard.jsx
  /financeiro                     → Financeiro.jsx
  /produtos                       → Produtos.jsx
  /contratos                      → Contratos.jsx
  /contratos/:id                  → ContratoDetalhesV2.jsx
  /ordens-servico                 → OrdensServico.jsx
  /ordens-servico/nova            → NovaOrdemServico.jsx
  /ordens-servico/:id             → DetalhesOrdemServico.jsx
  /catalogo/:organizacaoSlug     → Catalogo.jsx (protegido)
  /pedidos                        → GerenciarPedidos.jsx
  /relatorios                     → Relatorios.jsx
  /relatorioscontratos            → RelatorioContratos.jsx
  /perfil                         → Perfil.jsx
  /equipe                         → GerenciarEquipe.jsx
  /admin (super_admin)            → Admin.jsx
  /admin/empresa/:id             → DetalhesEmpresa.jsx

FULLSCREEN (sem header):
  /pdv                            → Pdv.jsx
```

## 3. Multi-tenancy

Cada registro nas tabelas possui `organizacao_id` (UUID) referenciando `organizacoes(id)`.

**Fluxo de isolamento:**
1. Usuário loga → `AuthProvider` carrega `perfis.organizacao_id`
2. `EmpresaProvider` filtra `organizacoes` pelo perfil
3. Páginas usam `getOrganizacaoID(perfil)` para filtrar todas as queries
4. Super admin tem `localStorage.setItem('admin_selected_org', id)` para "modo espião"

## 4. Controle de Permissões

- `perfis.cargo`: `super_admin`, `admin`, `vendedor`, etc.
- `perfis.permissoes`: Array de strings `['financeiro', 'estoque', 'pdv', 'contratos']`
- `perfis.nivel`: Nível hierárquico
- Header verifica `temAcesso(modulo)` para exibir/ocultar links

## 5. Fluxos de Dados

### Catálogo → Pedido → Pagamento
```
Cliente → /catalogo/:slug → Adiciona ao carrinho → Checkout
  → Cria registro em `pedidos` com status "pendente"
  → Gera PIX → Cliente paga → Mercado Pago envia webhook
  → mercadopago-webhook (Edge Function) atualiza `pedidos.status = "pago"`
  → Notificação em tempo real via Supabase Realtime
```

### Laboratório → Financeiro
```
Laboratório → POST /webhook-lab (Edge Function)
  → Valida token_integracao em `organizacoes`
  → Cria lançamento em `despesas` (tipo: entrada, categoria: Laboratório)
  → Registra em `integracao_lab`
```

### Ordem de Serviço
```
Usuário → /ordens-servico/nova
  → Preenche dados do cliente + itens (serviços/peças do estoque)
  → Cria registro em `ordens_servico` + `ordem_servico_itens`
  → Botão "Iniciar" → status: em_andamento
  → Botão "Concluir" → status: concluida (trigger registra histórico)
  → Botão "PDF" → gera documento com jsPDF
```

## 6. Integrações

| Integração | Tipo | Descrição |
|-----------|------|-----------|
| Supabase Auth | Auth | Email/senha, reset de senha |
| Supabase DB | Banco | Todas as queries |
| Supabase Realtime | Tempo real | Notificações de pedidos |
| Mercado Pago | Pagamento | Webhook para confirmação PIX |
| Asaas | Cobrança | Geração de boletos/PIX (sandbox) |
| Tesseract.js | OCR | Leitura de boletos |
| html5-qrcode | Scanner | Leitura QR Code |

## 7. Edge Functions

As Edge Functions rodam em Deno no Supabase e usam `SUPABASE_SERVICE_ROLE_KEY` para acesso irrestrito ao banco.

### webhook-lab
- Recebe dados de exames de laboratório via POST
- Valida token de integração
- Cria lançamento financeiro
- Registra integração

### mercadopago-webhook
- Recebe notificações de pagamento do Mercado Pago
- Consulta status do pagamento na API MP
- Atualiza pedido como pago
