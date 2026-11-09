import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, TrendingDown, DollarSign, CreditCard, 
  ArrowUpRight, ArrowDownRight, Calendar, RefreshCw,
  BarChart3, PieChart, Wallet, AlertTriangle
} from 'lucide-react';
import { 
  Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart as RechartsPieChart, Pie, Cell, Legend
} from 'recharts';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import { getOrganizacaoID } from '../utils/authHelper';

/**
 * Dashboard Financeiro com KPIs e gráficos
 */
export function DashboardFinanceiro() {
  const { empresa } = useAuth();
  const [dados, setDados] = useState({
    entradas: 0,
    saidas: 0,
    saldo: 0,
    receitas: 0,
    despesas: 0,
    lucro: 0,
  });
  const [graficoMensal, setGraficoMensal] = useState([]);
  const [graficoCategorias, setGraficoCategorias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState('mes');

  useEffect(() => {
    if (empresa) {
      carregarDados();
    }
  }, [empresa, periodo]);

  async function carregarDados() {
    setLoading(true);
    try {
      const oid = empresa?.id;
      if (!oid) return;

      const dataInicio = getDataInicio(periodo);

      // Buscar lançamentos
      const { data: lancamentos } = await supabase
        .from('despesas')
        .select('*')
        .eq('organizacao_id', oid)
        .gte('data', dataInicio);

      // Calcular totais
      let entradas = 0;
      let saidas = 0;
      const categorias = {};

      (lancamentos || []).forEach(l => {
        const valor = Math.abs(Number(l.valor) || 0);
        
        if (l.tipo === 'entrada') {
          entradas += valor;
        } else {
          saidas += valor;
        }

        // Agrupar por categoria
        const cat = l.categoria || 'Sem Categoria';
        if (!categorias[cat]) {
          categorias[cat] = { nome: cat, valor: 0, tipo: l.tipo };
        }
        categorias[cat].valor += valor;
      });

      setDados({
        entradas,
        saidas,
        saldo: entradas - saidas,
        receitas: entradas,
        despesas: saidas,
        lucro: entradas - saidas,
      });

      // Dados para gráfico de categorias
      const categoriasArray = Object.values(categorias)
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 5);
      
      setGraficoCategorias(categoriasArray);

      // Dados para gráfico mensal (últimos 6 meses)
      await carregarGraficoMensal(oid);

    } catch (error) {
      console.error('Erro ao carregar dados financeiros:', error);
    } finally {
      setLoading(false);
    }
  }

  async function carregarGraficoMensal(oid) {
    const meses = [];
    const hoje = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mes = data.toLocaleDateString('pt-BR', { month: 'short' });
      meses.push({
        mes,
        entradas: 0,
        saidas: 0,
      });
    }

    // Buscar dados dos últimos 6 meses
    const dataInicio = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1).toISOString().split('T')[0];
    
    const { data: lancamentos } = await supabase
      .from('despesas')
      .select('data, tipo, valor')
      .eq('organizacao_id', oid)
      .gte('data', dataInicio);

    (lancamentos || []).forEach(l => {
      const dataLanc = new Date(l.data);
      const mesIndex = (hoje.getFullYear() - dataLanc.getFullYear()) * 12 + 
                       (hoje.getMonth() - dataLanc.getMonth());
      
      if (mesIndex >= 0 && mesIndex < 6) {
        const valor = Math.abs(Number(l.valor) || 0);
        if (l.tipo === 'entrada') {
          meses[5 - mesIndex].entradas += valor;
        } else {
          meses[5 - mesIndex].saidas += valor;
        }
      }
    });

    setGraficoMensal(meses);
  }

  function getDataInicio(periodo) {
    const hoje = new Date();
    switch (periodo) {
      case 'semana':
        return new Date(hoje.setDate(hoje.getDate() - 7)).toISOString().split('T')[0];
      case 'mes':
        return new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0];
      case 'trimestre':
        return new Date(hoje.getFullYear(), hoje.getMonth() - 2, 1).toISOString().split('T')[0];
      case 'ano':
        return new Date(hoje.getFullYear(), 0, 1).toISOString().split('T')[0];
      default:
        return new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0];
    }
  }

  const formatarValor = (v) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  const COLORS = ['#10b981', '#3b82f6', '#f97316', '#f43f5e', '#6366f1'];

  return (
    <div className="space-y-6">
      {/* Seletor de Período */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <BarChart3 size={24} className="text-purple-600" />
          Dashboard Financeiro
        </h2>
        <div className="flex gap-2">
          {['semana', 'mes', 'trimestre', 'ano'].map(p => (
            <button
              key={p}
              onClick={() => setPeriodo(p)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                periodo === p
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard
          titulo="Receitas"
          valor={dados.receitas}
          icon={TrendingUp}
          color="green"
          variacao="+12%"
        />
        <KPICard
          titulo="Despesas"
          valor={dados.despesas}
          icon={TrendingDown}
          color="red"
          variacao="-5%"
        />
        <KPICard
          titulo="Saldo"
          valor={dados.saldo}
          icon={Wallet}
          color={dados.saldo >= 0 ? 'green' : 'red'}
        />
        <KPICard
          titulo="Lucro"
          valor={dados.lucro}
          icon={DollarSign}
          color={dados.lucro >= 0 ? 'green' : 'red'}
          variacao="+8%"
        />
      </div>

      {/* Gráficos */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Gráfico de Barras - Fluxo Mensal */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <BarChart3 size={18} className="text-purple-600" />
            Fluxo Mensal
          </h3>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : graficoMensal.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <Bar data={graficoMensal}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip 
                  formatter={(value) => formatarValor(value)}
                  contentStyle={{ borderRadius: '8px' }}
                />
                <Bar dataKey="entradas" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="saidas" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </Bar>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400">
              Sem dados disponíveis
            </div>
          )}
        </div>

        {/* Gráfico de Pizza - Categorias */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
            <PieChart size={18} className="text-purple-600" />
            Por Categoria
          </h3>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : graficoCategorias.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <RechartsPieChart>
                <Pie
                  data={graficoCategorias}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="valor"
                  nameKey="nome"
                >
                  {graficoCategorias.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatarValor(value)} />
                <Legend />
              </RechartsPieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400">
              Sem dados disponíveis
            </div>
          )}
        </div>
      </div>

      {/* Últimos Lançamentos */}
      <UltimosLancamentos oid={empresa?.id} />
    </div>
  );
}

/**
 * Card de KPI
 */
function KPICard({ titulo, valor, icon: Icon, color, variacao }) {
  const colorClasses = {
    green: 'bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400',
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400',
  };

  const formatarValor = (v) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-2 rounded-xl ${colorClasses[color] || colorClasses.blue}`}>
          <Icon size={20} />
        </div>
        {variacao && (
          <span className={`text-xs font-bold ${color === 'green' ? 'text-green-500' : 'text-red-500'}`}>
            {variacao}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{titulo}</p>
      <p className="text-xl font-black text-slate-800 dark:text-white">
        {formatarValor(valor)}
      </p>
    </div>
  );
}

/**
 * Últimos Lançamentos
 */
function UltimosLancamentos({ oid }) {
  const [lancamentos, setLancamentos] = useState([]);

  useEffect(() => {
    if (oid) carregar();
  }, [oid]);

  async function carregar() {
    const { data } = await supabase
      .from('despesas')
      .select('*')
      .eq('organizacao_id', oid)
      .order('created_at', { ascending: false })
      .limit(5);

    setLancamentos(data || []);
  }

  const formatarValor = (v) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
      <h3 className="font-bold text-slate-800 dark:text-white mb-4">Últimos Lançamentos</h3>
      
      {lancamentos.length === 0 ? (
        <p className="text-center text-slate-400 py-4">Nenhum lançamento encontrado</p>
      ) : (
        <div className="space-y-3">
          {lancamentos.map((l) => (
            <div
              key={l.id}
              className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl"
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  l.tipo === 'entrada' 
                    ? 'bg-green-100 text-green-600' 
                    : 'bg-red-100 text-red-600'
                }`}>
                  {l.tipo === 'entrada' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-800 dark:text-white">
                    {l.descricao || l.categoria}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(l.data).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              </div>
              <p className={`font-bold text-sm ${
                l.tipo === 'entrada' ? 'text-green-600' : 'text-red-600'
              }`}>
                {l.tipo === 'entrada' ? '+' : '-'} {formatarValor(l.valor)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default DashboardFinanceiro;
