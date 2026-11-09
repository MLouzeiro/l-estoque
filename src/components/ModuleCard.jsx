import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Crown, Lock, Check, ArrowRight, Users, Package, 
  AlertTriangle, Sparkles 
} from 'lucide-react';
import { useModulo } from '../hooks/useModulo';

/**
 * Card de status de módulo
 * Mostra se o módulo está ativo, limites e ações
 */
export function ModuleCard({ modulo, showUpgrade = true }) {
  const { empresaTemModulo, limites, plano } = useModulo();
  
  const isAtivo = empresaTemModulo(modulo.id);
  
  return (
    <div className={`p-4 rounded-xl border transition-all ${
      isAtivo 
        ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-75'
    }`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
            isAtivo 
              ? 'bg-purple-100 dark:bg-purple-900/30'
              : 'bg-slate-100 dark:bg-slate-800'
          }`}>
            {isAtivo ? (
              <Check size={20} className="text-purple-600 dark:text-purple-400" />
            ) : (
              <Lock size={20} className="text-slate-400" />
            )}
          </div>
          <div>
            <p className="font-bold text-slate-800 dark:text-white">{modulo.nome}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{modulo.descricao}</p>
          </div>
        </div>
        
        {showUpgrade && !isAtivo && (
          <Link
            to="/assinatura"
            className="flex items-center gap-1 px-3 py-1.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-bold hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors"
          >
            Desbloquear
            <ArrowRight size={12} />
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Indicador de limites do plano
 */
export function LimiteIndicator({ tipo, atual, maximo }) {
  const isIlimitado = maximo === -1;
  const isCritico = !isIlimitado && atual >= maximo * 0.9;
  const isEsgotado = !isIlimitado && atual >= maximo;
  
  const porcentagem = isIlimitado ? 0 : Math.min(100, (atual / maximo) * 100);
  
  const labels = {
    usuarios: 'Usuários',
    produtos: 'Produtos',
    vendas: 'Vendas/mês',
  };

  return (
    <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
          {labels[tipo] || tipo}
        </span>
        <span className={`text-sm font-bold ${
          isEsgotado ? 'text-red-600 dark:text-red-400' :
          isCritico ? 'text-orange-600 dark:text-orange-400' :
          'text-slate-700 dark:text-slate-300'
        }`}>
          {isIlimitado ? '∞' : `${atual}/${maximo}`}
        </span>
      </div>
      
      {!isIlimitado && (
        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div 
            className={`h-full transition-all duration-300 ${
              isEsgotado ? 'bg-red-500' :
              isCritico ? 'bg-orange-500' :
              'bg-purple-500'
            }`}
            style={{ width: `${porcentagem}%` }}
          />
        </div>
      )}
      
      {isEsgotado && (
        <div className="flex items-center gap-1 mt-2 text-xs text-red-600 dark:text-red-400">
          <AlertTriangle size={12} />
          <span>Limite atingido. Faça upgrade!</span>
        </div>
      )}
      
      {isCritico && !isEsgotado && (
        <div className="flex items-center gap-1 mt-2 text-xs text-orange-600 dark:text-orange-400">
          <AlertTriangle size={12} />
          <span>Próximo do limite</span>
        </div>
      )}
    </div>
  );
}

/**
 * Banner de trial ativo
 */
export function TrialBanner() {
  const { isTrial, diasTrial, plano } = useModulo();
  
  if (!isTrial) return null;
  
  return (
    <div className="bg-gradient-to-r from-purple-500 to-blue-500 text-white p-4 rounded-xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Sparkles size={20} />
          <div>
            <p className="font-bold">Seu Trial está ativo!</p>
            <p className="text-sm text-white/80">
              Plano {plano?.nome} por {diasTrial} {diasTrial === 1 ? 'dia' : 'dias'}
            </p>
          </div>
        </div>
        <Link
          to="/assinatura"
          className="px-4 py-2 bg-white text-purple-600 rounded-lg font-bold text-sm hover:bg-white/90 transition-colors"
        >
          Assinar Agora
        </Link>
      </div>
    </div>
  );
}

export default ModuleCard;
