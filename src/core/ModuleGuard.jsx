import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { temModulo, getPlano, PLANOS } from './featureFlags';
import { Lock, ArrowRight, X } from 'lucide-react';

/**
 * Componente que protege conteúdo baseado na assinatura do módulo
 * @param {Object} props
 * @param {string} props.modulo - ID do módulo a verificar
 * @param {React.ReactNode} props.children - Conteúdo a renderizar se tiver acesso
 * @param {React.ReactNode} props.fallback - Conteúdo alternativo se não tiver acesso
 * @param {boolean} props.showUpgrade - Se deve mostrar botão de upgrade
 */
export function ModuleGuard({ modulo, children, fallback, showUpgrade = true }) {
  const { empresa } = useAuth();
  
  if (temModulo(empresa, modulo)) {
    return children;
  }
  
  if (fallback) {
    return fallback;
  }
  
  if (showUpgrade) {
    return <ModuloBloqueado modulo={modulo} />;
  }
  
  return null;
}

/**
 * Componente que exibe mensagem de módulo bloqueado
 */
export function ModuloBloqueado({ modulo, onClose }) {
  const { empresa } = useAuth();
  const plano = getPlano(empresa);
  
  // Encontrar plano que inclui o módulo
  const planoNecessario = Object.values(PLANOS).find(p => 
    p.modulos.includes(modulo) && p.id !== 'gratuito'
  ) || PLANOS.PROFISSIONAL;
  
  return (
    <div className="min-h-[400px] flex items-center justify-center p-8">
      <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
        {/* Ícone de cadeado */}
        <div className="w-16 h-16 mx-auto mb-6 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center">
          <Lock size={32} className="text-slate-400" />
        </div>
        
        {/* Título */}
        <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">
          Módulo Não Disponível
        </h2>
        
        {/* Descrição */}
        <p className="text-slate-500 dark:text-slate-400 mb-6">
          Este módulo não está disponível no seu plano atual. 
          Faça upgrade para acessar esta funcionalidade.
        </p>
        
        {/* Plano atual */}
        <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-4 mb-6">
          <p className="text-xs text-slate-400 uppercase font-bold mb-1">Seu plano atual</p>
          <p className="text-lg font-bold text-slate-700 dark:text-white">{plano.nome}</p>
        </div>
        
        {/* Plano necessário */}
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 mb-6 border border-purple-100 dark:border-purple-800">
          <p className="text-xs text-purple-500 uppercase font-bold mb-1">Plano necessário</p>
          <p className="text-lg font-bold text-purple-700 dark:text-purple-300">
            {planoNecessario.nome}
          </p>
          <p className="text-sm text-purple-600 dark:text-purple-400">
            R$ {planoNecessario.valor.toFixed(2)}/mês
          </p>
        </div>
        
        {/* Botões */}
        <div className="flex gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
            >
              Voltar
            </button>
          )}
          <a
            href="/assinatura"
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 transition-colors"
          >
            Fazer Upgrade
            <ArrowRight size={18} />
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Componente que exibe banner de upsell para módulos indisponíveis
 */
export function UpsellBanner({ modulo, compact = false }) {
  const { empresa } = useAuth();
  
  if (temModulo(empresa, modulo)) {
    return null;
  }
  
  // Encontrar informações do módulo
  const moduloInfo = {
    estoque: { nome: 'Estoque', icon: '📦', descricao: 'Gestão completa de produtos' },
    financeiro: { nome: 'Financeiro', icon: '💰', descricao: 'Controle financeiro avançado' },
    pdv: { nome: 'PDV', icon: '🛒', descricao: 'Ponto de venda profissional' },
    catalogo: { nome: 'Catálogo Online', icon: '🌐', descricao: 'Loja online para seus clientes' },
    ordens_servico: { nome: 'Ordens de Serviço', icon: '🔧', descricao: 'Gestão de assistência técnica' },
    crm: { nome: 'CRM', icon: '👥', descricao: 'Gestão de clientes e vendas' },
    contratos: { nome: 'Contratos', icon: '📄', descricao: 'Gestão de contratos' },
    relatorios: { nome: 'Relatórios', icon: '📊', descricao: 'Relatórios avançados' },
  }[modulo] || { nome: modulo, icon: '⭐', descricao: '' };
  
  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-lg border border-purple-100 dark:border-purple-800">
        <span className="text-2xl">{moduloInfo.icon}</span>
        <div className="flex-1">
          <p className="font-bold text-slate-800 dark:text-white text-sm">{moduloInfo.nome}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{moduloInfo.descricao}</p>
        </div>
        <a
          href="/assinatura"
          className="px-3 py-1.5 bg-purple-600 text-white text-xs font-bold rounded-lg hover:bg-purple-700 transition-colors"
        >
          Desbloquear
        </a>
      </div>
    );
  }
  
  return (
    <div className="bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-xl p-6 border border-purple-100 dark:border-purple-800">
      <div className="flex items-start gap-4">
        <span className="text-4xl">{moduloInfo.icon}</span>
        <div className="flex-1">
          <h3 className="font-bold text-slate-800 dark:text-white mb-1">
            Desbloqueie {moduloInfo.nome}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
            {moduloInfo.descricao}
          </p>
          <a
            href="/assinatura"
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-bold rounded-lg hover:bg-purple-700 transition-colors"
          >
            Ver Planos
            <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </div>
  );
}

export default ModuleGuard;
