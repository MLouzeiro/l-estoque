import React, { useState, useEffect } from "react";
import { Package, AlertTriangle, CheckCircle2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { Link } from "react-router-dom";

export default function EstoqueDashboard({ empresaId }) {
  const [stats, setStats] = useState({
    totalItens: 0,
    criticos: 0,
    zerados: 0,
    // valorTotal: 0, // REMOVIDO PARA NÃO CONFUNDIR
    ultimasMovimentacoes: [],
    produtosCriticos: []
  });

  useEffect(() => {
    if (empresaId) carregarDados();
  }, [empresaId]);

  async function carregarDados() {
    // 1. Busca Produtos
    const { data: produtos } = await supabase
      .from('produtos')
      .select('*')
      .eq('organizacao_id', empresaId);

    if (!produtos) return;

    const totalItens = produtos.length;
    const criticos = produtos.filter(p => (p.estoque || 0) > 0 && (p.estoque || 0) < 5).length;
    const zerados = produtos.filter(p => (p.estoque || 0) === 0).length;
    
    // CÁLCULO FINANCEIRO REMOVIDO
    // const valorTotal = produtos.reduce((acc, p) => acc + ((p.estoque || 0) * (p.custo || 0)), 0);

    // 2. Busca Movimentações Recentes
    const { data: movs } = await supabase
      .from('historico_estoque')
      .select('*, produtos(nome)')
      .eq('organizacao_id', empresaId)
      .order('created_at', { ascending: false })
      .limit(5);

    setStats({
      totalItens,
      criticos,
      zerados,
      // valorTotal,
      ultimasMovimentacoes: movs || [],
      produtosCriticos: produtos.filter(p => (p.estoque || 0) < 5).slice(0, 5)
    });
  }

  return (
    <div className="space-y-6">
      {/* CARDS DE RESUMO (Sem Valor Financeiro) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* CARD TOTAL ITENS */}
        <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-blue-200 p-2 rounded-lg text-blue-700"><Package size={20} /></div>
            <span className="text-xs font-bold uppercase text-blue-400">Total Itens Cadastrados</span>
          </div>
          <p className="text-3xl font-black text-blue-900">{stats.totalItens}</p>
        </div>

        {/* CARD CRÍTICOS */}
        <div className="bg-orange-50 p-6 rounded-2xl border border-orange-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-orange-200 p-2 rounded-lg text-orange-700"><AlertTriangle size={20} /></div>
            <span className="text-xs font-bold uppercase text-orange-400">Estoque Crítico</span>
          </div>
          <p className="text-3xl font-black text-orange-900">{stats.criticos}</p>
        </div>

        {/* CARD ZERADOS */}
        <div className="bg-red-50 p-6 rounded-2xl border border-red-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-red-200 p-2 rounded-lg text-red-700"><CheckCircle2 size={20} /></div>
            <span className="text-xs font-bold uppercase text-red-400">Produtos Zerados</span>
          </div>
          <p className="text-3xl font-black text-red-900">{stats.zerados}</p>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LISTA DE PRODUTOS (Resumo) */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">📦 Estoque Atual (Top 5)</h3>
          <div className="overflow-x-auto">
             <table className="w-full text-left text-sm">
                <thead>
                   <tr className="text-xs text-slate-400 uppercase border-b border-slate-50">
                      <th className="pb-2">Produto</th>
                      <th className="pb-2 text-right">Qtd</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                   {stats.produtosCriticos.length === 0 ? (
                      <tr><td colSpan="2" className="py-4 text-center text-slate-300">Nenhum dado</td></tr>
                   ) : stats.produtosCriticos.map(p => (
                      <tr key={p.id}>
                         <td className="py-3 font-medium text-slate-700">{p.nome}</td>
                         <td className="py-3 text-right font-bold text-slate-800">{p.estoque}</td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
          <Link to="/produtos" className="block mt-4 text-center text-xs font-bold text-purple-600 hover:underline">
             Ir para Estoque Completo →
          </Link>
        </div>

        {/* ÚLTIMAS MOVIMENTAÇÕES */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">⇄ Últimas Movimentações</h3>
          <div className="space-y-3">
            {stats.ultimasMovimentacoes.length === 0 ? (
              <p className="text-slate-300 text-sm text-center py-4">Sem movimentações recentes.</p>
            ) : (
              stats.ultimasMovimentacoes.map(m => (
                <div key={m.id} className="flex justify-between items-center text-sm p-2 hover:bg-slate-50 rounded-lg transition-colors">
                  <div>
                    <p className="font-bold text-slate-700">{m.produtos?.nome || 'Item excluído'}</p>
                    <p className="text-xs text-slate-400">{new Date(m.created_at).toLocaleDateString()} - {m.motivo}</p>
                  </div>
                  <span className={`font-bold px-2 py-1 rounded text-xs ${m.tipo === 'entrada' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {m.tipo === 'entrada' ? '+' : '-'}{m.quantidade}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
