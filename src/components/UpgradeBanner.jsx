import React from 'react';
import { Link } from 'react-router-dom';
import { Crown, ArrowRight, X, Sparkles } from 'lucide-react';
import { useModulo } from '../hooks/useModulo';
import { temModulo } from '../core/featureFlags';

/**
 * Banner de upsell para módulos indisponíveis
 * @param {Object} props
 * @param {string} props.modulo - ID do módulo (opcional, mostra todos se não informado)
 * @param {string} props.titulo - Título customizado
 * @param {string} props.descricao - Descrição customizada
 * @param {boolean} props.compact - Modo compacto
 * @param {function} props.onClose - Callback ao fechar
 */
export function UpgradeBanner({ modulo, titulo, descricao, compact = false, onClose }) {
  const { empresa, modulosIndisponiveis, plano } = useModulo();

  // Se módulo específico foi informado e está ativo, não mostrar
  if (modulo && temModulo(empresa, modulo)) {
    return null;
  }

  // Se não há módulos indisponíveis, não mostrar
  if (modulosIndisponiveis.length === 0) {
    return null;
  }

  // Informações dos módulos
  const moduloInfo = {
    financeiro: { nome: 'Financeiro', icon: '💰', descricao: 'Controle financeiro completo' },
    pdv: { nome: 'PDV', icon: '🛒', descricao: 'Ponto de venda profissional' },
    catalogo: { nome: 'Catálogo Online', icon: '🌐', descricao: 'Loja online para seus clientes' },
    ordens_servico: { nome: 'Ordens de Serviço', icon: '🔧', descricao: 'Gestão de assistência técnica' },
    crm: { nome: 'CRM', icon: '👥', descricao: 'Gestão de clientes e vendas' },
    contratos: { nome: 'Contratos', icon: '📄', descricao: 'Gestão de contratos' },
    relatorios: { nome: 'Relatórios', icon: '📊', descricao: 'Relatórios avançados' },
  };

  if (compact) {
    return (
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-xl p-4 border border-purple-100 dark:border-purple-800">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/50 rounded-full flex items-center justify-center">
              <Crown size={20} className="text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="font-bold text-slate-800 dark:text-white text-sm">
                {titulo || 'Desbloqueie mais funcionalidades'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {descricao || `Seu plano: ${plano?.nome || 'Gratuito'}`}
              </p>
            </div>
          </div>
          <Link
            to="/assinatura"
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-bold rounded-lg hover:bg-purple-700 transition-colors whitespace-nowrap"
          >
            Upgrade
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 dark:from-purple-900/20 dark:via-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-purple-100 dark:border-purple-800">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <Sparkles size={24} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 dark:text-white mb-1">
              {titulo || 'Potencialize seu negócio'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
              {descricao || `Plano atual: ${plano?.nome || 'Gratuito'}. Desbloqueie módulos avançados.`}
            </p>
            
            {/* Lista de módulos indisponíveis */}
            <div className="flex flex-wrap gap-2 mb-4">
              {modulosIndisponiveis.slice(0, 4).map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-white/80 dark:bg-slate-800/80 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                >
                  {m.nome}
                </span>
              ))}
              {modulosIndisponiveis.length > 4 && (
                <span className="inline-flex items-center px-2 py-1 bg-white/80 dark:bg-slate-800/80 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  +{modulosIndisponiveis.length - 4} mais
                </span>
              )}
            </div>

            <Link
              to="/assinatura"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-bold rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg shadow-purple-500/25"
            >
              Ver Planos
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Badge de módulo bloqueado
 */
export function ModuloBloqueadoBadge({ modulo }) {
  const { empresa } = useModulo();
  
  if (temModulo(empresa, modulo)) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold rounded uppercase">
      <Crown size={10} />
      Premium
    </span>
  );
}

export default UpgradeBanner;
