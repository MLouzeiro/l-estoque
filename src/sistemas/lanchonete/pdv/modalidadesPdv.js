import { ShoppingBag, Utensils, Armchair, ReceiptText, Zap } from "lucide-react";

// Modalidades atendidas no caixa (delivery segue pelo catálogo/pedidos).
export const MODALIDADES_PDV = [
  { id: "pdv", label: "Venda direta", dica: "paga e entrega já", Icone: Zap },
  { id: "consumo_local", label: "Balcão", dica: "vai para a cozinha", Icone: Utensils },
  { id: "retirada", label: "Para viagem", dica: "cliente leva", Icone: ShoppingBag },
  { id: "mesa", label: "Mesa", dica: "lança na conta", Icone: Armchair },
  { id: "comanda", label: "Comanda", dica: "lança na comanda", Icone: ReceiptText },
];

// Pedido de balcão/viagem feito pelo atendente: dados do cliente (todos opcionais).
export function dadosClientePedido({ nome = "", telefone = "", observacao = "" } = {}) {
  const limpa = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  return { nome: limpa(nome, 60), telefone: limpa(telefone, 30), observacao: limpa(observacao, 500) };
}

// "Pagar na retirada": o pedido vai para a cozinha sem cobrar e fica em Contas abertas
// (usa o fluxo de comanda, com o nome do cliente como referência da conta).
export function podePagarNaRetirada(modalidade, modalidadesConfig = null) {
  if (modalidade !== "consumo_local" && modalidade !== "retirada") return false;
  return !Array.isArray(modalidadesConfig) || modalidadesConfig.includes("comanda");
}

export function refContaRetirada(nome) {
  return String(nome ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
}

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
