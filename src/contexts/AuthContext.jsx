import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { getPlano, temModulo } from "../core/featureFlags";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [empresa, setEmpresa] = useState(null);
  const [assinatura, setAssinatura] = useState(null);
  const [plano, setPlano] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bloqueado, setBloqueado] = useState(false);
  const [permissoes, setPermissoes] = useState([]); 
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [empresasDisponiveis, setEmpresasDisponiveis] = useState([]);
  const [empresaOriginal, setEmpresaOriginal] = useState(null); // empresa original do super admin

  /**
   * Verifica o status da empresa e carrega dados de assinatura
   */
  async function verificarStatusEmpresa(userId) {
    try {
      const { data: perfil } = await supabase
        .from('perfis')
        .select('organizacao_id, cargo')
        .eq('id', userId)
        .single();

      const superAdmin = perfil?.cargo === 'super_admin';
      setIsSuperAdmin(superAdmin);

      // Super admin: carregar todas as empresas disponíveis
      if (superAdmin) {
        const { data: todasEmpresas } = await supabase
          .from('organizacoes')
          .select('*')
          .order('nome');
        setEmpresasDisponiveis(todasEmpresas || []);
      }

      if (perfil?.organizacao_id) {
        // Buscar dados da empresa
        const { data: org } = await supabase
          .from('organizacoes')
          .select('*')
          .eq('id', perfil.organizacao_id)
          .single();

        // Guardar empresa original do super admin
        if (superAdmin && org) {
          setEmpresaOriginal(org);
        }

        // Buscar dados da assinatura
        const { data: assinaturaData } = await supabase
          .from('assinaturas')
          .select('*')
          .eq('organizacao_id', perfil.organizacao_id)
          .single();

        // Buscar dados do plano
        let planoData = null;
        if (assinaturaData?.plano_id) {
          const { data } = await supabase
            .from('planos')
            .select('*')
            .eq('id', assinaturaData.plano_id)
            .single();
          planoData = data;
        }

        // Se não tem assinatura, usar plano gratuito
        if (!planoData) {
          const { data } = await supabase
            .from('planos')
            .select('*')
            .eq('slug', 'gratuito')
            .single();
          planoData = data;
        }

        setBloqueado(org?.status_assinatura === 'suspenso');
        setEmpresa(org);
        setAssinatura(assinaturaData);
        setPlano(planoData);
      }
    } catch (error) {
      console.error("Erro ao carregar empresa:", error);
      setBloqueado(false);
    }
  }

  /**
   * Trocar empresa ativa (apenas Super Admin)
   */
  async function trocarEmpresa(empresaId) {
    if (!isSuperAdmin) return;
    
    try {
      // Buscar dados da nova empresa
      const { data: org } = await supabase
        .from('organizacoes')
        .select('*')
        .eq('id', empresaId)
        .single();
      
      if (!org) {
        alert('Empresa não encontrada');
        return;
      }

      // Buscar assinatura da empresa
      const { data: assinaturaData } = await supabase
        .from('assinaturas')
        .select('*')
        .eq('organizacao_id', empresaId)
        .single();

      // Buscar plano
      let planoData = null;
      if (assinaturaData?.plano_id) {
        const { data } = await supabase
          .from('planos')
          .select('*')
          .eq('id', assinaturaData.plano_id)
          .single();
        planoData = data;
      }

      if (!planoData) {
        const { data } = await supabase
          .from('planos')
          .select('*')
          .eq('slug', 'gratuito')
          .single();
        planoData = data;
      }

      setEmpresa(org);
      setAssinatura(assinaturaData);
      setPlano(planoData);
      setBloqueado(org?.status_assinatura === 'suspenso');
      
    } catch (error) {
      console.error("Erro ao trocar empresa:", error);
      alert('Erro ao trocar empresa');
    }
  }

  /**
   * Voltar para empresa original (apenas Super Admin)
   */
  function voltarEmpresaOriginal() {
    if (!isSuperAdmin || !empresaOriginal) return;
    
    setEmpresa(empresaOriginal);
    // Recarregar assinatura da empresa original
    verificarStatusEmpresa(user.id);
  }

  /**
   * Carrega permissões do usuário
   */
  async function carregarPermissoes(userId) {
    try {
      const { data, error } = await supabase
        .from('perfis')
        .select('permissoes, cargo') 
        .eq('id', userId)
        .single();
      
      if (error) throw error;

      // Super admin tem acesso a tudo
      if (data.cargo === 'super_admin') {
         setPermissoes([
           'dashboard', 'financeiro', 'estoque', 'contratos', 
           'relatorios', 'pdv', 'ordens_servico', 'crm', 'catalogo',
           'admin', 'equipe'
         ]);
      } else if (!data.permissoes || data.permissoes.length === 0) {
         // Se não tem permissões específicas, usar padrão
         setPermissoes([
           'dashboard', 'financeiro', 'estoque', 'contratos', 
           'relatorios', 'pdv', 'ordens_servico', 'crm', 'catalogo'
         ]);
      } else {
         setPermissoes(data.permissoes);
      }

    } catch (err) {
      console.error("Erro permissões:", err);
      setPermissoes([]); 
    }
  }

  /**
   * Verifica se o usuário tem acesso a um módulo
   * Considera tanto permissões do usuário quanto assinatura da empresa
   */
  const verificarAcessoModulo = (moduloId) => {
    // Super admin sempre tem acesso
    if (permissoes.includes('admin')) return true;
    
    // Verificar permissão do usuário
    if (!permissoes.includes(moduloId)) return false;
    
    // Verificar se módulo está ativo na assinatura
    return temModulo(empresa, moduloId);
  };

  /**
   * Verifica se a empresa pode adicionar mais usuários
   */
  const podeAdicionarUsuario = (usuariosAtivos) => {
    if (!plano) return false;
    if (plano.limite_usuarios === -1) return true; // ilimitado
    return usuariosAtivos < plano.limite_usuarios;
  };

  /**
   * Verifica se a empresa pode adicionar mais produtos
   */
  const podeAdicionarProduto = (produtosAtivos) => {
    if (!plano) return false;
    if (plano.limite_produtos === -1) return true; // ilimitado
    return produtosAtivos < plano.limite_produtos;
  };

  /**
   * Refresh dos dados da empresa (após mudança de plano)
   */
  const refreshEmpresa = async () => {
    if (user) {
      await verificarStatusEmpresa(user.id);
    }
  };

  /**
   * Logout do usuário
   */
  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setEmpresa(null);
    setAssinatura(null);
    setPlano(null);
    setBloqueado(false);
    setPermissoes([]);
  }

  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setUser(session?.user ?? null);
        if (session?.user) {
          verificarStatusEmpresa(session.user.id);
          carregarPermissoes(session.user.id);
        }
      })
      .catch((err) => {
        console.error("Erro ao obter sessão:", err);
      })
      .finally(() => {
        setLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        verificarStatusEmpresa(session.user.id);
        carregarPermissoes(session.user.id);
      } else {
        setBloqueado(false);
        setEmpresa(null);
        setAssinatura(null);
        setPlano(null);
        setPermissoes([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      empresa, 
      assinatura,
      plano,
      loading, 
      bloqueado, 
      permissoes,
      isSuperAdmin,
      empresasDisponiveis,
      trocarEmpresa,
      voltarEmpresaOriginal,
      signOut,
      verificarAcessoModulo,
      podeAdicionarUsuario,
      podeAdicionarProduto,
      refreshEmpresa,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  return context;
}
