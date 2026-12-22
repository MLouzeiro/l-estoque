// Regras do pagamento e do acompanhamento de pedidos do catalogo publico (migration 031).

export const FORMAS_CATALOGO = [
  { id: "pix", label: "Pix", descricao: "Pague agora pelo app do banco" },
  { id: "dinheiro", label: "Dinheiro", descricao: "Pague na entrega ou retirada" },
  { id: "cartao", label: "Cartão", descricao: "Débito ou crédito na entrega ou retirada" },
];

const IDS = FORMAS_CATALOGO.map((f) => f.id);

export function normalizarFormasCatalogo(lista) {
  if (!Array.isArray(lista)) return [...IDS];
  const unicas = [...new Set(lista.map((f) => String(f || "").toLowerCase().trim()))];
  return IDS.filter((id) => unicas.includes(id));
}

export function rotuloForma(forma) {
  return FORMAS_CATALOGO.find((f) => f.id === forma)?.label || (forma ? String(forma) : "—");
}

/** Converte "50", "50,00" ou "R$ 1.234,50" em numero (ou null). */
export function lerValorReais(texto) {
  const limpo = String(texto ?? "").replace(/[^\d,.-]/g, "").trim();
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/** Valida o "troco para". Vazio = nao precisa de troco. */
export function validarTroco(textoTroco, total) {
  if (!String(textoTroco ?? "").trim()) return { ok: true, valor: null, troco: 0 };
  const valor = lerValorReais(textoTroco);
  if (valor === null) return { ok: false, erro: "Informe um valor válido para o troco." };
  const totalN = Number(total) || 0;
  if (valor < totalN) return { ok: false, erro: "O troco deve ser para um valor maior que o total." };
  return { ok: true, valor, troco: Math.round((valor - totalN) * 100) / 100 };
}

export const ETAPAS_ACOMPANHAMENTO = [
  { id: "recebido", label: "Pedido recebido" },
  { id: "em_preparo", label: "Em preparo" },
  { id: "pronto", label: "Pronto" },
  { id: "concluido", label: "Entregue" },
];

/**
 * Situacao do pedido para a tela publica.
 * Retorna { etapa, indice, cancelado, aguardandoLoja, pagamento }.
 */
export function situacaoPedido(pedido) {
  if (!pedido) return null;
  const op = pedido.status_operacional;
  const cancelado = op === "cancelado" || ["cancelada", "cancelado"].includes(pedido.status);
  const pago = pedido.pagamento_status === "pago";
  const forma = pedido.forma_escolhida || pedido.forma_pagamento || null;
  const delivery = pedido.modalidade === "delivery" || pedido.forma_entrega === "entrega";
  const mesa = Boolean(pedido.mesa_ref) || pedido.modalidade === "mesa" || pedido.forma_entrega === "mesa";

  let etapa = "recebido";
  if (op === "em_preparo") etapa = "em_preparo";
  else if (op === "pronto" || op === "em_entrega") etapa = "pronto";
  else if (op === "entregue" || op === "finalizado") etapa = "concluido";

  let pagamento = "pendente";
  if (pago) pagamento = "pago";
  else if (forma === "pix" && pedido.pix_informado_em) pagamento = "pix_informado";
  else if (mesa && forma !== "pix") pagamento = "na_mesa";
  else if (forma && forma !== "pix") pagamento = "na_entrega";

  return {
    etapa,
    indice: ETAPAS_ACOMPANHAMENTO.findIndex((e) => e.id === etapa),
    cancelado,
    aguardandoLoja: !cancelado && op === "aguardando_confirmacao",
    saiuParaEntrega: op === "em_entrega",
    delivery,
    mesa,
    pagamento,
    forma,
  };
}

const OP_PREPARO = ["em_preparo", "pronto", "em_entrega", "entregue", "finalizado"];
const OP_PRONTO = ["pronto", "em_entrega", "entregue", "finalizado"];
const OP_FIM = ["entregue", "finalizado"];

/**
 * Etapas da página pública do pedido, com { id, label, feito, atual }.
 * "Aguardando confirmação do pagamento" só aparece quando o cliente escolheu Pix.
 */
export function etapasPedido(pedido) {
  const sit = situacaoPedido(pedido);
  if (!sit) return [];
  const op = pedido.status_operacional;
  const pago = sit.pagamento === "pago";
  const etapas = [{ id: "recebido", label: "Pedido recebido", feito: true }];
  if (sit.forma === "pix") {
    etapas.push({
      id: "pagamento",
      label: pago ? "Pagamento confirmado" : "Aguardando confirmação do pagamento",
      feito: pago,
    });
  }
  etapas.push({ id: "em_preparo", label: "Em preparação", feito: OP_PREPARO.includes(op) });
  etapas.push({ id: "pronto", label: "Pronto", feito: OP_PRONTO.includes(op) });
  etapas.push({ id: "concluido", label: "Concluído", feito: OP_FIM.includes(op) });
  if (sit.cancelado) return etapas.map((e) => ({ ...e, atual: false }));
  const idxAtual = etapas.findIndex((e) => !e.feito);
  return etapas.map((e, i) => ({ ...e, atual: i === idxAtual }));
}

/** Pedido com Pix informado pelo cliente e ainda nao confirmado pelo caixa. */
export function pixAguardandoConfirmacao(pedido) {
  const det = pedido?.pagamento_detalhes || {};
  return (
    pedido?.origem === "online" &&
    pedido?.pagamento_status !== "pago" &&
    !["cancelada", "cancelado"].includes(pedido?.status) &&
    (det.forma_escolhida || pedido?.forma_pagamento) === "pix" &&
    !!det.pix_informado_em
  );
}

const CHAVE_LOCAL = "lsistema_meus_pedidos";

export function lembrarPedido(armazenamento, vendaId) {
  try {
    const lista = JSON.parse(armazenamento.getItem(CHAVE_LOCAL) || "[]");
    const nova = [vendaId, ...lista.filter((id) => id !== vendaId)].slice(0, 10);
    armazenamento.setItem(CHAVE_LOCAL, JSON.stringify(nova));
    return nova;
  } catch {
    return [vendaId];
  }
}
