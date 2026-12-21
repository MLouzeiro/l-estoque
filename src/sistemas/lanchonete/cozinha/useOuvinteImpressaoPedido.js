import { useEffect, useRef } from "react";
import { EVENTO_IMPRIMIR_PEDIDO, imprimirPedido } from "./impressao";

/**
 * Ouve o evento global "lsys:imprimir-pedido" (detail.vendaId) e imprime o pedido
 * encontrado por `buscarPedido(vendaId)`.
 */
export function useOuvinteImpressaoPedido(buscarPedido, empresa = "") {
  const buscarRef = useRef(buscarPedido);
  const empresaRef = useRef(empresa);

  useEffect(() => {
    buscarRef.current = buscarPedido;
    empresaRef.current = empresa;
  });

  useEffect(() => {
    function aoSolicitar(evento) {
      const vendaId = evento?.detail?.vendaId;
      if (!vendaId) return;
      const pedido = buscarRef.current?.(vendaId);
      if (!pedido) return;
      imprimirPedido(pedido, { empresa: empresaRef.current }).catch(() => {});
    }
    window.addEventListener(EVENTO_IMPRIMIR_PEDIDO, aoSolicitar);
    return () => window.removeEventListener(EVENTO_IMPRIMIR_PEDIDO, aoSolicitar);
  }, []);
}
