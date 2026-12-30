import { ShoppingBag, Utensils, Armchair, ReceiptText, Zap, Bike } from "lucide-react";

// Modalidades atendidas no caixa. Delivery pelo caixa (pedido por telefone) usa a 042.
export const MODALIDADES_PDV = [
  { id: "pdv", label: "Venda direta", dica: "paga e entrega já", Icone: Zap },
  { id: "consumo_local", label: "Balcão", dica: "vai para a cozinha", Icone: Utensils },
  { id: "retirada", label: "Para viagem", dica: "cliente leva", Icone: ShoppingBag },
  { id: "mesa", label: "Mesa", dica: "lança na conta", Icone: Armchair },
  { id: "comanda", label: "Comanda", dica: "lança na comanda", Icone: ReceiptText },
  { id: "delivery", label: "Delivery", dica: "entrega no endereço", Icone: Bike },
];

// Pedido de balcão/viagem feito pelo atendente: dados do cliente (todos opcionais).
export function dadosClientePedido({ nome = "", telefone = "", observacao = "" } = {}) {
  const limpa = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  return { nome: limpa(nome, 60), telefone: limpa(telefone, 30), observacao: limpa(observacao, 500) };
}

// "Pagar na retirada": o pedido vai para a cozinha sem cobrar e fica em Contas abertas
// (usa o fluxo de comanda, com o nome do cliente como referência da conta).
// 040: Balcão / Para viagem pagos na retirada continuam com a modalidade e a senha,
// sem precisar da Comanda ligada.
export function podePagarNaRetirada(modalidade) {
  return modalidade === "consumo_local" || modalidade === "retirada";
}

/** Nome da conta aberta: "Mesa 3", "Comanda 12" ou "Balcão · Ana · senha 004". */
export function rotuloConta(conta) {
  if (!conta) return "";
  // A mesa é gravada pelo nome cadastrado ("Mesa 2", "Varanda 1"); só número vira "Mesa N".
  if (conta.tipo === "mesa") return /^\d+$/.test(String(conta.ref).trim()) ? `Mesa ${String(conta.ref).trim()}` : String(conta.ref ?? "");
  if (conta.tipo === "retirada") {
    const tipo = conta.modalidade === "retirada" ? "Para viagem" : "Balcão";
    const senhas = (conta.senhas || []).map((s) => String(s).padStart(3, "0"));
    return [tipo, conta.ref, senhas.length ? `senha ${senhas.join(", ")}` : null].filter(Boolean).join(" · ");
  }
  return `Comanda ${conta.ref}`;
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
