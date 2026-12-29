import React from "react";
import { TIPOS_CUPOM } from "./cupomCliente";

// Escolha do cupom do cliente antes de cobrar. NFC-e só fica disponível com o emissor configurado.
export default function CupomClienteSeletor({ valor, onChange, nfceAtivo = false, podeConfigurar = false, disabled = false }) {
  return (
    <div id="pdv-cupom-cliente" className="mt-2">
      <p className="mb-1 text-[9px] font-black uppercase tracking-widest text-slate-400">Cupom do cliente</p>
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Cupom do cliente">
        {TIPOS_CUPOM.map((t) => {
          const bloqueado = t.id === "nfce" && !nfceAtivo;
          const ativo = valor === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={disabled || bloqueado}
              onClick={() => onChange?.(t.id)}
              title={bloqueado ? "Configure a NFC-e em Notas Fiscais → NFC-e para emitir o cupom fiscal" : undefined}
              className={`min-h-[36px] rounded-lg border px-1 text-[10px] font-bold transition-colors ${
                ativo
                  ? "border-sky-500 bg-sky-500 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
              } ${bloqueado ? "cursor-not-allowed opacity-50" : ""}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {!nfceAtivo && (
        <p className="mt-1 text-[10px] text-slate-400">
          Cupom fiscal (NFC-e) precisa de CNPJ, certificado A1 e CSC.
          {podeConfigurar && <a href="/notas-fiscais#nfce" className="ml-1 font-bold text-sky-600 underline dark:text-sky-400">Configurar</a>}
        </p>
      )}
    </div>
  );
}
