import React, { useState } from "react";
import { Loader2, MapPin, Phone, RotateCcw, Search } from "lucide-react";
import { buscarClientePorTelefone } from "../../../services/pedidoService";

const inputCls = "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const fmt = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function dataCurta(iso) {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("pt-BR") : "";
}

// Delivery anotado no caixa: telefone busca o cliente (último pedido), nome,
// endereço e taxa de entrega. Os campos ficam no estado da Frente de caixa.
export default function ClienteDelivery({
  organizacaoId,
  nome, onNome,
  telefone, onTelefone,
  endereco, onEndereco,
  observacao, onObservacao,
  taxa, onTaxa,
  onRepetir,
  disabled = false,
}) {
  const [buscando, setBuscando] = useState(false);
  const [achado, setAchado] = useState(null);
  const [aviso, setAviso] = useState("");

  async function buscar() {
    const digitos = String(telefone || "").replace(/\D/g, "");
    if (digitos.length < 8) { setAviso("Digite o telefone com DDD."); return; }
    setBuscando(true);
    setAviso("");
    try {
      const cliente = await buscarClientePorTelefone(organizacaoId, digitos);
      setAchado(cliente);
      if (!cliente) { setAviso("Cliente novo: preencha nome e endereço."); return; }
      if (cliente.nome && !String(nome || "").trim()) onNome?.(cliente.nome);
      if (cliente.endereco && !String(endereco || "").trim()) onEndereco?.(cliente.endereco);
    } catch (e) {
      setAviso(e?.message || "Não foi possível buscar o cliente.");
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div id="cliente-delivery" className="mb-3 space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/50 p-2.5 dark:border-sky-500/30 dark:bg-sky-500/5">
      <p className="text-[9px] font-black uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">Delivery · cliente</p>
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Phone size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input aria-label="Telefone do cliente" placeholder="Telefone (busca o cliente)" inputMode="tel" maxLength={30}
            value={telefone} disabled={disabled}
            onChange={(e) => { onTelefone?.(e.target.value); setAchado(null); setAviso(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } }}
            onBlur={() => { if (String(telefone || "").replace(/\D/g, "").length >= 8 && !achado) buscar(); }}
            className={`${inputCls} pl-8 font-bold`} />
        </div>
        <button type="button" onClick={buscar} disabled={disabled || buscando} title="Buscar cliente pelo telefone"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-950">
          {buscando ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
        </button>
      </div>

      {achado && (
        <div className="rounded-lg border border-emerald-200 bg-white p-2 text-[11px] leading-snug text-slate-600 dark:border-emerald-500/30 dark:bg-slate-950 dark:text-slate-300">
          <p className="font-black text-emerald-700 dark:text-emerald-300">
            Cliente encontrado · {achado.pedidos} pedido(s)
          </p>
          <p>Último: {dataCurta(achado.ultimo_pedido_em)} · {fmt(achado.ultimo_total)}</p>
          {Array.isArray(achado.itens) && achado.itens.length > 0 && (
            <>
              <p className="truncate text-slate-500">{achado.itens.map((i) => `${i.qtd}x ${i.nome_produto}`).join(", ")}</p>
              <button type="button" onClick={() => onRepetir?.(achado.itens)} disabled={disabled}
                className="mt-1 flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-400">
                <RotateCcw size={12} /> Repetir último pedido
              </button>
            </>
          )}
        </div>
      )}
      {aviso && <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{aviso}</p>}

      <input aria-label="Nome do cliente" placeholder="Nome do cliente" maxLength={60} value={nome} disabled={disabled}
        onChange={(e) => onNome?.(e.target.value)} className={`${inputCls} font-bold`} />
      <div className="relative">
        <MapPin size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-slate-400" />
        <textarea aria-label="Endereço de entrega" placeholder="Endereço, número, bairro e referência" maxLength={300} rows={2}
          value={endereco} disabled={disabled} onChange={(e) => onEndereco?.(e.target.value)}
          className={`${inputCls} h-auto resize-none py-1.5 pl-8`} />
      </div>
      <div className="grid grid-cols-[1fr_110px] gap-1.5">
        <input aria-label="Observação do pedido" placeholder="Observação (ex.: sem cebola)" maxLength={500} value={observacao} disabled={disabled}
          onChange={(e) => onObservacao?.(e.target.value)} className={inputCls} />
        <label className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-950">
          Taxa
          <input aria-label="Taxa de entrega" type="number" min="0" max="999" step="0.5" inputMode="decimal" value={taxa} disabled={disabled}
            onChange={(e) => onTaxa?.(e.target.value)}
            className="w-full bg-transparent text-right text-sm font-black text-slate-800 outline-none dark:text-white" />
        </label>
      </div>
    </div>
  );
}
