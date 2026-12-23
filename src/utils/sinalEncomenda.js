// Sinal (entrada) das encomendas do catálogo (migration 037). Funções puras, sem Supabase.

export const PERCENTUAIS_SINAL = [0, 30, 50, 100];

const cent = (v) => Math.round((Number(v) || 0) * 100);
const reais = (c) => c / 100;

export function normalizarPercentualSinal(valor) {
  const n = Math.round(Number(valor) || 0);
  return Math.min(100, Math.max(0, n));
}

export function rotuloPercentualSinal(pct) {
  const p = normalizarPercentualSinal(pct);
  if (p === 0) return "Sem sinal";
  if (p === 100) return "Pagamento total antecipado (100%)";
  return `Sinal de ${p}%`;
}

/** Mesmo arredondamento do servidor: round(total * pct / 100, 2). */
export function calcularSinal(total, pct) {
  const p = normalizarPercentualSinal(pct);
  if (p <= 0 || !(Number(total) > 0)) return { sinal: 0, restante: reais(cent(total)) };
  const sinalC = Math.round((cent(total) * p) / 100);
  return { sinal: reais(sinalC), restante: reais(cent(total) - sinalC) };
}

/**
 * Situação do sinal de um pedido (aceita o registro de vendas ou o JSON público).
 * Retorna null quando o pedido não tem sinal.
 */
export function situacaoSinal(pedido) {
  const valor = Number(pedido?.sinal_valor) || 0;
  if (valor <= 0) return null;
  const pago = Boolean(pedido.sinal_pago_em);
  const restante = reais(Math.max(cent(pedido.total) - cent(valor), 0));
  return {
    valor,
    restante,
    pago,
    informado: !pago && Boolean(pedido.sinal_informado_em),
    status: pago ? "pago" : pedido.sinal_informado_em ? "informado" : "pendente",
  };
}

/** Quanto ainda falta receber do pedido (total menos o sinal já confirmado). */
export function valorAReceber(pedido) {
  const s = situacaoSinal(pedido);
  return s?.pago ? s.restante : reais(cent(pedido?.total));
}

export function sinalAguardandoConfirmacao(pedido) {
  return situacaoSinal(pedido)?.status === "informado";
}
