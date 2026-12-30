import React, { useMemo } from "react";
import { mesasComConta } from "./contaPedidos";

const fmtBRL = (valor) => Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Faixa de mesas no topo do caixa: verde = livre, âmbar = com conta aberta (mostra o total). Um toque escolhe a mesa. */
export default function MesasFaixa({ mesas = [], contas = [], valor = "", onChange, disabled = false, carregando = false }) {
  const lista = useMemo(() => mesasComConta(mesas, contas), [mesas, contas]);
  if (carregando && lista.length === 0) {
    return <p className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">Carregando mesas...</p>;
  }
  if (lista.length === 0) return null;
  return (
    <div className="mt-3" role="group" aria-label="Escolha a mesa">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {lista.map((m) => {
          const ativa = String(valor).trim() === String(m.nome).trim();
          const comConta = m.total > 0;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange?.(m.nome)}
              disabled={disabled}
              aria-pressed={ativa}
              className={`flex min-h-[48px] min-w-[92px] shrink-0 flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-left transition-colors disabled:opacity-50 ${
                ativa ? "border-2 border-emerald-500 ring-2 ring-emerald-500/20" : ""
              } ${
                comConta
                  ? "border-amber-400/60 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
                  : "border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200"
              }`}
            >
              <span className="text-sm font-black leading-tight">{m.nome}</span>
              <span className="text-[11px] font-semibold">{comConta ? fmtBRL(m.total) : m.status === "reservada" ? "reservada" : "livre"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
