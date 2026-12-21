import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import Header from "../components/Header";
import { getOrganizacaoID } from "../utils/authHelper";
import { permissoesParaMapa } from "../utils/permissoes";
import { useNavigate } from "react-router-dom";

import {
  Package,
  Search,
  Plus,
  Edit3,
  Trash2,
  Layers,
  ArrowRightLeft,
  Image as ImageIcon,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Save,
  X,
  XSquare,
  DollarSign,
  Clock,
  LayoutGrid,
  List,
  Lock,
  Globe,
  Activity,
  ShieldAlert,
  Users,
  Eye,
  Upload,
  Ban,
  BarChart3,
  FileDown,
  Import,
  Barcode
} from "lucide-react";

// Componentes de melhoria
import DashboardEstoque from "../components/DashboardEstoque";
import RelatoriosEstoque from "./RelatoriosEstoque";
import ImportacaoProdutos from "../components/ImportacaoProdutos";
import Etiquetas from "../components/Etiquetas";
import { verificarAlertas, calcularEstatisticas } from "../sistemas/estoque-pdv/regras";

// --- CONFIGURAÇÃO DO DESENVOLVEDOR ---
const DEVELOPER_NAME = "Marcio Louzeiro";

// --- HELPERS ---
function isAdminFromPerfil(perfil) {
  const role = String(perfil?.role || perfil?.perfil || perfil?.tipo || perfil?.nivel || "").toLowerCase();
  return Boolean(perfil?.is_admin) || ["admin", "administrator", "owner", "superadmin", "dono"].includes(role);
}

async function upsertEstoqueUnidade({ empresaId, produtoId, unidadeId, delta }) {
  const { data: row } = await supabase
    .from("estoque_unidade")
    .select("id, quantidade")
    .eq("organizacao_id", empresaId)
    .eq("produto_id", produtoId)
    .eq("unidade_id", unidadeId)
    .maybeSingle();

  const atual = Number(row?.quantidade || 0);
  const novo = atual + Number(delta || 0);

  if (novo < 0) throw new Error("Saldo insuficiente nesta unidade.");

  const { error } = await supabase.from("estoque_unidade").upsert(
    {
      organizacao_id: empresaId,
      produto_id: produtoId,
      unidade_id: unidadeId,
      quantidade: novo,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organizacao_id,produto_id,unidade_id" }
  );

  if (error) throw error;
  return novo;
}

async function recalcularTotalProduto({ empresaId, produtoId }) {
  const { data, error } = await supabase
    .from("estoque_unidade")
    .select("quantidade")
    .eq("organizacao_id", empresaId)
    .eq("produto_id", produtoId);

  if (error) throw error;
  const total = (data || []).reduce((sum, r) => sum + Number(r.quantidade || 0), 0);

  const { error: err2 } = await supabase
    .from("produtos")
    .update({ estoque: total })
    .eq("id", produtoId)
    .eq("organizacao_id", empresaId);

  if (err2) throw err2;
  return total;
}

// --- COMPONENTES AUXILIARES ---
function KPICard({ title, value, sub, icon: Icon, color, onClick, active, alert }) {
  const colors = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    red: "bg-red-50 text-red-600 border-red-100",
    orange: "bg-orange-50 text-orange-600 border-orange-100",
    emerald: "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 border-emerald-100",
    slate: "bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700",
    purple: "bg-purple-50 text-purple-600 border-purple-100",
  };

  return (
    <div
      onClick={onClick}
      className={`relative p-5 rounded-2xl border transition-all cursor-pointer active:scale-95 ${
        colors[color]
      } ${active ? "ring-2 ring-offset-1 ring-blue-400 shadow-md" : "border-opacity-50"} ${
        alert ? "animate-pulse ring-1 ring-red-300" : ""
      }`}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-bold uppercase tracking-wider opacity-70">{title}</span>
        <Icon size={20} className="opacity-80" />
      </div>
      <div className="text-2xl md:text-3xl font-black tracking-tight mb-1">{value}</div>
      {sub && <div className="text-[10px] font-bold opacity-60 uppercase">{sub}</div>}
    </div>
  );
}

function StockHealthChart({ stats }) {
  const total = stats.totalItens || 1;
  const pCritico = (stats.criticos / total) * 100;
  const pZerado = (stats.zerados / total) * 100;
  const pVencendo = (stats.vencendo / total) * 100;
  const pNormal = Math.max(0, 100 - pCritico - pZerado - pVencendo);

  return (
    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between h-full">
      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 mb-4">
        <Activity size={16} /> Saúde do Estoque
      </h3>
      <div className="flex h-6 w-full rounded-lg overflow-hidden mb-4 bg-slate-100 dark:bg-slate-700">
        <div style={{ width: `${pNormal}%` }} className="bg-emerald-400 h-full" title="Normal"></div>
        <div style={{ width: `${pCritico}%` }} className="bg-orange-400 h-full" title="Crítico"></div>
        <div style={{ width: `${pVencendo}%` }} className="bg-purple-400 h-full" title="Vencendo"></div>
        <div style={{ width: `${pZerado}%` }} className="bg-red-400 h-full" title="Zerado"></div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div> Normal
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-orange-400"></div> Crítico
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-purple-400"></div> Vencendo
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-red-400"></div> Zerado
        </div>
      </div>
    </div>
  );
}

// --- MODAL CRIAR E GERENCIAR CATEGORIA/MARCA ---
function ModalCriarItem({ tipo, onClose, onSaved, empresaId }) {
  const [nome, setNome] = useState("");
  const [visibilidade, setVisibilidade] = useState("privado");
  const [loading, setLoading] = useState(false);
  const [itensExistentes, setItensExistentes] = useState([]);

  useEffect(() => {
    carregarItens();
  }, [tipo]);

  async function carregarItens() {
    const { data } = await supabase.from(tipo).select("*").order("nome");
    setItensExistentes(data || []);
  }

  const handleSave = async () => {
    if (!nome.trim()) return alert("Digite um nome!");
    setLoading(true);
    try {
      const orgIdParaSalvar = visibilidade === "privado" ? empresaId : null;
      const { error } = await supabase.from(tipo).insert({
        nome: nome,
        organizacao_id: orgIdParaSalvar,
      });

      if (error) throw error;
      setNome("");
      await carregarItens();
      if (onSaved) onSaved();
    } catch (error) {
      console.error(error);
      alert("Erro ao salvar: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, isGeral) => {
    if (isGeral) return alert("Este item é GERAL e não pode ser apagado.");
    if (!confirm("Tem certeza?")) return;
    try {
      const { error } = await supabase.from(tipo).delete().eq("id", id);
      if (error) throw error;
      await carregarItens();
      if (onSaved) onSaved();
    } catch (error) {
      alert("Não foi possível apagar.");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white shrink-0">
          <h3 className="font-bold capitalize">Gerenciar {tipo === "categorias" ? "Categorias" : "Marcas"}</h3>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <div className="p-6 overflow-y-auto">
          <div className="space-y-4 mb-6 border-b border-slate-100 dark:border-slate-700 pb-6">
            <input
              autoFocus
              type="text"
              className="w-full p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg font-bold"
              placeholder="Novo nome..."
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setVisibilidade("privado")}
                className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all ${
                  visibilidade === "privado" ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-500 text-indigo-700" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                }`}
              >
                <span className="text-xs font-bold">Privado</span>
              </button>
              <button
                onClick={() => setVisibilidade("geral")}
                className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all ${
                  visibilidade === "geral" ? "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500 text-emerald-700" : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                }`}
              >
                <span className="text-xs font-bold">Geral</span>
              </button>
            </div>
            <button
              onClick={handleSave}
              disabled={loading}
              className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-black"
            >
              {loading ? "Salvando..." : "Salvar"}
            </button>
          </div>
          <div className="space-y-2">
            {itensExistentes.map((item) => {
              const isGeral = !item.organizacao_id;
              return (
                <div key={item.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-2">
                    {isGeral ? <Globe size={14} className="text-emerald-500" /> : <Lock size={14} className="text-indigo-500" />}
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{item.nome}</span>
                  </div>
                  {!isGeral && (
                    <button onClick={() => handleDelete(item.id, isGeral)} className="text-slate-300 hover:text-red-500">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- MODAL GERENCIAR EQUIPE ---
function ModalMinhaEquipe({ empresaId, onClose, currentUser }) {
  const [membros, setMembros] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (empresaId) carregarDados();
  }, [empresaId]);

  async function carregarDados() {
    setLoading(true);
    try {
      const { data: units } = await supabase.from("unidades").select("id, nome").eq("organizacao_id", empresaId).eq("ativo", true).order("nome");
      setUnidades(units || []);
      const { data: profiles } = await supabase
        .from("perfis")
        .select("*")
        .eq("organizacao_id", empresaId)
        .neq("id", currentUser.id)
        .order("nome", { ascending: true });
      setMembros((profiles || []).map((p) => ({
        ...p,
        permissoes: permissoesParaMapa(p.permissoes),
      })));
    } catch (error) {
      console.error("Erro ao carregar equipe:", error);
    } finally {
      setLoading(false);
    }
  }

  async function atualizarPermissao(id, tipoPermissao) {
      const membro = membros.find(m => m.id === id);
      if(!membro) return;

      const novasPermissoes = permissoesParaMapa(membro.permissoes);
      if (novasPermissoes[tipoPermissao]) {
          delete novasPermissoes[tipoPermissao];
      } else {
          novasPermissoes[tipoPermissao] = true;
      }

      setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, permissoes: novasPermissoes } : m)));
      
      const { data: atualizadas, error } = await supabase
        .from("perfis")
        .update({ permissoes: novasPermissoes })
        .eq("id", id)
        .select("id");
      if (error || !atualizadas?.length) {
          alert(error ? "Erro: " + error.message : "Sem permissão para alterar este usuário.");
          carregarDados();
      }
  }

  async function atualizarAdmin(id, isAdmin) {
    const anterior = membros.find((m) => m.id === id)?.is_admin;
    setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, is_admin: isAdmin } : m)));
    const { data, error } = await supabase
      .from("perfis")
      .update({ is_admin: isAdmin })
      .eq("id", id)
      .select("id");
    if (error || !data?.length) {
      setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, is_admin: anterior } : m)));
      alert(error?.message || "Sem permissão para alterar este usuário.");
    }
  }

  async function atualizarUnidade(id, unidadeId) {
    const anterior = membros.find((m) => m.id === id)?.unidade_id ?? null;
    setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, unidade_id: unidadeId } : m)));
    const { data, error } = await supabase
      .from("perfis")
      .update({ unidade_id: unidadeId })
      .eq("id", id)
      .select("id");
    if (error || !data?.length) {
      setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, unidade_id: anterior } : m)));
      alert(error?.message || "Sem permissão para alterar a unidade deste usuário.");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2">
            <Users size={20} /> Minha Equipe
          </h3>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <div className="p-6 overflow-y-auto bg-slate-50 dark:bg-slate-800/50 flex-1">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 uppercase font-bold text-xs">
                <tr>
                  <th className="p-4">Usuário</th>
                  <th className="p-4 text-center w-24">Admin</th>
                  <th className="p-4 text-center w-24">Ver Preços</th>
                  <th className="p-4 text-center w-24 text-red-500">Excluir</th>
                  <th className="p-4 w-56">Unidade Fixa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {membros.map((m) => (
                  <tr key={m.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-slate-700 dark:text-slate-200">{m.nome || "Sem nome"}</div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">{m.email}</div>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => atualizarAdmin(m.id, !m.is_admin)}
                        className={`p-2 rounded-lg border transition-all ${
                          m.is_admin ? "bg-purple-100 dark:bg-purple-900/30 border-purple-200 text-purple-700" : "bg-slate-50 dark:bg-slate-800/50 text-slate-300"
                        }`}
                        title="Acesso total"
                      >
                        {m.is_admin ? <ShieldAlert size={20} /> : <Lock size={20} />}
                      </button>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => atualizarPermissao(m.id, "ver_precos")}
                        className={`p-2 rounded-lg border transition-all ${
                          m.permissoes?.ver_precos ? "bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-slate-50 dark:bg-slate-800/50 text-slate-300"
                        }`}
                        title="Pode ver custos e preços"
                      >
                        {m.permissoes?.ver_precos ? <DollarSign size={20} /> : <Lock size={20} />}
                      </button>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => atualizarPermissao(m.id, "excluir")}
                        className={`p-2 rounded-lg border transition-all ${
                          m.permissoes?.excluir ? "bg-red-100 dark:bg-red-900/30 border-red-200 text-red-600" : "bg-slate-50 dark:bg-slate-800/50 text-slate-300"
                        }`}
                        title="Pode deletar produtos"
                      >
                        {m.permissoes?.excluir ? <Trash2 size={20} /> : <Ban size={20} />}
                      </button>
                    </td>
                    <td className="p-4">
                      <select
                        className="w-full p-2.5 border rounded-lg text-xs font-bold outline-none"
                        value={m.unidade_id || ""}
                        onChange={(e) => atualizarUnidade(m.id, e.target.value || null)}
                        disabled={m.is_admin}
                      >
                        <option value="">-- Acesso Global --</option>
                        {unidades.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- MODAL GERENCIAR UNIDADES ---
function ModalGerenciarUnidades({ empresaId, onClose, onSaved }) {
  const [unidades, setUnidades] = useState([]);
  const [nome, setNome] = useState("");
  const [sigla, setSigla] = useState("");
  const [descricao, setDescricao] = useState("");
  const [loading, setLoading] = useState(false);
  const [modoEdicao, setModoEdicao] = useState(null);

  useEffect(() => {
    if (empresaId) carregarUnidades();
  }, [empresaId]);

  async function carregarUnidades() {
    const { data } = await supabase.from("unidades").select("*").eq("organizacao_id", empresaId).order("nome");
    setUnidades(data || []);
  }

  async function salvar() {
    if (!nome.trim()) return alert("Digite o nome da unidade!");
    setLoading(true);

    const siglaFinal = sigla.trim() ? sigla.toUpperCase().slice(0, 3) : nome.toUpperCase().slice(0, 3);

    const payload = {
      organizacao_id: empresaId,
      nome: nome,
      sigla: siglaFinal,
      descricao: descricao || null,
      ativo: true
    };

    let error;
    if (modoEdicao) {
       const { error: err } = await supabase.from("unidades").update({ nome, sigla: siglaFinal, descricao }).eq("id", modoEdicao);
       error = err;
    } else {
       const { error: err } = await supabase.from("unidades").insert(payload);
       error = err;
    }

    setLoading(false);
    if (error) {
       if (error.message.includes("column") && error.message.includes("sigla")) {
          delete payload.sigla;
          const { error: err2 } = modoEdicao 
              ? await supabase.from("unidades").update({ nome, descricao }).eq("id", modoEdicao)
              : await supabase.from("unidades").insert(payload);
          
          if (err2) return alert("Erro ao salvar: " + err2.message);
          alert("Salvo! (Dica: Crie a coluna 'sigla' no banco para ter abreviações personalizadas).");
       } else {
          return alert("Erro: " + error.message);
       }
    }

    limpar();
    await carregarUnidades();
    if (onSaved) onSaved();
  }

  function limpar() {
    setNome("");
    setSigla("");
    setDescricao("");
    setModoEdicao(null);
  }

  function editar(u) {
    setModoEdicao(u.id);
    setNome(u.nome);
    setSigla(u.sigla || u.nome.slice(0, 3).toUpperCase());
    setDescricao(u.descricao || "");
  }

  async function toggleAtivo(u) {
    const { error } = await supabase
      .from("unidades")
      .update({ ativo: !u.ativo })
      .eq("id", u.id)
      .eq("organizacao_id", empresaId);
    if (error) return alert("Erro: " + error.message);
    await carregarUnidades();
    if (onSaved) onSaved();
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2"><Layers size={18} /> Gerenciar Unidades</h3>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        
        <div className="p-6 overflow-y-auto">
          <div className="space-y-3 mb-6 border-b pb-6 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl">
             <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">{modoEdicao ? "Editando Unidade" : "Nova Unidade"}</span>
             <div className="flex gap-2">
                <input placeholder="Nome (Ex: Matriz)" className="flex-1 p-2.5 border rounded-lg font-bold text-sm outline-none focus:border-emerald-500" value={nome} onChange={(e) => setNome(e.target.value)} />
                <input placeholder="Sigla (Ex: MTZ)" maxLength={3} className="w-24 p-2.5 border rounded-lg font-bold text-sm outline-none focus:border-emerald-500 uppercase text-center" value={sigla} onChange={(e) => setSigla(e.target.value)} />
             </div>
             <input placeholder="Descrição opcional" className="w-full p-2.5 border rounded-lg text-sm outline-none focus:border-emerald-500" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
             
             <div className="flex gap-2">
               {modoEdicao && <button onClick={limpar} className="px-4 py-2 bg-slate-200 text-slate-600 dark:text-slate-300 font-bold rounded-lg text-sm">Cancelar</button>}
               <button onClick={salvar} disabled={loading} className="flex-1 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-50 dark:bg-emerald-900/30 text-sm shadow-emerald-200 shadow-md">
                 {loading ? "Salvando..." : (modoEdicao ? "Atualizar" : "Adicionar")}
               </button>
             </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase mb-3">Unidades Cadastradas</h4>
            {unidades.map((u) => (
              <div key={u.id} className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 hover:border-blue-200 transition-colors group">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs font-black text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 uppercase">
                      {u.sigla || u.nome.slice(0,2)}
                   </div>
                   <div>
                      <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">{u.nome}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase">{u.descricao || "Sem descrição"}</div>
                   </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => editar(u)} className="p-2 text-slate-400 dark:text-slate-500 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"><Edit3 size={16} /></button>
                  <button onClick={() => toggleAtivo(u)} className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${u.ativo ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 border-emerald-100" : "bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700"}`}>
                    {u.ativo ? "Ativo" : "Inativo"}
                  </button>
                </div>
              </div>
            ))}
            {unidades.length === 0 && <p className="text-center text-xs text-slate-400 dark:text-slate-500 py-4">Nenhuma unidade cadastrada.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// --- MODAL DE LOTES ---
function ModalLotes({ produto, fechar, aoAtualizar, empresaId, unidades, unidadePadraoId, isAdmin }) {
  const [lotes, setLotes] = useState([]);
  const [novoLote, setNovoLote] = useState({ numero: "", qtd: "", validade: "" });
  const [unidadeId, setUnidadeId] = useState(unidadePadraoId);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (empresaId) loadLotes();
  }, [empresaId, produto?.id]);
  useEffect(() => {
    if (!unidadeId && unidadePadraoId) setUnidadeId(unidadePadraoId);
  }, [unidadePadraoId]);

  async function loadLotes() {
    const { data } = await supabase.from("lotes").select("*").eq("produto_id", produto.id).eq("organizacao_id", empresaId).order("validade");
    setLotes(data || []);
  }

  async function adicionarLote(e) {
    e.preventDefault();
    if (!novoLote.numero || !novoLote.qtd || !novoLote.validade) return alert("Preencha todos os campos!");
    setLoading(true);
    try {
      const qtd = parseInt(novoLote.qtd);
      const { error } = await supabase.from("lotes").insert({
        organizacao_id: empresaId,
        produto_id: produto.id,
        numero_lote: novoLote.numero,
        quantidade: qtd,
        validade: novoLote.validade,
      });
      if (error) throw error;
      await upsertEstoqueUnidade({ empresaId, produtoId: produto.id, unidadeId: unidadePadraoId, delta: qtd }); // Usa unidadePadraoId aqui como fallback ou a lógica que preferir
      await recalcularTotalProduto({ empresaId, produtoId: produto.id });
      setNovoLote({ numero: "", qtd: "", validade: "" });
      await loadLotes();
      aoAtualizar();
    } catch (err) {
      alert("Erro: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function excluirLote(id) {
    if (!confirm("Excluir?")) return;
    await supabase.from("lotes").delete().eq("id", id);
    await recalcularTotalProduto({ empresaId, produtoId: produto.id });
    await loadLotes();
    aoAtualizar();
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 bg-gray-900 text-white flex justify-between items-center">
          <h2 className="text-xl font-bold flex gap-2">
            <Layers size={20} /> Gerenciar Lotes
          </h2>
          <button onClick={fechar}><X size={24} /></button>
        </div>
        <div className="p-6 flex-1 overflow-y-auto bg-gray-50 dark:bg-slate-800/50">
          <form onSubmit={adicionarLote} className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm mb-6 border border-gray-100 dark:border-slate-700 flex gap-3 flex-wrap items-end">
            <div className="flex-1">
              <label className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400 block">Nº Lote</label>
              <input
                required
                value={novoLote.numero}
                onChange={(e) => setNovoLote({ ...novoLote, numero: e.target.value })}
                className="w-full p-2 border rounded-xl"
              />
            </div>
            <div className="w-24">
              <label className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400 block">Qtd</label>
              <input
                required
                type="number"
                value={novoLote.qtd}
                onChange={(e) => setNovoLote({ ...novoLote, qtd: e.target.value })}
                className="w-full p-2 border rounded-xl"
              />
            </div>
            <div className="w-32">
              <label className="text-xs font-bold uppercase text-gray-500 dark:text-slate-400 block">Validade</label>
              <input
                required
                type="date"
                value={novoLote.validade}
                onChange={(e) => setNovoLote({ ...novoLote, validade: e.target.value })}
                className="w-full p-2 border rounded-xl"
              />
            </div>
            <button disabled={loading} className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold">
              +
            </button>
          </form>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-slate-800/50 text-gray-500 dark:text-slate-400 uppercase font-bold text-xs">
                <tr>
                  <th className="p-4">Lote</th>
                  <th className="p-4">Validade</th>
                  <th className="p-4">Qtd</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lotes.map((lote) => (
                  <tr key={lote.id}>
                    <td className="p-4 font-bold">{lote.numero_lote}</td>
                    <td className="p-4">{new Date(lote.validade).toLocaleDateString()}</td>
                    <td className="p-4 font-bold text-emerald-600">{lote.quantidade}</td>
                    <td className="p-4 text-right">
                      <button onClick={() => excluirLote(lote.id)} className="text-red-400">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- MODAL DE MOVIMENTO ---
function ModalMovimento({ produto, fechar, aoSalvar, empresaId, unidades, isAdmin, unidadeUsuarioId }) {
  const [qtd, setQtd] = useState(1);
  const [tipo, setTipo] = useState(isAdmin ? "entrada" : "saida");
  const [motivo, setMotivo] = useState("");
  const [unidadeOrigemId, setUnidadeOrigemId] = useState(isAdmin ? "" : unidadeUsuarioId);
  const [unidadeDestinoId, setUnidadeDestinoId] = useState("");

  useEffect(() => {
    if (!isAdmin && unidadeUsuarioId) setUnidadeOrigemId(unidadeUsuarioId);
    if (isAdmin && !unidadeOrigemId && unidades?.length) setUnidadeOrigemId(unidades[0].id);
  }, [isAdmin, unidadeUsuarioId, unidades]);

  const salvar = async () => {
    try {
      const qtdMov = parseInt(qtd);
      if (!qtdMov || qtdMov <= 0) return alert("Quantidade inválida");
      if (!empresaId) return alert("Empresa não identificada");

      if (!isAdmin) {
        if (!unidadeUsuarioId) return alert("Usuário sem unidade vinculada");
        await upsertEstoqueUnidade({
          empresaId,
          produtoId: produto.id,
          unidadeId: unidadeUsuarioId,
          delta: -qtdMov,
        });
        await supabase.from("historico_estoque").insert({
          organizacao_id: empresaId,
          produto_id: produto.id,
          tipo: "saida",
          quantidade: qtdMov,
          motivo: motivo || "Uso/Saída",
          unidade_origem_id: unidadeUsuarioId,
        });
        await recalcularTotalProduto({ empresaId, produtoId: produto.id });
        aoSalvar();
        return;
      }

      // ADMIN
      if (tipo === "transferencia") {
        if (!unidadeOrigemId) return alert("Selecione a unidade origem");
        if (!unidadeDestinoId) return alert("Selecione a unidade destino");
        if (unidadeOrigemId === unidadeDestinoId) return alert("Origem e destino não podem ser iguais");

        const { data, error } = await supabase.rpc("transferir_estoque", {
          p_organizacao_id: empresaId,
          p_produto_id: produto.id,
          p_unidade_origem_id: unidadeOrigemId,
          p_unidade_destino_id: unidadeDestinoId,
          p_quantidade: qtdMov,
          p_observacao: motivo || null,
        });

        if (error) throw error;
        await recalcularTotalProduto({ empresaId, produtoId: produto.id });
        aoSalvar();
        return;
      }

      // Entrada/Saída Admin
      if (!unidadeOrigemId) return alert("Selecione a unidade");
      const delta = tipo === "entrada" ? qtdMov : -qtdMov;
      await upsertEstoqueUnidade({ empresaId, produtoId: produto.id, unidadeId: unidadeOrigemId, delta });
      await supabase.from("historico_estoque").insert({
        organizacao_id: empresaId,
        produto_id: produto.id,
        tipo: tipo,
        quantidade: qtdMov,
        motivo: motivo || (tipo === "entrada" ? "Compra/Reposição" : "Uso/Saída"),
        unidade_origem_id: tipo === "saida" ? unidadeOrigemId : null,
        unidade_destino_id: tipo === "entrada" ? unidadeOrigemId : null,
      });

      await recalcularTotalProduto({ empresaId, produtoId: produto.id });
      aoSalvar();
    } catch (err) {
      alert("Erro: " + err.message);
    }
  };

  const permitirTransferencia = isAdmin && unidades?.length >= 2;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl w-full max-w-sm shadow-2xl animate-in zoom-in duration-200">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3 text-blue-600">
            <ArrowRightLeft size={32} />
          </div>
          <h3 className="font-bold text-xl text-gray-800 dark:text-slate-200">{isAdmin ? "Movimentar Estoque" : "Dar Baixa"}</h3>
          <p className="text-gray-500 dark:text-slate-400 text-sm mt-1">{produto.nome}</p>
        </div>

        {isAdmin && (
          <div className="flex bg-gray-100 dark:bg-slate-700 p-1.5 rounded-xl mb-4">
            <button
              onClick={() => setTipo("entrada")}
              className={`flex-1 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                tipo === "entrada" ? "bg-white dark:bg-slate-800 shadow-sm text-green-600" : "text-gray-400 dark:text-slate-500 hover:text-gray-600"
              }`}
            >
              <CheckCircle2 size={16} /> Entrada
            </button>
            <button
              onClick={() => setTipo("saida")}
              className={`flex-1 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                tipo === "saida" ? "bg-white dark:bg-slate-800 shadow-sm text-red-600" : "text-gray-400 dark:text-slate-500 hover:text-gray-600"
              }`}
            >
              <XCircle size={16} /> Saída
            </button>
            <button
              disabled={!permitirTransferencia}
              onClick={() => setTipo("transferencia")}
              className={`flex-1 py-2.5 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                tipo === "transferencia" ? "bg-white dark:bg-slate-800 shadow-sm text-blue-600" : "text-gray-400 dark:text-slate-500 hover:text-gray-600"
              } ${!permitirTransferencia ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              <ArrowRightLeft size={16} /> Transf.
            </button>
          </div>
        )}

        <div className="mb-4">
          <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase block mb-2">
            {tipo === "transferencia" ? "Unidade Origem" : "Unidade"}
          </label>
          <select
            value={unidadeOrigemId}
            onChange={(e) => setUnidadeOrigemId(e.target.value)}
            className="w-full p-3 border rounded-xl bg-gray-50 dark:bg-slate-800/50 font-bold text-gray-800 dark:text-slate-200 outline-none focus:border-blue-500"
            disabled={!isAdmin}
          >
            {!isAdmin ? (
              <option value={unidadeUsuarioId}>{unidades.find((u) => u.id === unidadeUsuarioId)?.nome || "Minha Unidade"}</option>
            ) : (
              <>
                <option value="">Selecione...</option>
                {unidades.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        {tipo === "transferencia" && (
          <div className="mb-4">
            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase block mb-2">Unidade Destino</label>
            <select
              value={unidadeDestinoId}
              onChange={(e) => setUnidadeDestinoId(e.target.value)}
              className="w-full p-3 border rounded-xl bg-gray-50 dark:bg-slate-800/50 font-bold text-gray-800 dark:text-slate-200 outline-none focus:border-blue-500"
            >
              <option value="">Selecione...</option>
              {unidades
                .filter((u) => u.id !== unidadeOrigemId)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
            </select>
          </div>
        )}

        <div className="mb-4 text-center">
          <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase block mb-2">Quantidade</label>
          <input
            type="number"
            min="1"
            value={qtd}
            onChange={(e) => setQtd(e.target.value)}
            className="w-32 text-center text-5xl font-black outline-none bg-transparent border-b-2 border-gray-200 dark:border-slate-600 focus:border-blue-500 py-2 text-gray-800 dark:text-slate-200"
            autoFocus
          />
        </div>

        <div className="mb-8">
          <label className="text-xs font-bold text-gray-400 dark:text-slate-500 uppercase block mb-2">Motivo / Obs</label>
          <input
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={tipo === "saida" ? "Ex: Uso Interno, Avaria..." : "Ex: Compra NF 123..."}
            className="w-full p-3.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-gray-50 dark:bg-slate-800/50 outline-none focus:bg-white focus:border-blue-500 transition-colors text-gray-800 dark:text-slate-200 placeholder-gray-400"
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={fechar}
            className="flex-1 py-3.5 bg-gray-100 dark:bg-slate-700 font-bold text-gray-500 dark:text-slate-400 rounded-xl hover:bg-gray-200 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={salvar}
            className={`flex-1 py-3.5 font-bold text-white rounded-xl shadow-lg transition-transform hover:scale-105 active:scale-95 ${
              tipo === "entrada"
                ? "bg-green-600 hover:bg-green-500"
                : tipo === "transferencia"
                ? "bg-blue-600 hover:bg-blue-500"
                : "bg-red-600 hover:bg-red-500"
            }`}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

// --- MODAL NOVO PRODUTO COMPLETO ---
function ModalCriarProduto({
  empresaId,
  unidades,
  categorias = [],
  marcas = [],
  onCriarCategoria,
  onCriarMarca,
  onClose,
  onSaved
}) {
  const [loading, setLoading] = useState(false);
  const [imagemFile, setImagemFile] = useState(null);
  const [imagemPreview, setImagemPreview] = useState(null);

  const [form, setForm] = useState({
    nome: "",
    codigo: "",
    preco: "",
    custo: "",
    estoque_inicial: "",
    unidade: "UN",
    categoria: "",
    marca: "",
    validade: "",
    lote_numero: "",
    lote_validade: "",
    unidade_entrada_id: unidades?.[0]?.id || ""
  });

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagemFile(file);
    setImagemPreview(URL.createObjectURL(file));
  };

  async function uploadImagem(file) {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
    const filePath = `${empresaId}/${fileName}`;

    const { error: uploadError } = await supabase.storage.from("imagens-produtos").upload(filePath, file);
    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("imagens-produtos").getPublicUrl(filePath);
    return data?.publicUrl || null;
  }

  async function salvar(e) {
    e.preventDefault();
    if (!empresaId) return alert("Empresa não identificada.");
    if (!form.nome?.trim()) return alert("Nome obrigatório.");
    if (form.estoque_inicial && form.estoque_inicial > 0 && !form.unidade_entrada_id) return alert("Selecione uma unidade de entrada.");

    setLoading(true);
    try {
      const qtdInicial = parseFloat(form.estoque_inicial) || 0;
      let imagemUrl = null;
      
      // Upload opcional
      if (imagemFile) {
        try {
          imagemUrl = await uploadImagem(imagemFile);
        } catch (uplErr) {
          console.error("Erro upload imagem:", uplErr);
        }
      }

      // Payload MÍNIMO E SEGURO
      const payloadProduto = {
        organizacao_id: empresaId,
        nome: form.nome,
        codigo: form.codigo || null,
        preco: parseFloat(form.preco) || 0,
        custo: parseFloat(form.custo) || 0,
        estoque: qtdInicial,
        categoria: form.categoria || "Geral",
        marca: form.marca || null,
        validade: form.validade || null
      };

      // Só envia imagem se tiver
      if (imagemUrl) {
        payloadProduto.imagemurl = imagemUrl;
      }

      const { data: prod, error } = await supabase.from("produtos").insert(payloadProduto).select().single();
      
      if (error) {
         if (error.message.includes("column") && error.message.includes("does not exist")) {
             // Última tentativa: Salvar SÓ o essencial
             console.warn("Erro de coluna. Tentando salvar payload mínimo...");
             const payloadBasico = {
                organizacao_id: empresaId,
                nome: form.nome,
                estoque: qtdInicial
             };
             const { data: prod2, error: err2 } = await supabase.from("produtos").insert(payloadBasico).select().single();
             if (err2) throw err2;
             
             alert("Produto salvo com restrições! (Algumas colunas como Imagem ou Custo não existem no seu banco).");
             await processarEstoqueInicial(prod2.id, qtdInicial);
             if (onSaved) onSaved();
             return;
         }
         throw error;
      }

      await processarEstoqueInicial(prod.id, qtdInicial);
      alert("Produto criado com sucesso!");
      if (onSaved) onSaved();

    } catch (err) {
      console.error(err);
      alert("Erro ao criar produto: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  // Função auxiliar para não repetir código

  // async function processarEstoqueInicial(produtoId, qtdInicial) {
  //     if (qtdInicial > 0) {
  //       await supabase.from("estoque_unidade").insert({
  //         organizacao_id: empresaId,
  //         produto_id: produtoId,
  //         unidade_id: form.unidade_entrada_id,
  //         quantidade: qtdInicial
  //       });

  //       const motivoHistorico = form.lote_numero?.trim() ? `Lote ${form.lote_numero.trim()} (Estoque Inicial)` : "Estoque Inicial";
  //       await supabase.from("historico_estoque").insert({
  //         organizacao_id: empresaId,
  //         produto_id: produtoId,
  //         tipo: "entrada",
  //         quantidade: qtdInicial,
  //         motivo: motivoHistorico,
  //         unidade_destino_id: form.unidade_entrada_id
  //       });
  //     }

  //     if (form.lote_numero?.trim() && form.lote_validade && qtdInicial > 0) {
  //       await supabase.from("lotes").insert({
  //         organizacao_id: empresaId,
  //         produto_id: produtoId,
  //         numero_lote: form.lote_numero.trim(),
  //         quantidade: parseInt(qtdInicial),
  //         validade: form.lote_validade
  //       });
  //     }
  // }

    // Função auxiliar para não repetir código
    async function processarEstoqueInicial(produtoId, qtdInicial) {
      if (qtdInicial > 0) {
        // 1) GARANTE UMA UNIDADE VÁLIDA
        let unidadeEntradaId = form.unidade_entrada_id;

        if (!unidadeEntradaId) {
          // tenta buscar uma unidade existente da organização
          const { data: unidades, error: errUnidades } = await supabase
            .from("unidades")
            .select("id")
            .eq("organizacao_id", empresaId)
            .limit(1);

          if (errUnidades) throw errUnidades;

          if (unidades && unidades.length > 0) {
            unidadeEntradaId = unidades[0].id;
          } else {
            // cria uma unidade padrão "Matriz" se não existir nenhuma
            const { data: novaUnidade, error: errNova } = await supabase
              .from("unidades")
              .insert({
                nome: "Matriz",
                organizacao_id: empresaId,
              })
              .select()
              .single();

            if (errNova) throw errNova;
            unidadeEntradaId = novaUnidade.id;
          }
        }

        // 2) INSERE NO ESTOQUE_UNIDADE COM unidade_id GARANTIDO
        await supabase.from("estoque_unidade").insert({
          organizacao_id: empresaId,
          produto_id: produtoId,
          unidade_id: unidadeEntradaId,
          quantidade: qtdInicial,
        });

        // 3) HISTÓRICO DE ESTOQUE
        const motivoHistorico = form.lote_numero?.trim()
          ? `Lote ${form.lote_numero.trim()} (Estoque Inicial)`
          : "Estoque Inicial";

        await supabase.from("historico_estoque").insert({
          organizacao_id: empresaId,
          produto_id: produtoId,
          tipo: "entrada",
          quantidade: qtdInicial,
          motivo: motivoHistorico,
          unidade_destino_id: unidadeEntradaId,
        });
      }

      // 4) LOTE (sem alteração de regra)
      if (form.lote_numero?.trim() && form.lote_validade && qtdInicial > 0) {
        await supabase.from("lotes").insert({
          organizacao_id: empresaId,
          produto_id: produtoId,
          numero_lote: form.lote_numero.trim(),
          quantidade: parseInt(qtdInicial),
          validade: form.lote_validade,
        });
      }
    }




  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[80] p-4 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2"><Plus size={20} /> Novo Produto</h3>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={salvar} className="p-6 overflow-y-auto bg-slate-50 dark:bg-slate-800/50 flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 flex justify-center">
            <div className="relative">
              <div className="w-32 h-32 rounded-2xl bg-slate-200 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                {imagemPreview ? <img src={imagemPreview} className="w-full h-full object-cover" /> : <ImageIcon size={40} className="text-slate-400 dark:text-slate-500" />}
              </div>
              <label className="absolute bottom-0 right-0 bg-emerald-600 text-white p-2 rounded-full cursor-pointer shadow-lg hover:bg-emerald-50 dark:bg-emerald-900/30 transition-colors">
                <Upload size={16} />
                <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
              </label>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Nome</label>
            <input autoFocus className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 font-bold" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Código de Barras</label>
            <input className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.codigo} onChange={e => setForm({ ...form, codigo: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Validade (Produto)</label>
            <input type="date" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.validade} onChange={e => setForm({ ...form, validade: e.target.value })} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Categoria</label>
              <button type="button" onClick={onCriarCategoria} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">Criar</button>
            </div>
            <select className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
              <option value="">Selecione...</option>
              {categorias.map(c => <option key={c.id} value={c.nome}>{c.nome}</option>)}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Marca</label>
              <button type="button" onClick={onCriarMarca} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">Criar</button>
            </div>
            <select className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })}>
              <option value="">Selecione...</option>
              {marcas.map(m => <option key={m.id} value={m.nome}>{m.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Preço Venda</label>
            <input type="number" step="0.01" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.preco} onChange={e => setForm({ ...form, preco: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Custo</label>
            <input type="number" step="0.01" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.custo} onChange={e => setForm({ ...form, custo: e.target.value })} />
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            <h4 className="md:col-span-2 text-sm font-bold text-slate-700 dark:text-slate-200 border-b pb-2 mb-2">Lote inicial (opcional)</h4>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Número do lote</label>
              <input className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.lote_numero} onChange={(e) => setForm({ ...form, lote_numero: e.target.value })} placeholder="Ex: A123" />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Validade do lote</label>
              <input type="date" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700" value={form.lote_validade} onChange={(e) => setForm({ ...form, lote_validade: e.target.value })} />
            </div>
            <p className="md:col-span-2 text-xs text-slate-500 dark:text-slate-400">Se preencher, o sistema cria o lote com a quantidade do Estoque Inicial.</p>
          </div>
          <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 md:col-span-2 grid grid-cols-2 gap-4">
            <h4 className="md:col-span-2 text-sm font-bold text-slate-700 dark:text-slate-200 border-b pb-2 mb-2">Estoque Inicial</h4>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Qtd</label>
              <input type="number" className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-emerald-600" value={form.estoque_inicial} onChange={e => setForm({ ...form, estoque_inicial: e.target.value })} placeholder="0" />
            </div>
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Unidade</label>
              <select className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" value={form.unidade_entrada_id} onChange={e => setForm({ ...form, unidade_entrada_id: e.target.value })}>
                {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </div>
          </div>
          <div className="md:col-span-2 pt-2 flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-3 bg-slate-200 font-bold text-slate-600 dark:text-slate-300 rounded-xl">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 py-3 bg-emerald-600 font-bold text-white rounded-xl hover:bg-emerald-50 dark:bg-emerald-900/30">{loading ? "Salvando..." : "Cadastrar"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// --- PÁGINA PRINCIPAL ---
export default function Produtos() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [empresaId, setEmpresaId] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [permissoesUser, setPermissoesUser] = useState({});

  const [unidadeUsuarioId, setUnidadeUsuarioId] = useState(null);
  const [unidades, setUnidades] = useState([]);
  const [unidadePadraoId, setUnidadePadraoId] = useState(null);

  const [estoquesPorProduto, setEstoquesPorProduto] = useState({});
  const [meuEstoquePorProduto, setMeuEstoquePorProduto] = useState({});
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modais e Auxiliares
  const [modalNovoProduto, setModalNovoProduto] = useState(false);
  const [modalAberto, setModalAberto] = useState(null); // 'categorias' ou 'marcas'
  const [modalUnidadesOpen, setModalUnidadesOpen] = useState(false);
  const [modalEquipeOpen, setModalEquipeOpen] = useState(false);
  const [modalLotes, setModalLotes] = useState(null);
  const [movimentoModalOpen, setMovimentoModalOpen] = useState(null);
  
  const [listaCategorias, setListaCategorias] = useState([]);
  const [listaMarcas, setListaMarcas] = useState([]);

  const [modoLoja, setModoLoja] = useState(false);
  const [termoBusca, setTermoBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroMarca, setFiltroMarca] = useState("");
  
  // Novos modais
  const [modalImportacao, setModalImportacao] = useState(false);
  const [modalEtiquetas, setModalEtiquetas] = useState(null);
  const [modalRelatorios, setModalRelatorios] = useState(false);
  const [abaDashboard, setAbaDashboard] = useState("produtos"); // 'produtos' ou 'dashboard'

  useEffect(() => {
    if (user) inicializar(user);
  }, [user]);

  const podeVerPreco = (() => {
    if (isAdmin) return true;
    return permissoesUser.financeiro === true || permissoesUser.ver_precos === true;
  })();

  // VERIFICA SE PODE EXCLUIR
  const podeExcluir = (() => {
     if (isAdmin) return true;
     return permissoesUser.excluir === true;
  })();

  async function inicializar(usuario) {
    setLoading(true);
    try {
      const { data: p } = await supabase.from("perfis").select("*").eq("id", usuario.id).single();
      setPerfil(p || null);
      setPermissoesUser(permissoesParaMapa(p?.permissoes));

      const admin = isAdminFromPerfil(p);
      setIsAdmin(admin);

      let orgId = getOrganizacaoID(p);
      if (!orgId) {
        const { data: org } = await supabase.from("organizacoes").select("id").eq("dono_id", usuario.id).single();
        orgId = org?.id;
      }

      if (!orgId) {
        setLoading(false);
        return alert("Você não está vinculado a uma empresa.");
      }
      setEmpresaId(orgId);

      // Carregar auxiliares (categorias/marcas)
      await carregarAuxiliares(orgId);

      // Carregar unidades
      const { data: units } = await supabase.from("unidades").select("*").eq("organizacao_id", orgId).eq("ativo", true);
      setUnidades(units || []);
      if (units?.length > 0) setUnidadePadraoId(units[0].id);

      // Unidade Fixa do usuário
      if (p?.unidade_id) setUnidadeUsuarioId(p.unidade_id);

      await carregarProdutos(orgId, admin, p?.unidade_id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function carregarAuxiliares(orgId) {
    if (!orgId) return;
    const { data: cats } = await supabase.from("categorias").select("*").or(`organizacao_id.is.null,organizacao_id.eq.${orgId}`).order("nome");
    const { data: mars } = await supabase.from("marcas").select("*").or(`organizacao_id.is.null,organizacao_id.eq.${orgId}`).order("nome");
    setListaCategorias(cats || []);
    setListaMarcas(mars || []);
  }

  // --- FUNÇÃO CORRIGIDA FINAL: TRATAMENTO DE ERRO E FALLBACK VISUAL ---
  async function carregarProdutos(orgId, admin, uId) {
    const { data: prods } = await supabase.from("produtos").select("*").eq("organizacao_id", orgId).order("nome");
    setProdutos(prods || []);

    const { data: todasUnidades } = await supabase.from("unidades").select("id, nome, sigla").eq("organizacao_id", orgId);
    
    const { data: est } = await supabase.from("estoque_unidade").select("produto_id, unidade_id, quantidade").eq("organizacao_id", orgId);
    
    const mapaUnidades = {};
    if (todasUnidades) {
      todasUnidades.forEach((u) => {
        // Garantindo chave como string, e tratando caixa se for UUID
        if(u.id) mapaUnidades[String(u.id).toLowerCase()] = u;
      });
    }

    const mapa = {};
    const meuMapa = {};

    est?.forEach((r) => {
      // Normaliza o ID que veio do estoque para tentar dar match
      const idNormalizado = String(r.unidade_id || "").toLowerCase();
      const unidadeInfo = mapaUnidades[idNormalizado];
      
      let siglaFinal = "??"; 
      if (unidadeInfo) {
          if (unidadeInfo.sigla && unidadeInfo.sigla.trim() !== "") {
              siglaFinal = unidadeInfo.sigla;
          } else if (unidadeInfo.nome) {
              siglaFinal = unidadeInfo.nome.substring(0, 3);
          } else {
              siglaFinal = "UN"; 
          }
      } else {
          // FALLBACK INTELIGENTE: Se não achou a unidade, mostra os primeiros 4 chars do ID para você identificar
          if (r.unidade_id) {
             siglaFinal = String(r.unidade_id).substring(0, 4); 
          } else {
             siglaFinal = "N/A";
          }
      }

      if (!mapa[r.produto_id]) mapa[r.produto_id] = [];
      
      mapa[r.produto_id].push({
        unidade_id: r.unidade_id,
        nome_unidade: unidadeInfo?.nome || "Desconhecida/Excluída",
        unidade_sigla: siglaFinal.toUpperCase(),
        quantidade: r.quantidade,
      });

      if (!admin && uId && String(r.unidade_id) === String(uId)) {
        meuMapa[r.produto_id] = r.quantidade;
      }
    });

    setEstoquesPorProduto(mapa);
    if (!admin && uId) setMeuEstoquePorProduto(meuMapa);
  }

  // --- FUNÇÃO DE EXCLUSÃO DE PRODUTO ---
  async function handleExcluirProduto(id) {
    if (!confirm("ATENÇÃO: Tem certeza que deseja excluir este produto? Todo o histórico e estoque dele será apagado permanentemente.")) return;
    
    try {
        setLoading(true);
        // 1. Apaga dependencias primeiro para evitar erro de Foreign Key
        await supabase.from("estoque_unidade").delete().eq("produto_id", id);
        await supabase.from("historico_estoque").delete().eq("produto_id", id);
        await supabase.from("lotes").delete().eq("produto_id", id);
        
        // 2. Apaga o produto
        const { error } = await supabase.from("produtos").delete().eq("id", id);
        
        if (error) throw error;
        
        // 3. Recarrega a lista
        await inicializar({ id: user.id });
    } catch (err) {
        alert("Erro ao excluir produto: " + err.message);
    } finally {
        setLoading(false);
    }
  }

  // --- ESTATÍSTICAS ---
  const stats = useMemo(() => {
    let criticos = 0;
    let zerados = 0;
    let vencendo = 0;
    const totalItens = produtos.length;
    const valorTotal = produtos.reduce((acc, p) => acc + (Number(p.custo) || 0) * (Number(p.estoque) || 0), 0);

    produtos.forEach((p) => {
      const qtd = isAdmin ? p.estoque : unidadeUsuarioId ? meuEstoquePorProduto[p.id] || 0 : p.estoque;
      if (qtd <= 0) zerados++;
      else if (qtd <= (p.estoque_minimo || 5)) criticos++;
      
      // Validade simples
      if (p.validade) {
         const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
         if (dias <= 30) vencendo++;
      }
    });

    return { criticos, zerados, vencendo, totalItens, valorTotal };
  }, [produtos, isAdmin, unidadeUsuarioId, meuEstoquePorProduto]);

  const produtosFiltrados = produtos.filter((p) => {
    const matchBusca = p.nome.toLowerCase().includes(termoBusca.toLowerCase()) || p.codigo?.includes(termoBusca);
    if (!matchBusca) return false;

    // Filtro por categoria
    if (filtroCategoria && p.categoria !== filtroCategoria) return false;

    // Filtro por marca
    if (filtroMarca && p.marca !== filtroMarca) return false;

    const qtd = isAdmin ? p.estoque : unidadeUsuarioId ? meuEstoquePorProduto[p.id] || 0 : p.estoque;
    if (filtroStatus === "critico") return qtd > 0 && qtd <= (p.estoque_minimo || 5);
    if (filtroStatus === "zerado") return qtd <= 0;
    if (filtroStatus === "vencendo") {
      if (!p.validade) return false;
      const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
      return dias <= 30;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 transition-colors duration-300">
      <Header />
      <div className="h-12 md:h-14"></div>

      <main className="max-w-[1600px] mx-auto p-4 md:p-8 fade-in">
        
        {/* MODAIS */}
        {modalNovoProduto && (
          <ModalCriarProduto
            empresaId={empresaId}
            unidades={unidades}
            categorias={listaCategorias}
            marcas={listaMarcas}
            onCriarCategoria={() => { setModalAberto("categorias"); }}
            onCriarMarca={() => { setModalAberto("marcas"); }}
            onClose={() => setModalNovoProduto(false)}
            onSaved={() => {
              setModalNovoProduto(false);
              inicializar({ id: user.id });
            }}
          />
        )}

        {modalAberto && (
          <ModalCriarItem
            tipo={modalAberto}
            onClose={() => setModalAberto(null)}
            empresaId={empresaId}
            onSaved={async () => {
              setModalAberto(null);
              await carregarAuxiliares(empresaId);
            }}
          />
        )}

        {modalUnidadesOpen && (
          <ModalGerenciarUnidades
            empresaId={empresaId}
            onClose={() => setModalUnidadesOpen(false)}
            onSaved={() => inicializar({ id: user.id })}
          />
        )}

        {modalEquipeOpen && (
          <ModalMinhaEquipe
            empresaId={empresaId}
            onClose={() => setModalEquipeOpen(false)}
            currentUser={user}
          />
        )}

        {modalLotes && (
            <ModalLotes
              produto={modalLotes}
              empresaId={empresaId}
              fechar={() => setModalLotes(null)}
              aoAtualizar={() => inicializar({id: user.id})}
              unidades={unidades}
              unidadePadraoId={unidadePadraoId}
              isAdmin={isAdmin}
            />
        )}

        {movimentoModalOpen && (
          <ModalMovimento 
            produto={movimentoModalOpen}
            fechar={() => setMovimentoModalOpen(null)}
            aoSalvar={() => { setMovimentoModalOpen(null); inicializar({id: user.id}); }}
            empresaId={empresaId}
            unidades={unidades}
            isAdmin={isAdmin}
            unidadeUsuarioId={unidadeUsuarioId}
          />
        )}

        {/* NOVOS MODAIS */}
        {modalImportacao && (
          <ImportacaoProdutos
            empresaId={empresaId}
            onImportado={() => inicializar({ id: user.id })}
            onFechar={() => setModalImportacao(false)}
          />
        )}

        {modalEtiquetas && (
          <Etiquetas
            produto={modalEtiquetas}
            onFechar={() => setModalEtiquetas(null)}
          />
        )}

        {modalRelatorios && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={() => setModalRelatorios(false)}>
            <div 
              className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-6xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
                <h3 className="font-bold flex items-center gap-2">
                  <BarChart3 size={20} /> Relatórios de Estoque
                </h3>
                <button onClick={() => setModalRelatorios(false)} className="hover:bg-white/10 p-2 rounded-lg">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <RelatoriosEstoque
                  empresaId={empresaId}
                  produtos={produtos}
                  estoquesPorProduto={estoquesPorProduto}
                />
              </div>
            </div>
          </div>
        )}

        {/* CABEÇALHO */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6 mb-8">
          <div>
            <h1 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3 mb-2">
              <Package className="text-emerald-500" size={32} /> Gestão de Estoque
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Controle de inventário por unidades.</p>
          </div>
          <div className="flex gap-2 w-full md:w-auto flex-wrap">
            {isAdmin && (
              <button onClick={() => setModalUnidadesOpen(true)} className="px-4 py-2 bg-purple-50 text-purple-700 font-bold rounded-xl border border-purple-100 hover:bg-purple-100 dark:bg-purple-900/30 transition-colors flex items-center gap-2">
                <Layers size={18} /> Unidades
              </button>
            )}
            {isAdmin && (
              <button onClick={() => setModalNovoProduto(true)} className="px-5 py-2.5 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-200 hover:bg-emerald-50 dark:bg-emerald-900/30 transition-all flex items-center gap-2">
                <Plus size={20} /> Novo Produto
              </button>
            )}
            {isAdmin && (
              <button onClick={() => setModalImportacao(true)} className="px-4 py-2 bg-blue-50 text-blue-700 font-bold rounded-xl border border-blue-100 hover:bg-blue-100 transition-colors flex items-center gap-2">
                <Import size={18} /> Importar
              </button>
            )}
            {isAdmin && (
              <button onClick={() => setModalRelatorios(true)} className="px-4 py-2 bg-orange-50 text-orange-700 font-bold rounded-xl border border-orange-100 hover:bg-orange-100 transition-colors flex items-center gap-2">
                <BarChart3 size={18} /> Relatórios
              </button>
            )}
            {isAdmin && (
              <button onClick={() => setModalEquipeOpen(true)} className="px-4 py-2 bg-blue-50 text-blue-700 font-bold rounded-xl border border-blue-100 hover:bg-blue-100 transition-colors flex items-center gap-2">
                <Users size={18} /> Equipe
              </button>
            )}
          </div>
        </div>

        {/* DASHBOARD CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
          <KPICard title="Críticos" value={stats.criticos} sub="< 5 un." icon={AlertTriangle} color="orange" alert={stats.criticos > 0} onClick={() => setFiltroStatus("critico")} active={filtroStatus === "critico"} />
          <KPICard title="Vencendo" value={stats.vencendo} sub="< 30 dias" icon={Clock} color="purple" />
          <KPICard title="Zerados" value={stats.zerados} sub="Sem estoque" icon={XCircle} color="red" onClick={() => setFiltroStatus("zerado")} active={filtroStatus === "zerado"} />
          <KPICard title="Total R$" value={podeVerPreco ? `R$ ${stats.valorTotal.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}` : "Sigilo"} sub={podeVerPreco ? "Em Produtos" : "Bloqueado"} icon={DollarSign} color="blue" />
        </div>

        {/* GRÁFICO */}
        <div className="mb-8 w-full max-w-sm">
          <StockHealthChart stats={stats} />
        </div>

        {/* BARRA DE BUSCA E FILTROS */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm mb-6 sticky top-20 z-40">
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
            {/* Busca */}
            <div className="relative w-full lg:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={20} />
              <input
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Buscar por nome ou código..."
                className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border-none rounded-xl font-medium outline-none focus:ring-2 focus:ring-emerald-100 transition-all"
              />
            </div>

            {/* Filtros */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Status */}
              <select
                value={filtroStatus}
                onChange={(e) => setFiltroStatus(e.target.value)}
                className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium outline-none"
              >
                <option value="todos">Todos</option>
                <option value="critico">Estoque Crítico</option>
                <option value="zerado">Estoque Zerado</option>
                <option value="vencendo">Vencendo</option>
              </select>

              {/* Categoria */}
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium outline-none"
              >
                <option value="">Todas Categorias</option>
                {listaCategorias.map(c => (
                  <option key={c.id} value={c.nome}>{c.nome}</option>
                ))}
              </select>

              {/* Marca */}
              <select
                value={filtroMarca}
                onChange={(e) => setFiltroMarca(e.target.value)}
                className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium outline-none"
              >
                <option value="">Todas Marcas</option>
                {listaMarcas.map(m => (
                  <option key={m.id} value={m.nome}>{m.nome}</option>
                ))}
              </select>

              {/* Botão Limpar */}
              {(filtroStatus !== "todos" || filtroCategoria || filtroMarca || termoBusca) && (
                <button
                  onClick={() => {
                    setFiltroStatus("todos");
                    setFiltroCategoria("");
                    setFiltroMarca("");
                    setTermoBusca("");
                  }}
                  className="px-3 py-2 text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                >
                  Limpar Filtros
                </button>
              )}

              {/* Visualização */}
              <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/50 p-1 rounded-xl">
                <button onClick={() => setModoLoja(false)} className={`p-2 rounded-lg transition-all ${!modoLoja ? "bg-white dark:bg-slate-800 shadow text-slate-800 dark:text-white" : "text-slate-400 dark:text-slate-500"}`}>
                  <List size={18} />
                </button>
                <button onClick={() => setModoLoja(true)} className={`p-2 rounded-lg transition-all ${modoLoja ? "bg-white dark:bg-slate-800 shadow text-slate-800 dark:text-white" : "text-slate-400 dark:text-slate-500"}`}>
                  <LayoutGrid size={18} />
                </button>
              </div>
            </div>
          </div>

          {/* Contador de resultados */}
          <div className="mt-3 text-sm text-slate-500">
            {produtosFiltrados.length} de {produtos.length} produtos
          </div>
        </div>

        {/* LISTAGEM */}
        {loading ? (
          <div className="text-center py-20 animate-pulse text-slate-400 dark:text-slate-500">Carregando catálogo...</div>
        ) : modoLoja ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {produtosFiltrados.map((p) => {
              const qtd = isAdmin ? p.estoque : unidadeUsuarioId ? meuEstoquePorProduto[p.id] || 0 : p.estoque;
              const zerado = qtd <= 0;
              const breakdown = estoquesPorProduto[p.id] || [];

              return (
                <div key={p.id} className={`bg-white dark:bg-slate-800 p-5 rounded-3xl border transition-all group relative overflow-hidden flex flex-col gap-3 hover:shadow-xl hover:-translate-y-1 ${zerado ? "border-red-100 ring-1 ring-red-50" : "border-slate-100 dark:border-slate-700"}`}>
                  {zerado && <div className="absolute top-0 right-0 bg-red-500 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl z-10">ESGOTADO</div>}
                  
                  {/* BOTÃO EXCLUIR NO MODO CARD */}
                  {podeExcluir && (
                    <button 
                      onClick={(e) => {
                          e.stopPropagation();
                          handleExcluirProduto(p.id);
                      }}
                      className="absolute top-2 left-2 p-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-full text-slate-300 dark:text-slate-200 hover:text-red-500 hover:bg-white dark:hover:bg-slate-800 z-10 opacity-0 group-hover:opacity-100 transition-all shadow-sm"
                      title="Excluir Produto"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

                  <div className="h-40 bg-slate-50 dark:bg-slate-800/50 rounded-2xl mb-2 flex items-center justify-center relative overflow-hidden">
                    {p.imagemurl ? <img src={p.imagemurl} className="w-full h-full object-cover" /> : <ImageIcon size={40} className="text-slate-200" />}
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-800 dark:text-white text-lg leading-tight mb-1 line-clamp-1" title={p.nome}>{p.nome}</h3>
                    <div className="text-xs text-slate-400 dark:text-slate-500 font-mono">{p.codigo || "---"}</div>
                  </div>

                  <div className="flex justify-between items-end">
                    {podeVerPreco ? (
                      <span className="font-black text-emerald-600 text-base">R$ {parseFloat(p.preco || 0).toFixed(2)}</span>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1"><Lock size={12} /> Sigilo</span>
                    )}
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase">Total</div>
                      <div className={`font-black text-xl ${zerado ? "text-red-500" : "text-slate-800 dark:text-white"}`}>{qtd}</div>
                    </div>
                  </div>

                  {/* Distribuição por Unidades (Tags) no Card */}
                  {isAdmin && breakdown.length > 0 && (
                    <div className="pt-3 mt-1 border-t border-dashed border-slate-100 dark:border-slate-700">
                      <div className="flex flex-wrap gap-1.5">
                        {breakdown.map((b) => (
                          <div 
                             key={b.unidade_id} 
                             className="flex items-center gap-1 px-2 py-1.5 rounded-md border text-[10px] font-bold bg-slate-100 dark:bg-slate-700 border-slate-300 text-slate-900 dark:text-slate-100"
                             style={{backgroundColor: '#f1f5f9', color: '#0f172a', borderColor: '#cbd5e1'}}
                          >
                             <span className="uppercase tracking-wider">{b.unidade_sigla}</span>
                             <div className="h-3 w-px bg-slate-400 mx-1"></div>
                             <span>{b.quantidade}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 mt-auto">
                    <button 
                      onClick={() => setMovimentoModalOpen(p)} 
                      className="flex-1 py-3 bg-slate-900 text-white font-bold rounded-xl opacity-100 transition-opacity"
                    >
                      Gerenciar
                    </button>
                    <button 
                      onClick={() => setModalEtiquetas(p)} 
                      className="py-3 px-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                      title="Etiqueta"
                    >
                      <Barcode size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase font-bold text-xs border-b border-slate-100 dark:border-slate-700">
                <tr>
                  <th className="p-4 w-16 text-center">Img</th>
                  <th className="p-4">Produto</th>
                  <th className="p-4 text-right">Preço</th>
                  <th className="p-4 text-right">Estoque</th>
                  <th className="p-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {produtosFiltrados.map((p) => {
                  const qtd = isAdmin ? p.estoque : unidadeUsuarioId ? meuEstoquePorProduto[p.id] || 0 : p.estoque;
                  const zerado = qtd <= 0;
                  const breakdown = estoquesPorProduto[p.id] || [];

                  return (
                    <tr key={p.id} className="hover:bg-blue-50/50 transition-colors group">
                      <td className="p-4 text-center">
                        <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center mx-auto overflow-hidden border border-slate-200 dark:border-slate-700">
                          {p.imagemurl ? <img src={p.imagemurl} className="w-full h-full object-cover" /> : <ImageIcon size={16} className="text-slate-300" />}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-slate-800 dark:text-white text-sm">{p.nome}</div>
                        <div className="text-xs text-slate-400 dark:text-slate-500 font-mono mt-0.5">{p.codigo || "---"}</div>
                      </td>
                      
                      <td className="p-4 text-right font-mono font-bold text-slate-700 dark:text-slate-200 text-sm">
                        {podeVerPreco ? `R$ ${Number(p.preco || 0).toFixed(2)}` : <span className="text-slate-400 dark:text-slate-500 text-xs flex items-center gap-1 justify-end"><Lock size={12} /> Sigilo</span>}
                      </td>

                      <td className="p-4 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span className={`font-black text-lg ${zerado ? "text-red-500" : "text-emerald-600"}`}>
                            {qtd} <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal uppercase">{p.unidade}</span>
                          </span>
                          
                          {/* Distribuição por Unidades (Tags) - Estilo HARDCODED */}
                          {isAdmin && breakdown.length > 0 && (
                            <div className="flex flex-wrap justify-end gap-1 max-w-[200px]">
                              {breakdown.map((b) => (
                                <div 
                                  key={b.unidade_id} 
                                  className="text-[10px] px-2 py-1 rounded border flex items-center gap-1 font-bold bg-slate-100 dark:bg-slate-700 border-slate-300 text-slate-900 dark:text-slate-100"
                                  style={{backgroundColor: '#f1f5f9', color: '#0f172a', borderColor: '#cbd5e1'}}
                                  title={b.nome_unidade}
                                >
                                  <span className="uppercase tracking-wider">{b.unidade_sigla}</span>
                                  <div className="h-3 w-px bg-slate-400 mx-0.5"></div>
                                  <span>{b.quantidade}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => setMovimentoModalOpen(p)} className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 font-bold text-xs flex items-center gap-1">
                            <ArrowRightLeft size={14} /> {isAdmin ? "Mover" : "Baixa"}
                          </button>
                          {isAdmin && (
                             <button onClick={() => setModalLotes(p)} className="p-2 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 dark:bg-purple-900/30 font-bold text-xs flex items-center gap-1">
                               <Layers size={14} /> Lotes
                             </button>
                          )}
                          {isAdmin && (
                             <button onClick={() => setModalEtiquetas(p)} className="p-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 font-bold text-xs flex items-center gap-1" title="Etiqueta">
                               <Barcode size={14} />
                             </button>
                          )}
                          
                          {/* BOTÃO EXCLUIR NO MODO LISTA */}
                          {podeExcluir && (
                              <button 
                                onClick={() => handleExcluirProduto(p.id)} 
                                className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100 dark:bg-red-900/30 font-bold text-xs flex items-center gap-1 transition-colors"
                                title="Excluir Produto"
                              >
                                <Trash2 size={14} />
                              </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
