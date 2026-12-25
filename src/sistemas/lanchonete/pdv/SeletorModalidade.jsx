import React from "react";
import { MODALIDADES_PDV } from "./modalidadesPdv";

const inputCls =
  "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export default function SeletorModalidade({
  modalidades = ["pdv"],
  valor = "pdv",
  onChange,
  mesas = [],
  carregandoMesas = false,
  mesaRef = "",
  onMesaRef,
  comandaRef = "",
  onComandaRef,
  disabled = false,
  somenteDetalhes = false,
}) {
  const opcoes = MODALIDADES_PDV.filter((m) => modalidades.includes(m.id));
  if (opcoes.length <= 1) return null;
  if (somenteDetalhes && valor !== "mesa" && valor !== "comanda") return null;

  return (
    <div className="mb-3">
      {!somenteDetalhes && <p className="mb-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Atendimento</p>}
      {!somenteDetalhes && <div role="radiogroup" aria-label="Modalidade de atendimento" className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
        {opcoes.map((op) => {
          const { id, label } = op;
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
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-[10px] font-bold leading-tight transition-all disabled:opacity-60 ${
                ativo
                  ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-300 hover:text-emerald-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-emerald-500/40"
              }`}
            >
              <Icone size={15} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>}

      {valor === "mesa" && (
        <label className="mt-2 block text-[9px] font-bold uppercase tracking-wide text-slate-400">
          Mesa
          {carregandoMesas ? (
            <p className="mt-1 text-xs font-semibold normal-case text-slate-500 dark:text-slate-400">Carregando mesas...</p>
          ) : mesas.length === 0 ? (
            <p className="mt-1 text-xs font-semibold normal-case text-amber-700 dark:text-amber-400">
              Nenhuma mesa ativa. Cadastre em Mesas &amp; QR.
            </p>
          ) : (
            <select
              value={mesaRef}
              onChange={(e) => onMesaRef?.(e.target.value)}
              disabled={disabled}
              className={`mt-1 ${inputCls}`}
            >
              <option value="">Selecione a mesa</option>
              {mesas.map((m) => (
                <option key={m.id} value={m.nome}>
                  {m.nome}{m.status === "ocupada" ? " (ocupada)" : m.status === "reservada" ? " (reservada)" : ""}
                </option>
              ))}
            </select>
          )}
        </label>
      )}

      {valor === "comanda" && (
        <label className="mt-2 block text-[9px] font-bold uppercase tracking-wide text-slate-400">
          Número da comanda
          <input
            type="text"
            inputMode="numeric"
            maxLength={20}
            value={comandaRef}
            onChange={(e) => onComandaRef?.(e.target.value)}
            disabled={disabled}
            placeholder="Ex.: 15"
            className={`mt-1 ${inputCls}`}
          />
        </label>
      )}
    </div>
  );
}
