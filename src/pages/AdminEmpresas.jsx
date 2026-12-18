import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  Building2, Save, X, Check, Package, ShoppingCart, 
  DollarSign, Globe, Wrench, Users, FileText, BarChart3,
  Zap, Crown, Shield, Search, Eye, Edit2
} from 'lucide-react';

// Todos os módulos disponíveis
const TODOS_MODULOS = [
  { id: 'dashboard', nome: 'Dashboard', icone: Zap, cor: 'slate' },
  { id: 'estoque', nome: 'Estoque', icone: Package, cor: 'blue' },
  { id: 'financeiro', nome: 'Financeiro', icone: DollarSign, cor: 'green' },
  { id: 'pdv', nome: 'PDV', icone: ShoppingCart, cor: 'purple' },
  { id: 'catalogo', nome: 'Catálogo Online', icone: Globe, cor: 'cyan' },
  { id: 'ordens_servico', nome: 'Ordens de Serviço', icone: Wrench, cor: 'orange' },
  { id: 'crm', nome: 'CRM', icone: Users, cor: 'pink' },
  { id: 'contratos', nome: 'Contratos', icone: FileText, cor: 'indigo' },
  { id: 'relatorios', nome: 'Relatórios', icone: BarChart3, cor: 'teal' },
];

// Planos disponíveis
const PLANOS = [
  { id: 'gratuito', nome: 'Gratuito', modulos: ['dashboard', 'estoque'] },
  { id: 'basico', nome: 'Básico', modulos: ['dashboard', 'estoque', 'financeiro', 'pdv'] },
  { id: 'profissional', nome: 'Profissional', modulos: ['dashboard', 'estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos'] },
  { id: 'enterprise', nome: 'Enterprise', modulos: TODOS_MODULOS.map(m => m.id) },
];

export default function AdminEmpresas() {
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [empresaSelecionada, setEmpresaSelecionada] = useState(null);
  const [modulosEditando, setModulosEditando] = useState([]);
  const [planoEditando, setPlanoEditando] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(null);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    carregarEmpresas();
  }, []);

  async function carregarEmpresas() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('organizacoes')
        .select('*')
        .order('nome');
      
      if (error) throw error;
      setEmpresas(data || []);
    } catch (err) {
      console.error('Erro ao carregar empresas:', err);
    } finally {
      setLoading(false);
    }
  }

  function selecionarEmpresa(empresa) {
    setEmpresaSelecionada(empresa);
    setModulosEditando(empresa.modulos || []);
    setPlanoEditando(empresa.plano_id || 'gratuito');
    setSucesso(null);
  }

  function toggleModulo(moduloId) {
    setModulosEditando(prev => 
      prev.includes(moduloId)
        ? prev.filter(m => m !== moduloId)
        : [...prev, moduloId]
    );
  }

  function aplicarPlano(planoId) {
    const plano = PLANOS.find(p => p.id === planoId);
    if (plano) {
      setPlanoEditando(planoId);
      setModulosEditando([...plano.modulos]);
    }
  }

  async function salvarModulos() {
    if (!empresaSelecionada) return;
    
    setSalvando(true);
    try {
      const { data: atualizadas, error } = await supabase
        .from('organizacoes')
        .update({
          modulos: modulosEditando,
          plano_id: planoEditando,
          updated_at: new Date().toISOString(),
        })
        .eq('id', empresaSelecionada.id)
        .select('id');
      
      if (error) throw error;
      if (!atualizadas?.length) throw new Error('Empresa não encontrada ou sem permissão para alterar.');
      
      // Atualizar na lista
      setEmpresas(prev => prev.map(e => 
        e.id === empresaSelecionada.id 
          ? { ...e, modulos: modulosEditando, plano_id: planoEditando }
          : e
      ));
      
      setEmpresaSelecionada(prev => ({
        ...prev,
        modulos: modulosEditando,
        plano_id: planoEditando,
      }));
      
      setSucesso('Módulos atualizados com sucesso!');
      setTimeout(() => setSucesso(null), 3000);
    } catch (err) {
      console.error('Erro ao salvar:', err);
      alert('Erro ao salvar: ' + err.message);
    } finally {
      setSalvando(false);
    }
  }

  const empresasFiltradas = empresas.filter(e => 
    e.nome?.toLowerCase().includes(busca.toLowerCase()) ||
    e.email?.toLowerCase().includes(busca.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto py-8">
      {/* Cabeçalho */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
            <Building2 size={20} className="text-blue-600" />
          </div>
          <h1 className="text-2xl font-black text-slate-800 dark:text-white">
            Gerenciar Empresas
          </h1>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Ative ou desative módulos para cada empresa
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Lista de Empresas */}
        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Busca */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Buscar empresa..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Lista */}
            <div className="max-h-[600px] overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-slate-400">
                  Carregando...
                </div>
              ) : empresasFiltradas.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  Nenhuma empresa encontrada
                </div>
              ) : (
                empresasFiltradas.map(empresa => (
                  <button
                    key={empresa.id}
                    onClick={() => selecionarEmpresa(empresa)}
                    className={`w-full p-4 text-left border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors ${
                      empresaSelecionada?.id === empresa.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold text-sm">
                        {empresa.nome?.charAt(0) || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-800 dark:text-white text-sm truncate">
                          {empresa.nome}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {empresa.modulos?.length || 0} módulos ativos
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1 max-w-[80px]">
                        {(empresa.modulos || []).slice(0, 3).map(m => (
                          <div key={m} className="w-2 h-2 rounded-full bg-green-400" />
                        ))}
                        {(empresa.modulos || []).length > 3 && (
                          <span className="text-[10px] text-slate-400">+{empresa.modulos.length - 3}</span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Detalhes da Empresa */}
        <div className="lg:col-span-2">
          {!empresaSelecionada ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
              <Building2 size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
              <h3 className="text-lg font-bold text-slate-600 dark:text-slate-400 mb-2">
                Selecione uma empresa
              </h3>
              <p className="text-sm text-slate-500">
                Escolha uma empresa na lista ao lado para gerenciar seus módulos
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
              {/* Cabeçalho da Empresa */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold">{empresaSelecionada.nome}</h2>
                    <p className="text-white/80 text-sm">{empresaSelecionada.email || 'Sem email'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-white/80">Plano Atual</p>
                    <p className="font-bold">{PLANOS.find(p => p.id === empresaSelecionada.plano_id)?.nome || 'Gratuito'}</p>
                  </div>
                </div>
              </div>

              {/* Seleção de Plano Rápido */}
              <div className="p-6 border-b border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase mb-3">
                  Aplicar Plano
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {PLANOS.map(plano => (
                    <button
                      key={plano.id}
                      onClick={() => aplicarPlano(plano.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all ${
                        planoEditando === plano.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <p className="font-bold text-sm text-slate-800 dark:text-white">{plano.nome}</p>
                      <p className="text-xs text-slate-500">{plano.modulos.length} módulos</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Módulos */}
              <div className="p-6">
                <h3 className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase mb-4">
                  Módulos Ativos ({modulosEditando.length}/{TODOS_MODULOS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {TODOS_MODULOS.map(modulo => {
                    const Icon = modulo.icone;
                    const ativo = modulosEditando.includes(modulo.id);
                    return (
                      <button
                        key={modulo.id}
                        onClick={() => toggleModulo(modulo.id)}
                        className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                          ativo
                            ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          ativo ? 'bg-green-100 dark:bg-green-900/30' : 'bg-slate-100 dark:bg-slate-700'
                        }`}>
                          <Icon size={20} className={ativo ? 'text-green-600' : 'text-slate-400'} />
                        </div>
                        <div className="flex-1 text-left">
                          <p className={`font-bold text-sm ${ativo ? 'text-green-700 dark:text-green-400' : 'text-slate-700 dark:text-slate-300'}`}>
                            {modulo.nome}
                          </p>
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          ativo ? 'bg-green-500 text-white' : 'bg-slate-200 dark:bg-slate-700'
                        }`}>
                          {ativo && <Check size={14} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mensagem de Sucesso */}
              {sucesso && (
                <div className="mx-6 mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-700 dark:text-green-300 text-sm flex items-center gap-2">
                  <Check size={16} /> {sucesso}
                </div>
              )}

              {/* Botão Salvar */}
              <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                <button
                  onClick={salvarModulos}
                  disabled={salvando}
                  className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors disabled:opacity-50"
                >
                  {salvando ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save size={18} /> Salvar Alterações
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
