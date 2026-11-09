// src/modules/financeiro/index.js
// Módulo Financeiro - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const FinanceiroModule = {
  ...MODULOS.FINANCEIRO,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/financeiro',
      name: 'Financeiro',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Financeiro',
    icon: 'DollarSign',
    path: '/financeiro',
    key: 'financeiro',
    ordem: 3,
  },
  
  // Serviços disponíveis
  services: {
    listarLancamentos: true,
    criarLancamento: true,
    editarLancamento: true,
    excluirLancamento: true,
    categorias: true,
    relatorios: true,
    conciliacao: true,
    fluxoCaixa: true,
  },
};

// Registrar módulo
registerModule(FinanceiroModule);

export default FinanceiroModule;
