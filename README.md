# L-ESTOQUE PRO

Sistema integrado de gestão empresarial multi-empresa com módulos de **Estoque**, **Financeiro**, **PDV**, **Contratos**, **Catálogo Online**, **Ordens de Serviço** (com assinatura digital), **CRM** (clientes, pipeline Kanban, tarefas) e **Relatórios**.

## Stack

| Tecnologia | Versão | Uso |
|-----------|--------|-----|
| React | 19 | UI |
| Vite | 7 | Build |
| Tailwind CSS | 4 | Estilização |
| Supabase | 2.x | Auth + Banco + Edge Functions |
| Recharts | 3.x | Gráficos |
| jsPDF | 4.x | Geração de PDF |
| Lucide React | 0.562 | Ícones |
| Tesseract.js | 7 | OCR |
| html5-qrcode | 2.x | Scanner QR Code |
| xlsx | 0.18 | Exportação Excel |

## Funcionalidades

- **Multi-empresa**: Cada organização vê apenas seus dados. Super admin tem visão global e modo "espião".
- **Estoque**: Produtos, categorias, marcas, controle por unidade, movimentação, alertas de estoque baixo e validade.
- **Financeiro**: Lançamentos (receitas/despesas), OCR de boletos, scanner QR Code, gráficos, formas de pagamento, integração Asaas.
- **PDV**: Ponto de venda completo com carrinho, geração PIX (EMV padrão), múltiplos pagamentos, impressão, som de notificação.
- **Contratos**: Gestão de contratos com itens/parcelas, relatórios financeiros, dashboard mensal.
- **Ordens de Serviço**: Criação, acompanhamento, histórico de status, vincular produtos do estoque, assinatura digital interna e pública (link com token), evidências (IP, data/hora), PDF profissional com logo.
- **CRM**: Cadastro de clientes com KPIs, pipeline de vendas Kanban (5 etapas), histórico de contatos, tarefas e follow-ups com prioridades e filtros.
- **Catálogo Público**: Loja online por empresa, carrinho, checkout, PIX, notificação de pedidos, webhook Mercado Pago.
- **Equipe/Permissões**: Convite de usuários, cargos, permissões por módulo.
- **Relatórios**: Financeiros, contratos, exportação XLS/PDF.
- **Integração Laboratorial**: Webhook para exames → lançamento financeiro automático.
- **Tema**: Dark/Light mode com Tailwind.

## Estrutura do Projeto

```
l-sistema/
├── src/
│   ├── components/     # Componentes reutilizáveis (Header, modais, etc.)
│   ├── contexts/       # Providers globais (Auth, Empresa, Theme)
│   ├── pages/          # Páginas (cada uma mapeia uma rota)
│   ├── services/       # Camada de serviços (queries Supabase)
│   ├── lib/            # Configurações (supabaseClient, paymentService)
│   ├── utils/          # Helpers (authHelper)
│   └── styles/         # CSS específico de páginas
├── supabase/
│   └── functions/      # Edge Functions (webhook-lab, mercadopago-webhook)
├── docs/               # Documentação adicional
├── sql_ordens_servico.sql
├── .env.example
├── vite.config.js
└── vercel.json
```

## Setup Local

```bash
# 1. Clone o repositório
git clone <seu-repo>
cd l-sistema

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env
# Edite .env com suas credenciais do Supabase

# 4. Execute o SQL das tabelas no Supabase
# Abra o Dashboard > SQL Editor e cole o conteúdo de sql_ordens_servico.sql

# 5. Inicie o servidor de desenvolvimento
npm run dev
```

## Deploy (Vercel)

O projeto já está configurado para deploy no Vercel (ver `vercel.json` com SPA rewrites).

1. Conecte o repositório no Vercel
2. Adicione as variáveis de ambiente no Dashboard do Vercel
3. Deploy automático na branch principal

## Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `VITE_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Sim | Anon key do Supabase |
| `VITE_MASTER_PASSWORD` | Não | Senha master para operações admin |

## Licença

Desenvolvido por **Marcio Louzeiro**.
