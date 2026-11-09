import React, { useState, useEffect } from "react";
import { useEmpresa } from "../contexts/EmpresaContext";
import { listarOportunidades, atualizarOportunidade, criarOportunidade, deletarOportunidade, ETAPAS } from "../services/crmOportunidadeService";
import { listarClientes } from "../services/crmClienteService";
import { Plus, X, TrendingUp, DollarSign, Target, ChevronRight } from "lucide-react";

export default function CrmOportunidades() {
  const { empresaAtiva } = useEmpresa();
  const [oportunidades, setOportunidades] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState({ cliente_id: "", titulo: "", descricao: "", valor: 0, etapa: "prospeccao", probabilidade: 10, responsavel: "" });

  useEffect(() => {
    if (empresaAtiva?.id) carregar();
  }, [empresaAtiva?.id]);

  async function carregar() {
    setLoading(true);
    try {
      const [ops, cls] = await Promise.all([
        listarOportunidades(empresaAtiva.id),
        listarClientes(empresaAtiva.id),
      ]);
      setOportunidades(ops);
      setClientes(cls);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleArrastar(oportunidadeId, novaEtapa) {
    try {
      await atualizarOportunidade(oportunidadeId, { etapa: novaEtapa });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  function getClientName(clienteId) {
    const c = clientes.find((cl) => cl.id === clienteId);
    return c ? c.razao_social : "Cliente removido";
  }

  async function handleCriar(e) {
    e.preventDefault();
    if (!form.cliente_id || !form.titulo) return alert("Selecione cliente e preencha o titulo");
    try {
      await criarOportunidade(empresaAtiva.id, form);
      setModalAberto(false);
      setForm({ cliente_id: "", titulo: "", descricao: "", valor: 0, etapa: "prospeccao", probabilidade: 10, responsavel: "" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  const inputClass = "w-full p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-blue-500 outline-none transition-colors dark:text-white";

  const agrupado = {};
  ETAPAS.forEach((e) => { agrupado[e.key] = []; });
  oportunidades.forEach((op) => {
    if (agrupado[op.etapa]) agrupado[op.etapa].push(op);
  });

  if (loading) return <div className="text-center py-20 text-slate-400 font-bold">Carregando...</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-black text-slate-800 dark:text-white">Pipeline de Vendas</h1>
        <button onClick={() => setModalAberto(true)}
          className="bg-blue-600 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2">
          <Plus size={18} /> Nova Oportunidade
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto">
        {ETAPAS.map((etapa) => {
          const cards = agrupado[etapa.key] || [];
          const totalValor = cards.reduce((acc, op) => acc + Number(op.valor || 0), 0);
          return (
            <div key={etapa.key} className="min-w-[250px]">
              <div className={`p-3 rounded-t-2xl font-bold text-sm border ${etapa.color}`}>
                <div className="flex justify-between items-center">
                  <span>{etapa.label}</span>
                  <span className="text-xs opacity-70">{cards.length}</span>
                </div>
                {totalValor > 0 && <p className="text-xs mt-1 opacity-70">R$ {totalValor.toFixed(2)}</p>}
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-b-2xl min-h-[300px] space-y-2 border border-t-0 border-slate-200 dark:border-slate-700">
                {cards.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">Nenhum card</p>
                ) : cards.map((op) => (
                  <div key={op.id} className="bg-white dark:bg-slate-700 p-3 rounded-xl shadow-sm border border-slate-100 dark:border-slate-600">
                    <p className="font-bold text-sm text-slate-800 dark:text-white">{op.titulo}</p>
                    <p className="text-xs text-slate-400 mt-1">{getClientName(op.cliente_id)}</p>
                    <p className="text-xs font-bold text-blue-600 mt-1">R$ {Number(op.valor).toFixed(2)}</p>
                    {op.responsavel && <p className="text-xs text-slate-400 mt-1">Resp: {op.responsavel}</p>}
                    <div className="flex gap-1 mt-2">
                      {etapa.key !== "fechado_perdido" && etapa.key !== "fechado_ganho" && (
                        <>
                          <button onClick={() => {
                            const idx = ETAPAS.findIndex((e) => e.key === etapa.key);
                            if (idx > 0) handleArrastar(op.id, ETAPAS[idx - 1].key);
                          }} className="text-xs text-slate-400 hover:text-blue-600 p-1">&larr;</button>
                          <button onClick={() => {
                            const idx = ETAPAS.findIndex((e) => e.key === etapa.key);
                            if (idx < ETAPAS.length - 1) handleArrastar(op.id, ETAPAS[idx + 1].key);
                          }} className="text-xs text-slate-400 hover:text-blue-600 p-1">&rarr;</button>
                        </>
                      )}
                      <button onClick={() => deletarOportunidade(op.id).then(carregar)}
                        className="text-xs text-red-400 hover:text-red-600 ml-auto p-1">
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {modalAberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalAberto(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6">Nova Oportunidade</h2>
            <form onSubmit={handleCriar} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cliente *</label>
                <select value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value })} className={inputClass} required>
                  <option value="">Selecione um cliente</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.razao_social}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Titulo *</label>
                <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={inputClass} required />
              </div>
              <textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                placeholder="Descricao" rows={3} className={inputClass} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Valor</label>
                  <input type="number" value={form.valor} onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })} className={inputClass} step="0.01" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Probabilidade (%)</label>
                  <input type="number" value={form.probabilidade} onChange={(e) => setForm({ ...form, probabilidade: Number(e.target.value) })} className={inputClass} min="0" max="100" />
                </div>
              </div>
              <select value={form.etapa} onChange={(e) => setForm({ ...form, etapa: e.target.value })} className={inputClass}>
                <option value="prospeccao">Prospeccao</option>
                <option value="proposta">Proposta</option>
                <option value="negociacao">Negociacao</option>
                <option value="fechado_ganho">Fechado Ganho</option>
                <option value="fechado_perdido">Fechado Perdido</option>
              </select>
              <input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })}
                placeholder="Responsavel" className={inputClass} />
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setModalAberto(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
                <button type="submit"
                  className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all">Criar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
