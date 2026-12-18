import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import Header from "../components/Header";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import { permissoesParaMapa } from "../utils/permissoes";
import {
  ArrowUpRight, ArrowDownRight, Package, AlertTriangle, TrendingUp,
  DollarSign, ShoppingBag, BarChart2, Settings,
  Activity, RefreshCw, FileText, CheckCircle, Clock, Layers, PieChart, AlertCircle, XCircle, Calendar,
  FlaskConical, Wallet, Receipt, Lock
} from "lucide-react";

// --- GRÃFICOS ---

function FinancialBarChart({ data }) {
    if (!data || data.length === 0) return <div className="h-full flex items-center justify-center text-slate-300 text-xs font-bold bg-slate-50 dark:bg-slate-800/50 rounded-lg">Sem dados financeiros</div>;
    const maxVal = Math.max(...data.map(d => Math.max(d.entradas, d.saidas)), 100);

    return (
        <div className="h-full w-full flex items-end justify-between gap-2 px-2 pt-4">
            {data.map((item, i) => {
                const hEntrada = (item.entradas / maxVal) * 100;
                const hSaida = (item.saidas / maxVal) * 100;
                return (
                    <div key={i} className="flex-1 flex flex-col justify-end items-center group h-full relative">
                        <div className="absolute bottom-full mb-2 bg-slate-800 text-white text-[10px] p-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 whitespace-nowrap shadow-xl">
                           MÃªs: {item.label}<br/>
                           <span className="text-emerald-300">Ent: R$ {item.entradas.toLocaleString('pt-BR')}</span><br/> 
                           <span className="text-red-300">Sai: R$ {item.saidas.toLocaleString('pt-BR')}</span>
                        </div>
                        <div className="flex gap-1 items-end w-full justify-center h-[85%]">
                            <div style={{height: `${Math.max(hEntrada, 2)}%`}} className={`w-2 md:w-5 rounded-t-sm transition-all duration-500 relative ${item.entradas > 0 ? 'bg-emerald-400 opacity-90' : 'bg-slate-200 opacity-30'}`}></div>
                            <div style={{height: `${Math.max(hSaida, 2)}%`}} className={`w-2 md:w-5 rounded-t-sm transition-all duration-500 relative ${item.saidas > 0 ? 'bg-red-400 opacity-90' : 'bg-slate-200 opacity-30'}`}></div>
                        </div>
                        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 mt-2 border-t border-slate-100 dark:border-slate-700 w-full text-center pt-1 truncate">{item.label}</span>
                    </div>
                )
            })}
        </div>
    )
}

function StockDonutChart({ normal, critico, zerado, vencendo }) {
    const total = normal + critico + zerado + vencendo || 1;
    const r = 16; const c = 2 * Math.PI * r;
    
    const valNormal = (normal / total) * c;
    const valCritico = (critico / total) * c;
    const valZerado = (zerado / total) * c;
    const valVencendo = (vencendo / total) * c;

    return (
        <div className="flex items-center gap-6 h-full justify-center">
            <div className="relative w-32 h-32 flex-shrink-0">
                <svg viewBox="0 0 40 40" className="transform -rotate-90 w-full h-full">
                    <circle cx="20" cy="20" r="16" fill="transparent" stroke="#f1f5f9" strokeWidth="6" />
                    <circle cx="20" cy="20" r="16" fill="transparent" stroke="#34d399" strokeWidth="6" strokeDasharray={`${valNormal} ${c}`} strokeDashoffset="0" />
                    <circle cx="20" cy="20" r="16" fill="transparent" stroke="#fb923c" strokeWidth="6" strokeDasharray={`${valCritico} ${c}`} strokeDashoffset={-valNormal} />
                    <circle cx="20" cy="20" r="16" fill="transparent" stroke="#f87171" strokeWidth="6" strokeDasharray={`${valZerado} ${c}`} strokeDashoffset={-(valNormal + valCritico)} />
                    <circle cx="20" cy="20" r="16" fill="transparent" stroke="#c084fc" strokeWidth="6" strokeDasharray={`${valVencendo} ${c}`} strokeDashoffset={-(valNormal + valCritico + valZerado)} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-slate-700 dark:text-slate-200">{total}</span>
                    <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Itens</span>
                </div>
            </div>
            <div className="flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-400"></div> <span className="text-slate-600 dark:text-slate-300 font-bold">Normal ({normal})</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-400"></div> <span className="text-slate-600 dark:text-slate-300 font-bold">CrÃ­tico ({critico})</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-purple-400"></div> <span className="text-slate-600 dark:text-slate-300 font-bold">Vencendo ({vencendo})</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-red-400"></div> <span className="text-slate-600 dark:text-slate-300 font-bold">Zerado ({zerado})</span></div>
            </div>
        </div>
    )
}

function CategoriesPieChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-slate-300 text-xs font-bold bg-slate-50 dark:bg-slate-800/50 rounded-lg">
        Sem dados de categorias
      </div>
    );
  }

  const total = data.reduce((acc, d) => acc + d.valor, 0);
  const colors = ['#10b981', '#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];
  
  let cumulativePercent = 0;

  return (
    <div className="flex items-center justify-center gap-6 h-full">
      <div className="relative w-40 h-40 flex-shrink-0">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full">
          {data.map((item, i) => {
            const percent = (item.valor / total) * 100;
            const offset = cumulativePercent;
            cumulativePercent += percent;
            
            return (
              <circle
                key={i}
                cx="50"
                cy="50"
                r="25"
                fill="transparent"
                stroke={colors[i % colors.length]}
                strokeWidth="18"
                strokeDasharray={`${percent * 1.57} 157`}
                strokeDashoffset={-offset * 1.57}
                className="transition-all duration-500"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-slate-700 dark:text-slate-200">R$</span>
          <span className="text-lg font-bold text-slate-600 dark:text-slate-300">{(total/1000).toFixed(1)}k</span>
        </div>
      </div>
      <div className="flex flex-col gap-2 text-xs max-h-48 overflow-y-auto pr-2">
        {data.map((item, i) => (
          <div key={i} className="flex items-center gap-2 justify-between min-w-[140px]">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />
              <span className="text-slate-700 dark:text-slate-200 font-bold capitalize truncate">{item.categoria || 'Outros'}</span>
            </div>
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[10px] whitespace-nowrap">R$ {item.valor.toLocaleString('pt-BR')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertasTable({ metricsEstoque, metricsContratos, metricsGeral }) {
  const alerts = [];
  
  if (metricsContratos.atrasadosCount > 0) {
    alerts.push({ 
      tipo: 'Contratos', 
      desc: `${metricsContratos.atrasadosCount} parcelas atrasadas`, 
      valor: metricsContratos.totalAtrasado, 
      cor: 'red',
      icon: AlertCircle
    });
  }
  
  if (metricsEstoque.itensZerados > 0) {
    alerts.push({ 
      tipo: 'Estoque', 
      desc: `${metricsEstoque.itensZerados} produtos zerados`, 
      valor: 0, 
      cor: 'red',
      icon: XCircle 
    });
  }
  
  if (metricsEstoque.itensCriticos > 0) {
    alerts.push({ 
      tipo: 'Estoque', 
      desc: `${metricsEstoque.itensCriticos} itens crÃ­ticos (<5 unid.)`, 
      valor: 0, 
      cor: 'orange',
      icon: AlertTriangle 
    });
  }

  if (metricsEstoque.vencendo > 0) {
    alerts.push({ 
      tipo: 'Estoque', 
      desc: `${metricsEstoque.vencendo} itens vencendo (30 dias)`, 
      valor: 0, 
      cor: 'purple',
      icon: Clock 
    });
  }
  
  if (metricsGeral.aPagar > 0) {
    alerts.push({ 
      tipo: 'Financeiro', 
      desc: 'Contas a pagar pendentes', 
      valor: metricsGeral.aPagar, 
      cor: 'blue',
      icon: ArrowDownRight 
    });
  }

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-emerald-600">
        <CheckCircle size={48} className="mb-3 opacity-80" />
        <p className="font-bold text-lg">Tudo em dia!</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum alerta detectado</p>
      </div>
    );
  }

  const colorMap = {
    red: 'bg-red-50 text-red-700 border-red-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200'
  };

  return (
    <div className="space-y-3">
      {alerts.map((alert, i) => {
        const Icon = alert.icon;
        return (
          <div key={i} className={`flex items-center gap-3 p-4 rounded-xl border-2 ${colorMap[alert.cor]} transition-all hover:scale-[1.02]`}>
            <Icon size={20} className="flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">{alert.tipo}</p>
              <p className="text-xs opacity-90">{alert.desc}</p>
            </div>
            {alert.valor > 0 && (
              <span className="font-black text-base whitespace-nowrap">
                R$ {alert.valor.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function KPICard({ title, value, type, color, icon: Icon, sub, alert, highlight }) {
    if (highlight) {
        return (
             <div className="bg-purple-600 p-6 rounded-2xl shadow-lg hover:shadow-xl transition-shadow text-white relative overflow-hidden group">
                <div className="absolute right-[-20px] top-[-20px] opacity-10 rotate-12 group-hover:rotate-0 transition-all duration-700">
                    <Icon size={120} />
                </div>
                <div className="relative z-10">
                    <div className="flex justify-between items-start mb-2">
                         <p className="text-xs font-bold text-purple-200 uppercase tracking-wider flex items-center gap-2">{title}</p>
                         <div className="p-2 rounded-lg bg-purple-500/50">
                            <Icon size={18} />
                        </div>
                    </div>
                    <h3 className="text-4xl font-black text-white mt-2">
                        {type === 'money' ? `R$ ${(value || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}` : (value || 0)}
                    </h3>
                    {sub && <p className="text-[10px] font-bold text-purple-200 mt-2 bg-purple-800/30 inline-block px-2 py-1 rounded">{sub}</p>}
                </div>
             </div>
        )
    }

    const colors = {
        emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200',
        red: 'text-red-600 bg-red-50 border-red-200',
        blue: 'text-blue-600 bg-blue-50 border-blue-200',
        orange: 'text-orange-600 bg-orange-50 border-orange-200',
        purple: 'text-purple-600 bg-purple-50 border-purple-200',
        teal: 'text-teal-600 bg-teal-50 border-teal-200',
        slate: 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700',
    };
    const colorClass = colors[color] || colors.slate;

    return (
        <div className={`bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-l-4 ${colorClass.split(' ')[2].replace('bg','border')} border-y border-r border-slate-100 dark:border-slate-700 ${alert ? 'animate-pulse ring-2 ring-red-200' : ''} hover:shadow-md transition-shadow`}>
            <div className="flex justify-between items-start mb-2">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{title}</p>
                <div className={`p-2 rounded-lg ${colorClass.split(' ')[1]} ${colorClass.split(' ')[0]}`}>
                    <Icon size={18} />
                </div>
            </div>
            <h3 className={`text-3xl font-black ${colorClass.split(' ')[0]}`}>
                {type === 'money' ? `R$ ${(value || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}` : (value || 0)}
            </h3>
            {sub && <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-1">{sub}</p>}\
        </div>
    )
}

// --- PÃGINA DASHBOARD PRINCIPAL ---

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("visao_geral"); 
  const [loading, setLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState(""); 
  const [nomeMesAtual, setNomeMesAtual] = useState("");
  const [modalConfig, setModalConfig] = useState(false);
  const [categoriasDespesas, setCategoriasDespesas] = useState([]);
  const [metricsLab, setMetricsLab] = useState({ total: 0, count: 0 });
  
  // ESTADO DE PERMISSÃ•ES
  const [permissoesUser, setPermissoesUser] = useState({});
  const [isAdmin, setIsAdmin] = useState(false);

  // CONFIGURAÃ‡ÃƒO PERSISTENTE
  const [dashboardConfig, setDashboardConfig] = useState(() => {
    const saved = localStorage.getItem("dashConfig");
    const parsed = saved ? JSON.parse(saved) : {};
    
    return {
        showSaldo: parsed.showSaldo ?? true,
        showPrevisao: parsed.showPrevisao ?? true,
        showAlertas: parsed.showAlertas ?? true,
        showPendencias: parsed.showPendencias ?? true,
        showFluxo: parsed.showFluxo ?? true,
        showVendas: parsed.showVendas ?? true,
        showCategorias: parsed.showCategorias ?? true
    };
  });

  useEffect(() => {
    localStorage.setItem("dashConfig", JSON.stringify(dashboardConfig));
  }, [dashboardConfig]);

  const [metricsGeral, setMetricsGeral] = useState({
    saldo: 0, aReceber: 0, aPagar: 0, 
    previsaoFinanceiro: 0, 
    previsaoContratos: 0,
    previsaoTotal: 0
  });
  
  const [metricsVendas, setMetricsVendas] = useState({
    totalHoje: 0, transacoesHoje: 0
  });

  const [metricsEstoque, setMetricsEstoque] = useState({
    valorTotal: 0, itensCriticos: 0, itensZerados: 0, totalItens: 0, vencendo: 0, itensNormais: 0
  });

  const [metricsContratos, setMetricsContratos] = useState({
    ativos: 0, 
    valorMensal: 0, 
    totalAtrasado: 0, 
    atrasadosCount: 0,
    previsaoMesAtual: 0,
    proximosVencimentos: [],
    listaVencidos: []
  });

  const [graficoFluxo, setGraficoFluxo] = useState([]);

  useEffect(() => {
    const meses = ["Janeiro", "Fevereiro", "MarÃ§o", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    setNomeMesAtual(meses[new Date().getMonth()]);
    if (user) carregarDados();
  }, [user]);

  // FUNÃ‡ÃƒO DE VERIFICAÃ‡ÃƒO DE PERMISSÃƒO
  const checkPermissao = (modulo) => {
    if (isAdmin) return true; // Dono/Admin/SuperAdmin acessa tudo
    return permissoesUser[modulo] === true;
  };

  const carregarDados = async () => {
    setLoading(true);
    try {
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      
      // CONFIGURA PERMISSÃ•ES
      const ehAdmin = perfil.nivel === 'admin' || perfil.nivel === 'dono' || perfil.nivel === 'super_admin';
      
      setIsAdmin(ehAdmin);
      setPermissoesUser(permissoesParaMapa(perfil.permissoes));

      let oid = getOrganizacaoID(perfil);
      if (!oid) {
          const { data: org } = await supabase.from("organizacoes").select("id").eq("dono_id", user.id).single();
          if (org) oid = org.id;
      }
      if (!oid) { setDebugInfo("Sem organizaÃ§Ã£o."); setLoading(false); return; }

      const hoje = new Date();
      const mesAtualStr = hoje.toISOString().substring(0, 7); 
      const diaHojeStr = hoje.toISOString().substring(0, 10); 

      // BUSCAR DADOS DO LABORATÃ“RIO (NOVO)
      const { data: dadosLab } = await supabase
        .from('integracao_lab')
        .select('valor_total')
        .eq('organizacao_id', oid)
        .gte('data_integracao', `${mesAtualStr}-01`);

      const totalLab = dadosLab?.reduce((acc, item) => acc + Number(item.valor_total), 0) || 0;
      const countLab = dadosLab?.length || 0;
      setMetricsLab({ total: totalLab, count: countLab });

      const [resVendas, resDespesas, resProdutos, resContratos, resItens] = await Promise.all([
          supabase.from("vendas").select("*").eq("organizacao_id", oid).neq('status', 'cancelada'),
          supabase.from("despesas").select("*").eq("organizacao_id", oid),
          supabase.from("produtos").select("*").eq("organizacao_id", oid),
          supabase.from("contratos").select("*").eq("organizacao_id", oid),
          supabase.from("contrato_itens").select("*, contratos(cliente)").eq("organizacao_id", oid)
      ]);

      const vendas = resVendas.data || [];
      const despesas = resDespesas.data || [];
      const produtos = resProdutos.data || [];
      const contratos = resContratos.data || [];
      const itensContrato = resItens.data || [];

      // Processar categorias de despesas
      const categoriasMap = {};
      despesas.forEach(d => {
        if (d.pago) {
          const cat = d.categoria || d.tipo || 'outros';
          categoriasMap[cat] = (categoriasMap[cat] || 0) + Number(d.valor || 0);
        }
      });
      
      const categoriasArray = Object.entries(categoriasMap)
        .map(([categoria, valor]) => ({ categoria, valor }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 6);
      
      setCategoriasDespesas(categoriasArray);

      let saldoTotal = 0;
      let totalAReceber = 0;
      let totalAPagar = 0;
      let previsaoFinanceiroMes = 0;

      vendas.forEach(v => {
          saldoTotal += Number(v.total || 0);
      });

      despesas.forEach(d => {
          const val = Number(d.valor || 0);
          const dtVenc = d.data_vencimento ? d.data_vencimento.substring(0, 7) : "";

          if (d.tipo === 'entrada') {
              if (d.pago) saldoTotal += val;
              else totalAReceber += val;

              if (dtVenc === mesAtualStr && !d.pago) previsaoFinanceiroMes += val;

          } else {
              if (d.pago) saldoTotal -= val;
              else totalAPagar += val;
          }
      });

      let contratosAtivos = 0;
      let previsaoContratosMes = 0; 
      let totalAtrasado = 0;
      let countAtrasados = 0;
      let listaVencidos = [];
      let proxVencimentos = [];

      contratos.forEach(c => {
         const st = (c.status || '').toLowerCase();
         if (st === 'ativo' || st === 'vigente' || c.status === true) contratosAtivos++;
      });

      itensContrato.forEach(item => {
          const valor = Number(item.valor || 0);
          const valorPago = Number(item.valor_pago || 0); 
          const dataRef = item.data_execucao ? item.data_execucao.substring(0, 10) : "";
          const mesRef = dataRef.substring(0, 7);

          // PrevisÃ£o: sÃ³ parcelas PENDENTES do mÃªs atual
          if (mesRef === mesAtualStr && item.situacao !== 'PAGO') {
              const restantePendente = valor - valorPago;
              if (restantePendente > 0) {
                  previsaoContratosMes += restantePendente;
              }
          }

          if (item.situacao === 'PAGO' || valorPago > 0) {
              const entrada = valorPago > 0 ? valorPago : valor;
              saldoTotal += entrada;
          } 
          
          if (item.situacao !== 'PAGO' && valorPago < valor) {
              const restante = valor - valorPago;
              totalAReceber += restante;

              if (dataRef && dataRef < diaHojeStr) {
                  totalAtrasado += restante;
                  countAtrasados++;
                  listaVencidos.push(item);
              } else if (dataRef && dataRef >= diaHojeStr) {
                  proxVencimentos.push(item);
              }
          }
      });

      const fluxoChart = []; 
      for(let i=5; i>=0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i);
        const mesStr = d.toISOString().substring(0, 7); 
        const label = d.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase();
        
        const vMes = vendas.filter(v => v.created_at?.startsWith(mesStr)).reduce((acc, v) => acc + Number(v.total||0), 0);
        const dEntrada = despesas.filter(d => d.pago && d.tipo==='entrada' && d.data_vencimento?.startsWith(mesStr)).reduce((acc, d) => acc + Number(d.valor), 0);
        const cMes = itensContrato.filter(c => {
             const isPago = c.situacao === 'PAGO' || Number(c.valor_pago) > 0;
             return isPago && c.data_execucao?.startsWith(mesStr);
        }).reduce((acc, c) => acc + (Number(c.valor_pago) || Number(c.valor)), 0);
        const dSaida = despesas.filter(d => d.pago && d.tipo==='saida' && d.data_vencimento?.startsWith(mesStr)).reduce((acc, d) => acc + Number(d.valor), 0);
        
        fluxoChart.push({ label, entradas: vMes + cMes + dEntrada, saidas: dSaida });
      }

      const vendasHoje = vendas.filter(v => v.created_at?.startsWith(diaHojeStr));
      const totalHoje = vendasHoje.reduce((acc, v) => acc + Number(v.total || 0), 0);

      let estoqueValor = 0, criticos = 0, zerados = 0, vencendo = 0;
      produtos.forEach(p => {
        const custo = Number(p.custo || 0);
        const qtd = Number(p.estoque || 0);
        estoqueValor += custo * qtd;
        if (qtd <= 0) zerados++; 
        else if (qtd < 5) criticos++;
        if (p.validade) {
            const dtVal = new Date(p.validade);
            const diffDays = Math.ceil((dtVal - hoje) / (1000 * 60 * 60 * 24)); 
            if (diffDays <= 30 && diffDays >= 0) vencendo++;
        }
      });
      const itensNormais = Math.max(0, produtos.length - criticos - zerados - vencendo);

      setMetricsGeral({ 
          saldo: saldoTotal, 
          aReceber: totalAReceber, 
          aPagar: totalAPagar, 
          previsaoFinanceiro: previsaoFinanceiroMes,
          previsaoContratos: previsaoContratosMes,
          previsaoTotal: previsaoFinanceiroMes + previsaoContratosMes
      });
      setMetricsVendas({ totalHoje, transacoesHoje: vendasHoje.length });
      setMetricsEstoque({ valorTotal: estoqueValor, itensCriticos: criticos, itensZerados: zerados, totalItens: produtos.length, vencendo, itensNormais });
      
      setMetricsContratos({
          ativos: contratosAtivos,
          valorMensal: previsaoContratosMes, 
          totalAtrasado,
          atrasadosCount: countAtrasados,
          previsaoMesAtual: previsaoContratosMes, 
          proximosVencimentos: proxVencimentos.sort((a,b)=>new Date(a.data_execucao)-new Date(b.data_execucao)).slice(0, 5),
          listaVencidos: listaVencidos.sort((a,b)=>new Date(a.data_execucao)-new Date(b.data_execucao)).slice(0, 10)
      });

      setGraficoFluxo(fluxoChart);
      setDebugInfo("Dados carregados e unificados.");

    } catch (err) { 
        console.error(err); 
        setDebugInfo("Erro ao carregar dados.");
    } finally { setLoading(false); }
  };

  const toggleConfig = (key) => {
      setDashboardConfig(prev => ({...prev, [key]: !prev[key]}));
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 font-bold animate-pulse">Sincronizando Sistema...</div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300 font-sans flex flex-col">
      <Header />
      <div className="w-full h-[160px] md:h-[200px] shrink-0"></div>

      <main className="flex-1 px-4 pb-12 max-w-7xl mx-auto w-full">
        
        <div className="flex flex-col gap-6 mb-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                        <Activity className="text-emerald-500" /> VisÃ£o Geral
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">Painel de controle unificado.</p>
                </div>
                <div className="flex gap-2 items-center w-full md:w-auto">
                    <div className="flex flex-wrap bg-white dark:bg-slate-800 p-1.5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 gap-1 flex-1">
                        <TabButton id="visao_geral" label="Resumo" icon={Layers} active={activeTab} set={setActiveTab} />
                        
                        {/* ABAS SEMPRE VISÃVEIS */}
                        <TabButton id="financeiro" label="Rel. Financeiro" icon={DollarSign} active={activeTab} set={setActiveTab} />
                        <TabButton id="vendas" label="Rel. Vendas" icon={ShoppingBag} active={activeTab} set={setActiveTab} />
                        <TabButton id="estoque" label="Rel. Estoque" icon={Package} active={activeTab} set={setActiveTab} />
                        <TabButton id="contratos" label="Rel. Contratos" icon={FileText} active={activeTab} set={setActiveTab} />
                    </div>
                    <button onClick={() => setModalConfig(true)} className="bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 p-3 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:bg-slate-800/50 transition-colors" title="Configurar Dashboard">
                        <Settings size={20}/>
                    </button>
                </div>
            </div>
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* === VISÃƒO GERAL === */}
            {activeTab === 'visao_geral' && (
                <div className="space-y-6">
                    
                    {/* SECTION: KPI CARDS - SEMPRE VISÃVEIS */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {dashboardConfig.showSaldo && (
                            <KPICard title="Saldo Atual" value={metricsGeral.saldo} type="money" color="blue" icon={DollarSign} sub="Caixa Total" />
                        )}
                        {dashboardConfig.showPendencias && (
                            <KPICard title="A Pagar" value={metricsGeral.aPagar} type="money" color="orange" icon={ArrowDownRight} sub="Contas pendentes" />
                        )}
                        {dashboardConfig.showVendas && (
                             <KPICard title="Vendas Hoje" value={metricsVendas.totalHoje} type="money" color="teal" icon={ShoppingBag} />
                        )}
                        {dashboardConfig.showAlertas && (
                            <KPICard title="Atrasados" value={metricsContratos.totalAtrasado} type="money" color="red" icon={AlertCircle} sub="Vencidos (Alerta)" />
                        )}
                    </div>

                    {/* SECTION: PREVISÃƒO DO MÃŠS DETALHADA */}
                    {dashboardConfig.showPrevisao && (
                        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-6 text-white shadow-lg">
                            <h3 className="font-bold text-lg mb-4 flex items-center gap-2 text-emerald-400">
                                <Calendar size={20}/> PrevisÃ£o de Recebimento ({nomeMesAtual})
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-700">
                                <div className="px-4">
                                    <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase mb-1">Via Contratos</p>
                                    <p className="text-2xl font-black">R$ {metricsGeral.previsaoContratos.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Mensalidades e Parcelas</p>
                                </div>
                                <div className="px-4 pt-4 md:pt-0">
                                    <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase mb-1">Via Financeiro</p>
                                    <p className="text-2xl font-black">R$ {metricsGeral.previsaoFinanceiro.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">LanÃ§amentos Manuais</p>
                                </div>
                                <div className="px-4 pt-4 md:pt-0">
                                    <p className="text-xs text-emerald-400 font-bold uppercase mb-1">PrevisÃ£o Total</p>
                                    <p className="text-3xl font-black text-emerald-400">R$ {metricsGeral.previsaoTotal.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
                                    <p className="text-[10px] text-slate-400 dark:text-slate-500">Soma de todas as fontes</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION: GRÃFICOS (Fluxo + Categorias) */}
                    <div className="grid md:grid-cols-2 gap-6">
                         {dashboardConfig.showFluxo && (
                             <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 flex flex-col h-96">
                                <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-2"><DollarSign size={18}/> Fluxo de Caixa Unificado</h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">Soma automÃ¡tica de todos os mÃ³dulos (Pagos e Realizados).</p>
                                <div className="flex-1 min-h-[160px]">
                                    <FinancialBarChart data={graficoFluxo} />
                                </div>
                             </div>
                         )}

                         {dashboardConfig.showCategorias && (
                             <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 flex flex-col h-96">
                                <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-2"><PieChart size={18}/> Despesas por Categoria</h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">DistribuiÃ§Ã£o de despesas pagas (Top 6).</p>
                                <div className="flex-1 min-h-[160px] flex items-center justify-center">
                                    <CategoriesPieChart data={categoriasDespesas} />
                                </div>
                             </div>
                         )}
                    </div>

                    {/* SECTION: ALERTAS UNIFICADOS */}
                    {(dashboardConfig.showAlertas || dashboardConfig.showPendencias) && (
                         <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 min-h-[200px]">
                            <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><AlertTriangle size={20}/> Alertas & NotificaÃ§Ãµes</h3>
                            <AlertasTable 
                              metricsEstoque={metricsEstoque} 
                              metricsContratos={metricsContratos} 
                              metricsGeral={metricsGeral} 
                            />
                         </div>
                     )}
                </div>
            )}
            
            {/* === FINANCEIRO === */}
            {activeTab === 'financeiro' && (
                <>
                    {/* CARD DE INTEGRAÃ‡ÃƒO LABORATÃ“RIO */}
                    <div className="mb-6 bg-gradient-to-r from-indigo-50 to-white border border-indigo-100 p-6 rounded-2xl flex items-center justify-between shadow-sm relative overflow-hidden">
                        <div className="absolute right-0 top-0 opacity-5 transform translate-x-4 -translate-y-4">
                            <FlaskConical size={100} />
                        </div>
                        <div className="flex items-center gap-5 relative z-10">
                            <div className="bg-indigo-600 p-4 rounded-xl text-white shadow-lg shadow-indigo-200">
                                <FlaskConical size={28} />
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-700 dark:text-slate-200 text-lg">IntegraÃ§Ã£o Laboratorial</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                                    SincronizaÃ§Ã£o via API ativa
                                </p>
                            </div>
                        </div>
                        <div className="text-right relative z-10">
                            <p className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
                                Receita Importada ({nomeMesAtual})
                            </p>
                            <div className="flex items-baseline justify-end gap-2">
                                <span className="text-sm text-slate-400 dark:text-slate-500 font-bold">R$</span>
                                <span className="text-4xl font-black text-indigo-900">
                                    {metricsLab.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                            </div>
                            <div className="mt-2 inline-flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-1 rounded-full border border-indigo-100 shadow-sm">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                                <span className="text-[10px] font-bold text-indigo-600">
                                    {metricsLab.count} exames processados
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <KPICard title="Saldo Atual" value={metricsGeral.saldo} type="money" color="emerald" icon={DollarSign} />
                        <KPICard title="A Pagar" value={metricsGeral.aPagar} type="money" color="red" icon={ArrowDownRight} />
                        <KPICard title="A Receber" value={metricsGeral.aReceber} type="money" color="blue" icon={TrendingUp} />
                        
                        {/* BOTÃƒO DE ACESSO AO MÃ“DULO FINANCEIRO (COM ESTILO DE BLOQUEIO) */}
                        <div className={`${checkPermissao('financeiro') ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700'} p-6 rounded-2xl shadow-lg flex flex-col justify-center items-center text-center transition-colors`}>
                            {checkPermissao('financeiro') ? (
                                <Wallet size={48} className="mb-4 text-emerald-400 opacity-80" />
                            ) : (
                                <Lock size={48} className="mb-4 text-slate-300" />
                            )}
                            <h3 className={`font-bold text-lg mb-2 ${checkPermissao('financeiro') ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>GestÃ£o Financeira</h3>
                            <button 
                                onClick={() => checkPermissao('financeiro') && navigate('/financeiro')} 
                                className={`${checkPermissao('financeiro') ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer' : 'bg-slate-300 text-slate-500 dark:text-slate-400 cursor-not-allowed'} px-6 py-2 rounded-lg font-bold transition-colors w-full`}
                                disabled={!checkPermissao('financeiro')}
                            >
                                {checkPermissao('financeiro') ? 'Acessar Financeiro' : 'Bloqueado'}
                            </button>
                        </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 h-80 flex flex-col">
                            <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 mb-2"><BarChart2 size={20}/> Fluxo Financeiro Completo</h3>
                            <div className="flex-1">
                                <FinancialBarChart data={graficoFluxo} />
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 h-80 flex flex-col">
                            <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 mb-2"><PieChart size={20}/> Categorias de Despesas</h3>
                            <div className="flex-1 flex items-center justify-center">
                                <CategoriesPieChart data={categoriasDespesas} />
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* === VENDAS === */}
            {activeTab === 'vendas' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <KPICard title="Vendido Hoje" value={metricsVendas.totalHoje} type="money" color="emerald" icon={ShoppingBag} />
                        <KPICard title="TransaÃ§Ãµes Hoje" value={metricsVendas.transacoesHoje} type="number" color="slate" icon={RefreshCw} />
                        
                        {/* BOTÃƒO PDV */}
                        <div className={`${checkPermissao('vendas') ? 'bg-indigo-600 shadow-indigo-200' : 'bg-slate-200 border border-slate-300 shadow-none'} rounded-2xl p-4 flex flex-col items-center justify-center shadow-lg transition-colors`}>
                            {checkPermissao('vendas') ? <ShoppingBag className="mb-2 text-white" size={32}/> : <Lock className="mb-2 text-slate-400 dark:text-slate-500" size={32}/>}
                             <button 
                                onClick={() => checkPermissao('vendas') && navigate('/pdv')}
                                disabled={!checkPermissao('vendas')}
                                className={`font-bold text-sm ${checkPermissao('vendas') ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}
                             >
                                 {checkPermissao('vendas') ? 'ABRIR PDV' : 'PDV BLOQUEADO'}
                             </button>
                        </div>

                        {/* BOTÃƒO HISTÃ“RICO VENDAS */}
                        <div className={`${checkPermissao('vendas') ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700'} p-4 rounded-2xl shadow-lg flex flex-col justify-center items-center text-center transition-colors`}>
                             {checkPermissao('vendas') ? <Receipt size={32} className="mb-2 text-emerald-400 opacity-80" /> : <Lock size={32} className="mb-2 text-slate-300" />}
                            <h3 className={`font-bold text-sm mb-2 ${checkPermissao('vendas') ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>GestÃ£o de Vendas</h3>
                            <button 
                                onClick={() => checkPermissao('vendas') && navigate('/vendas')}
                                disabled={!checkPermissao('vendas')}
                                className={`${checkPermissao('vendas') ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-300 text-slate-500 dark:text-slate-400 cursor-not-allowed'} px-4 py-2 rounded-lg font-bold transition-colors w-full text-xs`}
                            >
                                {checkPermissao('vendas') ? 'HistÃ³rico' : 'Bloqueado'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* === ESTOQUE === */}
            {activeTab === 'estoque' && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <KPICard title="Valor em Estoque" value={metricsEstoque.valorTotal} type="money" color="blue" icon={Package} />
                        <KPICard title="CrÃ­ticos (<5)" value={metricsEstoque.itensCriticos} type="number" color="orange" icon={AlertTriangle} />
                        <KPICard title="Vencendo (30d)" value={metricsEstoque.vencendo} type="number" color="purple" icon={Clock} />
                        <KPICard title="Zerados" value={metricsEstoque.itensZerados} type="number" color="red" icon={XCircle} />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 flex flex-col justify-center items-center h-64">
                             <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-6 w-full text-left flex items-center gap-2"><PieChart size={18}/> ComposiÃ§Ã£o</h3>
                             <StockDonutChart 
                                normal={metricsEstoque.itensNormais} 
                                critico={metricsEstoque.itensCriticos} 
                                zerado={metricsEstoque.itensZerados}
                                vencendo={metricsEstoque.vencendo}
                             />
                        </div>
                        {/* BOTÃƒO DE ACESSO AO MÃ“DULO ESTOQUE */}
                        <div className={`${checkPermissao('estoque') ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700'} p-6 rounded-2xl shadow-lg flex flex-col justify-center items-center text-center transition-colors`}>
                            {checkPermissao('estoque') ? (
                                <Package size={48} className="mb-4 text-emerald-400 opacity-80" />
                            ) : (
                                <Lock size={48} className="mb-4 text-slate-300" />
                            )}
                            <h3 className={`font-bold text-lg mb-2 ${checkPermissao('estoque') ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>GestÃ£o de Estoque</h3>
                            <button 
                                onClick={() => checkPermissao('estoque') && navigate('/produtos')} 
                                className={`${checkPermissao('estoque') ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer' : 'bg-slate-300 text-slate-500 dark:text-slate-400 cursor-not-allowed'} px-6 py-2 rounded-lg font-bold transition-colors w-full`}
                                disabled={!checkPermissao('estoque')}
                            >
                                {checkPermissao('estoque') ? 'Acessar Produtos' : 'Bloqueado'}
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* === CONTRATOS === */}
            {activeTab === 'contratos' && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <KPICard title={`PrevisÃ£o ${nomeMesAtual}`} value={metricsContratos.previsaoMesAtual} type="money" icon={Calendar} highlight={true} sub="Soma parcelas do mÃªs" />
                        <KPICard title="Em Atraso" value={metricsContratos.totalAtrasado} type="money" color="red" icon={AlertCircle} sub={`${metricsContratos.atrasadosCount} parcelas vencidas`} />
                        <KPICard title="Contratos Ativos" value={metricsContratos.ativos} type="number" color="emerald" icon={CheckCircle} />
                        
                        {/* BOTÃƒO DE ACESSO AO MÃ“DULO CONTRATOS */}
                        <div className={`${checkPermissao('contratos') ? 'bg-slate-900 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700'} p-6 rounded-2xl shadow-lg flex flex-col justify-center items-center text-center transition-colors`}>
                            {checkPermissao('contratos') ? (
                                <FileText size={48} className="mb-4 text-emerald-400 opacity-80" />
                            ) : (
                                <Lock size={48} className="mb-4 text-slate-300" />
                            )}
                            <h3 className={`font-bold text-lg mb-2 ${checkPermissao('contratos') ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>GestÃ£o de Contratos</h3>
                            <button 
                                onClick={() => checkPermissao('contratos') && navigate('/contratos')} 
                                className={`${checkPermissao('contratos') ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer' : 'bg-slate-300 text-slate-500 dark:text-slate-400 cursor-not-allowed'} px-6 py-2 rounded-lg font-bold transition-colors w-full`}
                                disabled={!checkPermissao('contratos')}
                            >
                                {checkPermissao('contratos') ? 'Acessar Contratos' : 'Bloqueado'}
                            </button>
                        </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 h-96 overflow-y-auto">
                            <h3 className="font-bold text-red-600 mb-4 flex items-center gap-2"><AlertCircle size={18}/> Parcelas Vencidas</h3>
                            {metricsContratos.listaVencidos.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-slate-400 dark:text-slate-500">
                                    <CheckCircle size={24} className="mb-2 text-emerald-300" />
                                    <p className="text-sm">Tudo em dia!</p>
                                </div>
                            ) : (
                                <div className="space-y-3 pr-2">
                                    {metricsContratos.listaVencidos.map(item => {
                                        const diasAtraso = Math.floor((new Date() - new Date(item.data_execucao)) / (1000 * 60 * 60 * 24));
                                        return (
                                            <div key={item.id} className="flex justify-between items-center bg-red-50 p-3 rounded-lg border border-red-100">
                                                <div className="min-w-0 flex-1 mr-2">
                                                    <p className="font-bold text-slate-800 dark:text-white text-xs truncate">{item.contratos?.cliente || "Cliente"} - {item.descricao || "Parcela"}</p>
                                                    <p className="text-[10px] text-red-500 font-bold uppercase">Venceu {new Date(item.data_execucao).toLocaleDateString('pt-BR')} ({diasAtraso} dias atrÃ¡s)</p>
                                                </div>
                                                <span className="font-black text-red-600 text-sm whitespace-nowrap">R$ {Number(item.valor).toFixed(2)}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 h-96 flex flex-col">
                            <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2"><Clock size={18}/> PrÃ³ximos Vencimentos</h3>
                            <div className="flex-1 overflow-y-auto pr-2">
                                {metricsContratos.proximosVencimentos.length === 0 ? (
                                    <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500 text-sm">Nenhuma parcela futura prÃ³xima.</div>
                                ) : (
                                    <div className="space-y-3">
                                        {metricsContratos.proximosVencimentos.map(c => (
                                            <div key={c.id} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-100 dark:border-slate-700">
                                                <div className="min-w-0 flex-1 mr-2">
                                                    <p className="font-bold text-slate-800 dark:text-white text-xs truncate">{c.contratos?.cliente || "Cliente"} - {c.descricao || "Parcela"}</p>
                                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">Vence {new Date(c.data_execucao).toLocaleDateString('pt-BR')}</p>
                                                </div>
                                                <span className="font-bold text-emerald-600 text-sm whitespace-nowrap">R$ {Number(c.valor || 0).toFixed(2)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}

        </div>
        
        <div className="mt-12 p-4 bg-slate-100 dark:bg-slate-700 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-400 dark:text-slate-500 font-mono text-center">
             STATUS: {debugInfo || "Ok"}
        </div>
      </main>

      {/* MODAL DE CONFIGURAÃ‡ÃƒO */}
      {modalConfig && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setModalConfig(false)}>
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
                  <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                      <Settings className="text-slate-400 dark:text-slate-500"/> Configurar Painel
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Escolha quais informaÃ§Ãµes deseja ver na tela inicial.</p>
                  
                  <div className="space-y-3">
                      <ConfigToggle label="Mostrar Saldo" checked={dashboardConfig.showSaldo} onClick={() => toggleConfig('showSaldo')} />
                      <ConfigToggle label="PrevisÃ£o de Recebimento" checked={dashboardConfig.showPrevisao} onClick={() => toggleConfig('showPrevisao')} />
                      <ConfigToggle label="Alertas (Atrasos/CrÃ­ticos)" checked={dashboardConfig.showAlertas} onClick={() => toggleConfig('showAlertas')} />
                      <ConfigToggle label="PendÃªncias Financeiras" checked={dashboardConfig.showPendencias} onClick={() => toggleConfig('showPendencias')} />
                      <ConfigToggle label="GrÃ¡fico de Fluxo" checked={dashboardConfig.showFluxo} onClick={() => toggleConfig('showFluxo')} />
                      <ConfigToggle label="Card de Vendas" checked={dashboardConfig.showVendas} onClick={() => toggleConfig('showVendas')} />
                      <ConfigToggle label="GrÃ¡fico de Categorias" checked={dashboardConfig.showCategorias} onClick={() => toggleConfig('showCategorias')} />
                  </div>

                  <button onClick={() => setModalConfig(false)} className="mt-6 w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-colors">
                      Concluir
                  </button>
              </div>
          </div>
      )}
    </div>
  );
}

function TabButton({ id, label, icon: Icon, active, set }) {
    const isActive = active === id;
    return (
        <button onClick={() => set(id)} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex-1 md:flex-none justify-center ${isActive ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:bg-slate-800/50'}`}>
            <Icon size={16} /> <span>{label}</span>
        </button>
    )
}

function ConfigToggle({ label, checked, onClick }) {
    return (
        <div onClick={onClick} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:bg-slate-800/50 cursor-pointer transition-colors">
            <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">{label}</span>
            <div className={`w-12 h-6 rounded-full p-1 transition-colors ${checked ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                <div className={`w-4 h-4 bg-white dark:bg-slate-800 rounded-full shadow-sm transform transition-transform ${checked ? 'translate-x-6' : 'translate-x-0'}`}></div>
            </div>
        </div>
    )
}
