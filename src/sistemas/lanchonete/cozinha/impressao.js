// Impressão térmica de pedidos (80mm ou 58mm) via iframe oculto.
// Impressão silenciosa (sem a janela do navegador) só funciona no Chrome
// aberto com a opção --kiosk-printing e a térmica como impressora padrão.
import { identificacaoPedido, etiquetaModalidade, itensDoPedido, numeroPedido, formatarSenha } from "./pedidoCozinha";
import { formatarAgendamento, rotuloAgendamento } from "../../../utils/agendamento";

export const CHAVE_LARGURA_CUPOM = "lsys_cupom_largura";
export const LARGURAS_CUPOM = ["80mm", "58mm"];

export function larguraCupomSalva() {
  try {
    const valor = window.localStorage.getItem(CHAVE_LARGURA_CUPOM);
    return LARGURAS_CUPOM.includes(valor) ? valor : "80mm";
  } catch {
    return "80mm";
  }
}

export function salvarLarguraCupom(valor) {
  try {
    if (LARGURAS_CUPOM.includes(valor)) window.localStorage.setItem(CHAVE_LARGURA_CUPOM, valor);
  } catch {
    /* sem localStorage: segue com o padrão */
  }
}

function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const fmtBRL = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function fmtDataHora(valor) {
  const d = valor ? new Date(valor) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Monta o HTML completo do cupom (string), já escapado. */
export function htmlCupomPedido(pedido, { empresa = "", largura = "80mm" } = {}) {
  const papel = LARGURAS_CUPOM.includes(largura) ? largura : "80mm";
  const fonte = papel === "58mm" ? 11 : 13;
  const itens = itensDoPedido(pedido);
  const titulo = identificacaoPedido(pedido);
  const modalidade = etiquetaModalidade(pedido);
  const senha = pedido?.senha_chamada && !String(titulo).startsWith("#") ? `Senha #${formatarSenha(pedido.senha_chamada)}` : "";

  const linhasItens = itens
    .map(
      (item) => `
      <div class="item">
        <div class="linha"><b>${esc(item.quantidade)}x ${esc(item.nome)}</b></div>
        ${item.opcoes ? `<div class="sub">${esc(item.opcoes)}</div>` : ""}
        ${item.observacoes ? `<div class="obs">OBS: ${esc(item.observacoes)}</div>` : ""}
      </div>`,
    )
    .join("");

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pedido</title>
<style>
  @page { size: ${papel} auto; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 3mm; width: ${papel}; font-family: "Courier New", ui-monospace, monospace; font-size: ${fonte}px; color: #000; }
  .centro { text-align: center; }
  .empresa { font-weight: bold; font-size: ${fonte + 1}px; }
  .titulo { font-size: ${fonte * 2}px; font-weight: bold; margin: 2mm 0 1mm; }
  .sep { border-top: 1px dashed #000; margin: 2mm 0; }
  .item { margin-bottom: 1.5mm; }
  .sub { padding-left: 3mm; }
  .obs { padding-left: 3mm; font-weight: bold; text-transform: uppercase; }
  .total { display: flex; justify-content: space-between; font-weight: bold; font-size: ${fonte + 2}px; }
</style></head><body>
  ${empresa ? `<div class="centro empresa">${esc(empresa)}</div>` : ""}
  <div class="centro titulo">${esc(titulo)}</div>
  <div class="centro">${esc([modalidade, senha].filter(Boolean).join(" · "))}</div>
  <div class="centro">${esc(fmtDataHora(pedido?.created_at))}</div>
  ${pedido?.cliente ? `<div class="centro">${esc(pedido.cliente)}</div>` : ""}
  ${pedido?.agendado_para ? `<div class="centro titulo">${esc(`${rotuloAgendamento(pedido).toUpperCase()}: ${formatarAgendamento(pedido.agendado_para)}`)}</div>` : ""}
  <div class="sep"></div>
  ${linhasItens || '<div class="centro">Sem itens</div>'}
  ${pedido?.observacoes ? `<div class="sep"></div><div class="obs">OBS: ${esc(pedido.observacoes)}</div>` : ""}
  ${pedido?.total !== undefined && pedido?.total !== null ? `<div class="sep"></div>
  <div class="total"><span>TOTAL</span><span>${esc(fmtBRL(pedido.total))}</span></div>` : ""}
  <div class="centro" style="margin-top:2mm">${esc(numeroPedido(pedido?.id))}</div>
</body></html>`;
}

/** Imprime o pedido num iframe oculto. Retorna uma Promise resolvida após abrir a impressão. */
export function imprimirPedido(pedido, opcoes = {}) {
  if (!pedido) return Promise.reject(new Error("Pedido não encontrado para impressão."));
  return imprimirHtml(htmlCupomPedido(pedido, { largura: larguraCupomSalva(), ...opcoes }), "Impressão do pedido");
}

/** Imprime um HTML completo num iframe oculto (cupom do pedido, conta, comprovante). */
export function imprimirHtml(html, titulo = "Impressão") {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("Impressão indisponível."));
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.title = titulo;
    Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0", visibility: "hidden" });
    document.body.appendChild(iframe);

    const limpar = () => setTimeout(() => iframe.remove(), 1500);
    try {
      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          resolve();
        } catch (error) {
          reject(error);
        } finally {
          limpar();
        }
      }, 250);
    } catch (error) {
      limpar();
      reject(error);
    }
  });
}

export const EVENTO_IMPRIMIR_PEDIDO = "lsys:imprimir-pedido";

/** Dispara a impressão de um pedido por id (ouvido por CozinhaV2 e GerenciarPedidos). */
export function solicitarImpressaoPedido(vendaId) {
  window.dispatchEvent(new CustomEvent(EVENTO_IMPRIMIR_PEDIDO, { detail: { vendaId } }));
}
