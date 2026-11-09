// src/modules/catalogo/index.js
// Módulo Catálogo Online - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const CatalogoModule = {
  ...MODULOS.CATALOGO,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/catalogo/:slug',
      name: 'Catálogo',
      exact: true,
      public: true, // Rota pública
    },
    {
      path: '/pedidos',
      name: 'Gerenciar Pedidos',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Pedidos',
    icon: 'Globe',
    path: '/pedidos',
    key: 'catalogo',
    ordem: 5,
  },
  
  // Serviços disponíveis
  services: {
    listarProdutos: true,
    gerarPedido: true,
    gerenciarPedidos: true,
    checkoutPix: true,
    notificacaoCozinha: true,
  },
};

// Registrar módulo
registerModule(CatalogoModule);

export default CatalogoModule;
