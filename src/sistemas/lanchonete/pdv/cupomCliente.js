// Cupom que o cliente recebe ao pagar no caixa: nenhum, comprovante (não fiscal) ou NFC-e.
// A escolha fica salva por empresa neste navegador (cada caixa tem a sua impressora).
import { resumirOpcoesSalvas } from "../../../utils/cardapioConfig";

export const TIPOS_CUPOM = [
  { id: "nenhum", label: "Sem cupom" },
  { id: "comprovante", label: "Comprovante" },
  { id: "nfce", label: "Cupom fiscal" },
];

const IDS = TIPOS_CUPOM.map((t) => t.id);
const chave = (orgId) => `lsys_cupom_cliente:${orgId || "sem-empresa"}`;

/** Escolha válida para agora: NFC-e só vale com emissor configurado. */
export function cupomEfetivo(escolha, { nfceAtivo = false } = {}) {
  if (escolha === "nfce") return nfceAtivo ? "nfce" : "comprovante";
  if (IDS.includes(escolha)) return escolha;
  return nfceAtivo ? "nfce" : "nenhum";
}

export function lerCupomSalvo(orgId) {
  try {
    const v = globalThis.localStorage?.getItem(chave(orgId));
    return IDS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

export function salvarCupom(orgId, valor) {
  if (!IDS.includes(valor)) return;
  try {
    globalThis.localStorage?.setItem(chave(orgId), valor);
  } catch {
    /* navegador sem armazenamento: só não lembra a escolha */
  }
}

const centavos = (v) => Math.round((Number(v) || 0) * 100);

/**
 * Monta os dados do comprovante a partir do carrinho (antes de limpar), no formato de htmlConta.
 * Retorna { conta, resumo, pagamento }.
 */
export function montarComprovanteVenda({
  carrinho = [],
  totais = {},
  forma = "dinheiro",
  recebido = null,
  titulo = "Venda",
} = {}) {
  let subC = 0;
  const itens = (Array.isArray(carrinho) ? carrinho : []).map((i) => {
    const quantidade = Number(i?.qtd) || 1;
    const unitC = centavos(i?.preco);
    subC += unitC * quantidade;
    return {
      nome: String(i?.nome || "Item"),
      opcoes: [i?.resumo || resumirOpcoesSalvas(i?.opcoes) || "", i?.observacao || ""].filter(Boolean).join(" · "),
      quantidade,
      unitario: unitC / 100,
      subtotal: (unitC * quantidade) / 100,
    };
  });
  const descC = centavos(totais.desconto);
  const taxaC = centavos(totais.taxa_servico);
  const totalC = totais.total != null ? centavos(totais.total) : Math.max(0, subC - descC + taxaC);
  const recebidoN = recebido == null || recebido === "" ? null : Number(recebido);
  const troco = forma === "dinheiro" && Number.isFinite(recebidoN) ? Math.max(0, centavos(recebidoN) - totalC) / 100 : 0;
  return {
    conta: { rotulo: titulo, pedidos: 1, total: totalC / 100 },
    resumo: { itens, subtotal: subC / 100, desconto: descC / 100, taxa_servico: taxaC / 100, total: totalC / 100 },
    pagamento: { forma, recebido: forma === "dinheiro" && Number.isFinite(recebidoN) ? recebidoN : null, troco },
  };
}
