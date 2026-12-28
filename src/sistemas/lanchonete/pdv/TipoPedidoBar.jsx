import React from "react";
import { MODALIDADES_PDV } from "./modalidadesPdv";

// Barra "Como o cliente vai receber" no topo da Frente de caixa.
export default function TipoPedidoBar({ modalidades = ["pdv"], valor = "pdv", onChange, disabled = false }) {
  const opcoes = MODALIDADES_PDV.filter((m) => modalidades.includes(m.id));
  if (opcoes.length <= 1) return null;
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">Como o cliente vai receber</p>
      <div role="radiogroup" aria-label="Tipo de pedido" className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${opcoes.length >= 6 ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
        {opcoes.map((op) => {
          const { id, label, dica } = op;
          const Icone = op.Icone;
          const ativo = valor === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={disabled}
              onClick={() => onChange?.(id)}
              className={`flex min-h-[54px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all disabled:opacity-60 ${
                ativo
                  ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/30 dark:bg-emerald-500/10"
                  : "border-slate-200 bg-slate-50 hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-emerald-500/40"
              }`}
            >
              <Icone size={18} aria-hidden="true" className={ativo ? "shrink-0 text-emerald-600 dark:text-emerald-400" : "shrink-0 text-slate-400"} />
              <span className="min-w-0">
                <span className={`block text-sm font-black leading-tight ${ativo ? "text-emerald-800 dark:text-emerald-200" : "text-slate-700 dark:text-slate-200"}`}>{label}</span>
                <span className="block truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">{dica}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
