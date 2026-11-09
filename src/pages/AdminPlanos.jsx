import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  Crown, Save, RotateCcw, Plus, Trash2, Check, X, 
  Package, ShoppingCart, Globe, Wrench, Users, 
  FileText, BarChart3, DollarSign, Zap, Shield,
  GripVertical, Edit2, Eye, EyeOff
} from 'lucide-react';
import { 
  carregarPlanosSalvos, 
  salvarPlanos, 
  resetarPlanos,
  TODOS_MODULOS,
  OPCOES_SUPORTE 
} from '../config/planos';

// Ícones por módulo
const moduloIcons = {
  dashboard: Zap,
  estoque: Package,
  financeiro: DollarSign,
  pdv: ShoppingCart,
  catalogo: Globe,
  ordens_servico: Wrench,
  crm: Users,
  contratos: FileText,
  relatorios: BarChart3,
};

export default function AdminPlanos() {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [planos, setPlanos] = useState([]);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({});
  const [sucesso, setSucesso] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    carregarDados();
  }, []);

  function carregarDados() {
    const dados = carregarPlanosSalvos();
    setPlanos(dados);
  }

  function handleEditar(plano) {
    setEditando(plano.id);
    setForm({ ...plano });
  }

  function handleCancelar() {
    setEditando(null);
    setForm({});
  }

  function handleSalvar() {
    try {
      // Validar dados
      if (!form.nome || !form.slug) {
        setErro('Nome e slug são obrigatórios');
        return;
      }

      // Atualizar plano na lista
      const novosPlanos = planos.map(p => 
        p.id === form.id ? { ...form } : p
      );

      // Salvar
      salvarPlanos(novosPlanos);
      setPlanos(novosPlanos);
      setEditando(null);
      setForm({});
      setSucesso('Plano salvo com sucesso!');
      
      setTimeout(() => setSucesso(null), 3000);
    } catch (error) {
      setErro('Erro ao salvar plano');
    }
  }

  function handleResetar() {
    if (confirm('Tem certeza? Isso vai resetar todos os planos para o padrão.')) {
      const dados = resetarPlanos();
      setPlanos(dados);
      setSucesso('Planos resetados para o padrão!');
      setTimeout(() => setSucesso(null), 3000);
    }
  }

  function handleToggleModulo(moduloId) {
    const modulos = form.modulos || [];
    if (modulos.includes(moduloId)) {
      setForm({ ...form, modulos: modulos.filter(m => m !== moduloId) });
    } else {
      setForm({ ...form, modulos: [...modulos, moduloId] });
    }
  }

  function handleNovoPlano() {
    const novoId = `plano_${Date.now()}`;
    const novoPlano = {
      id: novoId,
      slug: novoId,
      nome: 'Novo Plano',
      descricao: 'Descrição do plano',
      valor_mensal: 0,
      valor_anual: 0,
      modulos: ['dashboard'],
      limite_usuarios: 1,
      limite_produtos: 10,
      limite_vendas_mes: 100,
      suporte: 'comunidade',
      ordem: planos.length + 1,
      destaque: false,
      cor: 'slate',
      ativo: true,
    };
    setPlanos([...planos, novoPlano]);
    handleEditar(novoPlano);
  }

  function handleExcluir(id) {
    if (confirm('Tem certeza que deseja excluir este plano?')) {
      const novosPlanos = planos.filter(p => p.id !== id);
      salvarPlanos(novosPlanos);
      setPlanos(novosPlanos);
      setSucesso('Plano excluído!');
      setTimeout(() => setSucesso(null), 3000);
    }
  }

  function handleToggleAtivo(id) {
    const novosPlanos = planos.map(p => 
      p.id === id ? { ...p, ativo: !p.ativo } : p
    );
    salvarPlanos(novosPlanos);
    setPlanos(novosPlanos);
  }

  return (
    <div className="max-w-6xl mx-auto py-8">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Crown size={20} className="text-purple-600" />
            </div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white">
              Gerenciar Planos
            </h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Configure preços, módulos e limites dos planos
          </p>
        </div>
        
        <div className="flex gap-3">
          <button
            onClick={handleResetar}
            className="flex items-center gap-2 px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <RotateCcw size={16} /> Resetar
          </button>
          <button
            onClick={handleNovoPlano}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-lg transition-colors"
          >
            <Plus size={16} /> Novo Plano
          </button>
        </div>
      </div>

      {/* Mensagens */}
      {sucesso && (
        <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-700 dark:text-green-300 text-sm flex items-center gap-2">
          <Check size={16} /> {sucesso}
        </div>
      )}
      
      {erro && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <X size={16} /> {erro}
        </div>
      )}

      {/* Lista de Planos */}
      <div className="space-y-4">
        {planos.map((plano) => (
          <div
            key={plano.id}
            className={`bg-white dark:bg-slate-800 rounded-2xl border-2 transition-all ${
              editando === plano.id
                ? 'border-purple-500 shadow-xl'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            {/* Cabeçalho do Plano */}
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-${plano.cor || 'slate'}-100 dark:bg-${plano.cor || 'slate'}-900/30`}>
                  {plano.slug === 'gratuito' && <Zap size={24} className="text-slate-600" />}
                  {plano.slug === 'basico' && <Package size={24} className="text-blue-600" />}
                  {plano.slug === 'profissional' && <Crown size={24} className="text-purple-600" />}
                  {plano.slug === 'enterprise' && <Shield size={24} className="text-amber-600" />}
                  {!['gratuito', 'basico', 'profissional', 'enterprise'].includes(plano.slug) && (
                    <Crown size={24} className="text-slate-600" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                      {plano.nome}
                    </h3>
                    {plano.destaque && (
                      <span className="px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-xs font-bold rounded">
                        Popular
                      </span>
                    )}
                    {!plano.ativo && (
                      <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-bold rounded">
                        Inativo
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {plano.descricao}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="text-right mr-4">
                  <p className="text-2xl font-black text-slate-800 dark:text-white">
                    {plano.valor_mensal === 0 ? 'Grátis' : `R$ ${plano.valor_mensal.toFixed(2)}`}
                  </p>
                  {plano.valor_anual > 0 && (
                    <p className="text-xs text-green-600 dark:text-green-400">
                      R$ {plano.valor_anual.toFixed(2)}/ano
                    </p>
                  )}
                </div>
                
                <button
                  onClick={() => handleToggleAtivo(plano.id)}
                  className={`p-2 rounded-lg transition-colors ${
                    plano.ativo
                      ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                      : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                  title={plano.ativo ? 'Desativar' : 'Ativar'}
                >
                  {plano.ativo ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
                
                <button
                  onClick={() => handleEditar(plano)}
                  className="p-2 text-slate-600 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
                  title="Editar"
                >
                  <Edit2 size={18} />
                </button>
                
                <button
                  onClick={() => handleExcluir(plano.id)}
                  className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Excluir"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {/* Formulário de Edição */}
            {editando === plano.id && (
              <div className="border-t border-slate-200 dark:border-slate-700 p-6 bg-slate-50 dark:bg-slate-800/50">
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Coluna 1: Dados Básicos */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase">
                      Dados Básicos
                    </h4>
                    
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Nome do Plano
                      </label>
                      <input
                        type="text"
                        value={form.nome || ''}
                        onChange={(e) => setForm({ ...form, nome: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Slug (identificador)
                      </label>
                      <input
                        type="text"
                        value={form.slug || ''}
                        onChange={(e) => setForm({ ...form, slug: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Descrição
                      </label>
                      <input
                        type="text"
                        value={form.descricao || ''}
                        onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Preço Mensal (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={form.valor_mensal || 0}
                          onChange={(e) => setForm({ ...form, valor_mensal: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Preço Anual (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={form.valor_anual || 0}
                          onChange={(e) => setForm({ ...form, valor_anual: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Cor
                        </label>
                        <select
                          value={form.cor || 'slate'}
                          onChange={(e) => setForm({ ...form, cor: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        >
                          <option value="slate">Cinza</option>
                          <option value="blue">Azul</option>
                          <option value="green">Verde</option>
                          <option value="purple">Roxo</option>
                          <option value="amber">Amarelo</option>
                          <option value="pink">Rosa</option>
                          <option value="cyan">Ciano</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Suporte
                        </label>
                        <select
                          value={form.suporte || 'comunidade'}
                          onChange={(e) => setForm({ ...form, suporte: e.target.value })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        >
                          {OPCOES_SUPORTE.map(opt => (
                            <option key={opt.valor} value={opt.valor}>{opt.nome}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="destaque"
                        checked={form.destaque || false}
                        onChange={(e) => setForm({ ...form, destaque: e.target.checked })}
                        className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                      />
                      <label htmlFor="destaque" className="text-sm text-slate-600 dark:text-slate-400">
                        Marcar como "Mais Popular"
                      </label>
                    </div>
                  </div>

                  {/* Coluna 2: Módulos e Limites */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase">
                      Módulos Inclusos
                    </h4>
                    
                    <div className="grid grid-cols-2 gap-2">
                      {TODOS_MODULOS.map(mod => {
                        const Icon = moduloIcons[mod.id] || Package;
                        const isSelected = form.modulos?.includes(mod.id);
                        return (
                          <button
                            key={mod.id}
                            onClick={() => handleToggleModulo(mod.id)}
                            className={`flex items-center gap-2 p-2 rounded-lg text-sm text-left transition-all ${
                              isSelected
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-300 dark:border-green-700'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {isSelected ? <Check size={14} /> : <div className="w-3.5" />}
                            <Icon size={14} />
                            <span>{mod.nome}</span>
                          </button>
                        );
                      })}
                    </div>

                    <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm uppercase pt-4">
                      Limites
                    </h4>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Usuários
                        </label>
                        <input
                          type="number"
                          value={form.limite_usuarios || 1}
                          onChange={(e) => setForm({ ...form, limite_usuarios: parseInt(e.target.value) || 1 })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                        <p className="text-xs text-slate-400 mt-1">-1 = Ilimitado</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Produtos
                        </label>
                        <input
                          type="number"
                          value={form.limite_produtos || 10}
                          onChange={(e) => setForm({ ...form, limite_produtos: parseInt(e.target.value) || 10 })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                        <p className="text-xs text-slate-400 mt-1">-1 = Ilimitado</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Vendas/mês
                        </label>
                        <input
                          type="number"
                          value={form.limite_vendas_mes || 100}
                          onChange={(e) => setForm({ ...form, limite_vendas_mes: parseInt(e.target.value) || 100 })}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                        <p className="text-xs text-slate-400 mt-1">-1 = Ilimitado</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                  <button
                    onClick={handleCancelar}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSalvar}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-lg transition-colors"
                  >
                    <Save size={16} /> Salvar Alterações
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Informações */}
      <div className="mt-8 p-4 bg-slate-100 dark:bg-slate-800 rounded-xl">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 text-sm mb-2">
          Como funciona?
        </h4>
        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
          <li>• As alterações são salvas automaticamente no navegador</li>
          <li>• Para aplicar em produção, execute a migration do banco de dados</li>
          <li>• Use -1 nos limites para tornar ilimitado</li>
          <li>• O slug é usado como identificador único do plano</li>
        </ul>
      </div>
    </div>
  );
}
