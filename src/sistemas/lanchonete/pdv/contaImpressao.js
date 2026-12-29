// Conferência de conta (pré-conta) e comprovante de pagamento de mesa/comanda/balcão.
// Cupom NÃO fiscal: serve para o garçom levar a conta à mesa e para o cliente conferir.
import { rotuloConta } from "./modalidadesPdv";
import { resumirOpcoesSalvas } from "../../../utils/cardapioConfig";
import { LARGURAS_CUPOM, imprimirHtml, larguraCupomSalva } from "../cozinha/impressao";

const centavos = (v) => Math.round((Number(v) || 0) * 100);
const reais = (c) => Math.round(c) / 100;

const FORMAS = { dinheiro: "Dinheiro", pix: "Pix", debito: "Cartão de débito", credito: "Cartão de crédito" };

/** Junta os itens de todos os pedidos da conta (mesmo produto, opções e preço viram uma linha). */
export function montarResumoConta(vendas = []) {
  const mapa = new Map();
  let subtotal = 0;
  let desconto = 0;
  let taxa = 0;
  let total = 0;
  for (const v of Array.isArray(vendas) ? vendas : []) {
    desconto += centavos(v?.desconto);
    taxa += centavos(v?.taxa_servico);
    total += centavos(v?.total);
    for (const i of v?.venda_itens || v?.itens || []) {
      const qtd = Number(i?.qtd ?? i?.quantidade ?? 1) || 1;
      const unit = centavos(i?.preco_unitario ?? (Number(i?.subtotal) || 0) / qtd);
      const sub = i?.subtotal != null ? centavos(i.subtotal) : unit * qtd;
      const nome = String(i?.nome_produto ?? i?.nome ?? "Item");
      const opcoes = resumirOpcoesSalvas(i?.opcoes) || "";
      const chave = `${nome}|${opcoes}|${unit}`;
      const atual = mapa.get(chave) || { nome, opcoes, quantidade: 0, unitario: reais(unit), subtotalC: 0 };
      atual.quantidade += qtd;
      atual.subtotalC += sub;
      mapa.set(chave, atual);
      subtotal += sub;
    }
  }
  const itens = [...mapa.values()].map(({ subtotalC, ...r }) => ({ ...r, subtotal: reais(subtotalC) }));
  return { itens, subtotal: reais(subtotal), desconto: reais(desconto), taxa_servico: reais(taxa), total: reais(total) };
}

/** Valor por pessoa (arredondado para cima no centavo, para a soma nunca faltar). */
export function valorPorPessoa(total, pessoas) {
  const n = Math.floor(Number(pessoas) || 0);
  if (n < 2) return null;
  return Math.ceil(centavos(total) / n) / 100;
}

function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDataHora = (d = new Date()) =>
  d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * HTML do cupom. Sem `pagamento` = conferência (pré-conta); com `pagamento` = comprovante.
 * pagamento: { forma, recebido, troco }
 */
export function htmlConta(conta, resumo, { empresa = "", largura = "80mm", pagamento = null, pessoas = 0, agora = new Date() } = {}) {
  const papel = LARGURAS_CUPOM.includes(largura) ? largura : "80mm";
  const fonte = papel === "58mm" ? 11 : 13;
  const r = resumo || { itens: [], subtotal: 0, desconto: 0, taxa_servico: 0, total: Number(conta?.total) || 0 };
  const total = r.total || Number(conta?.total) || 0;
  const titulo = pagamento ? "COMPROVANTE DE PAGAMENTO" : "CONFERÊNCIA DE CONTA";
  const porPessoa = !pagamento ? valorPorPessoa(total, pessoas) : null;
  const linha = (rot, val, cls = "") => `<div class="lin ${cls}"><span>${esc(rot)}</span><span>${esc(val)}</span></div>`;

  const itens = r.itens
    .map((i) => `<div class="item">
      <div class="lin"><span>${esc(i.quantidade)}x ${esc(i.nome)}</span><span>${esc(fmtBRL(i.subtotal))}</span></div>
      ${i.opcoes ? `<div class="sub">${esc(i.opcoes)}</div>` : ""}
      ${i.quantidade > 1 ? `<div class="sub">${esc(fmtBRL(i.unitario))} cada</div>` : ""}
    </div>`)
    .join("");

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
<style>
  @page { size: ${papel} auto; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 3mm; width: ${papel}; font-family: "Courier New", ui-monospace, monospace; font-size: ${fonte}px; color: #000; }
  .c { text-align: center; }
  .emp { font-weight: bold; font-size: ${fonte + 1}px; }
  .tit { font-weight: bold; margin-top: 1mm; }
  .ref { font-size: ${Math.round(fonte * 1.6)}px; font-weight: bold; margin: 1mm 0; }
  .sep { border-top: 1px dashed #000; margin: 2mm 0; }
  .lin { display: flex; justify-content: space-between; gap: 2mm; }
  .item { margin-bottom: 1.2mm; }
  .sub { padding-left: 3mm; }
  .tot { font-weight: bold; font-size: ${fonte + 3}px; }
  .aviso { font-size: ${fonte - 2}px; margin-top: 2mm; }
</style></head><body>
  ${empresa ? `<div class="c emp">${esc(empresa)}</div>` : ""}
  <div class="c tit">${esc(titulo)}</div>
  <div class="c ref">${esc(conta?.rotulo || rotuloConta(conta))}</div>
  <div class="c">${esc(fmtDataHora(agora))} · ${esc(conta?.pedidos || 0)} pedido(s)</div>
  <div class="sep"></div>
  ${itens || '<div class="c">Sem itens</div>'}
  <div class="sep"></div>
  ${r.desconto > 0 || r.taxa_servico > 0 ? linha("Subtotal", fmtBRL(r.subtotal)) : ""}
  ${r.desconto > 0 ? linha("Desconto", `- ${fmtBRL(r.desconto)}`) : ""}
  ${r.taxa_servico > 0 ? linha("Taxa de serviço", fmtBRL(r.taxa_servico)) : ""}
  ${linha("TOTAL", fmtBRL(total), "tot")}
  ${porPessoa ? linha(`Dividido por ${Math.floor(pessoas)}`, `${fmtBRL(porPessoa)} cada`) : ""}
  ${pagamento ? `<div class="sep"></div>
  ${linha("Pago em", FORMAS[pagamento.forma] || pagamento.forma || "-")}
  ${pagamento.recebido != null ? linha("Recebido", fmtBRL(pagamento.recebido)) : ""}
  ${Number(pagamento.troco) > 0 ? linha("Troco", fmtBRL(pagamento.troco)) : ""}` : ""}
  <div class="sep"></div>
  <div class="c aviso">${pagamento ? "Obrigado pela preferência!" : "Confira os itens antes de pagar."}</div>
  <div class="c aviso"><b>NÃO É DOCUMENTO FISCAL</b></div>
</body></html>`;
}

/** Imprime a conferência ou o comprovante na térmica (mesma largura escolhida na cozinha). */
export function imprimirConta(conta, resumo, opcoes = {}) {
  return imprimirHtml(htmlConta(conta, resumo, { largura: larguraCupomSalva(), ...opcoes }), "Impressão da conta");
}
