// src/config/planos.js
// Configuração centralizada de planos
// Edite este arquivo para alterar preços, módulos e limites

export const CONFIG_PLANOS = [
  {
    id: 'gratuito',
    slug: 'gratuito',
    nome: 'Gratuito',
    descricao: 'Para quem está começando',
    valor_mensal: 0,
    valor_anual: 0,
    modulos: ['dashboard', 'estoque'],
    limite_usuarios: 1,
    limite_produtos: 50,
    limite_vendas_mes: 100,
    suporte: 'comunidade',
    ordem: 1,
    destaque: false,
    cor: 'slate',
    ativo: true,
  },
  {
    id: 'basico',
    slug: 'basico',
    nome: 'Básico',
    descricao: 'Para pequenas empresas',
    valor_mensal: 49.90,
    valor_anual: 479.04,
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv'],
    limite_usuarios: 3,
    limite_produtos: 200,
    limite_vendas_mes: 500,
    suporte: 'email',
    ordem: 2,
    destaque: false,
    cor: 'blue',
    ativo: true,
  },
  {
    id: 'profissional',
    slug: 'profissional',
    nome: 'Profissional',
    descricao: 'Para empresas em crescimento',
    valor_mensal: 99.90,
    valor_anual: 959.04,
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos'],
    limite_usuarios: 10,
    limite_produtos: 1000,
    limite_vendas_mes: -1,
    suporte: 'prioritario',
    ordem: 3,
    destaque: true,
    cor: 'purple',
    ativo: true,
  },
  {
    id: 'enterprise',
    slug: 'enterprise',
    nome: 'Enterprise',
    descricao: 'Para grandes empresas',
    valor_mensal: 199.90,
    valor_anual: 1919.04,
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos', 'relatorios'],
    limite_usuarios: -1,
    limite_produtos: -1,
    limite_vendas_mes: -1,
    suporte: 'dedicado',
    ordem: 4,
    destaque: false,
    cor: 'amber',
    ativo: true,
  },
];

// Lista de todos os módulos disponíveis (para selects)
export const TODOS_MODULOS = [
  { id: 'dashboard', nome: 'Dashboard', icone: 'LayoutDashboard' },
  { id: 'estoque', nome: 'Estoque', icone: 'Package' },
  { id: 'financeiro', nome: 'Financeiro', icone: 'DollarSign' },
  { id: 'pdv', nome: 'PDV', icone: 'ShoppingCart' },
  { id: 'catalogo', nome: 'Catálogo Online', icone: 'Globe' },
  { id: 'ordens_servico', nome: 'Ordens de Serviço', icone: 'Wrench' },
  { id: 'crm', nome: 'CRM', icone: 'Users' },
  { id: 'contratos', nome: 'Contratos', icone: 'FileText' },
  { id: 'relatorios', nome: 'Relatórios', icone: 'BarChart3' },
];

// Opções de suporte
export const OPCOES_SUPORTE = [
  { valor: 'comunidade', nome: 'Comunidade' },
  { valor: 'email', nome: 'E-mail' },
  { valor: 'prioritario', nome: 'Prioritário' },
  { valor: 'dedicado', nome: 'Dedicado 24/7' },
];

// Função para salvar no localStorage (backup local)
export function salvarPlanos(planos) {
  localStorage.setItem('@l-estoque-planos', JSON.stringify(planos));
}

// Função para carregar do localStorage
export function carregarPlanosSalvos() {
  const salvos = localStorage.getItem('@l-estoque-planos');
  if (salvos) {
    return JSON.parse(salvos);
  }
  return CONFIG_PLANOS;
}

// Função para resetar para padrão
export function resetarPlanos() {
  localStorage.removeItem('@l-estoque-planos');
  return CONFIG_PLANOS;
}
