import React, { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

const EmpresaContext = createContext();

export function EmpresaProvider({ children }) {
  const [empresaAtiva, setEmpresaAtiva] = useState(null);
  const [listaEmpresas, setListaEmpresas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    buscarEmpresas();
  }, []);

  async function buscarEmpresas() {
    try {
      setLoading(true);
      
      // 1. Pega o usuário logado
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
         setLoading(false);
         return;
      }

      // 2. Verifica o perfil para saber se é Super Admin ou Usuário Comum
      const { data: perfil } = await supabase
        .from('perfis')
        .select('organizacao_id, cargo')
        .eq('id', user.id)
        .single();

      let query = supabase.from("organizacoes").select("*").eq('ativo', true).order("nome");

      // --- TRAVA DE SEGURANÇA ---
      // Se NÃO for super_admin, força filtrar apenas pela empresa do usuário
      if (perfil?.cargo !== 'super_admin') {
         if (perfil?.organizacao_id) {
            query = query.eq('id', perfil.organizacao_id);
         } else {
            // Se não tem empresa vinculada, não retorna nada
            setListaEmpresas([]);
            setLoading(false);
            return;
         }
      }

      const { data, error } = await query;

      if (error) throw error;

      if (data && data.length > 0) {
        setListaEmpresas(data);

        // Lógica de Seleção (Mantida, mas agora segura)
        // Se for admin, tenta pegar do localStorage (Modo Espião)
        // Se for usuário comum, pega a única empresa que retornou na lista
        
        let empresaInicial = data[0]; // Padrão

        if (perfil?.cargo === 'super_admin') {
           const salva = localStorage.getItem("admin_selected_org");
           if (salva) {
             const encontrada = data.find((e) => e.id === Number(salva) || e.id === salva);
             if (encontrada) empresaInicial = encontrada;
           }
        } else {
           // Usuário comum sempre usa a empresa do perfil
           empresaInicial = data[0];
        }

        setEmpresaAtiva(empresaInicial);
      }
    } catch (err) {
      console.error("Erro ao buscar empresas:", err.message);
    } finally {
      setLoading(false);
    }
  }

  // Atualiza localStorage apenas se for admin trocando de empresa
  useEffect(() => {
    if (empresaAtiva) {
      // Opcional: só salvar se for admin, mas mal não faz salvar para user comum
      // localStorage.setItem("empresaAtivaId", empresaAtiva.id); 
    }
  }, [empresaAtiva]);

  return (
    <EmpresaContext.Provider
      value={{ empresaAtiva, setEmpresaAtiva, listaEmpresas, loading, buscarEmpresas }}
    >
      {children}
    </EmpresaContext.Provider>
  );
}

export function useEmpresa() {
  return useContext(EmpresaContext);
}
