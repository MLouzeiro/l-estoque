import React from "react";
import { Delete } from "lucide-react";
import {
  calcularTroco,
  faltaReceber,
  parseValorMonetario,
  sugestoesRecebido,
} from "../../sistemas/estoque-pdv/regras";

const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Calculadora de troco para pagamento em dinheiro (caixa do PDV e fechamento de conta).
 * Botões rápidos com o valor exato e as notas mais prováveis; "Falta" quando o valor não cobre.
 */
export default function CalculadoraTroco({ total, valor, onChange, compacto = false, autoFocus = false, disabled = false }) {
  const troco = calcularTroco(total, valor);
  const falta = faltaReceber(total, valor);
  const recebido = String(valor ?? "").trim() === "" ? null : parseValorMonetario(valor);
  const sugestoes = sugestoesRecebido(total);
  const selecionado = (s) => recebido !== null && Math.abs(recebido - s) < 0.005;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Recebido (R$)
          <div className="relative mt-1">
            <input
              type="text"
              inputMode="decimal"
              value={valor}
              onChange={(e) => onChange(e.target.value)}
              onFocus={(e) => e.target.select()}
              placeholder={Number(total || 0).toFixed(2)}
              autoFocus={autoFocus}
              disabled={disabled}
              aria-label="Valor recebido em dinheiro"
              className={`${compacto ? "h-9 text-sm" : "h-11 text-base"} w-full rounded-md border border-slate-200 bg-white pl-2 pr-8 font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white`}
            />
            {String(valor ?? "") !== "" && !disabled && (
              <button
                type="button"
                onClick={() => onChange("")}
                title="Limpar valor"
                aria-label="Limpar valor recebido"
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <Delete size={15} />
              </button>
            )}
          </div>
        </label>
        <div
          className={`flex flex-col items-end justify-center rounded-md px-2 ${
            falta > 0
              ? "bg-red-50 dark:bg-red-500/10"
              : troco > 0
              ? "bg-emerald-50 dark:bg-emerald-500/10"
              : ""
          }`}
          aria-live="polite"
        >
          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {falta > 0 ? "Falta" : "Troco"}
          </span>
          <span
            className={`${compacto ? "text-lg" : "text-2xl"} font-black leading-tight ${
              falta > 0
                ? "text-red-600 dark:text-red-400"
                : troco > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {fmtBRL(falta > 0 ? falta : troco)}
          </span>
        </div>
      </div>

      {sugestoes.length > 0 && !disabled && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Valores rápidos recebidos">
          {sugestoes.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s.toFixed(2).replace(".", ","))}
              className={`min-h-[32px] rounded-md border px-2.5 text-xs font-bold transition-colors ${
                selecionado(s)
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              }`}
            >
              {i === 0 ? "Exato" : fmtBRL(s).replace(",00", "")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
