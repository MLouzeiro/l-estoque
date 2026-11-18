import React, { useState, useEffect } from "react";
import { useEmpresa } from "../contexts/EmpresaContext";
import { listarTarefas, criarTarefa, atualizarTarefa, deletarTarefa } from "../services/crmTarefaService";
import { listarClientes } from "../services/crmClienteService";
import { diaFortaleza } from "../utils/data";
import { Plus, CheckCircle2, Clock, AlertTriangle, X, Filter, Calendar } from "lucide-react";

export default function CrmTarefas() {
  const { empresaAtiva } = useEmpresa();
  const [tarefas, setTarefas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ status: "pendente", prioridade: "todas" });
  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState({ cliente_id: "", titulo: "", descricao: "", tipo: "follow_up", prioridade: "media", status: "pendente", data_vencimento: "", responsavel: "" });

  useEffect(() => {
    if (empresaAtiva?.id) carregar();
  }, [empresaAtiva?.id, filtros]);

  async function carregar() {
    setLoading(true);
    try {
      const [t, c] = await Promise.all([
        listarTarefas(empresaAtiva.id, filtros),
        listarClientes(empresaAtiva.id),
      ]);
      setTarefas(t);
      setClientes(c);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleCriar(e) {
    e.preventDefault();
    if (!form.titulo) return alert("Titulo obrigatorio");
    try {
      const dados = { ...form };
      if (!dados.cliente_id) delete dados.cliente_id;
      await criarTarefa(empresaAtiva.id, dados);
      setModalAberto(false);
      setForm({ cliente_id: "", titulo: "", descricao: "", tipo: "follow_up", prioridade: "media", status: "pendente", data_vencimento: "", responsavel: "" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  async function handleConcluir(id) {
    try {
      await atualizarTarefa(id, { status: "concluida" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  const inputClass = "w-full p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-blue-500 outline-none transition-colors dark:text-white";
  const hoje = diaFortaleza();

  if (loading && tarefas.length === 0) return <div className="text-center py-20 text-slate-400 font-bold">Carregando...</div>;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-black text-slate-800 dark:text-white">Tarefas</h1>
        <button onClick={() => setModalAberto(true)}
          className="bg-blue-600 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2">
          <Plus size={18} /> Nova Tarefa
        </button>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-4 mb-6">
        <div className="flex flex-wrap gap-3">
          <select value={filtros.status} onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}
            className="p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none dark:text-white">
            <option value="pendente">Pendentes</option>
            <option value="todas">Todas</option>
            <option value="em_andamento">Em Andamento</option>
            <option value="concluida">Concluidas</option>
            <option value="cancelada">Canceladas</option>
          </select>
          <select value={filtros.prioridade} onChange={(e) => setFiltros({ ...filtros, prioridade: e.target.value })}
            className="p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none dark:text-white">
            <option value="todas">Todas prioridades</option>
            <option value="baixa">Baixa</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {tarefas.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <CheckCircle2 size={48} className="mx-auto mb-4 opacity-30" />
            <p className="font-bold">Nenhuma tarefa encontrada</p>
          </div>
        ) : tarefas.map((t) => {
          const vencendo = t.data_vencimento && t.data_vencimento <= hoje && t.status !== "concluida";
          const cliente = t.crm_clientes;
          return (
            <div key={t.id} className={`bg-white dark:bg-slate-800 rounded-2xl border shadow-sm p-4 transition-all ${
              vencendo ? "border-red-200 dark:border-red-800" : "border-slate-100 dark:border-slate-700"
            }`}>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <button onClick={() => handleConcluir(t.id)}
                    className={`mt-1 p-1 rounded-full transition-colors ${t.status === "concluida" ? "text-emerald-500" : "text-slate-300 hover:text-emerald-500"}`}>
                    <CheckCircle2 size={20} />
                  </button>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className={`font-bold text-slate-800 dark:text-white ${t.status === "concluida" ? "line-through opacity-50" : ""}`}>
                        {t.titulo}
                      </p>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                        t.prioridade === "urgente" ? "bg-red-100 text-red-700" :
                        t.prioridade === "alta" ? "bg-orange-100 text-orange-700" :
                        t.prioridade === "media" ? "bg-blue-100 text-blue-700" :
                        "bg-slate-100 text-slate-600"
                      }`}>{t.prioridade}</span>
                    </div>
                    {t.descricao && <p className="text-sm text-slate-500 mt-1">{t.descricao}</p>}
                    <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-400">
                      {cliente && <span>{cliente.razao_social}</span>}
                      {t.responsavel && <span>Resp: {t.responsavel}</span>}
                      {t.tipo && <span className="capitalize">{t.tipo.replace("_", " ")}</span>}
                      {t.data_vencimento && (
                        <span className={`flex items-center gap-1 ${vencendo ? "text-red-500 font-bold" : ""}`}>
                          <Calendar size={12} /> {new Date(t.data_vencimento+"T00:00:00").toLocaleDateString("pt-BR")}
                          {vencendo && <AlertTriangle size={12} />}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-2 py-1 rounded ${
                    t.status === "concluida" ? "bg-emerald-100 text-emerald-700" :
                    t.status === "em_andamento" ? "bg-blue-100 text-blue-700" :
                    t.status === "cancelada" ? "bg-red-100 text-red-700" :
                    "bg-yellow-100 text-yellow-700"
                  }`}>{t.status.replace("_", " ")}</span>
                  <button onClick={() => deletarTarefa(t.id).then(carregar)}
                    className="p-1 text-red-400 hover:text-red-600 transition-colors">
                    <X size={16} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalAberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalAberto(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6">Nova Tarefa</h2>
            <form onSubmit={handleCriar} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Titulo *</label>
                <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={inputClass} required />
              </div>
              <textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                placeholder="Descricao" rows={2} className={inputClass} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Tipo</label>
                  <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} className={inputClass}>
                    <option value="follow_up">Follow-up</option>
                    <option value="ligacao">Ligacao</option>
                    <option value="visita">Visita</option>
                    <option value="email">Email</option>
                    <option value="proposta">Proposta</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Prioridade</label>
                  <select value={form.prioridade} onChange={(e) => setForm({ ...form, prioridade: e.target.value })} className={inputClass}>
                    <option value="baixa">Baixa</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cliente (opcional)</label>
                  <select value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value })} className={inputClass}>
                    <option value="">Nenhum</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.razao_social}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Data Vencimento</label>
                  <input type="date" value={form.data_vencimento} onChange={(e) => setForm({ ...form, data_vencimento: e.target.value })} className={inputClass} />
                </div>
              </div>
              <input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })}
                placeholder="Responsavel" className={inputClass} />
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setModalAberto(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
                <button type="submit"
                  className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all">Criar Tarefa</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
