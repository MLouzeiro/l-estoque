// src/core/moduleRegistry.js
// Registry central de módulos do sistema

/**
 * Armazenamento dos módulos registrados
 */
const modules = new Map();

/**
 * Registra um módulo no sistema
 * @param {Object} config - Configuração do módulo
 * @param {string} config.id - ID único do módulo
 * @param {string} config.nome - Nome do módulo
 * @param {React.Component} config.component - Componente principal do módulo
 * @param {Array} config.routes - Rotas do módulo
 * @param {string} config.icon - Nome do ícone Lucide
 * @param {string} config.color - Cor do módulo
 * @param {number} config.ordem - Ordem no menu
 */
export function registerModule(config) {
  if (!config?.id) {
    console.error('[ModuleRegistry] Módulo deve ter um id');
    return;
  }
  
  modules.set(config.id, {
    ...config,
    registeredAt: new Date().toISOString(),
  });
  
  console.log(`[ModuleRegistry] Módulo registrado: ${config.id}`);
}

/**
 * Retorna um módulo registrado
 * @param {string} id - ID do módulo
 * @returns {Object|null}
 */
export function getModule(id) {
  return modules.get(id) || null;
}

/**
 * Retorna todos os módulos registrados
 * @returns {Array}
 */
export function getAllModules() {
  return Array.from(modules.values());
}

/**
 * Retorna módulos como array ordenado por ordem
 * @returns {Array}
 */
export function getModulesOrdered() {
  return getAllModules().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
}

/**
 * Retorna as rotas de todos os módulos ativos
 * @param {Object} empresa - Dados da empresa
 * @param {Function} temModulo - Função para verificar se módulo está ativo
 * @returns {Array} Array de rotas
 */
export function getModuleRoutes(empresa, temModulo) {
  const routes = [];
  
  for (const [id, module] of modules) {
    if (temModulo(empresa, id) && module.routes) {
      routes.push(...module.routes.map(route => ({
        ...route,
        moduleId: id,
        moduleName: module.nome,
      })));
    }
  }
  
  return routes;
}

/**
 * Retorna itens de menu dos módulos ativos
 * @param {Object} empresa - Dados da empresa
 * @param {Function} temModulo - Função para verificar se módulo está ativo
 * @returns {Array} Array de itens de menu
 */
export function getModuleMenuItems(empresa, temModulo) {
  const items = [];
  
  for (const [id, module] of modules) {
    if (temModulo(empresa, id) && module.menuItem) {
      items.push({
        ...module.menuItem,
        moduleId: id,
        moduleName: module.nome,
      });
    }
  }
  
  return items.sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
}

/**
 * Remove um módulo do registry
 * @param {string} id - ID do módulo
 */
export function unregisterModule(id) {
  modules.delete(id);
  console.log(`[ModuleRegistry] Módulo removido: ${id}`);
}

/**
 * Verifica se um módulo está registrado
 * @param {string} id - ID do módulo
 * @returns {boolean}
 */
export function isModuleRegistered(id) {
  return modules.has(id);
}

/**
 * Retorna estatísticas do registry
 * @returns {Object}
 */
export function getRegistryStats() {
  return {
    total: modules.size,
    modules: Array.from(modules.keys()),
  };
}

export default {
  registerModule,
  getModule,
  getAllModules,
  getModulesOrdered,
  getModuleRoutes,
  getModuleMenuItems,
  unregisterModule,
  isModuleRegistered,
  getRegistryStats,
};
