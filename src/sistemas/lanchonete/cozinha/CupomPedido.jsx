import React, { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { htmlCupomPedido, imprimirPedido } from "./impressao";

/** Pré-visualização do cupom térmico (mesmo HTML usado na impressão). */
export default function CupomPedido({ pedido, empresa = "", largura = "80mm", className = "" }) {
  if (!pedido) return null;
  return (
    <iframe
      title="Pré-visualização do cupom"
      srcDoc={htmlCupomPedido(pedido, { empresa, largura })}
      className={`h-96 rounded-lg border border-slate-300 bg-white ${className}`}
      style={{ width: largura === "58mm" ? 240 : 320 }}
    />
  );
}

/** Botão "Imprimir" padrão para cards de pedido. */
export function BotaoImprimirPedido({ pedido, empresa = "", className = "", tamanho = "normal" }) {
  const [imprimindo, setImprimindo] = useState(false);

  async function imprimir() {
    if (imprimindo) return;
    setImprimindo(true);
    try {
      await imprimirPedido(pedido, { empresa });
    } catch (error) {
      alert(error?.message || "Não foi possível imprimir o pedido.");
    } finally {
      setImprimindo(false);
    }
  }

  const grande = tamanho === "grande";
  return (
    <button
      type="button"
      onClick={imprimir}
      disabled={imprimindo}
      aria-label="Imprimir pedido"
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-bold disabled:opacity-50 ${
        grande ? "min-h-[48px] px-4 text-base" : "px-4 py-2 text-sm"
      } ${className}`}
    >
      {imprimindo ? <Loader2 size={grande ? 20 : 16} className="animate-spin" /> : <Printer size={grande ? 20 : 16} />}
      Imprimir
    </button>
  );
}
