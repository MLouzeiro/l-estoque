import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useEmpresa } from "../contexts/EmpresaContext";
import { listarClientes, criarCliente, deletarCliente, getCrmKPIs } from "../services/crmClienteService";
import { Search, Plus, Users, UserCheck, Target, Filter, Trash2, Edit3 } from "lucide-react";

export default function CrmClientes() {
  const { empresaAtiva } = useEmpresa();
  const navigate = useNavigate();
  const [clientes, setClientes] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filtros, setFiltros] = useState({ busca: "", status: "todos", segmento: "todos" });
  const [modalAberto, setModalAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState({ razao_social: "", nome_fantasia: "", cnpj_cpf: "", segmento: "outro", telefone: "", email: "", cidade: "", estado: "", observacoes: "", status: "ativo" });

  useEffect(() => {
    if (empresaAtiva?.id) carregar();
  }, [empresaAtiva?.id, filtros]);

  async function carregar() {
    setLoading(true);
    try {
      const [c, k] = await Promise.all([
        listarClientes(empresaAtiva.id, filtros),
        getCrmKPIs(empresaAtiva.id),
      ]);
      setClientes(c);
      setKpis(k);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleSalvar(e) {
    e.preventDefault();
    if (!form.razao_social) return alert("Razao social obrigatoria");
    setSalvando(true);
    try {
      await criarCliente(empresaAtiva.id, form);
      setModalAberto(false);
      setForm({ razao_social: "", nome_fantasia: "", cnpj_cpf: "", segmento: "outro", telefone: "", email: "", cidade: "", estado: "", observacoes: "", status: "ativo" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function handleDeletar(id) {
    if (!confirm("Excluir cliente e todos os dados associados?")) return;
    try {
      await deletarCliente(id);
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  const inputClass = "w-full p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-blue-500 outline-none transition-colors dark:text-white";

  if (loading && clientes.length === 0) {
    return <div className="text-center py-20 text-slate-400 font-bold">Carregando...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-black text-slate-800 dark:text-white">Clientes</h1>
        <button onClick={() => setModalAberto(true)}
          className="bg-blue-600 text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2">
          <Plus size={18} /> Novo Cliente
        </button>
      </div>

      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2 text-blue-600 mb-1"><Users size={18} /><span className="text-xs font-bold uppercase">Total</span></div>
            <span className="text-2xl font-black text-slate-800 dark:text-white">{kpis.totalClientes}</span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-600 mb-1"><UserCheck size={18} /><span className="text-xs font-bold uppercase">Ativos</span></div>
            <span className="text-2xl font-black text-slate-800 dark:text-white">{kpis.clientesAtivos}</span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2 text-purple-600 mb-1"><Target size={18} /><span className="text-xs font-bold uppercase">Prospects</span></div>
            <span className="text-2xl font-black text-slate-800 dark:text-white">{kpis.prospects}</span>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-2 text-amber-600 mb-1"><Filter size={18} /><span className="text-xs font-bold uppercase">Conversao</span></div>
            <span className="text-2xl font-black text-slate-800 dark:text-white">{kpis.conversao}</span>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-4 mb-6">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={filtros.busca} onChange={(e) => setFiltros({ ...filtros, busca: e.target.value })}
              placeholder="Buscar por nome, fantasia ou CNPJ..." className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none dark:text-white" />
          </div>
          <select value={filtros.status} onChange={(e) => setFiltros({ ...filtros, status: e.target.value })}
            className="p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none dark:text-white">
            <option value="todos">Todos status</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
            <option value="prospect">Prospect</option>
          </select>
          <select value={filtros.segmento} onChange={(e) => setFiltros({ ...filtros, segmento: e.target.value })}
            className="p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none dark:text-white">
            <option value="todos">Todos segmentos</option>
            <option value="laboratorio_clinico">Laboratorio Clinico</option>
            <option value="hospital">Hospital</option>
            <option value="clinica">Clinica</option>
            <option value="outro">Outro</option>
          </select>
          <button onClick={carregar}
            className="px-5 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors">Filtrar</button>
        </div>
      </div>

      <div className="space-y-2">
        {clientes.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <Users size={48} className="mx-auto mb-4 opacity-30" />
            <p className="font-bold">Nenhum cliente encontrado</p>
            <p className="text-sm">Crie seu primeiro cliente para comecar</p>
          </div>
        ) : clientes.map((c) => (
          <div key={c.id}
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-5 hover:shadow-md transition-all cursor-pointer"
            onClick={() => navigate(`/crm/clientes/${c.id}`)}>
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <h3 className="font-bold text-slate-800 dark:text-white">{c.razao_social}</h3>
                {c.nome_fantasia && <p className="text-sm text-slate-400">{c.nome_fantasia}</p>}
                <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                  {c.cnpj_cpf && <span>CNPJ/CPF: {c.cnpj_cpf}</span>}
                  {c.telefone && <span>{c.telefone}</span>}
                  {c.email && <span>{c.email}</span>}
                  {c.cidade && <span>{c.cidade}{c.estado ? `/${c.estado}` : ""}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  c.status === "ativo" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                  c.status === "prospect" ? "bg-blue-100 text-blue-700 border-blue-200" :
                  "bg-slate-100 text-slate-500 border-slate-200"
                }`}>{c.status}</span>
                <button onClick={(e) => { e.stopPropagation(); handleDeletar(c.id); }}
                  className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-colors">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalAberto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalAberto(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6">Novo Cliente</h2>
            <form onSubmit={handleSalvar} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Razao Social *</label>
                <input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} className={inputClass} />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nome Fantasia</label>
                  <input value={form.nome_fantasia} onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">CNPJ/CPF</label>
                  <input value={form.cnpj_cpf} onChange={(e) => setForm({ ...form, cnpj_cpf: e.target.value })} className={inputClass} />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Segmento</label>
                  <select value={form.segmento} onChange={(e) => setForm({ ...form, segmento: e.target.value })} className={inputClass}>
                    <option value="laboratorio_clinico">Laboratorio Clinico</option>
                    <option value="hospital">Hospital</option>
                    <option value="clinica">Clinica</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                    <option value="prospect">Prospect</option>
                  </select>
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Telefone</label>
                  <input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Email</label>
                  <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cidade</label>
                  <input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Estado</label>
                  <input value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} className={inputClass} />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Observacoes</label>
                <textarea value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} rows={3} className={inputClass} />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setModalAberto(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
                <button type="submit" disabled={salvando}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all disabled:opacity-50">
                  {salvando ? "Salvando..." : "Salvar Cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
