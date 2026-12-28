// DANFE NFC-e (cupom fiscal impresso, 80mm/58mm) a partir do XML autorizado.
// Funções puras (lerNfceXml / htmlDanfeNfce) + impressão no navegador.

const TPAG = {
  "01": "Dinheiro",
  "03": "Cartão de crédito",
  "04": "Cartão de débito",
  "10": "Vale alimentação",
  "11": "Vale refeição",
  "17": "PIX",
  "20": "PIX",
  "99": "Outros",
};

function tagTexto(xml, nome) {
  const m = String(xml || "").match(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`));
  if (!m) return "";
  return m[1].replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1");
}

function blocos(xml, nome) {
  return String(xml || "").match(new RegExp(`<${nome}[\\s>][\\s\\S]*?</${nome}>`, "g")) || [];
}

function desescapar(s) {
  return String(s || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

const num = (v) => Number(v || 0);

/** Lê o nfeProc (ou NFe) e devolve os dados do DANFE. */
export function lerNfceXml(xml) {
  const texto = String(xml || "");
  if (!/<infNFe/.test(texto)) throw new Error("XML da NFC-e inválido.");
  const t = (bloco, nome) => desescapar(tagTexto(bloco, nome));
  const emit = tagTexto(texto, "emit");
  const ender = tagTexto(emit, "enderEmit");
  const ide = tagTexto(texto, "ide");
  const dest = tagTexto(texto, "dest");
  const tot = tagTexto(texto, "ICMSTot");
  const prot = tagTexto(texto, "infProt");
  const chave = (texto.match(/Id="NFe(\d{44})"/) || [])[1] || "";

  const itens = blocos(texto, "det").map((d) => {
    const p = tagTexto(d, "prod");
    return {
      codigo: t(p, "cProd"),
      descricao: t(p, "xProd"),
      quantidade: num(t(p, "qCom")),
      unidade: t(p, "uCom"),
      unitario: num(t(p, "vUnCom")),
      total: num(t(p, "vProd")),
      desconto: num(t(p, "vDesc")),
    };
  });

  const pagamentos = blocos(texto, "detPag").map((d) => ({
    forma: TPAG[t(d, "tPag")] || t(d, "xPag") || "Outros",
    valor: num(t(d, "vPag")),
  }));

  return {
    chave,
    numero: t(ide, "nNF"),
    serie: t(ide, "serie"),
    emissao: t(ide, "dhEmi"),
    homologacao: t(ide, "tpAmb") === "2",
    emitente: {
      cnpj: t(emit, "CNPJ"),
      ie: t(emit, "IE"),
      razao: t(emit, "xNome"),
      fantasia: t(emit, "xFant"),
      endereco: [t(ender, "xLgr"), t(ender, "nro"), t(ender, "xBairro"), `${t(ender, "xMun")}-${t(ender, "UF")}`]
        .filter(Boolean)
        .join(", "),
    },
    consumidor: dest ? { documento: t(dest, "CPF") || t(dest, "CNPJ"), nome: t(dest, "xNome") } : null,
    itens,
    totais: {
      produtos: num(t(tot, "vProd")),
      desconto: num(t(tot, "vDesc")),
      outros: num(t(tot, "vOutro")),
      total: num(t(tot, "vNF")),
    },
    pagamentos,
    troco: num(tagTexto(texto, "vTroco")),
    qrcode: desescapar(tagTexto(texto, "qrCode")),
    urlChave: t(texto, "urlChave"),
    protocolo: t(prot, "nProt"),
    autorizacao: t(prot, "dhRecbto"),
    infCpl: t(texto, "infCpl"),
  };
}

const brl = (v) => num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatarChave(chave) {
  return String(chave || "").replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatarDocumento(doc) {
  const d = String(doc || "").replace(/\D/g, "");
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  return d;
}

function dataHora(iso) {
  if (!iso) return "";
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}:${m[6]}` : String(iso);
}

/** HTML do DANFE NFC-e. `qrSvg` = SVG do QR Code (gerado fora, para manter esta função pura). */
export function htmlDanfeNfce(d, { largura = "80mm", qrSvg = "" } = {}) {
  const papel = largura === "58mm" ? "58mm" : "80mm";
  const fonte = papel === "58mm" ? 10 : 12;
  const lin = (a, b, cls = "") => `<div class="lin ${cls}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  const qtdItens = d.itens.length;
  const itens = d.itens
    .map(
      (i, n) => `<div class="item"><div>${String(n + 1).padStart(3, "0")} ${esc(i.codigo)} ${esc(i.descricao)}</div>
      <div class="lin"><span>${esc(String(i.quantidade).replace(".", ","))} ${esc(i.unidade)} x ${brl(i.unitario)}</span><span>${brl(i.total)}</span></div></div>`
    )
    .join("");
  const aviso = d.homologacao
    ? `<div class="c b sep2">EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO<br>SEM VALOR FISCAL</div>`
    : "";

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>NFC-e ${esc(d.numero)}</title>
<style>
  @page { size: ${papel} auto; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 3mm; width: ${papel}; font-family: Arial, Helvetica, sans-serif; font-size: ${fonte}px; color: #000; }
  .c { text-align: center; } .b { font-weight: bold; }
  .sep { border-top: 1px dashed #000; margin: 2mm 0; }
  .sep2 { margin: 2mm 0; }
  .lin { display: flex; justify-content: space-between; gap: 2mm; }
  .item { margin-bottom: 1mm; }
  .tot { font-weight: bold; font-size: ${fonte + 2}px; }
  .peq { font-size: ${fonte - 2}px; word-break: break-all; }
  .qr { display: flex; justify-content: center; margin: 2mm 0; }
  .qr svg { width: 32mm; height: 32mm; }
</style></head><body>
  <div class="c b">${esc(d.emitente.fantasia || d.emitente.razao)}</div>
  ${d.emitente.fantasia ? `<div class="c">${esc(d.emitente.razao)}</div>` : ""}
  <div class="c">CNPJ ${esc(formatarDocumento(d.emitente.cnpj))} · IE ${esc(d.emitente.ie)}</div>
  <div class="c peq">${esc(d.emitente.endereco)}</div>
  <div class="sep"></div>
  <div class="c b">DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA</div>
  ${aviso}
  <div class="sep"></div>
  ${itens}
  <div class="sep"></div>
  ${lin("Qtde. total de itens", String(qtdItens))}
  ${d.totais.desconto || d.totais.outros ? lin("Valor total R$", brl(d.totais.produtos)) : ""}
  ${d.totais.desconto ? lin("Desconto R$", brl(d.totais.desconto)) : ""}
  ${d.totais.outros ? lin("Acréscimos (taxa de serviço) R$", brl(d.totais.outros)) : ""}
  ${lin("Valor a pagar R$", brl(d.totais.total), "tot")}
  ${lin("FORMA DE PAGAMENTO", "VALOR PAGO R$", "b")}
  ${d.pagamentos.map((p) => lin(p.forma, brl(p.valor))).join("")}
  ${d.troco ? lin("Troco R$", brl(d.troco)) : ""}
  <div class="sep"></div>
  <div class="c b">Consulte pela Chave de Acesso em</div>
  <div class="c peq">${esc(d.urlChave)}</div>
  <div class="c peq b">${esc(formatarChave(d.chave))}</div>
  <div class="sep"></div>
  <div class="c">${d.consumidor?.documento ? `CONSUMIDOR - CPF/CNPJ ${esc(formatarDocumento(d.consumidor.documento))}` : "CONSUMIDOR NÃO IDENTIFICADO"}</div>
  <div class="sep"></div>
  <div class="c b">NFC-e nº ${esc(d.numero)} Série ${esc(d.serie)} ${esc(dataHora(d.emissao))}</div>
  <div class="c">Protocolo de autorização: ${esc(d.protocolo)}</div>
  <div class="c">Data de autorização: ${esc(dataHora(d.autorizacao))}</div>
  ${aviso}
  <div class="qr">${qrSvg}</div>
  ${d.infCpl ? `<div class="c peq">${esc(d.infCpl)}</div>` : ""}
</body></html>`;
}

/** Gera o SVG do QR Code (carregado sob demanda para não pesar o PDV). */
export async function qrSvgDe(texto) {
  const [{ createElement }, { renderToStaticMarkup }, { default: QRCode }] = await Promise.all([
    import("react"),
    import("react-dom/server"),
    import("react-qr-code"),
  ]);
  return renderToStaticMarkup(createElement(QRCode, { value: texto, size: 256, level: "M" }));
}

export async function imprimirDanfeNfce(xml) {
  const { imprimirHtml, larguraCupomSalva } = await import("../lanchonete");
  const dados = lerNfceXml(xml);
  const qrSvg = dados.qrcode ? await qrSvgDe(dados.qrcode) : "";
  return imprimirHtml(htmlDanfeNfce(dados, { largura: larguraCupomSalva(), qrSvg }), "Impressão da NFC-e");
}

export function baixarXmlNfce(xml, chave) {
  const blob = new Blob([xml], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `NFCe-${chave || "nota"}.xml`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
