import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { temModulo, getPlano, getModulosIndisponiveis, moduloDisponivelNaEdicao } from "../core/featureFlags";
import { EDITION, getEditionName } from "../core/editions";
import {
  LayoutDashboard,
  DollarSign,
  Package,
  FileText,
  BarChart3,
  ShoppingCart,
  LogOut,
  Menu,
  X,
  Shield,
  Moon,
  Sun,
  Users,
  Wrench,
  Handshake,
  Globe,
  Lock,
  Crown,
  Building2,
  ChevronDown,
  ReceiptText,
  HelpCircle
} from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import AjudaDrawer from "./ajuda/AjudaDrawer";
import MarcaDesenvolvedor from "./marca/MarcaDesenvolvedor";

export default function Header() {
  const { 
    user, 
    signOut, 
    permissoes, 
    empresa, 
    isSuperAdmin, 
    empresasDisponiveis, 
    trocarEmpresa,
    voltarEmpresaOriginal
  } = useAuth();
  const location = useLocation();
  const [perfil, setPerfil] = useState(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showEmpresaSelector, setShowEmpresaSelector] = useState(false);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [buscaEmpresa, setBuscaEmpresa] = useState("");
  const [ajudaOpen, setAjudaOpen] = useState(false);

  // Hook do Tema
  const { theme, toggleTheme } = useTheme();

  const NOME_SISTEMA = getEditionName();

  // Detectar se está visualizando outra empresa
  const visualizandoOutraEmpresa = isSuperAdmin && empresa?.id !== perfil?.organizacao_id;

  useEffect(() => {
    if (user) carregarPerfil();
  }, [user]);

  useEffect(() => {
    setMenuAberto(false);
  }, [location.pathname]);

  async function carregarPerfil() {
    const { data: p } = await supabase.from("perfis").select("*").eq("id", user.id).single();
    setPerfil(p);
  }

  const temAcesso = (modulo) => {
    if (perfil?.cargo === "super_admin" || perfil?.funcao === "SUPER_ADMIN") return true;
    if (!Array.isArray(permissoes)) return false;
    return permissoes.includes(modulo);
  };
  
  // VERIFICA SE PODE GERENCIAR EQUIPE (Admin, Dono ou SuperAdmin)
  const canManageTeam = ['admin', 'dono', 'super_admin'].includes(perfil?.nivel) || isSuperAdmin || perfil?.is_admin === true || perfil?.cargo === 'admin';

  // Itens do menu com verificação de módulo
  const menuItems = [
    { 
      nome: "Dashboard", 
      icon: LayoutDashboard, 
      path: "/", 
      key: "dashboard",
      modulo: null, // Sempre disponível
      free: true 
    },
    { 
      nome: "Financeiro", 
      icon: DollarSign, 
      path: "/financeiro", 
      key: "financeiro",
      modulo: "financeiro",
      free: false 
    },
    { 
      nome: "Estoque", 
      icon: Package, 
      path: "/produtos", 
      key: "estoque",
      modulo: "estoque",
      free: true 
    },
    { 
      nome: "Contratos", 
      icon: FileText, 
      path: "/contratos", 
      key: "contratos",
      modulo: "contratos",
      free: false 
    },
    { 
      nome: "CRM", 
      icon: Handshake, 
      path: "/crm/clientes", 
      key: "crm",
      modulo: "crm",
      free: false 
    },
    { 
      nome: "Ordens", 
      icon: Wrench, 
      path: "/ordens-servico", 
      key: "ordens_servico",
      modulo: "ordens_servico",
      free: false 
    },
    { 
      nome: "Catálogo", 
      icon: Globe, 
      path: "/pedidos", 
      key: "catalogo",
      modulo: "catalogo",
      free: false 
    },
    { 
      nome: "Relatórios", 
      icon: BarChart3, 
      path: "/relatorios", 
      key: "relatorios",
      modulo: "relatorios",
      free: false 
    },
    { 
      nome: "Notas Fiscais", 
      icon: ReceiptText, 
      path: "/notas-fiscais", 
      key: "notas_fiscais",
      modulo: null, // Sempre disponível
      free: true 
    },
  ];

  // Filtrar itens do menu baseado no módulo ativo e edição atual
  const menuItemsFiltrados = menuItems.filter(item => {
    // Dashboard sempre aparece
    if (item.key === "dashboard") return true;
    
    // Se não tem módulo associado, sempre mostra
    if (!item.modulo) return true;
    
    // Super Admin tem acesso a todos os módulos disponíveis na edição
    if (isSuperAdmin) {
      return moduloDisponivelNaEdicao(item.modulo);
    }
    
    // Verificar se o módulo está disponível na edição atual
    if (!moduloDisponivelNaEdicao(item.modulo)) return false;
    
    // Verificar se o módulo está ativo na assinatura
    return temModulo(empresa, item.modulo);
  });

  // Módulos indisponíveis (para upsell)
  const modulosIndisponiveis = getModulosIndisponiveis(empresa);
  const plano = getPlano(empresa);

  const subMenus = {
    crm: [
      { nome: "Clientes", path: "/crm/clientes" },
      { nome: "Oportunidades", path: "/crm/oportunidades" },
      { nome: "Tarefas", path: "/crm/tarefas" },
    ],
  };

  const isActive = (path) => location.pathname === path;

  // Cores por empresa
  const coresEmpresa = {
    LOUZEIRO: { primary: "bg-purple-800 dark:bg-purple-950", text: "text-purple-600" },
    "LABORATORIO LACERDA": { primary: "bg-blue-800 dark:bg-blue-950", text: "text-blue-600" },
    DEFAULT: { primary: "bg-slate-800 dark:bg-slate-950", text: "text-slate-600" },
  };

  const nomeEmpresa = empresa?.nome?.toUpperCase() || "MINHA EMPRESA";
  const cores = coresEmpresa[nomeEmpresa] || coresEmpresa["DEFAULT"];

  return (
    <>
      {/* BARRA SUPERIOR FIXA */}
      <header
        className={`fixed top-0 left-0 right-0 ${cores.primary} text-white z-50 shadow-lg h-12 transition-colors duration-300`}
      >
        <div className="max-w-[1400px] mx-auto px-3 h-full flex items-center justify-between gap-3">
          {/* --- ESQUERDA: Logo e Menu Mobile --- */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setMenuAberto(!menuAberto)}
              className="2xl:hidden p-1.5 -ml-1.5 text-white/90 hover:text-white hover:bg-white/10 rounded-lg transition-all shrink-0"
              aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menuAberto}
            >
              {menuAberto ? <X size={20} /> : <Menu size={20} />}
            </button>

            <div
              className={`bg-white text-slate-800 font-black text-lg w-8 h-8 flex items-center justify-center rounded-lg shadow-md shrink-0`}
            >
              {nomeEmpresa.charAt(0)}
            </div>

            <div className="flex min-w-0 flex-col">
              <span className="max-w-[130px] truncate whitespace-nowrap font-bold text-xs leading-tight tracking-wide sm:max-w-[190px] 2xl:max-w-[220px]">{nomeEmpresa}</span>
              <span className="max-w-[130px] truncate whitespace-nowrap text-[9px] text-white/70 font-medium sm:max-w-[190px] 2xl:max-w-[220px]">{NOME_SISTEMA}</span>
            </div>

            {/* Seletor de Empresa (Super Admin) */}
            {isSuperAdmin && empresasDisponiveis.length > 0 && (
              <div className="relative ml-1">
                <button
                  onClick={() => setShowEmpresaSelector(!showEmpresaSelector)}
                  className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-2 py-1 rounded-md text-[10px] font-bold transition-all"
                >
                  <Building2 size={12} />
                  {visualizandoOutraEmpresa ? (
                    <span className="hidden sm:inline text-yellow-300">Visualizando</span>
                  ) : (
                    <span className="hidden sm:inline">Trocar</span>
                  )}
                  {visualizandoOutraEmpresa && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        voltarEmpresaOriginal();
                      }}
                      className="ml-1 bg-white/30 hover:bg-white/40 px-1 py-0.5 rounded text-[9px]"
                    >
                      ✕
                    </button>
                  )}
                </button>

                {/* Dropdown de Empresas */}
                {showEmpresaSelector && (
                  <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border border-gray-200 z-[60] overflow-hidden">
                    <div className="p-2 border-b border-gray-200 bg-gray-50">
                      <input
                        type="text"
                        placeholder="Buscar empresa..."
                        value={buscaEmpresa}
                        onChange={(e) => setBuscaEmpresa(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {empresasDisponiveis
                        .filter(emp => 
                          emp.nome?.toLowerCase().includes(buscaEmpresa.toLowerCase()) ||
                          emp.cnpj?.includes(buscaEmpresa)
                        )
                        .map((emp) => (
                          <button
                            key={emp.id}
                            onClick={() => {
                              trocarEmpresa(emp.id);
                              setShowEmpresaSelector(false);
                              setBuscaEmpresa("");
                            }}
                            className={`w-full text-left px-3 py-2 hover:bg-purple-50 transition-all border-b border-gray-100 last:border-0 ${
                              empresa?.id === emp.id ? 'bg-purple-100' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 bg-purple-600 text-white rounded-md flex items-center justify-center font-bold text-[10px] shrink-0">
                                {emp.nome?.charAt(0) || '?'}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-bold text-xs text-gray-900 truncate">
                                  {emp.nome}
                                </div>
                                <div className="text-[10px] text-gray-500 truncate">
                                  {emp.cnpj || 'Sem CNPJ'}
                                </div>
                              </div>
                              {empresa?.id === emp.id && (
                                <span className="text-[9px] bg-purple-600 text-white px-1.5 py-0.5 rounded-full font-bold">
                                  Atual
                                </span>
                              )}
                            </div>
                          </button>
                        ))
                      }
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* --- CENTRO: Menu Desktop --- */}
          <nav className="hidden 2xl:flex shrink-0 items-center gap-0.5 bg-black/10 p-0.5 rounded-lg" aria-label="Menu principal">
            {menuItemsFiltrados.map(
              (item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-all whitespace-nowrap ${
                    isActive(item.path)
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <item.icon size={14} />
                  <span>{item.nome}</span>
                </Link>
              )
            )}
          </nav>

          {/* --- DIREITA: Ações e Perfil --- */}
          <div className="flex shrink-0 items-center gap-1.5">
            
            {/* Botão PDV (apenas se módulo ativo) */}
            {temModulo(empresa, "pdv") && (
              <Link
                to="/pdv"
                className="hidden md:flex bg-emerald-500 hover:bg-emerald-600 text-white px-2.5 py-1.5 rounded-md font-bold text-[11px] items-center gap-1 shadow-sm transition-all"
              >
                <ShoppingCart size={12} /> PDV
              </Link>
            )}

            {/* Botão Upgrade (se há módulos indisponíveis) */}
            {modulosIndisponiveis.length > 0 && (
              <Link
                to="/assinatura"
                className="hidden md:flex bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white px-2.5 py-1.5 rounded-md font-bold text-[11px] items-center gap-1 shadow-sm transition-all"
              >
                <Crown size={12} /> Upgrade
              </Link>
            )}

            {/* Menu Admin (Super Admin) - Dropdown */}
            {isSuperAdmin && (
              <div className="relative">
                <button
                  onClick={() => setShowAdminMenu(!showAdminMenu)}
                  className="hidden md:flex items-center gap-1 bg-amber-400 hover:bg-amber-500 text-amber-950 px-2.5 py-1.5 rounded-md font-bold text-[11px] shadow-sm transition-all"
                >
                  <Shield size={12} /> Admin <ChevronDown size={10} />
                </button>
                
                {/* Dropdown Admin */}
                {showAdminMenu && (
                  <div className="absolute top-full right-0 mt-2 w-44 bg-white rounded-xl shadow-2xl border border-gray-200 z-[60] overflow-hidden">
                    <Link
                      to="/admin"
                      onClick={() => setShowAdminMenu(false)}
                      className="flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 text-gray-900 text-xs font-bold border-b border-gray-100"
                    >
                      <Shield size={14} className="text-amber-500" /> Painel Admin
                    </Link>
                    <Link
                      to="/admin/planos"
                      onClick={() => setShowAdminMenu(false)}
                      className="flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 text-gray-900 text-xs font-bold border-b border-gray-100"
                    >
                      <Crown size={14} className="text-purple-500" /> Planos
                    </Link>
                    <Link
                      to="/admin/empresas"
                      onClick={() => setShowAdminMenu(false)}
                      className="flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 text-gray-900 text-xs font-bold"
                    >
                      <Building2 size={14} className="text-blue-500" /> Empresas
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Botão Equipe (Admin/Dono) */}
            {canManageTeam && !isSuperAdmin && (
              <Link
                to="/equipe"
                className="hidden md:flex bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1.5 rounded-md font-bold text-[11px] items-center gap-1 shadow-sm transition-all border border-blue-400"
                title="Gerenciar Equipe"
              >
                <Users size={12} /> Equipe
              </Link>
            )}

            <div className="flex items-center gap-1.5 pl-2 border-l border-white/20">
              {/* BOTÃO DE AUTOAJUDA */}
              <button
                type="button"
                onClick={() => setAjudaOpen(true)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-all"
                title="Abrir Autoajuda desta tela"
              >
                <HelpCircle size={14} /> <span className="hidden sm:inline">Ajuda</span>
              </button>

              {/* BOTÃO DE TEMA (DARK MODE) */}
              <button
                onClick={toggleTheme}
                className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white transition-all"
                title={theme === "light" ? "Modo Escuro" : "Modo Claro"}
              >
                {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
              </button>

              <Link to="/perfil" className="hidden md:block text-right cursor-pointer hover:opacity-90">
                <p className="text-[10px] font-bold leading-tight">{perfil?.nome?.split(" ")[0] || "Usuário"}</p>
                <p className="text-[8px] text-white/60 uppercase">{perfil?.cargo || "Cargo"}</p>
              </Link>

              <button
                onClick={signOut}
                className="bg-white/10 p-1.5 rounded-md hover:bg-red-500 hover:text-white transition-all text-white/90"
                title="Sair"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* --- MENU MOBILE (OVERLAY) --- */}
      {menuAberto && (
        <div
          className="fixed inset-0 bg-black/60 z-[60] 2xl:hidden animate-in fade-in backdrop-blur-sm"
          onClick={() => setMenuAberto(false)}
        ></div>
      )}

      <div
        className={`fixed top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-white dark:bg-slate-900 shadow-2xl z-[70] transform transition-transform duration-300 2xl:hidden flex flex-col border-r dark:border-slate-800 ${
          menuAberto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Cabeçalho do Mobile */}
        <div className={`${cores.primary} p-5 text-white`}>
          <div className="flex justify-between items-center mb-4">
            <div className="bg-white text-slate-800 p-2 rounded-lg font-bold shadow-sm">{nomeEmpresa.charAt(0)}</div>
            <button onClick={() => setMenuAberto(false)} className="p-1 hover:bg-white/20 rounded" aria-label="Fechar menu">
              <X size={24} />
            </button>
          </div>
          <div>
            <p className="font-bold text-lg">{perfil?.nome?.split(" ")[0]}</p>
            <p className="text-xs text-white/70 uppercase">{perfil?.cargo}</p>
            <p className="text-[10px] text-white/50 mt-1">Plano: {plano.nome}</p>
          </div>
        </div>

        {/* Links do Mobile */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {menuItemsFiltrados.map(
            (item) => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMenuAberto(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                  isActive(item.path)
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <item.icon
                  size={20}
                  className={isActive(item.path) ? "text-purple-600 dark:text-purple-400" : "text-slate-400"}
                />
                {item.nome}
              </Link>
            )
          )}

          {/* Link PDV no Mobile */}
          {temModulo(empresa, "pdv") && (
            <Link
              to="/pdv"
              onClick={() => setMenuAberto(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                isActive("/pdv")
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <ShoppingCart size={20} className={isActive("/pdv") ? "text-emerald-600" : "text-slate-400"} />
              PDV (Ponto de Venda)
            </Link>
          )}

          {/* Link Equipe no Mobile */}
          {canManageTeam && (
            <Link
              to="/equipe"
              onClick={() => setMenuAberto(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                isActive("/equipe")
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Users size={20} className={isActive("/equipe") ? "text-blue-600" : "text-slate-400"} />
              Gerenciar Equipe
            </Link>
          )}

          <Link
            to="/ajuda"
            onClick={() => setMenuAberto(false)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
              isActive("/ajuda")
                ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <HelpCircle size={20} className="text-emerald-600" />
            Autoajuda (Prints)
          </Link>

          {/* Seção de Módulos Indisponíveis (Upsell) */}
          {modulosIndisponiveis.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
              <p className="text-[10px] text-slate-400 uppercase font-bold mb-2 px-4">Módulos Disponíveis no Upgrade</p>
              {modulosIndisponiveis.slice(0, 3).map((modulo) => (
                <div
                  key={modulo.id}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-slate-400"
                >
                  <Lock size={16} />
                  <span>{modulo.nome}</span>
                </div>
              ))}
              <Link
                to="/assinatura"
                onClick={() => setMenuAberto(false)}
                className="flex items-center justify-center gap-2 mx-4 mt-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg font-bold text-xs"
              >
                <Crown size={14} /> Ver Planos
              </Link>
            </div>
          )}
        </nav>

        {/* Rodapé Mobile */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 text-center bg-slate-50 dark:bg-slate-900">
          <button
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 py-3 rounded-xl font-bold text-sm hover:bg-red-50 hover:text-red-600 transition-colors mb-4"
          >
            <LogOut size={18} /> Sair
          </button>
          <div className="text-[10px] text-slate-400 flex items-center justify-center">
            <MarcaDesenvolvedor tamanho={15} prefixo="Desenvolvido por" />
          </div>
        </div>
      </div>

      <AjudaDrawer open={ajudaOpen} onClose={() => setAjudaOpen(false)} />
    </>
  );
}
