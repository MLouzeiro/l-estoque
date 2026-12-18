// Função para pegar o ID da organização ativa (Multitenancy)
export function getOrganizacaoID(perfil) {
  if (!perfil) return null;

  // 1. Se for usuário comum, usa o ID do banco
  if (perfil.organizacao_id) {
    return perfil.organizacao_id;
  }

  // 2. Se for Super Admin ou Admin Global, busca do localStorage
  if (perfil.cargo === 'super_admin' || perfil.cargo === 'admin_global') {
    const selectedOrg = localStorage.getItem('admin_selected_org');
    return selectedOrg || null; // Retorna o ID salvo ou null se não tiver escolhido
  }

  return null;
}

export function perfilAdministraOrganizacao(perfil) {
  if (!perfil) return false;
  return perfil.is_admin === true
    || ['super_admin', 'admin', 'dono', 'gestor'].includes(perfil.cargo);
}

// ✅ Função que estava faltando!
// Verifica se a empresa ativa tem acesso a um módulo específico (ex: 'pdv', 'financeiro')
export function temPermissaoModulo(modulo) {
  try {
    // 1. Verifica se estamos em Modo Espião
    const modulosEspiao = localStorage.getItem("adminselectedmodules");
    
    if (modulosEspiao) {
      // Se tiver módulos salvos no modo espião, usa eles
      // O adminselectedmodules geralmente é salvo como uma string JSON, ex: '["pdv","financeiro"]'
      const lista = JSON.parse(modulosEspiao);
      return Array.isArray(lista) && lista.includes(modulo);
    }

    // 2. Se for usuário comum, a permissão deve vir do perfil carregado no componente
    // (Esta função helper simples não tem acesso direto ao estado do React/Contexto,
    //  então geralmente o controle de permissão de usuário comum é feito direto no componente Header.
    //  Mas para evitar o erro, retornamos true ou implementamos leitura de localStorage se você salvar lá)
    
    return true; // Por padrão libera se não for espião (ou ajuste conforme sua lógica de usuário)
    
  } catch (e) {
    console.error("Erro ao verificar permissão:", e);
    return false;
  }
}
