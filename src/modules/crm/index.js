// src/modules/crm/index.js
// Módulo CRM - Registro

import { registerModule } from '../../core/moduleRegistry';
import { MODULOS } from '../../core/featureFlags';

const CrmModule = {
  ...MODULOS.CRM,
  
  // Componente principal (será carregado sob demanda)
  component: null,
  
  // Rotas do módulo
  routes: [
    {
      path: '/crm/clientes',
      name: 'Clientes CRM',
      exact: true,
    },
    {
      path: '/crm/clientes/:id',
      name: 'Detalhes do Cliente',
      exact: true,
    },
    {
      path: '/crm/oportunidades',
      name: 'Oportunidades',
      exact: true,
    },
    {
      path: '/crm/tarefas',
      name: 'Tarefas',
      exact: true,
    },
  ],
  
  // Item no menu principal (com submenus)
  menuItem: {
    nome: 'CRM',
    icon: 'Users',
    path: '/crm/clientes',
    key: 'crm',
    ordem: 7,
    submenu: [
      { nome: 'Clientes', path: '/crm/clientes' },
      { nome: 'Oportunidades', path: '/crm/oportunidades' },
      { nome: 'Tarefas', path: '/crm/tarefas' },
    ],
  },
  
  // Serviços disponíveis
  services: {
    listarClientes: true,
    criarCliente: true,
    editarCliente: true,
    pipeline: true,
    oportunidades: true,
    tarefas: true,
    historicoContatos: true,
  },
};

// Registrar módulo
registerModule(CrmModule);

export default CrmModule;
