import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import { getOrganizacaoID } from '../utils/authHelper';
import Header from "../components/Header";
import { 
    FileText, Printer, Users, CheckCircle, XCircle, AlertCircle, Filter, Loader2 
} from "lucide-react";

export default function RelatorioContratos() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [empresa, setEmpresa] = useState(null);
  const [contratos, setContratos] = useState([]);

  // Estados de Filtro
  const [statusFiltro, setStatusFiltro] = useState('todos'); // todos, ativo, pendente, cancelado

  // status é gravado em UPPERCASE no banco ('ATIVO'/'CANCELADO') → normaliza
  const st = (c) => (c?.status || '').toLowerCase();

  // Estatísticas
  const totalAtivos = contratos.filter(c => st(c) === 'ativo').length;
  const valorMensal = contratos
    .filter(c => st(c) === 'ativo')
    .reduce((acc, c) => acc + (Number(c.valor) || 0), 0);
  const totalCancelados = contratos.filter(c => st(c) === 'cancelado').length;

  // 'YYYY-MM-DD' → 'DD/MM/YYYY' (colunas DATE: sem conversão de fuso)
  const dataBR = (s) => (s ? `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}` : '');

  useEffect(() => {
    async function fetchDados() {
        if (!user) return;
        setLoading(true);
        try {
            const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
            const oid = getOrganizacaoID(perfil);
            
            if (oid) {
                // Carrega Empresa
                const { data: emp } = await supabase.from('organizacoes').select('*').eq('id', oid).single();
                setEmpresa(emp);

                // Carrega Contratos (contratos.cliente é TEXT — sem FK p/ join)
                const { data: cont, error } = await supabase
                    .from('contratos')
                    .select('*')
                    .eq('organizacao_id', oid)
                    .order('created_at', { ascending: false });

                if (error) throw error;
                setContratos(cont || []);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    }
    fetchDados();
  }, [user]);

  // Filtragem local
  const contratosFiltrados = contratos.filter(c => 
    statusFiltro === 'todos' ? true : st(c) === statusFiltro
  );

  const handleImprimir = () => window.print();

  return (
    <div className="min-h-screen bg-slate-100 pb-20 print:bg-white print:pb-0">
      <Header />
      
      <div className="pt-16 px-4 max-w-6xl mx-auto print:pt-0 print:px-0 print:max-w-none">
        
        {/* --- CONTROLES (NÃO IMPRIME) --- */}
        <div className="bg-white p-6 rounded-xl shadow-sm mb-6 print:hidden border border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <FileText className="text-blue-600"/> Relatório de Contratos
            </h1>
            <p className="text-slate-500 text-sm">Visão geral da recorrência e base de clientes.</p>
          </div>
          
          <div className="flex gap-3 w-full md:w-auto">
            <select 
                value={statusFiltro}
                onChange={e => setStatusFiltro(e.target.value)}
                className="p-2 border rounded-lg bg-slate-50 font-bold text-slate-700 flex-1"
            >
                <option value="todos">Todos os Status</option>
                <option value="ativo">✅ Ativos</option>
                <option value="pendente">⚠️ Pendentes</option>
                <option value="cancelado">❌ Cancelados</option>
            </select>
            <button 
                onClick={handleImprimir} 
                className="bg-slate-800 text-white px-4 py-2 rounded-lg font-bold hover:bg-slate-900 flex items-center gap-2 transition-colors"
            >
              <Printer size={18}/> Imprimir
            </button>
          </div>
        </div>

        {/* --- ÁREA DO RELATÓRIO (IMPRIME) --- */}
        <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 print:shadow-none print:border-0 print:p-0">
            
            {/* Cabeçalho Impresso */}
            <div className="text-center mb-8 border-b border-slate-200 pb-6 hidden print:block">
                <h2 className="text-2xl font-black text-slate-800 uppercase">{empresa?.nome}</h2>
                <p className="text-slate-500 text-sm">Relatório Analítico de Contratos - Gerado em {new Date().toLocaleDateString()}</p>
            </div>

            {/* Cards de Resumo */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 print:grid-cols-3">
                <div className="bg-blue-50 p-5 rounded-xl border border-blue-100 print:border-blue-500">
                    <p className="text-blue-600 text-xs font-black uppercase mb-1">Receita Recorrente (MRR)</p>
                    <p className="text-3xl font-black text-blue-700 flex items-center gap-2">
                         R$ {valorMensal.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                    </p>
                    <p className="text-xs text-blue-600 mt-2 font-bold">Previsão mensal (ativos)</p>
                </div>

                <div className="bg-emerald-50 p-5 rounded-xl border border-emerald-100 print:border-emerald-500">
                    <p className="text-emerald-600 text-xs font-black uppercase mb-1">Contratos Ativos</p>
                    <p className="text-3xl font-black text-emerald-700 flex items-center gap-2">
                        <CheckCircle size={28} className="print:hidden"/> {totalAtivos}
                    </p>
                    <p className="text-xs text-emerald-600 mt-2 font-bold">De {contratos.length} totais</p>
                </div>

                <div className={`p-5 rounded-xl border ${totalCancelados > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'} print:border-slate-800`}>
                    <p className="text-slate-500 text-xs font-black uppercase mb-1">Contratos Cancelados</p>
                    <p className={`text-3xl font-black flex items-center gap-2 ${totalCancelados > 0 ? 'text-red-600' : 'text-slate-600'}`}>
                        {totalCancelados} <span className="text-sm text-slate-400 font-normal">contratos</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-2 font-bold">De {contratos.length} totais</p>
                </div>
            </div>

            {/* Tabela de Contratos */}
            <div>
                <h3 className="font-bold text-lg text-slate-800 mb-4 border-b pb-2 flex items-center gap-2">
                    <Users size={18} className="text-purple-600"/> Listagem de Contratos
                </h3>
                
                {loading ? (
                    <div className="text-center py-10 text-slate-400"><Loader2 className="animate-spin mx-auto mb-2"/> Carregando...</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-bold">
                                <tr>
                                    <th className="p-3 rounded-l-lg">Cliente</th>
                                    <th className="p-3">Serviço/Plano</th>
                                    <th className="p-3 text-center">Início</th>
                                    <th className="p-3 text-center">Status</th>
                                    <th className="p-3 text-right rounded-r-lg">Valor Mensal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {contratosFiltrados.length === 0 ? (
                                    <tr><td colSpan="5" className="p-6 text-center text-slate-400">Nenhum contrato encontrado.</td></tr>
                                ) : (
                                    contratosFiltrados.map(c => (
                                        <tr key={c.id} className="hover:bg-slate-50">
                                            <td className="p-3 text-slate-700 font-bold">
                                                {c.razao_social || c.cliente || 'Cliente não identificado'}
                                                <div className="text-[10px] text-slate-400 font-normal">{c.cnpj || ''}</div>
                                            </td>
                                            <td className="p-3 text-slate-600">{c.titulo || ''}</td>
                                            <td className="p-3 text-center text-slate-500 text-xs">
                                                {dataBR(c.data_inicio)}
                                            </td>
                                            <td className="p-3 text-center">
                                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                                                    st(c) === 'ativo' ? 'bg-emerald-100 text-emerald-600 border-emerald-200' :
                                                    st(c) === 'cancelado' ? 'bg-red-100 text-red-600 border-red-200' :
                                                    'bg-orange-100 text-orange-600 border-orange-200'
                                                }`}>
                                                    {c.status}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right font-bold text-slate-700">
                                                R$ {Number(c.valor).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="hidden print:block mt-12 text-center text-[10px] text-slate-400 border-t pt-4">
                <p>Lacerda TI - Sistema de Gestão</p>
            </div>
        </div>

      </div>
    </div>
  );
}
