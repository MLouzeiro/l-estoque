// Helpers de apresentação de pedidos para a cozinha, /pedidos e impressão.
import { resumirOpcoesSalvas } from "../../../utils/cardapioConfig";

export const ETIQUETA_MODALIDADE = {
  pdv: "Venda direta",
  consumo_local: "Balcão",
  retirada: "Viagem",
  mesa: "Mesa",
  comanda: "Comanda",
  delivery: "Delivery",
};

export function etiquetaModalidade(pedido) {
  if (pedido?.mesa_ref) return "Mesa";
  if (pedido?.comanda_ref) return "Comanda";
  return ETIQUETA_MODALIDADE[pedido?.modalidade] || pedido?.modalidade || "";
}

/** Número curto do pedido, igual em PDV, cupom, cozinha e /pedidos: "#" + 8 primeiros caracteres do id. */
/** Senha sempre com 3 dígitos, igual ao modal do PDV (001, 002…). */
export function formatarSenha(senha) {
  const t = String(senha ?? "").trim();
  return /^\d+$/.test(t) ? t.padStart(3, "0") : t;
}

export function numeroPedido(id) {
  return `#${String(id ?? "").slice(0, 8).toUpperCase()}`;
}

function nomeMesa(ref) {
  const texto = String(ref ?? "").trim();
  return /^mesa\b/i.test(texto) ? texto : `Mesa ${texto}`;
}

/** Título curto e grande que a equipe chama: senha, mesa, comanda ou modalidade. */
export function identificacaoPedido(pedido) {
  if (pedido?.mesa_ref) return nomeMesa(pedido.mesa_ref);
  if (pedido?.comanda_ref) return `Comanda ${pedido.comanda_ref}`;
  if (pedido?.senha_chamada) return `#${formatarSenha(pedido.senha_chamada)}`;
  if (pedido?.modalidade === "retirada") return "Viagem";
  if (pedido?.modalidade === "delivery") return "Delivery";
  if (pedido?.modalidade === "consumo_local") return "Balcão";
  return numeroPedido(pedido?.id);
}

export function normalizarItemCozinha(item) {
  const opcoes = resumirOpcoesSalvas(item?.opcoes);
  return {
    id: item?.id,
    nome: String(item?.nome ?? item?.nome_produto ?? "Item"),
    quantidade: Number(item?.quantidade ?? item?.qtd ?? 1) || 1,
    opcoes: opcoes || "",
    observacoes: String(item?.observacoes ?? "").trim(),
    subtotal: Number(item?.subtotal ?? 0) || 0,
  };
}

export function itensDoPedido(pedido) {
  const lista = pedido?.itens || pedido?.venda_itens || [];
  return Array.isArray(lista) ? lista.map(normalizarItemCozinha) : [];
}

export function minutosDesde(data, agora = Date.now()) {
  const t = new Date(data).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((agora - t) / 60000));
}

export function formatarCronometro(data, agora = Date.now()) {
  const t = new Date(data).getTime();
  if (!Number.isFinite(t)) return "--:--";
  const seg = Math.max(0, Math.floor((agora - t) / 1000));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  const dois = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${dois(m)}:${dois(s)}` : `${dois(m)}:${dois(s)}`;
}

/** Erro do banco quando o pedido de conta (mesa/comanda) ainda não foi pago. */
export function erroDePagamento(error) {
  return /pagamento/i.test(String(error?.message || ""));
}
