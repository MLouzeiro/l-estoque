// src/modules/relatorios/index.js
// Módulo Relatórios - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const RelatoriosModule = {
  ...MODULOS.RELATORIOS,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/relatorios',
      name: 'Relatórios',
      exact: true,
    },
    {
      path: '/relatorios/contratos',
      name: 'Relatório de Contratos',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Relatórios',
    icon: 'BarChart3',
    path: '/relatorios',
    key: 'relatorios',
    ordem: 9,
  },
  
  // Serviços disponíveis
  services: {
    relatorioFinanceiro: true,
    relatorioVendas: true,
    relatorioEstoque: true,
    relatorioContratos: true,
    exportarPdf: true,
    exportarExcel: true,
    graficos: true,
  },
};

// Registrar módulo
registerModule(RelatoriosModule);

export default RelatoriosModule;
