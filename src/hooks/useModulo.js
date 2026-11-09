// src/hooks/useModulo.js
// Hook para helpers de módulos e assinatura

import { useAuth } from '../contexts/AuthContext';
import { 
  temModulo, 
  getPlano, 
  getModulosAtivos, 
  getModulosIndisponiveis,
  podeAdicionarUsuario,
  podeAdicionarProduto,
  MODULOS,
  PLANOS
} from '../core/featureFlags';

/**
 * Hook principal para acesso a informações de módulos
 */
export function useModulo() {
  const { empresa, assinatura, plano, user, permissoes } = useAuth();

  /**
   * Verifica se a empresa tem acesso a um módulo
   */
  const empresaTemModulo = (moduloId) => {
    return temModulo(empresa, moduloId);
  };

  /**
   * Verifica se o usuário tem permissão para acessar um módulo
   */
  const usuarioTemPermissao = (moduloId) => {
    if (permissoes.includes('admin')) return true;
    return permissoes.includes(moduloId);
  };

  /**
   * Verifica se pode acessar (permissão + assinatura)
   */
  const podeAcessar = (moduloId) => {
    return usuarioTemPermissao(moduloId) && empresaTemModulo(moduloId);
  };

  /**
   * Retorna módulos ativos
   */
  const modulosAtivos = getModulosAtivos(empresa);

  /**
   * Retorna módulos indisponíveis (para upsell)
   */
  const modulosIndisponiveis = getModulosIndisponiveis(empresa);

  /**
   * Retorna informações do plano atual
   */
  const planoAtual = getPlano(empresa);

  /**
   * Verifica se está em trial
   */
  const isTrial = assinatura?.status === 'trial';

  /**
   * Retorna dias restantes do trial
   */
  const diasTrial = (() => {
    if (!isTrial || !assinatura?.data_fim) return null;
    const dataFim = new Date(assinatura.data_fim);
    const hoje = new Date();
    const diff = dataFim - hoje;
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  })();

  /**
   * Verifica se a assinatura está ativa
   */
  const isAssinaturaAtiva = () => {
    if (!assinatura) return false;
    const statusValidos = ['ativa', 'trial'];
    return statusValidos.includes(assinatura.status);
  };

  /**
   * Verifica se pode adicionar mais usuários
   */
  const podeAdicionarNovoUsuario = (usuariosAtivos) => {
    return podeAdicionarUsuario(empresa, usuariosAtivos);
  };

  /**
   * Verifica se pode adicionar mais produtos
   */
  const podeAdicionarNovoProduto = (produtosAtivos) => {
    return podeAdicionarProduto(empresa, produtosAtivos);
  };

  /**
   * Retorna limites do plano
   */
  const limites = {
    usuarios: planoAtual?.limiteUsuarios ?? 1,
    produtos: planoAtual?.limiteProdutos ?? 50,
    vendasMes: planoAtual?.limiteVendasMes ?? 100,
    isIlimitado: (tipo) => {
      const limite = planoAtual?.[`${tipo}Usuarios`] ?? planoAtual?.[`${tipo}Produtos`];
      return limite === -1;
    }
  };

  return {
    // Dados
    empresa,
    assinatura,
    plano: planoAtual,
    user,
    
    // Verificações
    empresaTemModulo,
    usuarioTemPermissao,
    podeAcessar,
    isAssinaturaAtiva,
    isTrial,
    diasTrial,
    
    // Listas
    modulosAtivos,
    modulosIndisponiveis,
    
    // Limites
    limites,
    podeAdicionarNovoUsuario,
    podeAdicionarNovoProduto,
    
    // Constantes
    MODULOS,
    PLANOS,
  };
}

export default useModulo;
