import React, { useState, useEffect, lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import { moduloDaTela, telaInicial } from "./utils/telas";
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
import { LoginV2, QueroAssinar, Apresentacao, AdminV2 } from "./sistemas/portal";
import Header from "./components/Header";
import ResetSenha from "./pages/ResetSenha";
import DashboardV2 from "./pages/v2/DashboardV2";
import { ProdutosV2 } from './sistemas/estoque-pdv';
import { MesasV2, CozinhaV2 } from "./sistemas/lanchonete";
import { FinanceiroV2 } from './sistemas/financeiro';
import ContratosV2 from './pages/v2/ContratosV2';
import OrdensServicoV2 from './pages/v2/OrdensServicoV2';
import CrmClientesV2 from './pages/v2/CrmClientesV2';
import CrmOportunidadesV2 from './pages/v2/CrmOportunidadesV2';
import { NotasV2 } from './sistemas/financeiro';
import EquipeV2 from './pages/v2/EquipeV2';
import PagamentosEmpresaV2 from './pages/v2/PagamentosEmpresaV2';
import { SaudePage } from './sistemas/financeiro';
import AjudaV2 from './pages/v2/AjudaV2';

import DetalhesEmpresa from './pages/DetalhesEmpresa';
import Perfil from "./pages/Perfil";
import Bloqueio from './pages/Bloqueio';
import SemEmpresa from './pages/SemEmpresa';
import GerenciarEquipe from './pages/GerenciarEquipe';
import AssinarOS from './pages/AssinarOS';
import Assinatura from './sistemas/portal/telas/AssinaturaV2';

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

const SemPermissaoModulo = () => (
  <div className="min-h-[400px] flex items-center justify-center p-8">
    <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
      <div className="w-16 h-16 mx-auto mb-6 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
        <span className="text-3xl">🔒</span>
      </div>
      <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Sem permissão para esta tela</h2>
      <p className="text-slate-500 dark:text-slate-400 mb-6">Seu usuário não tem acesso a este módulo. Peça ao administrador da empresa para liberar em Equipe &amp; Permissões.</p>
      <a href="/" className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 transition-colors">Voltar ao início</a>
    </div>
  </div>
);

// --- COMPONENTES DE PROTEÇÃO ---

const PrivateRoute = () => {
  const { user, loading, semEmpresa } = useAuth();
  const { pathname } = useLocation();
  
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
  
  // Conta sem empresa (cadastro pela página de planos, ou funcionário ainda sem vínculo).
  if (user && semEmpresa && pathname !== "/sem-empresa") return <Navigate to="/sem-empresa" replace />;
  if (user) return <Outlet />;
  // Visitante na raiz vê a página de apresentação do sistema.
  return pathname === "/" ? <Apresentacao /> : <Navigate to="/login" replace />;
};

/**
 * Rota protegida por módulo (assinatura + edição)
 * Verifica edição, módulo contratado pela empresa e permissão do usuário
 */
const ModuloRoute = ({ modulo, children }) => {
  const { empresa, loading, user, permissoesProntas, verificarAcessoModulo, isSuperAdmin } = useAuth();

  if (loading || (user && !permissoesProntas)) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Telas como mesas/cozinha dependem do módulo "catalogo"; notas/equipe não dependem de módulo.
  const contratado = moduloDaTela(modulo, (m) => temModulo(empresa, m));

  // Verificar se o módulo está disponível na edição atual
  if (contratado && !moduloDisponivelNaEdicao(contratado)) {
    return <ModuloBloqueado modulo={contratado} />;
  }

  // Verificar se a empresa tem acesso ao módulo
  if (contratado && !isSuperAdmin && !temModulo(empresa, contratado)) {
    return <ModuloBloqueado modulo={contratado} />;
  }

  // Verificar a permissão do usuário (mesma regra do menu)
  if (!verificarAcessoModulo(modulo)) {
    return <SemPermissaoModulo />;
  }

  return children || <Outlet />;
};

/** "/": quem não tem o Dashboard cai na primeira tela liberada (cozinha, mesas, caixa...). */
const Inicio = () => {
  const { permissoesProntas, verificarAcessoModulo } = useAuth();
  if (!permissoesProntas) return null;
  if (verificarAcessoModulo("dashboard")) return <DashboardV2 />;
  const destino = telaInicial(verificarAcessoModulo);
  return destino ? <Navigate to={destino} replace /> : <SemPermissaoModulo />;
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

// --- APP PRINCIPAL ---

// Layout v2: shell dark (sidebar + topbar) do mockup
const LayoutV2 = () => <AppShell />;

// Layout clássico (Header antigo) para páginas ainda não refeitas
const LayoutComHeader = () => (
  <>
    <Header />
    <div className="pt-16 px-4 pb-2">
      <Outlet />
    </div>
    <footer className="pb-6 text-center text-[11px] text-slate-400 dark:text-slate-500">
      <MarcaDesenvolvedor tamanho={15} prefixo="Desenvolvido por" />
    </footer>
  </>
);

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
          <Route path="/login" element={<LoginV2 />} />
          <Route path="/reset-senha" element={<ResetSenha />} />
          <Route path="/quero-assinar" element={<QueroAssinar />} />
          
          {/* Rota do Catálogo para o Cliente Final (PÚBLICA) */}
          <Route path="/catalogo/:organizacaoSlug" element={<Catalogo />} />
          <Route path="/pedido/:id" element={<AcompanharPedido />} />
          
          {/* Rota Pública de Assinatura de OS */}
          <Route path="/assinar-os/:token" element={<AssinarOS />} />
          
          {/* --- ROTAS PROTEGIDAS (Apenas Logado) --- */}
          <Route element={<PrivateRoute />}>
            
            {/* Rota Sem Empresa (Sem Header) */}
            <Route path="/sem-empresa" element={<SemEmpresa />} />

            {/* Rotas Com Shell v2 (telas refeitas do mockup) */}
            <Route element={<LayoutV2 />}>
              <Route path="/" element={<Inicio />} />
              <Route path="/equipe" element={<ModuloRoute modulo="equipe"><EquipeV2 /></ModuloRoute>} />
              <Route path="/configuracoes/pagamentos" element={<ModuloRoute modulo="pagamentos"><PagamentosEmpresaV2 /></ModuloRoute>} />
              <Route path="/notas-fiscais" element={<ModuloRoute modulo="notas"><NotasV2 /></ModuloRoute>} />
              <Route path="/saude" element={<ModuloRoute modulo="saude"><SaudePage /></ModuloRoute>} />
              <Route path="/ajuda" element={<AjudaV2 />} />

              {/* === MÓDULO: ESTOQUE === */}
              <Route element={<ModuloRoute modulo="estoque" />}>
                <Route path="/produtos" element={<ProdutosV2 />} />
              </Route>

              {/* === MÓDULO: FINANCEIRO === */}
              <Route element={<ModuloRoute modulo="financeiro" />}>
                <Route path="/financeiro" element={<FinanceiroV2 />} />
              </Route>

              {/* === MÓDULO: CONTRATOS === */}
              <Route element={<ModuloRoute modulo="contratos" />}>
                <Route path="/contratos" element={<ContratosV2 />} />
              </Route>

              {/* === MÓDULO: ORDENS DE SERVIÇO === */}
              <Route element={<ModuloRoute modulo="ordens_servico" />}>
                <Route path="/ordens-servico" element={<OrdensServicoV2 />} />
              </Route>

              {/* === MÓDULO: CRM === */}
              <Route element={<ModuloRoute modulo="crm" />}>
                <Route path="/crm/clientes" element={<CrmClientesV2 />} />
                <Route path="/crm/oportunidades" element={<CrmOportunidadesV2 />} />
              </Route>

              {/* === MÓDULO: CATÁLOGO/PEDIDOS === */}
              <Route path="/mesas" element={<ModuloRoute modulo="mesas"><MesasV2 /></ModuloRoute>} />
              <Route path="/pedidos" element={<ModuloRoute modulo="pedidos"><GerenciarPedidos /></ModuloRoute>} />

              <Route path="/assinatura" element={<Assinatura />} />

              {/* Rotas de Admin (Master) */}
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminV2 />} />
              </Route>
            </Route>

            {/* Rotas Com Header antigo (páginas ainda não refeitas) */}
            <Route element={<LayoutComHeader />}>
              <Route path="/perfil" element={<Perfil />} />

              {/* === MÓDULO: CONTRATOS === */}
              <Route element={<ModuloRoute modulo="contratos" />}>
                <Route path="/contratos/:id" element={<ContratoDetalhesV2 />} />
              </Route>

              {/* === MÓDULO: ORDENS DE SERVIÇO === */}
              <Route element={<ModuloRoute modulo="ordens_servico" />}>
                <Route path="/ordens-servico/nova" element={<NovaOrdemServico />} />
                <Route path="/ordens-servico/:id" element={<DetalhesOrdemServico />} />
              </Route>

              {/* === MÓDULO: CRM === */}
              <Route element={<ModuloRoute modulo="crm" />}>
                <Route path="/crm/clientes/:id" element={<CrmClienteDetalhes />} />
                <Route path="/crm/tarefas" element={<CrmTarefas />} />
              </Route>

              {/* === MÓDULO: RELATÓRIOS === */}
              <Route element={<ModuloRoute modulo="relatorios" />}>
                <Route path="/relatorios" element={<Relatorios />} />
                <Route path="/relatorioscontratos" element={<RelatorioContratos />} />
              </Route>

              {/* Rotas de Admin (Master) */}
              <Route element={<AdminRoute />}>
                <Route path="/admin/empresa/:id" element={<DetalhesEmpresa />} />
                <Route path="/admin/planos" element={<Navigate to="/admin" replace />} />
                <Route path="/admin/empresas" element={<Navigate to="/admin" replace />} />
              </Route>
            </Route>

            {/* === MÓDULO: PDV (Tela Cheia) === */}
            <Route element={<ModuloRoute modulo="caixa" />}>
              <Route path="/caixa" element={<Pdv key="caixa" telaInicial="pdv" />} />
            </Route>
            <Route element={<ModuloRoute modulo="pdv" />}>
              <Route path="/pdv" element={<Pdv key="pdv" />} />
            </Route>

            {/* === COZINHA (Tela Cheia, sem menu, para TV/tablet) === */}
            <Route element={<ModuloRoute modulo="cozinha" />}>
              <Route path="/cozinha" element={<CozinhaV2 />} />
            </Route>

          </Route>

          {/* Fallback (Qualquer rota desconhecida vai para Login) */}
          <Route path="*" element={<Navigate to="/login" replace />} />
          
        </Routes>
        {user && <AssistenteLia />}
      </div>
    </Router>
  );
}

// --- IMPORTações das páginas dos módulos ---
// Estas importações são necessárias para o funcionamento das rotas
import ContratoDetalhesV2 from "./pages/ContratoDetalhesV2";
import Relatorios from "./pages/Relatorios";
import RelatorioContratos from './pages/RelatorioContratos';
import { Pdv } from "./sistemas/estoque-pdv";
import GerenciarPedidos from './pages/GerenciarPedidos';
import NovaOrdemServico from './pages/NovaOrdemServico';
import DetalhesOrdemServico from './pages/DetalhesOrdemServico';
import CrmClienteDetalhes from './pages/CrmClienteDetalhes';
import CrmTarefas from './pages/CrmTarefas';
import Catalogo from './pages/Catalogo';
import AcompanharPedido from './pages/AcompanharPedido';
import AppShell from './components/v2/AppShell';
import AssistenteLia from './components/assistente/AssistenteLia';
import MarcaDesenvolvedor from './components/marca/MarcaDesenvolvedor';
import './styles/mockup-v2.css';
