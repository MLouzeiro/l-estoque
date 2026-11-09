import React, { useState, useEffect, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import { supabase } from "./lib/supabaseClient";
import { temModulo, moduloDisponivelNaEdicao } from "./core/featureFlags";
import { EDITION, getEditionName } from "./core/editions";

// --- MÓDULOS REGISTRADOS ---
// Cada módulo se auto-registra ao ser importado
import './modules/estoque';
import './modules/financeiro';
import './modules/pdv';
import './modules/catalogo';
import './modules/ordens_servico';
import './modules/crm';
import './modules/contratos';
import './modules/relatorios';

// --- PÁGINAS CORE (sempre disponíveis) ---
import Header from "./components/Header";
import Login from "./pages/Login";
import ResetSenha from "./pages/ResetSenha";
import Dashboard from "./pages/Dashboard";
import Admin from './pages/Admin';
import DetalhesEmpresa from './pages/DetalhesEmpresa';
import Perfil from "./pages/Perfil";
import Bloqueio from './pages/Bloqueio';
import SemEmpresa from './pages/SemEmpresa';
import GerenciarEquipe from './pages/GerenciarEquipe';
import AssinarOS from './pages/AssinarOS';
import Assinatura from './pages/Assinatura';

// --- COMPONENTE DE LOADING ---
const LoadingFallback = () => (
  <div className="min-h-[400px] flex items-center justify-center">
    <div className="text-center">
      <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
      <p className="text-slate-500 dark:text-slate-400 text-sm font-bold">Carregando módulo...</p>
    </div>
  </div>
);

// --- COMPONENTE DE MÓDULO BLOQUEADO ---
const ModuloBloqueado = ({ modulo }) => (
  <div className="min-h-[400px] flex items-center justify-center p-8">
    <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
      <div className="w-16 h-16 mx-auto mb-6 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
        <span className="text-3xl">🔒</span>
      </div>
      <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
        Módulo Não Disponível
      </h2>
      <p className="text-slate-500 dark:text-slate-400 mb-6">
        Este módulo não está disponível no seu plano atual. Faça upgrade para acessar.
      </p>
      <a
        href="/assinatura"
        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 transition-colors"
      >
        Fazer Upgrade
      </a>
    </div>
  </div>
);

// --- COMPONENTES DE PROTEÇÃO ---

const PrivateRoute = () => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 transition-colors duration-300">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-300 font-bold">Carregando...</p>
        </div>
      </div>
    );
  }
  
  return user ? <Outlet /> : <Navigate to="/login" replace />;
};

/**
 * Rota protegida por módulo (assinatura + edição)
 * Verifica se a empresa tem acesso ao módulo e se ele está disponível na edição
 */
const ModuloRoute = ({ modulo, children }) => {
  const { empresa, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Verificar se o módulo está disponível na edição atual
  if (!moduloDisponivelNaEdicao(modulo)) {
    return <ModuloBloqueado modulo={modulo} />;
  }

  // Verificar se a empresa tem acesso ao módulo
  if (!temModulo(empresa, modulo)) {
    return <ModuloBloqueado modulo={modulo} />;
  }

  return children || <Outlet />;
};

/**
 * Rota protegida por permissão + módulo
 */
const PermissaoRoute = ({ modulo }) => {
  const { user, permissoes, empresa, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 transition-colors duration-300">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-300 font-bold">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  
  // Verificar permissão do usuário
  if (!permissoes.includes(modulo)) return <Navigate to="/" replace />;
  
  // Verificar se módulo está ativo na assinatura
  if (!temModulo(empresa, modulo)) return <Navigate to="/" replace />;
  
  return <Outlet />;
};

const AdminRoute = () => {
  const { user } = useAuth();
  const [cargo, setCargo] = useState(null);
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    async function checkRole() {
      if (user) {
        const { data } = await supabase.from('perfis').select('cargo').eq('id', user.id).single();
        setCargo(data?.cargo);
      }
      setLoadingRole(false);
    }
    checkRole();
  }, [user]);

  if (loadingRole) return <div className="p-10 text-center text-slate-600 dark:text-slate-300">Verificando permissões...</div>;
  
  return cargo === 'super_admin' ? <Outlet /> : <Navigate to="/" replace />;
};

const LayoutComHeader = () => {
  return (
    <>
      <Header />
      <div className="pt-16 px-4 pb-6">
        <Outlet />
      </div>
    </>
  );
};

// --- APP PRINCIPAL ---

export default function App() {
  const { user, bloqueado, empresa } = useAuth();

  // Se o usuário estiver logado mas bloqueado, mostra tela de bloqueio
  if (user && bloqueado) {
    return <Bloqueio />;
  }

  return (
    <Router>
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300">
        <Routes>
          
          {/* --- ROTAS PÚBLICAS (Acessíveis sem login) --- */}
          <Route path="/login" element={<Login />} />
          <Route path="/reset-senha" element={<ResetSenha />} />
          
          {/* Rota do Catálogo para o Cliente Final (PÚBLICA) */}
          <Route path="/catalogo/:organizacaoSlug" element={<Catalogo />} />
          
          {/* Rota Pública de Assinatura de OS */}
          <Route path="/assinar-os/:token" element={<AssinarOS />} />
          
          {/* --- ROTAS PROTEGIDAS (Apenas Logado) --- */}
          <Route element={<PrivateRoute />}>
            
            {/* Rota Sem Empresa (Sem Header) */}
            <Route path="/sem-empresa" element={<SemEmpresa />} />

            {/* Rotas Com Header (Sistema Principal) */}
            <Route element={<LayoutComHeader />}>
              
              {/* Dashboard - Sempre disponível */}
              <Route path="/" element={<Dashboard />} />
              
              {/* Perfil, Equipe e Assinatura - Sempre disponíveis */}
              <Route path="/perfil" element={<Perfil />} />
              <Route path="/equipe" element={<GerenciarEquipe />} />
              <Route path="/assinatura" element={<Assinatura />} />

              {/* Notas Fiscais - Sempre disponível (usada por Financeiro, Contratos e PDV) */}
              <Route path="/notas-fiscais" element={<NotasFiscais />} />

              {/* === MÓDULO: ESTOQUE === */}
              <Route element={<ModuloRoute modulo="estoque" />}>
                <Route path="/produtos" element={<Produtos />} />
              </Route>

              {/* === MÓDULO: FINANCEIRO === */}
              <Route element={<ModuloRoute modulo="financeiro" />}>
                <Route path="/financeiro" element={<Financeiro />} />
              </Route>

              {/* === MÓDULO: CONTRATOS === */}
              <Route element={<ModuloRoute modulo="contratos" />}>
                <Route path="/contratos" element={<Contratos />} />
                <Route path="/contratos/:id" element={<ContratoDetalhesV2 />} />
              </Route>
              
              {/* === MÓDULO: ORDENS DE SERVIÇO === */}
              <Route element={<ModuloRoute modulo="ordens_servico" />}>
                <Route path="/ordens-servico" element={<OrdensServico />} />
                <Route path="/ordens-servico/nova" element={<NovaOrdemServico />} />
                <Route path="/ordens-servico/:id" element={<DetalhesOrdemServico />} />
              </Route>
              
              {/* === MÓDULO: CRM === */}
              <Route element={<ModuloRoute modulo="crm" />}>
                <Route path="/crm/clientes" element={<CrmClientes />} />
                <Route path="/crm/clientes/:id" element={<CrmClienteDetalhes />} />
                <Route path="/crm/oportunidades" element={<CrmOportunidades />} />
                <Route path="/crm/tarefas" element={<CrmTarefas />} />
              </Route>

              {/* === MÓDULO: CATÁLOGO/PEDIDOS === */}
              <Route element={<ModuloRoute modulo="catalogo" />}>
                <Route path="/pedidos" element={<GerenciarPedidos />} />
              </Route>
              
              {/* === MÓDULO: RELATÓRIOS === */}
              <Route element={<ModuloRoute modulo="relatorios" />}>
                <Route path="/relatorios" element={<Relatorios />} />
                <Route path="/relatorioscontratos" element={<RelatorioContratos />} />
              </Route>

              {/* Rotas de Admin (Master) */}
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<Admin />} />
                <Route path="/admin/empresa/:id" element={<DetalhesEmpresa />} />
                <Route path="/admin/planos" element={<AdminPlanos />} />
                <Route path="/admin/empresas" element={<AdminEmpresas />} />
              </Route>
            </Route>

            {/* === MÓDULO: PDV (Tela Cheia) === */}
            <Route element={<ModuloRoute modulo="pdv" />}>
              <Route path="/pdv" element={<Pdv />} />
            </Route>

          </Route>

          {/* Fallback (Qualquer rota desconhecida vai para Login) */}
          <Route path="*" element={<Navigate to="/login" replace />} />
          
        </Routes>
      </div>
    </Router>
  );
}

// --- IMPORTações das páginas dos módulos ---
// Estas importações são necessárias para o funcionamento das rotas
import Financeiro from "./pages/Financeiro";
import Produtos from "./pages/Produtos";
import Contratos from "./pages/Contratos";
import ContratoDetalhesV2 from "./pages/ContratoDetalhesV2";
import Relatorios from "./pages/Relatorios";
import RelatorioContratos from './pages/RelatorioContratos';
import Pdv from "./pages/Pdv";
import GerenciarPedidos from './pages/GerenciarPedidos';
import OrdensServico from './pages/OrdensServico';
import NovaOrdemServico from './pages/NovaOrdemServico';
import DetalhesOrdemServico from './pages/DetalhesOrdemServico';
import CrmClientes from './pages/CrmClientes';
import CrmClienteDetalhes from './pages/CrmClienteDetalhes';
import CrmOportunidades from './pages/CrmOportunidades';
import CrmTarefas from './pages/CrmTarefas';
import Catalogo from './pages/Catalogo';
import AdminPlanos from './pages/AdminPlanos';
import AdminEmpresas from './pages/AdminEmpresas';
import NotasFiscais from './pages/NotasFiscais';
