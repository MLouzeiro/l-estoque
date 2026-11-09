import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import Header from "../components/Header";
import { getOrganizacaoID } from "../utils/authHelper";
import { 
  Plus, Search, Filter, Calendar, FileText, 
  MoreVertical, CheckCircle2, XCircle, AlertCircle, 
  BarChart3, ArrowUpRight, ArrowDownRight, Printer, X,
  TrendingUp, Wallet, PieChart as PieIcon, CalendarCheck,
  Building, MapPin, User, Phone, LayoutGrid, List as ListIcon, Edit
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ComposedChart 
} from 'recharts';

export default function Contratos() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [contratos, setContratos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // FILTROS
  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("TODOS");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  
  const [viewMode, setViewMode] = useState("card"); // 'card' ou 'list'
  
  // MODAIS
  const [modalRelatorioOpen, setModalRelatorioOpen] = useState(false);
  const [modalNovoOpen, setModalNovoOpen] = useState(false);
  const [modalEditarOpen, setModalEditarOpen] = useState(false);
  
  const [salvando, setSalvando] = useState(false);
  
  // Estado para FORMULÁRIO (Novo ou Edição)
  const [formData, setFormData] = useState({ 
      id: null,
      cliente: "", razao_social: "", cnpj: "",
      valor_total: "", data_inicio: new Date().toISOString().split('T')[0],
      endereco: "", cidade: "", contato: "",
      admin_responsavel: "", financeiro_contato: ""
  });

  // DASHBOARD
  const [stats, setStats] = useState({ 
    totalContratado: 0,
    totalRecebido: 0, 
    totalAReceber: 0, 
    qtdAtivos: 0, 
    previsaoMesAtual: 0 
  });
  const [dadosGrafico, setDadosGrafico] = useState([]);
  const [menuStatusId, setMenuStatusId] = useState(null);

  useEffect(() => {
    if (user) carregarDadosCompletos();
  }, [user]);

  async function carregarDadosCompletos() {
    try {
      setLoading(true);
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      const oid = getOrganizacaoID(perfil);

      if (!oid) return;

      const { data: dadosContratos, error: erroContratos } = await supabase
        .from('contratos')
        .select('*')
        .eq('organizacao_id', oid)
        .order('created_at', { ascending: false });

      if (erroContratos) throw erroContratos;

      const { data: dadosItens, error: erroItens } = await supabase
        .from('contrato_itens')
        .select('contrato_id, valor, valor_pago, data_execucao, data_entrega, situacao')
        .eq('organizacao_id', oid);

      if (erroItens) throw erroItens;

      processarDados(dadosContratos || [], dadosItens || []);

    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  }

  function processarDados(listaContratos, listaItens) {
    const mapaFinanceiro = {};
    const mapaGrafico = {};
    
    // Pega o mês atual no formato "YYYY-MM" para comparação direta (mais seguro que new Date)
    const hoje = new Date();
    // Ajuste para garantir o fuso horário correto ou pegar o mês local
    const anoAtual = hoje.getFullYear();
    const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0');
    const chaveMesAtual = `${anoAtual}-${mesAtual}`; // Ex: "2026-01"

    let previsaoMesAtualTotal = 0;

    // Inicializa o mapa para todos os contratos
    listaContratos.forEach(c => {
        mapaFinanceiro[c.id] = { total: 0, recebido: 0, aReceber: 0, previsaoMes: 0 };
    });

    listaItens.forEach(item => {
        if (!mapaFinanceiro[item.contrato_id]) {
            // Se tiver item órfão de contrato excluído, ignoramos ou inicializamos
            return; 
        }
        
        const valor = Number(item.valor || 0);
        const pago = Number(item.valor_pago || 0);
        
        mapaFinanceiro[item.contrato_id].total += valor;
        mapaFinanceiro[item.contrato_id].recebido += pago;
        mapaFinanceiro[item.contrato_id].aReceber += (valor - pago);

        // Define qual data usar: Entrega ou Execução (Vencimento)
        const dataParaCalculo = item.data_entrega || item.data_execucao; // Formato esperado: "YYYY-MM-DD"
        
        if (dataParaCalculo) {
            // Pega apenas os 7 primeiros caracteres: "YYYY-MM"
            const mesItem = dataParaCalculo.substring(0, 7);
            
            // Se o mês do item for igual ao mês atual ("2026-01")
            if (mesItem === chaveMesAtual) {
                const pendente = Math.max(0, valor - pago);
                if (pendente > 0) {
                    previsaoMesAtualTotal += pendente;
                    mapaFinanceiro[item.contrato_id].previsaoMes += pendente;
                }
            }

            // Lógica do Gráfico
            if (!mapaGrafico[mesItem]) mapaGrafico[mesItem] = { mes: mesItem, recebido: 0, previsao: 0 };
            mapaGrafico[mesItem].recebido += pago;
            if (pago < valor) mapaGrafico[mesItem].previsao += (valor - pago);
        } else {
            // Caso não tenha data (Raro), joga num "S/D" no gráfico
            if (!mapaGrafico['S/D']) mapaGrafico['S/D'] = { mes: 'S/D', recebido: 0, previsao: 0 };
            mapaGrafico['S/D'].recebido += pago;
            if (pago < valor) mapaGrafico['S/D'].previsao += (valor - pago);
        }
    });

    const contratosEnriquecidos = listaContratos.map(c => {
        const fin = mapaFinanceiro[c.id] || { total: 0, recebido: 0, aReceber: 0, previsaoMes: 0 };
        return { ...c, financeiro: fin };
    });

    setContratos(contratosEnriquecidos);
    
    // Totais Gerais
    const totalGeral = contratosEnriquecidos.reduce((acc, c) => acc + c.financeiro.total, 0);
    const recebidoGeral = contratosEnriquecidos.reduce((acc, c) => acc + c.financeiro.recebido, 0);
    const aReceberGeral = contratosEnriquecidos.reduce((acc, c) => acc + c.financeiro.aReceber, 0);
    const ativos = contratosEnriquecidos.filter(c => c.status === 'ATIVO').length;

    setStats({ 
        totalContratado: totalGeral, 
        totalRecebido: recebidoGeral, 
        totalAReceber: aReceberGeral, 
        qtdAtivos: ativos, 
        previsaoMesAtual: previsaoMesAtualTotal 
    });

    // Preparar dados do gráfico
    const arrayGrafico = Object.values(mapaGrafico)
        .sort((a, b) => a.mes.localeCompare(b.mes)) // Ordena por data string "YYYY-MM"
        .slice(-6) // Pega os últimos 6 meses
        .map(d => {
            if (d.mes === 'S/D') return { name: 'S/D', Recebido: d.recebido, Previsão: d.previsao };
            const [ano, mes] = d.mes.split('-');
            // Cria data com dia 02 para evitar fuso horário voltando pro mês anterior
            const nomeMes = new Date(Number(ano), Number(mes) - 1, 2).toLocaleString('pt-BR', { month: 'short' });
            return { name: `${nomeMes}/${ano.substring(2)}`, Recebido: d.recebido, Previsão: d.previsao };
        });
        
    setDadosGrafico(arrayGrafico);
  }

  const contratosFiltrados = contratos.filter(c => {
    const nome = c.cliente || c.titulo || ""; 
    const matchTexto = nome.toLowerCase().includes(filtroTexto.toLowerCase()) || (c.cnpj && c.cnpj.includes(filtroTexto));
    const matchStatus = filtroStatus === "TODOS" || c.status === filtroStatus;
    
    let matchData = true;
    if (dataInicio && dataFim) {
        const d = new Date(c.created_at);
        const inicio = new Date(dataInicio);
        const fim = new Date(dataFim);
        fim.setHours(23, 59, 59); 
        matchData = d >= inicio && d <= fim;
    }

    return matchTexto && matchStatus && matchData;
  });

  // --- FUNÇÃO PARA ABRIR EDIÇÃO ---
  function abrirEdicao(contrato) {
      setFormData({
          id: contrato.id,
          cliente: contrato.cliente || contrato.titulo,
          razao_social: contrato.razao_social || "",
          cnpj: contrato.cnpj || "",
          valor_total: contrato.valor ?? "",
          data_inicio: contrato.data_inicio
            ? String(contrato.data_inicio).split('T')[0]
            : (contrato.created_at ? contrato.created_at.split('T')[0] : ""),
          endereco: contrato.endereco || "",
          cidade: contrato.cidade || "",
          contato: contrato.contato || "",
          admin_responsavel: contrato.admin_responsavel || "",
          financeiro_contato: contrato.financeiro_contato || ""
      });
      setModalEditarOpen(true);
      setMenuStatusId(null);
  }

  // --- SALVAR (CRIAR OU EDITAR) ---
  async function salvarContrato(e) {
    e.preventDefault();
    setSalvando(true);
    try {
        const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
        const oid = getOrganizacaoID(perfil);

        const valorNum = Number(formData.valor_total);
        const dadosParaEnviar = {
            organizacao_id: oid,
            cliente: formData.cliente, 
            titulo: formData.cliente, 
            status: 'ATIVO',
            cnpj: formData.cnpj, // Adicionado
            razao_social: formData.razao_social, // Adicionado
            cidade: formData.cidade, // Adicionado
            contato: formData.contato, // Adicionado
            valor: formData.valor_total !== "" && formData.valor_total != null && !Number.isNaN(valorNum) ? valorNum : null,
            data_inicio: formData.data_inicio || null,
            endereco: formData.endereco || null,
            admin_responsavel: formData.admin_responsavel || null,
            financeiro_contato: formData.financeiro_contato || null,
        };

        let erro = null;
        let dadosRetorno = null;

        if (formData.id) {
            const { data, error } = await supabase.from('contratos').update(dadosParaEnviar).eq('id', formData.id).select().single();
            erro = error;
            dadosRetorno = data;
        } else {
            const { data, error } = await supabase.from('contratos').insert(dadosParaEnviar).select().single();
            erro = error;
            dadosRetorno = data;
        }

        if (erro) throw erro;

        setModalNovoOpen(false);
        setModalEditarOpen(false);
        setFormData({ id: null, cliente: "", razao_social: "", cnpj: "", valor_total: "", data_inicio: "", endereco: "", cidade: "", contato: "", admin_responsavel: "", financeiro_contato: "" });
        carregarDadosCompletos();
        
        if (!formData.id && confirm("Contrato criado! Ir para detalhes?")) {
            navigate(`/contratos/${dadosRetorno.id}`);
        } else if (formData.id) {
            alert("Contrato atualizado com sucesso!");
        }

    } catch (error) {
        alert("Erro ao salvar: " + error.message);
    } finally {
        setSalvando(false);
    }
  }

  async function alterarStatus(id, novoStatus) {
    try {
        const { error } = await supabase.from('contratos').update({ status: novoStatus }).eq('id', id);
        if (error) throw error;
        const novaLista = contratos.map(c => c.id === id ? { ...c, status: novoStatus } : c);
        setContratos(novaLista);
        setMenuStatusId(null);
    } catch (error) { alert("Erro: " + error.message); }
  }

  const getStatusColor = (st) => {
    switch(st) {
        case 'ATIVO': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
        case 'SUSPENSO': return 'bg-orange-100 text-orange-700 border-orange-200';
        case 'CANCELADO': return 'bg-red-100 text-red-700 border-red-200';
        default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const fmtMoeda = (val) => Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const nomeMesAtual = new Date().toLocaleString('pt-BR', { month: 'long' });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-800/50 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300 pb-20">
      <Header />
      <div className="max-w-7xl mx-auto px-4 pt-16">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2"><FileText className="text-purple-600"/> Gestão de Contratos</h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm">Painel de controle financeiro e contratual.</p>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
                <button onClick={() => setModalRelatorioOpen(true)} className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-slate-50 dark:bg-slate-800/50 shadow-sm"><Printer size={16}/> Relatório</button>
                <button onClick={() => { setFormData({ id: null, cliente: "" }); setModalNovoOpen(true); }} className="bg-purple-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-purple-700 shadow-lg shadow-purple-200"><Plus size={16}/> Novo Contrato</button>
            </div>
        </div>

        {/* DASHBOARD */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="lg:col-span-1 grid grid-cols-1 gap-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 relative overflow-hidden">
                    <div className="absolute right-0 top-0 p-4 opacity-10"><TrendingUp size={60} className="text-blue-600"/></div>
                    <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Faturamento Total</span>
                    <div className="text-2xl font-black text-slate-800 dark:text-white mt-1">{fmtMoeda(stats.totalContratado)}</div>
                    <div className="mt-2 text-[10px] font-bold text-emerald-600 bg-emerald-50 inline-block px-2 py-1 rounded-md">{stats.qtdAtivos} Contratos Ativos</div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-emerald-50 p-4 rounded-2xl shadow-sm border border-emerald-100">
                        <span className="text-[10px] font-bold text-emerald-600 uppercase flex items-center gap-1"><ArrowDownRight size={12}/> Recebido</span>
                        <div className="text-lg font-black text-emerald-700 mt-1">{fmtMoeda(stats.totalRecebido)}</div>
                    </div>
                    <div className="bg-orange-50 p-4 rounded-2xl shadow-sm border border-orange-100">
                        <span className="text-[10px] font-bold text-orange-600 uppercase flex items-center gap-1"><Wallet size={12}/> A Receber</span>
                        <div className="text-lg font-black text-orange-700 mt-1">{fmtMoeda(stats.totalAReceber)}</div>
                    </div>
                </div>
                {/* --- AQUI ESTÁ O CARD DA PREVISÃO DO MÊS --- */}
                <div className="bg-gradient-to-br from-purple-500 to-purple-700 p-5 rounded-2xl shadow-lg relative overflow-hidden">
                    <div className="absolute right-0 bottom-0 p-4 opacity-20"><CalendarCheck size={80} className="text-white"/></div>
                    <span className="text-xs font-bold text-purple-100 uppercase tracking-wider flex items-center gap-1"><Calendar size={12}/> Previsão {nomeMesAtual} (Entradas)</span>
                    <div className="text-3xl font-black text-white mt-2">{fmtMoeda(stats.previsaoMesAtual)}</div>
                </div>
            </div>
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                <div className="h-48 w-full text-xs">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={dadosGrafico} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9"/>
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} dy={10}/>
                            <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} tickFormatter={(v) => `R$${v/1000}k`}/>
                            <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }} formatter={(value) => fmtMoeda(value)} />
                            <Legend iconType="circle" wrapperStyle={{ paddingTop: '10px' }}/>
                            <Bar dataKey="Recebido" stackId="a" fill="#10b981" radius={[0, 0, 4, 4]} barSize={30} />
                            <Bar dataKey="Previsão" stackId="a" fill="#fbbf24" radius={[4, 4, 0, 0]} barSize={30} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        {/* FILTROS E MODO DE VISUALIZAÇÃO */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex-1 w-full relative">
                <Search className="absolute left-3 top-3 text-slate-400 dark:text-slate-500" size={18}/>
                <input type="text" placeholder="Buscar cliente, contrato..." className="w-full pl-10 p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-purple-500" value={filtroTexto} onChange={e => setFiltroTexto(e.target.value)} />
            </div>
            
            <div className="flex gap-2 items-center w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                 {/* Filtros de Data */}
                 <div className="flex items-center bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg px-2 gap-2">
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-bold">DE</span>
                    <input type="date" className="bg-transparent text-xs text-slate-600 dark:text-slate-300 font-bold p-1 focus:outline-none" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
                 </div>
                 <div className="flex items-center bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg px-2 gap-2">
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-bold">ATÉ</span>
                    <input type="date" className="bg-transparent text-xs text-slate-600 dark:text-slate-300 font-bold p-1 focus:outline-none" value={dataFim} onChange={e => setDataFim(e.target.value)} />
                 </div>

                 <select className="p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-600 dark:text-slate-300 font-bold focus:outline-none" value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)}>
                    <option value="TODOS">Status</option>
                    <option value="ATIVO">Ativos</option>
                    <option value="SUSPENSO">Suspensos</option>
                    <option value="CANCELADO">Cancelados</option>
                </select>

                 {/* Botões de Visualização */}
                 <div className="bg-slate-100 dark:bg-slate-700 p-1 rounded-lg flex gap-1 ml-2">
                    <button onClick={() => setViewMode('card')} className={`p-2 rounded-md ${viewMode === 'card' ? 'bg-white shadow-sm text-purple-600' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:text-slate-300'}`}><LayoutGrid size={18}/></button>
                    <button onClick={() => setViewMode('list')} className={`p-2 rounded-md ${viewMode === 'list' ? 'bg-white shadow-sm text-purple-600' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:text-slate-300'}`}><ListIcon size={18}/></button>
                 </div>
            </div>
        </div>

        {/* LISTAGEM */}
        {loading ? (
             <div className="text-center py-20"><div className="animate-spin text-purple-600 mx-auto mb-2"><Filter/></div><p className="text-slate-400 dark:text-slate-500">Processando...</p></div>
        ) : viewMode === 'card' ? (
            // MODO CARD
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {contratosFiltrados.map(contrato => {
                    const nomeExibicao = contrato.cliente || contrato.titulo || "Sem Nome";
                    const percentualPago = contrato.financeiro.total > 0 ? (contrato.financeiro.recebido / contrato.financeiro.total) * 100 : 0;
                    return (
                        <div key={contrato.id} className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-100 dark:border-slate-700 hover:shadow-md transition-all relative group flex flex-col justify-between h-full">
                            <div className="mb-4">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="relative">
                                        <button onClick={() => setMenuStatusId(menuStatusId === contrato.id ? null : contrato.id)} className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wide cursor-pointer flex items-center gap-1 border ${getStatusColor(contrato.status)}`}>{contrato.status} <MoreVertical size={10}/></button>
                                        {menuStatusId === contrato.id && (
                                            <div className="absolute left-0 top-full mt-2 w-32 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 z-10 overflow-hidden animate-in fade-in zoom-in duration-200">
                                                <button onClick={() => abrirEdicao(contrato)} className="w-full text-left px-4 py-2 text-[10px] font-bold hover:bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 flex items-center gap-2"><Edit size={12}/> Editar Dados</button>
                                                {['ATIVO', 'SUSPENSO', 'CANCELADO', 'FINALIZADO'].map(st => (
                                                    <button key={st} onClick={() => alterarStatus(contrato.id, st)} className="w-full text-left px-4 py-2 text-[10px] font-bold hover:bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">{st}</button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{new Date(contrato.created_at).toLocaleDateString('pt-BR')}</span>
                                </div>
                                <h3 className="text-lg font-black text-slate-800 dark:text-white leading-tight truncate" title={nomeExibicao}>{nomeExibicao}</h3>
                                <div className="mt-2 space-y-1">
                                    {contrato.cnpj && <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1"><Building size={10}/> {contrato.cnpj}</p>}
                                    {contrato.cidade && <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1"><MapPin size={10}/> {contrato.cidade}</p>}
                                    {contrato.contato && <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1"><Phone size={10}/> {contrato.contato}</p>}
                                </div>
                                
                                {/* --- DESTAQUE PARA PREVISÃO NO CARD --- */}
                                {contrato.financeiro.previsaoMes > 0 && (
                                    <div className="mt-3 bg-purple-50 border border-purple-100 rounded-lg p-2 flex justify-between items-center animate-in slide-in-from-left-2">
                                        <span className="text-[10px] font-black text-purple-600 uppercase flex items-center gap-1"><CalendarCheck size={12}/> Previsão {nomeMesAtual}</span>
                                        <span className="text-sm font-black text-purple-700">{fmtMoeda(contrato.financeiro.previsaoMes)}</span>
                                    </div>
                                )}

                            </div>
                            <div>
                                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 mb-4 border border-slate-100 dark:border-slate-700">
                                    <div className="flex justify-between items-end mb-1">
                                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Total</span>
                                        <span className="text-sm font-black text-slate-800 dark:text-white">{fmtMoeda(contrato.financeiro.total)}</span>
                                    </div>
                                    <div className="w-full bg-slate-200 rounded-full h-1.5 mb-2 overflow-hidden">
                                        <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${percentualPago}%` }}></div>
                                    </div>
                                    <div className="flex justify-between text-[10px] font-bold">
                                        <span className="text-emerald-600">Rec: {fmtMoeda(contrato.financeiro.recebido)}</span>
                                        <span className="text-orange-600">Falta: {fmtMoeda(contrato.financeiro.aReceber)}</span>
                                    </div>
                                </div>
                                <Link to={`/contratos/${contrato.id}`} className="block w-full text-center bg-slate-800 text-white font-bold text-xs py-3 rounded-xl hover:bg-slate-900 shadow-md shadow-slate-200 transition-transform active:scale-95">Gerenciar Parcelas</Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        ) : (
            // MODO LISTA
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                <th className="p-4 font-bold">Cliente</th>
                                <th className="p-4 font-bold">Contato/Cidade</th>
                                <th className="p-4 font-bold text-center">Status</th>
                                <th className="p-4 font-bold text-right text-purple-600">Previsão {nomeMesAtual}</th>
                                <th className="p-4 font-bold text-right">Valor Total</th>
                                <th className="p-4 font-bold text-right text-emerald-600">Recebido</th>
                                <th className="p-4 font-bold text-right text-orange-600">A Receber</th>
                                <th className="p-4 font-bold text-center">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                             {contratosFiltrados.map(c => (
                                 <tr key={c.id} className="hover:bg-slate-50 dark:bg-slate-800/50 transition-colors">
                                     <td className="p-4">
                                         <p className="font-bold text-slate-800 dark:text-white text-sm">{c.cliente || c.titulo}</p>
                                         <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{c.cnpj || "Sem CNPJ"}</p>
                                     </td>
                                     <td className="p-4">
                                         <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1"><MapPin size={10}/> {c.cidade || "N/A"}</p>
                                         <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1"><Phone size={10}/> {c.contato || "N/A"}</p>
                                     </td>
                                     <td className="p-4 text-center">
                                         <div className="relative inline-block group">
                                             <button className={`text-[10px] px-2 py-1 rounded uppercase font-bold border ${getStatusColor(c.status)}`}>{c.status}</button>
                                             {/* Menu Hover na Tabela */}
                                             <div className="hidden group-hover:block absolute left-0 top-full mt-1 w-24 bg-white dark:bg-slate-800 shadow-lg border rounded-lg z-10">
                                                 {['ATIVO', 'SUSPENSO', 'CANCELADO'].map(st => (
                                                     <button key={st} onClick={() => alterarStatus(c.id, st)} className="block w-full text-left px-2 py-1 text-[9px] hover:bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300">{st}</button>
                                                 ))}
                                             </div>
                                         </div>
                                     </td>
                                     <td className="p-4 text-right">
                                         {c.financeiro.previsaoMes > 0 ? (
                                             <span className="inline-block bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs font-bold">{fmtMoeda(c.financeiro.previsaoMes)}</span>
                                         ) : <span className="text-slate-300 text-xs">-</span>}
                                     </td>
                                     <td className="p-4 text-right text-sm font-bold text-slate-800 dark:text-white">{fmtMoeda(c.financeiro.total)}</td>
                                     <td className="p-4 text-right text-sm font-bold text-emerald-600">{fmtMoeda(c.financeiro.recebido)}</td>
                                     <td className="p-4 text-right text-sm font-bold text-orange-600">{fmtMoeda(c.financeiro.aReceber)}</td>
                                     <td className="p-4 text-center flex justify-center gap-2">
                                         <button onClick={() => abrirEdicao(c)} className="text-slate-400 dark:text-slate-500 hover:text-purple-600" title="Editar"><Edit size={16}/></button>
                                         <Link to={`/contratos/${c.id}`} className="text-xs font-bold text-purple-600 hover:text-purple-800 hover:underline">Detalhes</Link>
                                     </td>
                                 </tr>
                             ))}
                        </tbody>
                    </table>
                </div>
            </div>
        )}
      </div>

      {/* MODAL (Novo e Edição) */}
      {(modalNovoOpen || modalEditarOpen) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl p-6 relative max-h-[90vh] overflow-y-auto">
                 <button onClick={() => { setModalNovoOpen(false); setModalEditarOpen(false); }} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500"><X size={20}/></button>
                 <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2"><Building className="text-purple-600"/> {formData.id ? "Editar Contrato" : "Novo Contrato"}</h2>
                 
                 <form onSubmit={salvarContrato} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Nome Fantasia / Cliente *</label>
                        <input required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50 focus:border-purple-500 outline-none" value={formData.cliente} onChange={e => setFormData({...formData, cliente: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Razão Social</label>
                        <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.razao_social} onChange={e => setFormData({...formData, razao_social: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">CNPJ</label>
                        <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.cnpj} onChange={e => setFormData({...formData, cnpj: e.target.value})} />
                     </div>
                     <div className="md:col-span-2 flex gap-4">
                         <div className="flex-1">
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 flex items-center gap-1"><MapPin size={10}/> Endereço</label>
                            <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.endereco} onChange={e => setFormData({...formData, endereco: e.target.value})} />
                         </div>
                         <div className="w-1/3">
                            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Cidade</label>
                            <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.cidade} onChange={e => setFormData({...formData, cidade: e.target.value})} />
                         </div>
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 flex items-center gap-1"><User size={10}/> Admin Responsável</label>
                        <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.admin_responsavel} onChange={e => setFormData({...formData, admin_responsavel: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Contato Financeiro</label>
                        <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.financeiro_contato} onChange={e => setFormData({...formData, financeiro_contato: e.target.value})} />
                     </div>
                     <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1 flex items-center gap-1"><Phone size={10}/> Contato Geral (Tel/Email)</label>
                        <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={formData.contato} onChange={e => setFormData({...formData, contato: e.target.value})} />
                     </div>
                     <div className="md:col-span-2 border-t pt-4 mt-2">
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Valor Estimado do Contrato</label>
                        <input type="number" step="0.01" className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50 font-bold text-slate-800 dark:text-white" value={formData.valor_total} onChange={e => setFormData({...formData, valor_total: e.target.value})} />
                     </div>
                     <div className="md:col-span-2 pt-2">
                         <button disabled={salvando} className="w-full bg-purple-600 text-white py-3 rounded-xl font-bold uppercase hover:bg-purple-700 flex justify-center items-center gap-2">
                            {salvando ? "Salvando..." : <><CheckCircle2 size={18}/> Salvar</>}
                         </button>
                     </div>
                 </form>
            </div>
        </div>
      )}
    </div>
  );
}
