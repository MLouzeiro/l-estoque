// src/modules/contratos/index.js
// Módulo Contratos - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const ContratosModule = {
  ...MODULOS.CONTRATOS,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/contratos',
      name: 'Contratos',
      exact: true,
    },
    {
      path: '/contratos/:id',
      name: 'Detalhes do Contrato',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Contratos',
    icon: 'FileText',
    path: '/contratos',
    key: 'contratos',
    ordem: 8,
  },
  
  // Serviços disponíveis
  services: {
    listarContratos: true,
    criarContrato: true,
    editarContrato: true,
    assinatura: true,
    renovacao: true,
    historico: true,
  },
};

// Registrar módulo
registerModule(ContratosModule);

export default ContratosModule;
