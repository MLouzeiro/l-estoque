# Sistema de Edições - L-ESTOQUE PRO

O sistema de edições permite criar versões separadas do sistema, cada uma com módulos específicos. Isso é útil para:

- **Vender módulos isolados** (ex: apenas Financeiro)
- **SaaS multi-produto** (um deploy por módulo)
- **Personalização por cliente** (enterprise)

## Como Funciona

A edição é definida pela variável de ambiente `VITE_APP_EDITION`:

```bash
# No arquivo .env
VITE_APP_EDITION=financeiro
```

## Edições Disponíveis

| Slug | Nome | Módulos Incluídos |
|------|------|-------------------|
| `full` | L-ESTOQUE PRO | Todos os módulos |
| `financeiro` | FinControl | Dashboard, Financeiro, Relatórios |
| `estoque` | StockManager | Dashboard, Estoque, Relatórios |
| `pdv` | VendaMax | Dashboard, PDV, Estoque, Financeiro |
| `ordens_servico` | OS Pro | Dashboard, OS, CRM, Financeiro |
| `catalogo` | LojaOnline | Dashboard, Catálogo, Estoque, Financeiro |
| `crm` | CRM Plus | Dashboard, CRM, Financeiro |

## Deploy por Edição

### 1. Deploy Manual

```bash
# Definir a edição no .env
echo VITE_APP_EDITION=financeiro > .env.local

# Buildar
npm run build

# Fazer deploy da pasta dist/
```

### 2. Deploy via Script

```bash
# Windows
deploy-edition.bat financeiro

# Linux/Mac
./deploy-edition.sh financeiro
```

### 3. Deploy com Vercel/Netlify

Configure a variável de ambiente `VITE_APP_EDITION` no painel do provedor.

## Criando uma Nova Edição

1. Edite `src/core/editions.js`
2. Adicione a nova edição:

```javascript
export const EDITIONS = {
  // ... edições existentes
  
  minha_edicao: {
    id: 'minha_edicao',
    nome: 'Meu Produto',
    descricao: 'Descrição do produto',
    modulos: ['dashboard', 'estoque', 'financeiro'],
    cor: '#2563eb',
    logo: '/logo.png',
    temTrial: true,
    planos: ['gratuito', 'basico'],
  },
};
```

3. Adicione o slug na lista de opções do `deploy-edition.bat`

## Arquitetura

```
src/core/
├── editions.js      # Definição de todas as edições
├── featureFlags.js  # Integração com sistema de módulos
└── ...
```

### Como Funciona Internamente

1. `editions.js` define quais módulos cada edição inclui
2. `featureFlags.js` filtra módulos disponíveis pela edição ativa
3. `Header.jsx` mostra apenas menu dos módulos da edição
4. `App.jsx` bloqueia rotas de módulos não disponíveis

## Exemplo: Deploy Apenas do Financeiro

```bash
# 1. Configurar edição
echo VITE_APP_EDITION=financeiro >> .env

# 2. Buildar
npm run build

# 3. Deploy (ex: Vercel)
vercel --prod

# Resultado: Sistema com apenas Dashboard, Financeiro e Relatórios
```

## Variáveis de Ambiente

| Variável | Descrição | Valores |
|----------|-----------|---------|
| `VITE_APP_EDITION` | Edição ativa | `full`, `financeiro`, `estoque`, `pdv`, etc. |

## Notas

- A edição `full` é o padrão quando não definida
- Módulos gratuitos (Dashboard, Estoque) aparecem em todas as edições
- Planos e preços podem ser personalizados por edição
- O nome do sistema no Header muda conforme a edição
