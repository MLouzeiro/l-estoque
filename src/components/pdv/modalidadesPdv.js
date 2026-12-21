import { ShoppingBag, Utensils, Armchair, ReceiptText, Zap } from "lucide-react";

// Modalidades atendidas no caixa (delivery segue pelo catálogo/pedidos).
export const MODALIDADES_PDV = [
  { id: "pdv", label: "Venda direta", Icone: Zap },
  { id: "consumo_local", label: "Balcão", Icone: Utensils },
  { id: "retirada", label: "Para viagem", Icone: ShoppingBag },
  { id: "mesa", label: "Mesa", Icone: Armchair },
  { id: "comanda", label: "Comanda", Icone: ReceiptText },
];

export function modalidadeLancaNaConta(id) {
  return id === "mesa" || id === "comanda";
}

export function validarComandaRef(valor) {
  const texto = String(valor ?? "").trim();
  return texto.length >= 1 && texto.length <= 20;
}

export function tempoDesde(iso, agora = Date.now()) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.max(0, Math.floor((agora - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `há ${h}h${String(resto).padStart(2, "0")}` : `há ${h}h`;
}
