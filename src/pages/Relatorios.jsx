import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import { getOrganizacaoID } from '../utils/authHelper';
import { diaFortaleza, mesFortaleza } from '../utils/data';
import Header from "../components/Header";
import { 
    Calendar, Printer, TrendingUp, TrendingDown, DollarSign, Filter, Loader2 
} from "lucide-react";

export default function Relatorios() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [empresa, setEmpresa] = useState(null);

  // Estados de Filtro (fuso America/Fortaleza)
  const hoje = diaFortaleza();
  const primeiroDia = `${mesFortaleza()}-01`;
  
  const [dataInicio, setDataInicio] = useState(primeiroDia);
  const [dataFim, setDataFim] = useState(hoje);

  // Estados de Dados
  const [vendas, setVendas] = useState([]);
  const [despesas, setDespesas] = useState([]);

  // Cálculos (vendas já filtradas: status='concluida' e dia de Fortaleza)
  const totalVendas = vendas.reduce((acc, v) => acc + (Number(v.total) || 0), 0);
  const totalDespesas = despesas.reduce((acc, d) => acc + (Number(d.valor) || 0), 0);
  const lucroLiquido = totalVendas - totalDespesas;

  // 'YYYY-MM-DD' → 'DD/MM/YYYY' (colunas DATE: sem conversão de fuso)
  const dataBR = (s) => (s ? `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}` : '');

  useEffect(() => {
    async function fetchEmpresa() {
        if (!user) return;
        const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
        const oid = getOrganizacaoID(perfil);
        if (oid) {
            const { data } = await supabase.from('organizacoes').select('*').eq('id', oid).single();
            setEmpresa(data);
        }
    }
    fetchEmpresa();
    if(user) gerarRelatorio();
  }, [user]);

  async function gerarRelatorio() {
    try {
      setLoading(true);
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      const oid = getOrganizacaoID(perfil);

      if (!oid) return;

      // Vendas: apenas concluídas. data_venda é timestamptz (UTC) — busca
      // janela frouxa (±1 dia) e filtra pelo DIA local de America/Fortaleza
      const inicioFrouxo = new Date(`${dataInicio}T00:00:00Z`);
      inicioFrouxo.setUTCDate(inicioFrouxo.getUTCDate() - 1);
      const fimFrouxo = new Date(`${dataFim}T00:00:00Z`);
      fimFrouxo.setUTCDate(fimFrouxo.getUTCDate() + 2);
      const { data: dadosVendas, error: errV } = await supabase
        .from('vendas')
        .select('*')
        .eq('organizacao_id', oid)
        .eq('status', 'concluida')
        .gte('data_venda', inicioFrouxo.toISOString())
        .lte('data_venda', fimFrouxo.toISOString())
        .order('data_venda', { ascending: false });

      if (errV) throw errV;
      setVendas((dadosVendas || []).filter(v => {
        const dia = diaFortaleza(new Date(v.data_venda || v.created_at));
        return dia >= dataInicio && dia <= dataFim;
      }));

      const { data: dadosDespesas, error: errD } = await supabase
        .from('despesas')
        .select('*')
        .eq('organizacao_id', oid)
        .gte('data_vencimento', dataInicio)
        .lte('data_vencimento', dataFim)
        .order('data_vencimento', { ascending: false });

      if (errD) throw errD;
      setDespesas(dadosDespesas || []);

    } catch (error) {
      console.error(error);
      alert('Erro ao gerar relatório: ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300 pb-24 md:pb-20 print:bg-white print:pb-0">
      <Header />
      
      <div className="pt-16 md:pt-20 px-4 max-w-6xl mx-auto print:pt-0 print:px-0 print:max-w-none">
        
        {/* --- ÁREA DE CONTROLES (RESPONSIVA) --- */}
        <div className="bg-white dark:bg-slate-800 p-4 md:p-6 rounded-xl shadow-sm mb-6 print:hidden border border-slate-200 dark:border-slate-700">
          <h1 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-white mb-4 md:mb-6 flex items-center gap-2">
            <Calendar className="text-purple-600" size={24}/> Relatórios Gerenciais
          </h1>
          
          <div className="flex flex-col md:flex-row gap-4 md:items-end">
            <div className="grid grid-cols-2 gap-4 md:flex md:gap-4 flex-1">
              <div className="w-full">
                <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 uppercase">Data Início</label>
                <input 
                  type="date" 
                  value={dataInicio} 
                  onChange={e=>setDataInicio(e.target.value)} 
                  className="w-full p-2.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 rounded-lg font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-purple-500 text-sm"
                />
              </div>
              <div className="w-full">
                <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 uppercase">Data Fim</label>
                <input 
                  type="date" 
                  value={dataFim} 
                  onChange={e=>setDataFim(e.target.value)} 
                  className="w-full p-2.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 rounded-lg font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-purple-500 text-sm"
                />
              </div>
            </div>
            
            <div className="flex gap-2 md:w-auto">
                <button 
                    onClick={gerarRelatorio} 
                    disabled={loading}
                    className="flex-1 md:flex-none bg-purple-600 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-purple-700 flex items-center justify-center gap-2 transition-colors disabled:opacity-70 text-sm md:text-base shadow-lg shadow-purple-200"
                >
                  {loading ? <Loader2 className="animate-spin" size={18}/> : <Filter size={18}/>}
                  Filtrar
                </button>
                
                <button 
                    onClick={handleImprimir} 
                    className="flex-1 md:flex-none bg-slate-800 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-slate-900 flex items-center justify-center gap-2 transition-colors text-sm md:text-base"
                >
                  <Printer size={18}/> Imprimir
                </button>
            </div>
          </div>
        </div>

        {/* --- ÁREA DO RELATÓRIO (IMPRIME) --- */}
        <div className="bg-white dark:bg-slate-800 p-4 md:p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 print:shadow-none print:border-0 print:p-0">
            
            {/* Cabeçalho Impresso */}
            <div className="text-center mb-6 md:mb-8 border-b border-slate-200 dark:border-slate-700 pb-6">
                {empresa?.logo_url && (
                    <img src={empresa.logo_url} className="h-12 md:h-16 mx-auto mb-2 object-contain" alt="Logo"/>
                )}
                <h2 className="text-xl md:text-2xl font-black text-slate-800 dark:text-white uppercase">{empresa?.nome || 'Minha Empresa'}</h2>
                <p className="text-slate-500 dark:text-slate-400 text-xs md:text-sm mb-4">{empresa?.cnpj || ''}</p>
                
                <div className="inline-block bg-slate-100 dark:bg-slate-700 px-4 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                    <p className="text-xs md:text-sm font-bold text-slate-600 dark:text-slate-300">
                        Período: {new Date(dataInicio).toLocaleDateString()} até {new Date(dataFim).toLocaleDateString()}
                    </p>
                </div>
            </div>

            {/* Cards de Resumo (Grid Responsivo) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-8 md:mb-10 print:grid-cols-3">
                <div className="bg-emerald-50 p-4 md:p-5 rounded-xl border border-emerald-100 print:border-emerald-500 relative overflow-hidden">
                    <div className="absolute right-[-10px] top-[-10px] opacity-10 md:opacity-20">
                         <TrendingUp size={80} className="text-emerald-500" />
                    </div>
                    <p className="text-emerald-600 text-[10px] font-black uppercase mb-1 tracking-wider">Total de Vendas</p>
                    <p className="text-2xl md:text-3xl font-black text-emerald-700 z-10 relative">
                         R$ {totalVendas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                    </p>
                    <p className="text-xs text-emerald-600 mt-2 font-bold z-10 relative">{vendas.length} vendas</p>
                </div>

                <div className="bg-red-50 p-4 md:p-5 rounded-xl border border-red-100 print:border-red-500 relative overflow-hidden">
                    <div className="absolute right-[-10px] top-[-10px] opacity-10 md:opacity-20">
                         <TrendingDown size={80} className="text-red-500" />
                    </div>
                    <p className="text-red-600 text-[10px] font-black uppercase mb-1 tracking-wider">Total de Despesas</p>
                    <p className="text-2xl md:text-3xl font-black text-red-700 z-10 relative">
                         R$ {totalDespesas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                    </p>
                    <p className="text-xs text-red-600 mt-2 font-bold z-10 relative">{despesas.length} lançamentos</p>
                </div>

                <div className={`p-4 md:p-5 rounded-xl border ${lucroLiquido >= 0 ? 'bg-blue-50 border-blue-100' : 'bg-orange-50 border-orange-100'} print:border-slate-800 relative overflow-hidden`}>
                    <div className="absolute right-[-10px] top-[-10px] opacity-10 md:opacity-20">
                         <DollarSign size={80} className={lucroLiquido >= 0 ? "text-blue-500" : "text-orange-500"} />
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase mb-1 tracking-wider">Resultado Líquido</p>
                    <p className={`text-2xl md:text-3xl font-black z-10 relative ${lucroLiquido >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                         R$ {lucroLiquido.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-bold z-10 relative">
                        {lucroLiquido >= 0 ? 'Lucro' : 'Prejuízo'}
                    </p>
                </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 print:grid-cols-2 print:gap-4">
                {/* Tabela de Vendas */}
                <div className="mb-6 md:mb-0">
                    <h3 className="font-bold text-base md:text-lg text-slate-800 dark:text-white mb-4 border-b pb-2 flex items-center gap-2">
                        <TrendingUp size={18} className="text-emerald-500"/> Detalhamento de Vendas
                    </h3>
                    <div className="overflow-x-auto -mx-4 md:mx-0">
                        <table className="w-full text-sm text-left min-w-[300px] md:min-w-0">
                            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold">
                                <tr>
                                    <th className="p-2 pl-4 md:pl-2 rounded-l-lg">Data</th>
                                    <th className="p-2">Pagto</th>
                                    <th className="p-2 text-right pr-4 md:pr-2 rounded-r-lg">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {vendas.length === 0 ? (
                                    <tr><td colSpan="3" className="p-4 text-center text-slate-400 dark:text-slate-500">Sem dados.</td></tr>
                                ) : (
                                    vendas.map(v => (
                                        <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                            <td className="p-2 pl-4 md:pl-2 text-slate-600 dark:text-slate-300">
                                                {dataBR(diaFortaleza(new Date(v.data_venda || v.created_at)))} 
                                            </td>
                                            <td className="p-2 uppercase text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                                {v.forma_pagamento} 
                                                <div className="text-[9px] text-purple-400">{v.parcelas > 1 ? `(${v.parcelas}x)` : ''}</div>
                                            </td>
                                            <td className="p-2 pr-4 md:pr-2 text-right font-bold text-emerald-600">
                                                R$ {Number(v.total).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Tabela de Despesas */}
                <div>
                    <h3 className="font-bold text-base md:text-lg text-slate-800 dark:text-white mb-4 border-b pb-2 flex items-center gap-2">
                        <TrendingDown size={18} className="text-red-500"/> Detalhamento de Despesas
                    </h3>
                    <div className="overflow-x-auto -mx-4 md:mx-0">
                        <table className="w-full text-sm text-left min-w-[300px] md:min-w-0">
                            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold">
                                <tr>
                                    <th className="p-2 pl-4 md:pl-2 rounded-l-lg">Venc.</th>
                                    <th className="p-2">Desc.</th>
                                    <th className="p-2 text-right pr-4 md:pr-2 rounded-r-lg">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {despesas.length === 0 ? (
                                    <tr><td colSpan="3" className="p-4 text-center text-slate-400 dark:text-slate-500">Sem dados.</td></tr>
                                ) : (
                                    despesas.map(d => (
                                        <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                            <td className="p-2 pl-4 md:pl-2 text-slate-600 dark:text-slate-300 text-xs">
                                                {dataBR(d.data_vencimento)}
                                            </td>
                                            <td className="p-2 text-slate-600 dark:text-slate-300 font-medium truncate max-w-[120px] text-xs">
                                                {d.descricao}
                                                {d.pago && <span className="text-[9px] text-emerald-500 block">(Pago)</span>}
                                            </td>
                                            <td className="p-2 pr-4 md:pr-2 text-right font-bold text-red-500">
                                                - {Number(d.valor).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Rodapé da Impressão */}
            <div className="hidden print:block mt-12 text-center text-[10px] text-slate-400 dark:text-slate-500 border-t pt-4">
                <p>Relatório gerado em {new Date().toLocaleString()} pelo sistema Lacerda TI.</p>
            </div>

            
        </div>

      </div>
    </div>
  );
}
