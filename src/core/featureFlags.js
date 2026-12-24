// src/core/featureFlags.js
// Sistema de Feature Flags e Módulos do L-ESTOQUE PRO
// Integrado com sistema de edições

import { EDITION } from './editions';
import { testeAtivo } from './periodoTeste';

/**
 * Definição de todos os módulos disponíveis no sistema.
 * Cada módulo pode ser ativado/desativado por assinatura.
 */
export const MODULOS = {
  DASHBOARD: {
    id: 'dashboard',
    nome: 'Dashboard',
    descricao: 'Painel principal com KPIs',
    icon: 'LayoutDashboard',
    color: 'slate',
    free: true,
    ordem: 0,
  },
  ESTOQUE: {
    id: 'estoque',
    nome: 'Estoque',
    descricao: 'Gestão de produtos e estoque',
    icon: 'Package',
    color: 'blue',
    free: true,
    ordem: 1,
  },
  FINANCEIRO: {
    id: 'financeiro',
    nome: 'Financeiro',
    descricao: 'Controle financeiro completo',
    icon: 'DollarSign',
    color: 'green',
    free: false,
    ordem: 2,
    features: ['lancamentos', 'categorias', 'relatorios', 'conciliacao'],
  },
  PDV: {
    id: 'pdv',
    nome: 'PDV',
    descricao: 'Ponto de Venda',
    icon: 'ShoppingCart',
    color: 'purple',
    free: false,
    ordem: 3,
    features: ['vendas', 'pagamentos', 'estoque_automatico'],
  },
  CATALOGO: {
    id: 'catalogo',
    nome: 'Catálogo Online',
    descricao: 'Loja online para clientes',
    icon: 'Globe',
    color: 'cyan',
    free: false,
    ordem: 4,
    features: ['catalogo_publico', 'carrinho', 'checkout_pix'],
  },
  ORDENS_SERVICO: {
    id: 'ordens_servico',
    nome: 'Ordens de Serviço',
    descricao: 'Gestão de OS e assistência técnica',
    icon: 'Wrench',
    color: 'orange',
    free: false,
    ordem: 5,
    features: ['criar_os', 'status_tracking', 'assinatura_digital', 'pdf'],
  },
  CRM: {
    id: 'crm',
    nome: 'CRM',
    descricao: 'Gestão de clientes e oportunidades',
    icon: 'Users',
    color: 'pink',
    free: false,
    ordem: 6,
    features: ['clientes', 'oportunidades', 'tarefas', 'pipeline'],
  },
  CONTRATOS: {
    id: 'contratos',
    nome: 'Contratos',
    descricao: 'Gestão de contratos e assinaturas',
    icon: 'FileText',
    color: 'indigo',
    free: false,
    ordem: 7,
    features: ['criar_contratos', 'assinatura', 'renovacao'],
  },
  RELATORIOS: {
    id: 'relatorios',
    nome: 'Relatórios',
    descricao: 'Relatórios avançados e analytics',
    icon: 'BarChart3',
    color: 'teal',
    free: false,
    ordem: 8,
    features: ['relatorios_financeiros', 'relatorios_vendas', 'exportar_pdf'],
  },
};

/**
 * Lista de todos os IDs de módulos
 */
export const MODULO_IDS = Object.values(MODULOS).map(m => m.id);

/**
 * Retorna módulos disponíveis na edição atual
 * @returns {Array} Lista de módulos da edição
 */
export function getModulosEdicao() {
  const edicaoModulos = EDITION.modulos || MODULO_IDS;
  return Object.values(MODULOS)
    .filter(m => edicaoModulos.includes(m.id))
    .sort((a, b) => a.ordem - b.ordem);
}

/**
 * Retorna IDs dos módulos da edição atual
 * @returns {Array}
 */
export function getModulosEdicaoIds() {
  return EDITION.modulos || MODULO_IDS;
}

/**
 * Verifica se um módulo está disponível na edição atual
 * @param {string} moduloId - ID do módulo
 * @returns {boolean}
 */
export function moduloDisponivelNaEdicao(moduloId) {
  const edicaoModulos = EDITION.modulos || MODULO_IDS;
  return edicaoModulos.includes(moduloId);
}

/**
 * Verifica se a empresa tem acesso a um módulo específico
 * @param {Object} empresa - Dados da empresa (incluindo array modulos)
 * @param {string} moduloId - ID do módulo a verificar
 * @returns {boolean}
 */
export function temModulo(empresa, moduloId) {
  // Se não tem empresa, retorna false
  if (!empresa) return false;
  
  // Verificar se o módulo está disponível na edição atual
  if (!moduloDisponivelNaEdicao(moduloId)) return false;
  
  // Encontrar o módulo
  const modulo = Object.values(MODULOS).find(m => m.id === moduloId);
  if (!modulo) return false;
  
  // Módulos gratuitos sempre estão disponíveis (se estão na edição)
  if (modulo.free) return true;

  // Período de teste: libera todos os módulos até trial_fim (inclusive)
  if (testeAtivo(empresa)) return true;
  
  // Verificar se a empresa tem o módulo na lista de assinatura
  if (!empresa.modulos || !Array.isArray(empresa.modulos)) return false;
  
  return empresa.modulos.includes(moduloId);
}

/**
 * Retorna todos os módulos que a empresa tem acesso (filtrado pela edição)
 * @param {Object} empresa - Dados da empresa
 * @returns {Array} Lista de módulos ativos
 */
export function getModulosAtivos(empresa) {
  return getModulosEdicao()
    .filter(m => temModulo(empresa, m.id))
    .sort((a, b) => a.ordem - b.ordem);
}

/**
 * Retorna módulos que a empresa NÃO tem acesso (para upsell, filtrado pela edição)
 * @param {Object} empresa - Dados da empresa
 * @returns {Array} Lista de módulos indisponíveis
 */
export function getModulosIndisponiveis(empresa) {
  return getModulosEdicao()
    .filter(m => !temModulo(empresa, m.id) && !m.free)
    .sort((a, b) => a.ordem - b.ordem);
}

/**
 * Verifica se a empresa tem uma feature específica de um módulo
 * @param {Object} empresa - Dados da empresa
 * @param {string} moduloId - ID do módulo
 * @param {string} feature - Nome da feature
 * @returns {boolean}
 */
export function temFeature(empresa, moduloId, feature) {
  if (!temModulo(empresa, moduloId)) return false;
  
  const modulo = Object.values(MODULOS).find(m => m.id === moduloId);
  if (!modulo?.features) return true; // Se não definido, todas as features estão disponíveis
  
  return modulo.features.includes(feature);
}

/**
 * Planos de assinatura disponíveis
 */
export const PLANOS = {
  GRATUITO: {
    id: 'gratuito',
    nome: 'Gratuito',
    valor: 0,
    valorAnual: 0,
    modulos: ['dashboard', 'estoque'],
    limiteUsuarios: 1,
    limiteProdutos: 50,
    limiteVendasMes: 100,
    suporte: 'comunidade',
    descricao: 'Para quem está começando',
  },
  BASICO: {
    id: 'basico',
    nome: 'Básico',
    valor: 49.90,
    valorAnual: 479.04, // 20% desconto
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv'],
    limiteUsuarios: 3,
    limiteProdutos: 200,
    limiteVendasMes: 500,
    suporte: 'email',
    descricao: 'Para pequenas empresas',
  },
  PROFISSIONAL: {
    id: 'profissional',
    nome: 'Profissional',
    valor: 99.90,
    valorAnual: 959.04, // 20% desconto
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos'],
    limiteUsuarios: 10,
    limiteProdutos: 1000,
    limiteVendasMes: -1, // ilimitado
    suporte: 'prioritario',
    descricao: 'Para empresas em crescimento',
  },
  ENTERPRISE: {
    id: 'enterprise',
    nome: 'Enterprise',
    valor: 199.90,
    valorAnual: 1919.04, // 20% desconto
    modulos: MODULO_IDS, // todos os módulos
    limiteUsuarios: -1, // ilimitado
    limiteProdutos: -1,
    limiteVendasMes: -1,
    suporte: 'dedicado',
    descricao: 'Para grandes empresas',
  },
};

/**
 * Retorna o plano da empresa
 * @param {Object} empresa - Dados da empresa
 * @returns {Object|null} Plano da empresa ou null
 */
export function getPlano(empresa) {
  if (!empresa?.plano_id) return PLANOS.GRATUITO;
  return Object.values(PLANOS).find(p => p.id === empresa.plano_id) || PLANOS.GRATUITO;
}

/**
 * Verifica se a empresa pode adicionar mais usuários
 * @param {Object} empresa - Dados da empresa
 * @param {number} usuariosAtivos - Número atual de usuários
 * @returns {boolean}
 */
export function podeAdicionarUsuario(empresa, usuariosAtivos) {
  const plano = getPlano(empresa);
  if (plano.limiteUsuarios === -1) return true; // ilimitado
  return usuariosAtivos < plano.limiteUsuarios;
}

/**
 * Verifica se a empresa pode adicionar mais produtos
 * @param {Object} empresa - Dados da empresa
 * @param {number} produtosAtivos - Número atual de produtos
 * @returns {boolean}
 */
export function podeAdicionarProduto(empresa, produtosAtivos) {
  const plano = getPlano(empresa);
  if (plano.limiteProdutos === -1) return true; // ilimitado
  return produtosAtivos < plano.limiteProdutos;
}
