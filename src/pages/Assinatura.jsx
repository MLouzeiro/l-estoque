import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  Crown, Check, X, ArrowRight, Sparkles, Shield, 
  Users, Package, ShoppingCart, Globe, Wrench, 
  FileText, BarChart3, DollarSign, Zap, Star
} from 'lucide-react';
import { 
  listarPlanos, 
  obterAssinatura, 
  criarAssinatura, 
  cancelarAssinatura,
  isAssinaturaAtiva,
  obterDiasTrial,
  formatarValor 
} from '../services/assinaturaService';
import { carregarPlanosSalvos } from '../config/planos';

// Planos fallback - carrega do config
const getPlanosFallback = () => carregarPlanosSalvos();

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

// Cores por módulo
const moduloColors = {
  dashboard: 'slate',
  estoque: 'blue',
  financeiro: 'green',
  pdv: 'purple',
  catalogo: 'cyan',
  ordens_servico: 'orange',
  crm: 'pink',
  contratos: 'indigo',
  relatorios: 'teal',
};

export default function Assinatura() {
  const { user, empresa, refreshEmpresa } = useAuth();
  const navigate = useNavigate();
  
  const [planos, setPlanos] = useState(getPlanosFallback());
  const [assinatura, setAssinatura] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  useEffect(() => {
    if (user) {
      carregarDados();
    } else {
      setLoading(false);
    }
    
    // Safety timeout - nunca fica preso em loading
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);
    
    return () => clearTimeout(timeout);
  }, [user, empresa]);

  async function carregarDados() {
    setLoading(true);
    setErro(null);
    try {
      // Planos sempre usa fallback (tabela pode não existir)
      let planosData = getPlanosFallback();
      
      // Tentar buscar do banco
      try {
        const planosBanco = await listarPlanos();
        if (planosBanco && planosBanco.length > 0) {
          planosData = planosBanco;
        }
      } catch (e) {
        // OK, usa fallback
      }
      
      // Tentar carregar assinatura (precisa de empresa)
      let assinaturaData = null;
      if (empresa?.id) {
        try {
          assinaturaData = await obterAssinatura(empresa.id);
        } catch (e) {
          // OK, fica null
        }
      }
      
      setPlanos(planosData);
      setAssinatura(assinaturaData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      setPlanos(getPlanosFallback());
    } finally {
      setLoading(false);
    }
  }

  async function handleSelecionarPlano(plano) {
    // Se já é o plano atual, não fazer nada
    if (assinatura?.plano_id === plano.id) {
      return;
    }

    // Se está no trial, oferecer para ativar
    if (assinatura?.status === 'trial') {
      setProcessando(true);
      setErro(null);
      
      try {
        await criarAssinatura(empresa.id, plano.id);
        await refreshEmpresa();
        setSucesso('Plano ativado com sucesso!');
        await carregarDados();
      } catch (error) {
        setErro('Erro ao ativar plano');
      } finally {
        setProcessando(false);
      }
      return;
    }

    // Se não tem assinatura, criar trial
    if (!assinatura) {
      setProcessando(true);
      setErro(null);
      
      try {
        await criarAssinatura(empresa.id, plano.id, {
          status: 'trial',
          data_fim: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        });
        await refreshEmpresa();
        setSucesso('Trial de 7 dias iniciado!');
        await carregarDados();
      } catch (error) {
        setErro('Erro ao iniciar trial');
      } finally {
        setProcessando(false);
      }
      return;
    }

    // Redirecionar para pagamento (fase futura)
    navigate('/pagamento', { state: { planoId: plano.id } });
  }

  async function handleCancelarAssinatura() {
    if (!confirm('Tem certeza que deseja cancelar sua assinatura? Você perderá acesso aos módulos premium.')) {
      return;
    }

    setProcessando(true);
    try {
      await cancelarAssinatura(empresa.id, 'Cancelado pelo usuário');
      await refreshEmpresa();
      setSucesso('Assinatura cancelada. Você foi movido para o plano gratuito.');
      await carregarDados();
    } catch (error) {
      setErro('Erro ao cancelar assinatura');
    } finally {
      setProcessando(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-500 dark:text-slate-400">Carregando planos...</p>
          <button 
            onClick={() => setLoading(false)}
            className="mt-4 text-sm text-purple-600 hover:text-purple-700 underline"
          >
            Demorou? Clique aqui
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8">
      {/* Cabeçalho */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-100 dark:bg-purple-900/30 rounded-full text-purple-700 dark:text-purple-300 text-sm font-bold mb-4">
          <Crown size={16} />
          Planos e Assinaturas
        </div>
        <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white mb-3">
          Escolha o plano ideal para você
        </h1>
        <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
          Desbloqueie funcionalidades avançadas e faça seu negócio crescer. 
          Comece grátis e faça upgrade quando quiser.
        </p>
      </div>

      {/* Mensagens */}
      {erro && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm">
          {erro}
        </div>
      )}
      
      {sucesso && (
        <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-700 dark:text-green-300 text-sm">
          {sucesso}
        </div>
      )}

      {/* Status da Assinatura Atual */}
      {assinatura && (
        <div className="mb-8 p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center">
                <Crown size={28} className="text-white" />
              </div>
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Plano Atual</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">
                  {assinatura.plano?.nome || 'Gratuito'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
                    isAssinaturaAtiva(assinatura) 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                  }`}>
                    {assinatura.status === 'trial' ? 'Trial' : assinatura.status}
                  </span>
                  {assinatura.status === 'trial' && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {obterDiasTrial(assinatura)} dias restantes
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            {assinatura.status !== 'trial' && (
              <button
                onClick={handleCancelarAssinatura}
                disabled={processando}
                className="px-4 py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
              >
                Cancelar Assinatura
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grid de Planos */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {planos.map((plano) => {
          const isPlanoAtual = assinatura?.plano_id === plano.id;
          const isPopular = plano.slug === 'profissional';
          
          return (
            <div
              key={plano.id}
              className={`relative bg-white dark:bg-slate-800 rounded-2xl border-2 transition-all duration-300 ${
                isPlanoAtual 
                  ? 'border-purple-500 shadow-xl shadow-purple-500/10' 
                  : isPopular
                    ? 'border-purple-200 dark:border-purple-800 shadow-lg'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {/* Badge Popular */}
              {isPopular && !isPlanoAtual && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-bold rounded-full shadow-lg">
                    <Star size={12} fill="currentColor" />
                    Mais Popular
                  </span>
                </div>
              )}

              {/* Badge Plano Atual */}
              {isPlanoAtual && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-500 text-white text-xs font-bold rounded-full shadow-lg">
                    <Check size={12} />
                    Plano Atual
                  </span>
                </div>
              )}

              <div className="p-6">
                {/* Nome e Preço */}
                <div className="text-center mb-6">
                  <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl mb-3 ${
                    isPlanoAtual 
                      ? 'bg-purple-100 dark:bg-purple-900/30' 
                      : `bg-${plano.cor || 'slate'}-100 dark:bg-${plano.cor || 'slate'}-900/30`
                  }`}>
                    {plano.slug === 'gratuito' && <Zap size={24} className="text-slate-600 dark:text-slate-400" />}
                    {plano.slug === 'basico' && <Package size={24} className="text-blue-600 dark:text-blue-400" />}
                    {plano.slug === 'profissional' && <Crown size={24} className="text-purple-600 dark:text-purple-400" />}
                    {plano.slug === 'enterprise' && <Shield size={24} className="text-amber-600 dark:text-amber-400" />}
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
                    {plano.nome}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    {plano.descricao}
                  </p>
                  <div className="flex items-baseline justify-center gap-1">
                    {plano.valor_mensal === 0 ? (
                      <span className="text-4xl font-black text-slate-800 dark:text-white">Grátis</span>
                    ) : (
                      <>
                        <span className="text-sm text-slate-500">R$</span>
                        <span className="text-4xl font-black text-slate-800 dark:text-white">
                          {plano.valor_mensal.toFixed(2).replace('.', ',')}
                        </span>
                        <span className="text-sm text-slate-500">/mês</span>
                      </>
                    )}
                  </div>
                  {plano.valor_anual > 0 && (
                    <p className="text-xs text-green-600 dark:text-green-400 mt-2 font-medium">
                      R$ {plano.valor_anual.toFixed(2).replace('.', ',')}/ano 
                      <span className="font-bold"> (economize {((1 - plano.valor_anual / (plano.valor_mensal * 12)) * 100).toFixed(0)}%)</span>
                    </p>
                  )}
                </div>

                {/* Módulos Inclusos */}
                <div className="space-y-3 mb-6">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Módulos inclusos</p>
                  <div className="space-y-2">
                    {plano.modulos.map((moduloId) => {
                      const Icon = moduloIcons[moduloId] || Package;
                      const moduloNome = {
                        dashboard: 'Dashboard',
                        estoque: 'Estoque',
                        financeiro: 'Financeiro',
                        pdv: 'PDV',
                        catalogo: 'Catálogo Online',
                        ordens_servico: 'Ordens de Serviço',
                        crm: 'CRM',
                        contratos: 'Contratos',
                        relatorios: 'Relatórios',
                      }[moduloId] || moduloId;

                      return (
                        <div key={moduloId} className="flex items-center gap-3">
                          <div className="w-6 h-6 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center shrink-0">
                            <Check size={14} className="text-green-600 dark:text-green-400" />
                          </div>
                          <span className="text-sm text-slate-700 dark:text-slate-300 font-medium">
                            {moduloNome}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Limites */}
                <div className="space-y-3 mb-6 pt-4 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Usuários</span>
                    <span className="font-bold text-slate-700 dark:text-white">
                      {plano.limite_usuarios === -1 ? 'Ilimitado' : plano.limite_usuarios}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Produtos</span>
                    <span className="font-bold text-slate-700 dark:text-white">
                      {plano.limite_produtos === -1 ? 'Ilimitado' : plano.limite_produtos}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Vendas/mês</span>
                    <span className="font-bold text-slate-700 dark:text-white">
                      {plano.limite_vendas_mes === -1 ? 'Ilimitado' : plano.limite_vendas_mes}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Suporte</span>
                    <span className="font-bold text-slate-700 dark:text-white capitalize">
                      {plano.suporte === 'comunidade' ? 'Comunidade' :
                       plano.suporte === 'email' ? 'E-mail' :
                       plano.suporte === 'prioritario' ? 'Prioritário' :
                       plano.suporte === 'dedicado' ? 'Dedicado 24/7' : plano.suporte}
                    </span>
                  </div>
                </div>

                {/* Botão */}
                <button
                  onClick={() => handleSelecionarPlano(plano)}
                  disabled={isPlanoAtual || processando}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-all ${
                    isPlanoAtual
                      ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                      : isPopular
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg shadow-purple-500/25'
                        : 'bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-700 dark:hover:bg-slate-600'
                  }`}
                >
                  {isPlanoAtual ? 'Plano Atual' : 
                   assinatura?.status === 'trial' ? 'Ativar Agora' : 'Começar Agora'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tabela Comparativa */}
      <div className="mt-16 max-w-5xl mx-auto">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white text-center mb-8">
          Comparar Planos
        </h2>
        
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left p-4 text-sm font-bold text-slate-600 dark:text-slate-300">Recurso</th>
                  {planos.map(plano => (
                    <th key={plano.id} className="p-4 text-center">
                      <span className={`text-sm font-bold ${
                        assinatura?.plano_id === plano.id ? 'text-purple-600' : 'text-slate-800 dark:text-white'
                      }`}>
                        {plano.nome}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* Preço */}
                <tr className="border-b border-slate-100 dark:border-slate-700/50">
                  <td className="p-4 text-sm text-slate-600 dark:text-slate-400 font-medium">Preço Mensal</td>
                  {planos.map(plano => (
                    <td key={plano.id} className="p-4 text-center text-sm font-bold text-slate-800 dark:text-white">
                      {plano.valor_mensal === 0 ? 'Grátis' : `R$ ${plano.valor_mensal.toFixed(2)}`}
                    </td>
                  ))}
                </tr>
                
                {/* Módulos */}
                {['estoque', 'financeiro', 'pdv', 'catalogo', 'ordens_servico', 'crm', 'contratos', 'relatorios'].map(modulo => (
                  <tr key={modulo} className="border-b border-slate-100 dark:border-slate-700/50">
                    <td className="p-4 text-sm text-slate-600 dark:text-slate-400 font-medium capitalize">
                      {modulo.replace('_', ' ')}
                    </td>
                    {planos.map(plano => (
                      <td key={plano.id} className="p-4 text-center">
                        {plano.modulos.includes(modulo) ? (
                          <Check size={18} className="inline text-green-500" />
                        ) : (
                          <X size={18} className="inline text-slate-300 dark:text-slate-600" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                
                {/* Limites */}
                <tr className="border-b border-slate-100 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/50">
                  <td className="p-4 text-sm text-slate-600 dark:text-slate-400 font-medium">Usuários</td>
                  {planos.map(plano => (
                    <td key={plano.id} className="p-4 text-center text-sm font-bold text-slate-800 dark:text-white">
                      {plano.limite_usuarios === -1 ? 'Ilimitado' : plano.limite_usuarios}
                    </td>
                  ))}
                </tr>
                <tr className="border-b border-slate-100 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/50">
                  <td className="p-4 text-sm text-slate-600 dark:text-slate-400 font-medium">Produtos</td>
                  {planos.map(plano => (
                    <td key={plano.id} className="p-4 text-center text-sm font-bold text-slate-800 dark:text-white">
                      {plano.limite_produtos === -1 ? 'Ilimitado' : plano.limite_produtos}
                    </td>
                  ))}
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-800/50">
                  <td className="p-4 text-sm text-slate-600 dark:text-slate-400 font-medium">Vendas/mês</td>
                  {planos.map(plano => (
                    <td key={plano.id} className="p-4 text-center text-sm font-bold text-slate-800 dark:text-white">
                      {plano.limite_vendas_mes === -1 ? 'Ilimitado' : plano.limite_vendas_mes}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="mt-16 max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white text-center mb-8">
          Perguntas Frequentes
        </h2>
        
        <div className="space-y-4">
          {[
            {
              pergunta: 'Posso mudar de plano a qualquer momento?',
              resposta: 'Sim! Você pode fazer upgrade ou downgrade a qualquer momento. O valor é proporcional ao tempo restante.'
            },
            {
              pergunta: 'O que acontece se eu cancelar?',
              resposta: 'Você continua com acesso ao plano atual até o final do período pago. Depois, volta automaticamente para o plano gratuito.'
            },
            {
              pergunta: 'Tem período de trial?',
              resposta: 'Sim! Ao assinar qualquer plano pago, você ganha 7 dias de trial gratuito. Cancele a qualquer momento sem cobrança.'
            },
            {
              pergunta: 'Posso ter mais de um módulo?',
              resposta: 'Sim! Cada plano já inclui vários módulos. Escolha o plano que melhor se adapta às suas necessidades.'
            },
          ].map((item, index) => (
            <div
              key={index}
              className="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <h3 className="font-bold text-slate-800 dark:text-white mb-2">{item.pergunta}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">{item.resposta}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
