import React, { useEffect, useState } from "react";
import { Loader2, UtensilsCrossed } from "lucide-react";
import { MODALIDADES_FOOD, TIPOS_LOJA, normalizarFoodConfig } from "../foodConfig";

const OPCOES_COZINHA = [
  { chave: "cozinha_tela", label: "Tela da cozinha (KDS)" },
  { chave: "cozinha_painel", label: "Painel de pedidos" },
  { chave: "cozinha_impressao", label: "Impressão de pedidos" },
  { chave: "impressao_automatica", label: "Imprimir automaticamente ao chegar" },
  { chave: "senha_chamada", label: "Senha de chamada (Balcão / Viagem)" },
];

const checkCls = "h-5 w-5 shrink-0 rounded border-slate-300 accent-emerald-500";
const linhaCls = "flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/40";

// Seção "Lanchonete / Restaurante" do modal de Configurações do PDV.
export default function ConfigLanchonete({ config, disponivel, onSalvar }) {
  const [rascunho, setRascunho] = useState(() => normalizarFoodConfig(config));
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => { setRascunho(normalizarFoodConfig(config)); }, [config]);

  if (!disponivel) {
    return (
      <section className="rounded border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <p className="mb-1 flex items-center gap-2 text-sm font-bold"><UtensilsCrossed size={15} aria-hidden="true" /> Lanchonete / Restaurante</p>
        Aplique a atualização do banco (migration 026) para ativar.
      </section>
    );
  }

  const modalidades = rascunho.modalidades || [];
  const alternarModalidade = (id) => {
    setMensagem(null);
    setRascunho((r) => {
      const atual = r.modalidades || [];
      const novo = atual.includes(id) ? atual.filter((m) => m !== id) : [...atual, id];
      return { ...r, modalidades: novo };
    });
  };
  const alternar = (chave) => { setMensagem(null); setRascunho((r) => ({ ...r, [chave]: !r[chave] })); };

  async function salvar() {
    if (modalidades.length === 0) {
      setMensagem({ tipo: "erro", texto: "Mantenha ao menos uma forma de atendimento ligada." });
      return;
    }
    setSalvando(true);
    setMensagem(null);
    try {
      await onSalvar?.(rascunho);
      setMensagem({ tipo: "ok", texto: "Lanchonete salva." });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: e?.message || "Não foi possível salvar." });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="rounded border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
      <p className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
        <UtensilsCrossed size={15} aria-hidden="true" /> Lanchonete / Restaurante
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
          Tipo de loja
          <select
            id="config-tipo-loja"
            value={rascunho.tipo_loja}
            onChange={(e) => { setMensagem(null); setRascunho((r) => ({ ...r, tipo_loja: e.target.value })); }}
            className="mt-1 block min-h-[44px] w-full rounded border border-slate-300 bg-white px-2 text-sm font-semibold normal-case text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
          >
            {TIPOS_LOJA.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
          Taxa de entrega (R$)
          <input
            type="number"
            min="0"
            max="999"
            step="0.5"
            inputMode="decimal"
            value={rascunho.taxa_entrega}
            onChange={(e) => { setMensagem(null); setRascunho((r) => ({ ...r, taxa_entrega: e.target.value === "" ? 0 : Number(e.target.value) })); }}
            className="mt-1 block min-h-[44px] w-full rounded border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
          />
        </label>
      </div>
      {rascunho.tipo_loja === "pizzaria" && (
        <p className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Pizzaria: a Frente de caixa mostra o montador de pizza (tamanho, sabores e borda) para produtos com as opções Tamanho e Sabores.
        </p>
      )}
      <fieldset className="mt-3">
        <legend className="mb-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Formas de atendimento</legend>
        {MODALIDADES_FOOD.map((m) => (
          <label key={m.id} className={linhaCls}>
            <input type="checkbox" className={checkCls} checked={modalidades.includes(m.id)} onChange={() => alternarModalidade(m.id)} />
            <span className="flex-1">{m.label}</span>
            <span className="text-[10px] font-bold uppercase text-slate-400">{m.pagaNaHora ? "paga na hora" : "paga no fim"}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="mt-3">
        <legend className="mb-1 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Cozinha</legend>
        {OPCOES_COZINHA.map((o) => (
          <label key={o.chave} className={linhaCls}>
            <input type="checkbox" className={checkCls} checked={Boolean(rascunho[o.chave])} onChange={() => alternar(o.chave)} />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      {mensagem && (
        <p role="status" className={`mt-2 text-xs font-bold ${mensagem.tipo === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
          {mensagem.texto}
        </p>
      )}
      <button
        type="button"
        onClick={salvar}
        disabled={salvando}
        className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-emerald-600 font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {salvando && <Loader2 size={16} className="animate-spin" />} Salvar lanchonete
      </button>
    </section>
  );
}
