import React, { useMemo } from "react";
import { Loader2, Printer, ReceiptText, CheckCircle } from "lucide-react";
import { agruparPedidosConta } from "./contaPedidos";
import { rotuloConta } from "./modalidadesPdv";

const fmtBRL = (valor) => Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * "Já na conta": pedidos já lançados na mesa/comanda escolhida no caixa, ao lado do novo lançamento.
 * Imprime a comanda de cada pedido, a conferência da conta e abre o fechamento.
 */
export default function ContaAbertaPainel({ conta, vendas = [], carregando = false, erro = "", onImprimirComanda, onImprimirComandas, onImprimirConta, onFecharConta, nfceAtivo = false, className = "" }) {
  const pedidos = useMemo(() => agruparPedidosConta(vendas), [vendas]);
  if (!conta) return null;
  const qtd = Number(conta.pedidos || pedidos.length || 0);
  return (
    <section aria-label={`Itens já na conta de ${rotuloConta(conta)}`} className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-white dark:bg-[#0b111b] ${className}`}>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-700 dark:text-amber-400">Já na conta</p>
          <p className="truncate text-sm font-black text-slate-900 dark:text-white">{rotuloConta(conta)} · {qtd} {qtd === 1 ? "pedido" : "pedidos"}</p>
        </div>
        <span className="shrink-0 text-xl font-black text-amber-700 dark:text-amber-300">{fmtBRL(conta.total)}</span>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {erro ? (
          <p className="text-sm font-semibold text-red-600 dark:text-red-400">{erro}</p>
        ) : carregando && pedidos.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Loader2 size={15} className="animate-spin" /> Carregando itens...</p>
        ) : pedidos.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Nenhum item lançado ainda.</p>
        ) : (
          pedidos.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Pedido {p.numero}{p.hora ? ` · ${p.hora}` : ""}</span>
                {onImprimirComanda && (
                  <button
                    type="button"
                    onClick={() => onImprimirComanda(p.id)}
                    className="flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-300 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                    aria-label={`Imprimir comanda do pedido ${p.numero}`}
                  >
                    <Printer size={13} aria-hidden="true" /> Comanda
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {p.itens.map((i, idx) => (
                  <li key={idx} className="flex gap-2 text-[13px] text-slate-700 dark:text-slate-200">
                    <span className="min-w-[28px] font-black text-amber-700 dark:text-amber-300">{i.quantidade}×</span>
                    <span className="min-w-0 flex-1">
                      {i.nome}
                      {i.opcoes && <span className="block text-[11px] text-slate-500 dark:text-slate-400">{i.opcoes}</span>}
                    </span>
                    <span className="font-bold">{fmtBRL(i.subtotal)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
        {onImprimirComandas && (
          <button
            type="button"
            onClick={() => onImprimirComandas(conta)}
            className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 text-xs font-black text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-50 dark:hover:bg-slate-800"
          >
            <Printer size={15} aria-hidden="true" /> Imprimir comanda
          </button>
        )}
        <button
          type="button"
          onClick={() => onImprimirConta?.(conta)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 text-xs font-black text-slate-800 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50 dark:hover:bg-slate-700"
          title="Conferência da conta para levar ao cliente (não é documento fiscal)"
        >
          <ReceiptText size={15} aria-hidden="true" /> Imprimir conta
        </button>
        <button
          type="button"
          onClick={() => onFecharConta?.(conta)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/60 text-xs font-black text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
        >
          <CheckCircle size={15} aria-hidden="true" /> {nfceAtivo ? "Fechar + cupom fiscal" : "Fechar conta"}
        </button>
        {!nfceAtivo && (
          <p className="col-span-2 text-center text-[11px] text-slate-500 dark:text-slate-400">Cupom fiscal: configure em Notas Fiscais → NFC-e.</p>
        )}
      </div>
    </section>
  );
}
