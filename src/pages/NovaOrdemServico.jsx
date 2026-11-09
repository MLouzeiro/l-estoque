import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import { criarOrdemServico } from "../services/ordemServicoService";
import {
  ArrowLeft, Plus, Trash2, Save, Search,
  Wrench, Package
} from "lucide-react";

export default function NovaOrdemServico() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    cliente_nome: "",
    cliente_telefone: "",
    cliente_documento: "",
    descricao: "",
    prioridade: "normal",
    tecnico_responsavel: "",
    data_prevista: "",
    observacoes: "",
    desconto: 0,
  });

  const [itens, setItens] = useState([]);
  const [showProdutos, setShowProdutos] = useState(false);
  const [produtos, setProdutos] = useState([]);
  const [buscaProduto, setBuscaProduto] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (showProdutos) carregarProdutos();
  }, [showProdutos]);

  async function carregarProdutos() {
    const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
    const oid = getOrganizacaoID(perfil);
    if (!oid) return;
    const { data } = await supabase
      .from("produtos")
      .select("id, nome, preco, estoque")
      .eq("organizacao_id", oid)
      .gt("estoque", 0);
    setProdutos(data || []);
  }

  function adicionarItem() {
    setItens([...itens, { tipo: "servico", descricao: "", quantidade: 1, valor_unitario: 0, valor_total: 0, produto_id: null }]);
  }

  function atualizarItem(index, campo, valor) {
    const novos = [...itens];
    novos[index][campo] = valor;
    if (campo === "quantidade" || campo === "valor_unitario") {
      novos[index].valor_total = Number(novos[index].quantidade) * Number(novos[index].valor_unitario);
    }
    setItens(novos);
  }

  function adicionarProduto(produto) {
    setItens([
      ...itens,
      {
        tipo: "peca",
        descricao: produto.nome,
        quantidade: 1,
        valor_unitario: Number(produto.preco),
        valor_total: Number(produto.preco),
        produto_id: produto.id,
      },
    ]);
    setShowProdutos(false);
    setBuscaProduto("");
  }

  function removerItem(index) {
    setItens(itens.filter((_, i) => i !== index));
  }

  const total = itens.reduce((acc, i) => acc + Number(i.valor_total || 0), 0) - Number(form.desconto || 0);

  async function handleSave(e) {
    e.preventDefault();
    if (!form.cliente_nome || !form.descricao) {
      return alert("Preencha o nome do cliente e a descrição!");
    }
    setSalvando(true);
    try {
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oid = getOrganizacaoID(perfil);
      if (!oid) throw new Error("Empresa não encontrada");
      await criarOrdemServico(oid, form, itens);
      navigate("/ordens-servico");
    } catch (e) {
      alert("Erro: " + e.message);
    } finally {
      setSalvando(false);
    }
  }

  const inputClass = "w-full p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-purple-500 outline-none transition-colors dark:text-white";

  return (
    <div className="max-w-3xl mx-auto">
      <button
        onClick={() => navigate("/ordens-servico")}
        className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-purple-600 mb-4 transition-colors"
      >
        <ArrowLeft size={18} /> Voltar
      </button>
      <h1 className="text-2xl font-black text-slate-800 dark:text-white mb-6">Nova Ordem de Serviço</h1>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
          <h2 className="font-bold text-slate-700 dark:text-white mb-4 flex items-center gap-2">
            <Package size={18} className="text-purple-500" /> Dados do Cliente
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <input value={form.cliente_nome} onChange={(e) => setForm({ ...form, cliente_nome: e.target.value })}
                placeholder="Nome do cliente *" className={inputClass} />
            </div>
            <input value={form.cliente_telefone} onChange={(e) => setForm({ ...form, cliente_telefone: e.target.value })}
              placeholder="Telefone" className={inputClass} />
            <input value={form.cliente_documento} onChange={(e) => setForm({ ...form, cliente_documento: e.target.value })}
              placeholder="CPF/CNPJ" className={inputClass} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
          <h2 className="font-bold text-slate-700 dark:text-white mb-4 flex items-center gap-2">
            <Wrench size={18} className="text-purple-500" /> Detalhes do Serviço
          </h2>
          <div className="space-y-4">
            <textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder="Descrição do serviço *" rows={3} className={inputClass} />
            <div className="grid md:grid-cols-3 gap-4">
              <select value={form.prioridade} onChange={(e) => setForm({ ...form, prioridade: e.target.value })} className={inputClass}>
                <option value="baixa">Baixa</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
              <input value={form.tecnico_responsavel} onChange={(e) => setForm({ ...form, tecnico_responsavel: e.target.value })}
                placeholder="Técnico responsável" className={inputClass} />
              <input type="date" value={form.data_prevista} onChange={(e) => setForm({ ...form, data_prevista: e.target.value })} className={inputClass} />
            </div>
            <textarea value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              placeholder="Observações (opcional)" rows={2} className={inputClass} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-700 dark:text-white flex items-center gap-2">
              <Package size={18} className="text-purple-500" /> Itens da OS
            </h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowProdutos(true)}
                className="text-xs font-bold text-purple-600 bg-purple-50 dark:bg-purple-900/30 dark:text-purple-400 px-3 py-2 rounded-lg hover:bg-purple-100 transition-colors">
                + Produto
              </button>
              <button type="button" onClick={adicionarItem}
                className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400 px-3 py-2 rounded-lg hover:bg-emerald-100 transition-colors">
                + Serviço
              </button>
            </div>
          </div>

          {itens.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">Nenhum item adicionado ainda</p>
          ) : (
            <div className="space-y-3">
              {itens.map((item, i) => (
                <div key={i} className="flex gap-3 items-start p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                  <select value={item.tipo} onChange={(e) => atualizarItem(i, "tipo", e.target.value)}
                    className="text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-2 outline-none w-24 dark:text-white">
                    <option value="servico">Serviço</option>
                    <option value="peca">Peça</option>
                  </select>
                  <input value={item.descricao} onChange={(e) => atualizarItem(i, "descricao", e.target.value)}
                    placeholder="Descrição" className="flex-1 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm outline-none dark:text-white" />
                  <input type="number" value={item.quantidade} onChange={(e) => atualizarItem(i, "quantidade", Number(e.target.value))}
                    placeholder="Qtd" className="w-16 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-center outline-none dark:text-white" min="1" />
                  <input type="number" value={item.valor_unitario} onChange={(e) => atualizarItem(i, "valor_unitario", Number(e.target.value))}
                    placeholder="R$" className="w-24 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-right outline-none dark:text-white" step="0.01" />
                  <span className="text-sm font-bold text-slate-700 dark:text-white whitespace-nowrap self-center w-24 text-right">
                    R$ {Number(item.valor_total || 0).toFixed(2)}
                  </span>
                  <button type="button" onClick={() => removerItem(i)}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end items-center gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500 dark:text-slate-400">Desconto:</span>
              <input type="number" value={form.desconto} onChange={(e) => setForm({ ...form, desconto: Number(e.target.value) })}
                className="w-24 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-right outline-none dark:text-white" step="0.01" />
            </div>
            <div className="text-lg font-black text-slate-800 dark:text-white">
              Total: R$ {total.toFixed(2)}
            </div>
          </div>
        </div>

        <button type="submit" disabled={salvando}
          className="w-full bg-purple-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-purple-700 shadow-lg shadow-purple-200 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2">
          <Save size={20} /> {salvando ? "Salvando..." : "Salvar Ordem de Serviço"}
        </button>
      </form>

      {showProdutos && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowProdutos(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Selecionar Produto</h3>
            <div className="relative mb-4">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={buscaProduto} onChange={(e) => setBuscaProduto(e.target.value)}
                placeholder="Buscar produto..." className="w-full pl-10 pr-4 py-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none bg-white dark:bg-slate-700 dark:text-white" />
            </div>
            <div className="space-y-2">
              {produtos
                .filter((p) => p.nome.toLowerCase().includes(buscaProduto.toLowerCase()))
                .map((p) => (
                  <div key={p.id} onClick={() => adicionarProduto(p)}
                    className="flex justify-between items-center p-3 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-xl cursor-pointer transition-colors border border-slate-100 dark:border-slate-700">
                    <span className="font-bold text-slate-700 dark:text-white">{p.nome}</span>
                    <span className="text-sm font-bold text-purple-600 dark:text-purple-400">
                      R$ {Number(p.preco).toFixed(2)} (estoque: {p.estoque})
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
