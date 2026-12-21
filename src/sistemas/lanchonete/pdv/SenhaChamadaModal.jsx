import React, { useEffect } from "react";
import { CheckCircle, Printer } from "lucide-react";
import { obterPedidoCozinha } from "../../../services/pedidoService";
import { imprimirPedido } from "../cozinha/impressao";

// Exibe a senha de chamada (Balcão / Para viagem) ou a confirmação do lançamento em conta.
export default function SenhaChamadaModal({ dados, onFechar }) {
  useEffect(() => {
    if (!dados) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" || e.key === "Enter") onFechar?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dados, onFechar]);

  if (!dados) return null;
  const { vendaId, senha, titulo, subtitulo } = dados;

  // Imprime direto daqui: no PDV não há tela da cozinha aberta para ouvir o evento global.
  async function imprimir() {
    try {
      const pedido = await obterPedidoCozinha(vendaId);
      if (!pedido) throw new Error("Pedido não encontrado.");
      await imprimirPedido(pedido, { empresa: dados.empresa || "" });
    } catch (e) {
      alert(e.message || "Não foi possível imprimir o cupom.");
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pdv-senha-titulo">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-[#0b111b]">
        <CheckCircle size={28} className="mx-auto text-emerald-500" aria-hidden="true" />
        <h3 id="pdv-senha-titulo" className="mt-2 text-sm font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
          {titulo}
        </h3>
        {senha !== null && senha !== undefined && senha !== "" ? (
          <>
            <p className="mt-4 text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Senha</p>
            <p className="text-7xl font-black leading-none tracking-tight text-emerald-600 dark:text-emerald-400" aria-live="polite">
              {String(senha).padStart(3, "0")}
            </p>
          </>
        ) : null}
        {subtitulo && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{subtitulo}</p>}
        <div className="mt-6 flex gap-2">
          {vendaId && (
            <button
              type="button"
              onClick={imprimir}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer size={16} aria-hidden="true" /> Imprimir
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={onFechar}
            className="flex min-h-[44px] flex-[1.3] items-center justify-center rounded-xl bg-emerald-500 text-sm font-black uppercase tracking-wide text-white hover:bg-emerald-400"
          >
            Próxima venda
          </button>
        </div>
      </div>
    </div>
  );
}
