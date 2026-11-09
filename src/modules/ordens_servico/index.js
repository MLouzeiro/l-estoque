// src/modules/ordens_servico/index.js
// Módulo Ordens de Serviço - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const OrdensServicoModule = {
  ...MODULOS.ORDENS_SERVICO,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/ordens-servico',
      name: 'Ordens de Serviço',
      exact: true,
    },
    {
      path: '/ordens-servico/nova',
      name: 'Nova Ordem de Serviço',
      exact: true,
    },
    {
      path: '/ordens-servico/:id',
      name: 'Detalhes da OS',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Ordens',
    icon: 'Wrench',
    path: '/ordens-servico',
    key: 'ordens_servico',
    ordem: 6,
  },
  
  // Serviços disponíveis
  services: {
    listarOrdens: true,
    criarOrdem: true,
    editarOrdem: true,
    statusTracking: true,
    assinaturaDigital: true,
    gerarPdf: true,
    historico: true,
  },
};

// Registrar módulo
registerModule(OrdensServicoModule);

export default OrdensServicoModule;
