import React, { useEffect, useState } from "react";
import {
  X, Armchair, ReceiptText, Loader2, Banknote, Wallet, CreditCard, CheckCircle, RefreshCw, Clock,
} from "lucide-react";
import { calcularTroco, parseValorMonetario } from "../../../utils/pdvCalculos";
import { tempoDesde } from "./modalidadesPdv";

const fmtBRL = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const PAGAMENTOS = [
  { id: "dinheiro", label: "Dinheiro", Icone: Banknote },
  { id: "pix", label: "Pix", Icone: Wallet },
  { id: "debito", label: "Débito", Icone: CreditCard },
  { id: "credito", label: "Crédito", Icone: CreditCard },
];


function FecharContaModal({ conta, onCancelar, onConfirmar, processando }) {
  const [forma, setForma] = useState("dinheiro");
  const [recebido, setRecebido] = useState(Number(conta.total || 0).toFixed(2));
  const total = Number(conta.total || 0);
  const troco = forma === "dinheiro" ? calcularTroco(total, recebido) : 0;
  const insuficiente = forma === "dinheiro" && recebido.trim() !== "" && parseValorMonetario(recebido) < total;

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !processando) onCancelar(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancelar, processando]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="pdv-fechar-conta">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0b111b]">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 id="pdv-fechar-conta" className="font-black text-slate-800 dark:text-white">
            Fechar {conta.tipo === "mesa" ? "mesa" : "comanda"} {conta.ref}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{conta.pedidos} pedido(s)</p>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="flex items-end justify-between rounded-xl border border-emerald-500/15 bg-emerald-500/10 px-3.5 py-2.5">
            <span className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">Total</span>
            <span className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{fmtBRL(total)}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {PAGAMENTOS.map((pg) => { const { id, label } = pg; const Icone = pg.Icone; return (
              <button
                key={id}
                type="button"
                onClick={() => setForma(id)}
                aria-pressed={forma === id}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg border text-[10px] font-bold ${
                  forma === id
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
                }`}
              >
                <Icone size={15} aria-hidden="true" /> {label}
              </button>
            ); })}
          </div>
          {forma === "dinheiro" && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/60">
              <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Recebido (R$)
                <input
                  type="text"
                  inputMode="decimal"
                  value={recebido}
                  onChange={(e) => setRecebido(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-2 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <div className="text-right text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Troco
                <p className={`mt-2 text-lg font-black ${troco > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>{fmtBRL(troco)}</p>
              </div>
            </div>
          )}
          {insuficiente && <p className="text-xs font-bold text-red-600 dark:text-red-400">Valor recebido menor que o total.</p>}
        </div>
        <div className="flex gap-2 px-5 pb-5">
          <button
            type="button"
            onClick={onCancelar}
            disabled={processando}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Voltar
          </button>
          <button
            type="button"
            disabled={processando || insuficiente}
            onClick={() => onConfirmar({ formaPagamento: forma, valorRecebido: forma === "dinheiro" && recebido.trim() ? parseValorMonetario(recebido) : null })}
            className="flex min-h-[44px] flex-[1.4] items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-black uppercase tracking-wide text-white hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-800"
          >
            {processando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
            {processando ? "Fechando..." : "Receber e fechar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ContasAbertasDrawer({ aberto, contas = [], carregando = false, erro = "", onFechar, onRecarregar, onFecharConta }) {
  const [contaSelecionada, setContaSelecionada] = useState(null);
  const [processando, setProcessando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    if (!aberto) return undefined;
    setAgora(Date.now());
    const id = setInterval(() => setAgora(Date.now()), 60000);
    const onKey = (e) => { if (e.key === "Escape" && !contaSelecionada) onFechar?.(); };
    window.addEventListener("keydown", onKey);
    return () => { clearInterval(id); window.removeEventListener("keydown", onKey); };
  }, [aberto, contaSelecionada, onFechar]);

  if (!aberto) return null;

  async function confirmar(pagamento) {
    if (!contaSelecionada) return;
    setProcessando(true);
    try {
      const ok = await onFecharConta?.(contaSelecionada, pagamento);
      if (ok !== false) setContaSelecionada(null);
    } finally {
      setProcessando(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" onClick={onFechar} aria-hidden="true" />
      <aside
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0b111b]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdv-contas-titulo"
      >
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 id="pdv-contas-titulo" className="font-black text-slate-800 dark:text-white">Contas abertas</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Mesas e comandas com consumo a receber</p>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={onRecarregar} disabled={carregando} title="Atualizar" aria-label="Atualizar contas" className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
              <RefreshCw size={17} className={carregando ? "animate-spin" : ""} />
            </button>
            <button type="button" onClick={onFechar} aria-label="Fechar" className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
              <X size={19} />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {erro ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">{erro}</p>
          ) : carregando && contas.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500 dark:text-slate-400"><Loader2 size={16} className="animate-spin" /> Carregando contas...</div>
          ) : contas.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-200 py-16 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhuma conta aberta agora.
            </div>
          ) : (
            <ul className="space-y-2">
              {contas.map((conta) => {
                const Icone = conta.tipo === "mesa" ? Armchair : ReceiptText;
                return (
                  <li key={`${conta.tipo}:${conta.ref}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Icone size={19} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-black text-slate-800 dark:text-white">
                        {conta.tipo === "mesa" ? "Mesa" : "Comanda"} {conta.ref}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        {conta.pedidos} pedido(s) · <Clock size={11} aria-hidden="true" /> {tempoDesde(conta.aberta_desde, agora)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-emerald-700 dark:text-emerald-300">{fmtBRL(conta.total)}</p>
                      <button
                        type="button"
                        onClick={() => setContaSelecionada(conta)}
                        className="mt-1 min-h-[44px] rounded-lg bg-emerald-500 px-3 text-xs font-black uppercase text-white hover:bg-emerald-400"
                      >
                        Fechar conta
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
      {contaSelecionada && (
        <FecharContaModal
          conta={contaSelecionada}
          processando={processando}
          onCancelar={() => setContaSelecionada(null)}
          onConfirmar={confirmar}
        />
      )}
    </>
  );
}
