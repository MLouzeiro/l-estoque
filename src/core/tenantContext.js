// src/core/tenantContext.js
// Contexto de tenant (multi-tenancy) para isolamento de dados

/**
 * Obtém o organizacao_id do usuário atual
 * @param {Object} perfil - Perfil do usuário
 * @returns {string|null}
 */
export function getOrganizacaoID(perfil) {
  return perfil?.organizacao_id || null;
}

/**
 * Cria query com filtro de organização
 * @param {Object} query - Query do Supabase
 * @param {string} organizacaoId - ID da organização
 * @returns {Object} Query filtrada
 */
export function withOrgFilter(query, organizacaoId) {
  if (!organizacaoId) {
    console.warn('[TenantContext] organizacaoId não fornecido');
    return query;
  }
  return query.eq('organizacao_id', organizacaoId);
}

/**
 * Cria query com filtro de organização para INSERT
 * @param {Object} data - Dados a inserir
 * @param {string} organizacaoId - ID da organização
 * @returns {Object} Dados com organizacao_id
 */
export function withOrgData(data, organizacaoId) {
  if (!organizacaoId) {
    console.warn('[TenantContext] organizacaoId não fornecido');
    return data;
  }
  return {
    ...data,
    organizacao_id: organizacaoId,
  };
}

/**
 * Hook para obter contexto do tenant atual
 * Deve ser usado dentro de um componente que tem acesso ao AuthContext
 * @param {Object} empresa - Empresa do AuthContext
 * @param {Object} user - Usuário do AuthContext
 * @returns {Object} Contexto do tenant
 */
export function getTenantContext(empresa, user) {
  return {
    organizacaoId: empresa?.id || null,
    empresaNome: empresa?.nome || 'Empresa',
    planoId: empresa?.plano_id || 'gratuito',
    modulos: empresa?.modulos || [],
    statusAssinatura: empresa?.status_assinatura || 'ativo',
    isAtivo: empresa?.status_assinatura === 'ativo',
    isTrial: empresa?.status_assinatura === 'trial',
    isSuspenso: empresa?.status_assinatura === 'suspenso',
  };
}

/**
 * Verifica se a empresa está ativa
 * @param {Object} empresa - Dados da empresa
 * @returns {boolean}
 */
export function isEmpresaAtiva(empresa) {
  return empresa?.status_assinatura === 'ativo' || empresa?.status_assinatura === 'trial';
}

/**
 * Verifica se a empresa está suspensa
 * @param {Object} empresa - Dados da empresa
 * @returns {boolean}
 */
export function isEmpresaSuspensa(empresa) {
  return empresa?.status_assinatura === 'suspenso';
}

/**
 * Gera slug a partir do nome da empresa
 * @param {string} nome - Nome da empresa
 * @returns {string} Slug
 */
export function generateSlug(nome) {
  return nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

/**
 * Formata data para exibição
 * @param {string|Date} data - Data
 * @returns {string} Data formatada
 */
export function formatDate(data) {
  if (!data) return '-';
  const d = new Date(data);
  return d.toLocaleDateString('pt-BR');
}

/**
 * Formata data e hora para exibição
 * @param {string|Date} data - Data
 * @returns {string} Data e hora formatadas
 */
export function formatDateTime(data) {
  if (!data) return '-';
  const d = new Date(data);
  return d.toLocaleString('pt-BR');
}

/**
 * Formata valor monetário
 * @param {number} valor - Valor
 * @returns {string} Valor formatado
 */
export function formatCurrency(valor) {
  if (valor === null || valor === undefined) return 'R$ 0,00';
  return Number(valor).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Formata número
 * @param {number} numero - Número
 * @param {number} casas - Casas decimais
 * @returns {string} Número formatado
 */
export function formatNumber(numero, casas = 0) {
  if (numero === null || numero === undefined) return '0';
  return Number(numero).toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export default {
  getOrganizacaoID,
  withOrgFilter,
  withOrgData,
  getTenantContext,
  isEmpresaAtiva,
  isEmpresaSuspensa,
  generateSlug,
  formatDate,
  formatDateTime,
  formatCurrency,
  formatNumber,
};
