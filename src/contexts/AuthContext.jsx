import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { getPlano, temModulo } from "../core/featureFlags";
import {
  PERMISSOES_PADRAO,
  PERMISSOES_SUPER_ADMIN,
  permissoesParaArray,
} from "../utils/permissoes";
import { expandirPermissoes, moduloDaTela, permiteTela, temPermissoesDefinidas } from "../utils/telas";
import { minhaCobranca } from "../sistemas/portal/regras";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [empresa, setEmpresa] = useState(null);
  const [assinatura, setAssinatura] = useState(null);
  const [plano, setPlano] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bloqueado, setBloqueado] = useState(false);
  const [cobranca, setCobranca] = useState(null); // 046: mensalidade em aberto / atraso da empresa
  const [semEmpresa, setSemEmpresa] = useState(false); // perfil lido e sem empresa (cadastro sozinho)
  const [permissoes, setPermissoes] = useState([]); 
  const [isOrgAdmin, setIsOrgAdmin] = useState(false); // dono/admin/gestor ou is_admin (igual a app_is_org_admin)
  const [permissoesProntas, setPermissoesProntas] = useState(false);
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
      if (perfil) setSemEmpresa(!perfil.organizacao_id && !superAdmin);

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
          .maybeSingle();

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

        // 046: mensalidade em atraso além do prazo também bloqueia (super admin nunca).
        const cob = superAdmin ? null : await minhaCobranca();
        setCobranca(cob);
        setBloqueado(org?.status_assinatura === 'suspenso' || (!superAdmin && !!cob?.bloqueado));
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
        .maybeSingle();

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
        .select('permissoes, cargo, is_admin') 
        .eq('id', userId)
        .single();
      
      if (error) throw error;

      setIsOrgAdmin(['dono', 'admin', 'gestor'].includes(data.cargo) || data.is_admin === true);
      if (data.cargo === 'super_admin') {
         setPermissoes([...PERMISSOES_SUPER_ADMIN]);
      } else {
         const normalizadas = permissoesParaArray(data.permissoes);
         // Sem nada definido mantém o acesso total; definido (mesmo tudo desmarcado) vale o que está marcado.
         setPermissoes(temPermissoesDefinidas(data.permissoes) ? expandirPermissoes(normalizadas) : [...PERMISSOES_PADRAO]);
      }

    } catch (err) {
      console.error("Erro permissões:", err);
      setPermissoes([]); 
      setIsOrgAdmin(false);
    } finally {
      setPermissoesProntas(true);
    }
  }

  /**
   * Verifica se o usuário tem acesso a um módulo
   * Considera tanto permissões do usuário quanto assinatura da empresa
   */
  const verificarAcessoModulo = (moduloId) => {
    // Super admin sempre tem acesso
    if (permissoes.includes('admin')) return true;
    
    // A tela pode depender de um módulo contratado (mesas/cozinha/pedidos = catálogo) ou de nenhum.
    const modulo = moduloDaTela(moduloId, (m) => temModulo(empresa, m));
    const contratado = modulo ? temModulo(empresa, modulo) : true;

    // Admin da organização acessa tudo o que a empresa contratou
    if (isOrgAdmin) return contratado;

    // Verificar permissão do usuário
    return permiteTela(permissoes, moduloId) && contratado;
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
    setCobranca(null);
    setSemEmpresa(false);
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
        setIsOrgAdmin(false);
        setPermissoesProntas(false);
        setSemEmpresa(false);
        setCobranca(null);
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
      isOrgAdmin,
      permissoesProntas,
      podeAdicionarUsuario,
      podeAdicionarProduto,
      refreshEmpresa,
      cobranca,
      semEmpresa,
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
