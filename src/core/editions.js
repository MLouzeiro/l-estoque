// src/core/editions.js
// Sistema de Edições - Versões separadas por módulo
//
// Cada deploy pode usar uma edição diferente definida pela variável de ambiente
// VITE_APP_EDITION=full|financeiro|estoque|pdv
//
// Para criar uma edição nova:
// 1. Adicione a edição abaixo em EDITIONS
// 2. Defina quais módulos ela inclui
// 3. Configure VITE_APP_EDITION no .env do deploy

/**
 * Definição de todas as edições disponíveis
 */
export const EDITIONS = {
  // Edição completa - todos os módulos
  full: {
    id: 'full',
    nome: 'L-ESTOQUE PRO',
    descricao: 'Sistema completo para gestão do seu negócio',
    modulos: ['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos', 'relatorios'],
    cor: '#2563eb', // blue-600
    logo: '/logo-full.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional', 'enterprise'],
  },

  // Edição Financeiro - controle financeiro completo
  financeiro: {
    id: 'financeiro',
    nome: 'FinControl',
    descricao: 'Controle financeiro completo para seu negócio',
    modulos: ['dashboard', 'financeiro', 'relatorios'],
    cor: '#16a34a', // green-600
    logo: '/logo-financeiro.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_financeiro', 'fluxo_caixa', 'previsoes'],
      financeiro: ['lancamentos', 'categorias', 'conciliacao', 'metas', 'rateios'],
      relatorios: ['relatorios_financeiros', 'demonstrativo', 'exportar_pdf'],
    },
  },

  // Edição Estoque - gestão de estoque e produtos
  estoque: {
    id: 'estoque',
    nome: 'StockManager',
    descricao: 'Gestão de estoque e produtos',
    modulos: ['dashboard', 'estoque', 'relatorios'],
    cor: '#2563eb', // blue-600
    logo: '/logo-estoque.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_estoque', 'girao_estoque', 'alertas'],
      estoque: ['produtos', 'categorias', 'movimentacoes', 'inventario', 'lotes', 'validade'],
      relatorios: ['relatorios_estoque', 'curva_abc', 'exportar_pdf'],
    },
  },

  // Edição PDV - ponto de venda
  pdv: {
    id: 'pdv',
    nome: 'VendaMax',
    descricao: 'Ponto de venda completo',
    modulos: ['dashboard', 'pdv', 'estoque', 'financeiro'],
    cor: '#9333ea', // purple-600
    logo: '/logo-pdv.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_vendas', 'vendas_hoje', 'ticket_medio'],
      pdv: ['vendas', 'pagamentos', 'descontos', 'troco', 'nfc_e'],
      estoque: ['produtos', 'movimentacoes_automaticas'],
      financeiro: ['lancamentos_pdv', 'fechamento_caixa'],
    },
  },

  // Edição Ordens de Serviço
  ordens_servico: {
    id: 'ordens_servico',
    nome: 'OS Pro',
    descricao: 'Gestão de ordens de serviço e assistência técnica',
    modulos: ['dashboard', 'ordens_servico', 'crm', 'financeiro'],
    cor: '#ea580c', // orange-600
    logo: '/logo-os.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_os', 'os_abertas', 'os_atrasadas'],
      ordens_servico: ['criar_os', 'status_tracking', 'assinatura_digital', 'pdf', 'garantia'],
      crm: ['clientes', 'equipamentos', 'historico'],
      financeiro: ['lancamentos_os', 'recebimentos'],
    },
  },

  // Edição Catálogo Online
  catalogo: {
    id: 'catalogo',
    nome: 'LojaOnline',
    descricao: 'Catálogo online e e-commerce simples',
    modulos: ['dashboard', 'catalogo', 'estoque', 'financeiro'],
    cor: '#0891b2', // cyan-600
    logo: '/logo-catalogo.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_pedidos', 'vendas_online'],
      catalogo: ['catalogo_publico', 'carrinho', 'checkout_pix', 'pedidos'],
      estoque: ['produtos', 'estoque_automatico'],
      financeiro: ['lancamentos_pedidos'],
    },
  },

  // Edição CRM
  crm: {
    id: 'crm',
    nome: 'CRM Plus',
    descricao: 'Gestão de relacionamento com clientes',
    modulos: ['dashboard', 'crm', 'financeiro'],
    cor: '#db2777', // pink-600
    logo: '/logo-crm.png',
    temTrial: true,
    planos: ['gratuito', 'basico', 'profissional'],
    features: {
      dashboard: ['kpi_clientes', 'pipeline_visual'],
      crm: ['clientes', 'oportunidades', 'pipeline', 'tarefas', 'kanban', 'email_marketing'],
      financeiro: ['lancamentos_clientes', 'comissoes'],
    },
  },
};

/**
 * Retorna a edição atual baseada na variável de ambiente
 * @returns {Object} Edição ativa
 */
export function getCurrentEdition() {
  const editionSlug = import.meta.env.VITE_APP_EDITION || 'full';
  return EDITIONS[editionSlug] || EDITIONS.full;
}

/**
 * Retorna a edição atual
 */
export const EDITION = getCurrentEdition();

/**
 * Verifica se uma edição específica está ativa
 * @param {string} editionSlug - Slug da edição
 * @returns {boolean}
 */
export function isEdition(editionSlug) {
  return EDITION.id === editionSlug;
}

/**
 * Retorna o nome da edição para display
 * @returns {string}
 */
export function getEditionName() {
  return EDITION.nome;
}

/**
 * Retorna a cor da edição
 * @returns {string}
 */
export function getEditionColor() {
  return EDITION.cor;
}

/**
 * Lista todas as edições disponíveis
 * @returns {Array}
 */
export function listEditions() {
  return Object.values(EDITIONS);
}

/**
 * Retorna edições disponíveis para marketing/comparação
 * @returns {Array}
 */
export function getMarketingEditions() {
  return Object.values(EDITIONS).filter(e => e.id !== 'full');
}
