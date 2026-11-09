import React from 'react';
import { 
  Package, TrendingUp, TrendingDown, AlertTriangle, 
  Clock, DollarSign, BarChart3, Activity 
} from 'lucide-react';

export default function DashboardEstoque({ stats, produtos, alertas }) {
  const produtosCriticos = produtos.filter(p => {
    const qtd = p.estoque || 0;
    return qtd > 0 && qtd <= (p.estoque_minimo || 5);
  }).length;

  const produtosVencendo = produtos.filter(p => {
    if (!p.validade) return false;
    const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
    return dias <= 30 && dias >= 0;
  }).length;

  return (
    <div className="space-y-6">
      {/* KPIs Principais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI
          titulo="Total de Itens"
          valor={stats.totalItens}
          icon={Package}
          cor="blue"
        />
        <KPI
          titulo="Estoque Crítico"
          valor={stats.criticos}
          sub={`${produtosCriticos} abaixo do mínimo`}
          icon={AlertTriangle}
          cor="orange"
          alert={stats.criticos > 0}
        />
        <KPI
          titulo="Vencendo"
          valor={stats.vencendo}
          sub="Próximos 30 dias"
          icon={Clock}
          cor="purple"
        />
        <KPI
          titulo="Zerados"
          valor={stats.zerados}
          sub="Sem estoque"
          icon={Package}
          cor="red"
          alert={stats.zerados > 0}
        />
      </div>

      {/* Valor do Estoque */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
              <DollarSign size={24} className="text-green-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Valor Total (Custo)</p>
              <p className="text-2xl font-black text-slate-800 dark:text-white">
                R$ {stats.valorTotalCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <TrendingUp size={24} className="text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Valor Total (Venda)</p>
              <p className="text-2xl font-black text-slate-800 dark:text-white">
                R$ {stats.valorTotalVenda.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Activity size={24} className="text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500">Margem de Lucro</p>
              <p className="text-2xl font-black text-slate-800 dark:text-white">
                R$ {stats.margemLucro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Saúde do Estoque */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
          <Activity size={20} /> Saúde do Estoque
        </h3>
        
        <div className="flex h-4 w-full rounded-full overflow-hidden mb-4 bg-slate-100 dark:bg-slate-700">
          {stats.totalItens > 0 && (
            <>
              <div 
                style={{ width: `${((stats.totalItens - stats.criticos - stats.zerados - stats.vencendo) / stats.totalItens) * 100}%` }} 
                className="bg-emerald-400 h-full" 
                title="Normal"
              />
              <div 
                style={{ width: `${(stats.criticos / stats.totalItens) * 100}%` }} 
                className="bg-orange-400 h-full" 
                title="Crítico"
              />
              <div 
                style={{ width: `${(stats.vencendo / stats.totalItens) * 100}%` }} 
                className="bg-purple-400 h-full" 
                title="Vencendo"
              />
              <div 
                style={{ width: `${(stats.zerados / stats.totalItens) * 100}%` }} 
                className="bg-red-400 h-full" 
                title="Zerado"
              />
            </>
          )}
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
            <span className="text-slate-600 dark:text-slate-400">Normal: {stats.totalItens - stats.criticos - stats.zerados - stats.vencendo}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-400" />
            <span className="text-slate-600 dark:text-slate-400">Crítico: {stats.criticos}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-purple-400" />
            <span className="text-slate-600 dark:text-slate-400">Vencendo: {stats.vencendo}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-400" />
            <span className="text-slate-600 dark:text-slate-400">Zerado: {stats.zerados}</span>
          </div>
        </div>
      </div>

      {/* Alertas Recentes */}
      {alertas && alertas.length > 0 && (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <AlertTriangle size={20} /> Alertas Recentes
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {alertas.slice(0, 10).map((alerta, idx) => (
              <div 
                key={idx}
                className={`flex items-center gap-3 p-3 rounded-lg ${
                  alerta.tipo === 'critico' 
                    ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300' 
                    : 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300'
                }`}
              >
                <AlertTriangle size={16} />
                <div>
                  <span className="font-bold">{alerta.produto}</span>
                  <span className="text-sm ml-2">- {alerta.mensagem}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function KPI({ titulo, valor, sub, icon: Icon, cor, alert }) {
  const cores = {
    blue: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600',
    orange: 'bg-orange-50 dark:bg-orange-900/30 text-orange-600',
    purple: 'bg-purple-50 dark:bg-purple-900/30 text-purple-600',
    red: 'bg-red-50 dark:bg-red-900/30 text-red-600',
    green: 'bg-green-50 dark:bg-green-900/30 text-green-600',
  };

  return (
    <div className={`bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 ${alert ? 'ring-2 ring-red-300' : ''}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold text-slate-500 uppercase">{titulo}</span>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${cores[cor]}`}>
          <Icon size={20} />
        </div>
      </div>
      <p className="text-3xl font-black text-slate-800 dark:text-white">{valor}</p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}
