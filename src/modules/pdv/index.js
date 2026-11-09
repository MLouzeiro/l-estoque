// src/modules/pdv/index.js
// Módulo PDV - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const PdvModule = {
  ...MODULOS.PDV,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/pdv',
      name: 'PDV',
      exact: true,
      fullscreen: true, // Ocupa tela toda
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'PDV',
    icon: 'ShoppingCart',
    path: '/pdv',
    key: 'pdv',
    ordem: 4,
  },
  
  // Serviços disponíveis
  services: {
    gerarVenda: true,
    pagamentos: true,
    estoqueAutomatico: true,
    relatorioVendas: true,
    formasPagamento: true,
  },
};

// Registrar módulo
registerModule(PdvModule);

export default PdvModule;
