// src/modules/estoque/index.js
// Módulo de Estoque - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const EstoqueModule = {
  ...MODULOS.ESTOQUE,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/produtos',
      name: 'Produtos',
      exact: true,
    },
  ],
  
  // Item no menu principal
  menuItem: {
    nome: 'Estoque',
    icon: 'Package',
    path: '/produtos',
    key: 'estoque',
    ordem: 2,
  },
  
  // Serviços disponíveis
  services: {
    listarProdutos: true,
    criarProduto: true,
    editarProduto: true,
    excluirProduto: true,
    gestaoEstoque: true,
    categorias: true,
  },
};

// Registrar módulo
registerModule(EstoqueModule);

export default EstoqueModule;
