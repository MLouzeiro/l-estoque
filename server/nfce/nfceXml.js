// NFC-e (modelo 65, leiaute 4.00) — montagem do XML, chave de acesso,
// QR Code e envelopes SOAP. Funções puras (sem rede) para facilitar teste.
//
// Escopo atual: emitente do Simples Nacional / MEI (CSOSN), venda presencial
// ao consumidor final dentro do estado. Regime normal (CST) ainda não.

import { createHash } from "node:crypto";
import process from "node:process";

export const NS_NFE = "http://www.portalfiscal.inf.br/nfe";
export const VERSAO = "4.00";
export const TEXTO_HOMOLOGACAO =
  "NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL";

export const CODIGO_UF = {
  RO: "11", AC: "12", AM: "13", RR: "14", PA: "15", AP: "16", TO: "17",
  MA: "21", PI: "22", CE: "23", RN: "24", PB: "25", PE: "26", AL: "27",
  SE: "28", BA: "29", MG: "31", ES: "32", RJ: "33", SP: "35", PR: "41",
  SC: "42", RS: "43", MS: "50", MT: "51", GO: "52", DF: "53",
};

// Web services de NFC-e por UF. Maranhão é autorizado pela SVRS.
// URLs de consulta (QR Code / urlChave) são da Sefaz da UF e podem ser
// trocadas por variável de ambiente se a Sefaz mudar o endereço.
const SVRS = {
  homologacao: {
    autorizacao: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    evento: "https://nfce-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    status: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
    consulta: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  },
  producao: {
    autorizacao: "https://nfce.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    evento: "https://nfce.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    status: "https://nfce.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
    consulta: "https://nfce.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  },
};

export const CONFIG_UF = {
  MA: {
    ws: SVRS,
    qrcode: {
      homologacao: "http://www.hom.nfce.sefaz.ma.gov.br/portal/consultarNFCe.jsp",
      producao: "http://www.nfce.sefaz.ma.gov.br/portal/consultarNFCe.jsp",
    },
    urlChave: {
      homologacao: "www.sefaz.ma.gov.br/nfce/consulta",
      producao: "www.sefaz.ma.gov.br/nfce/consulta",
    },
  },
};

export function erroNfce(mensagem, status = 400) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

export function soDigitos(v) {
  return String(v ?? "").replace(/\D/g, "");
}

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function texto(s, max) {
  return esc(String(s ?? "").normalize("NFC").slice(0, max));
}

const centavos = (v) => Math.round(Number(v || 0) * 100);
const dec2 = (c) => (c / 100).toFixed(2);

/** Endereços da UF, com override por env (NFCE_URL_QRCODE_HOMOLOGACAO etc.). */
export function urlsDaUf(uf, ambiente, env = process.env) {
  const cfg = CONFIG_UF[String(uf || "").toUpperCase()];
  if (!cfg) {
    throw erroNfce(`NFC-e ainda não configurada para a UF ${uf || "(vazia)"}. Hoje atendemos o Maranhão (MA).`);
  }
  const amb = ambiente === "producao" ? "producao" : "homologacao";
  const sufixo = amb.toUpperCase();
  return {
    ...cfg.ws[amb],
    qrcode: env[`NFCE_URL_QRCODE_${sufixo}`] || cfg.qrcode[amb],
    urlChave: env[`NFCE_URL_CHAVE_${sufixo}`] || cfg.urlChave[amb],
  };
}

/** Dígito verificador da chave de acesso (módulo 11, pesos 2..9). */
export function digitoChave(chave43) {
  const d = soDigitos(chave43);
  if (d.length !== 43) throw erroNfce("Chave sem 43 dígitos para calcular o DV.");
  let soma = 0;
  let peso = 2;
  for (let i = d.length - 1; i >= 0; i--) {
    soma += Number(d[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function montarChave({ cUF, aamm, cnpj, serie, nNF, tpEmis = 1, cNF }) {
  const base =
    String(cUF).padStart(2, "0") +
    String(aamm).padStart(4, "0") +
    soDigitos(cnpj).padStart(14, "0") +
    "65" +
    String(serie).padStart(3, "0") +
    String(nNF).padStart(9, "0") +
    String(tpEmis) +
    String(cNF).padStart(8, "0");
  return base + digitoChave(base);
}

/** CRT a partir do regime do emitente fiscal. */
export function crtDoRegime(regime) {
  if (regime === "mei") return 4;
  if (regime === "simples") return 1;
  return 3;
}

/** Meio de pagamento (tPag) a partir da forma usada no PDV. */
export function tPagDaForma(forma) {
  const f = String(forma || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (f.includes("dinheiro") || f.includes("especie")) return "01";
  if (f.includes("debito")) return "04";
  if (f.includes("credito") || f.includes("cartao")) return "03";
  if (f.includes("pix")) return "20";
  if (f.includes("vale") && f.includes("refei")) return "11";
  if (f.includes("vale") && f.includes("alimen")) return "10";
  return "99";
}

/** Distribui `totalCentavos` proporcionalmente às bases (em centavos). */
export function ratear(totalCentavos, bases) {
  const soma = bases.reduce((a, b) => a + b, 0);
  if (!totalCentavos || !soma) return bases.map(() => 0);
  const partes = bases.map((b) => Math.floor((totalCentavos * b) / soma));
  let sobra = totalCentavos - partes.reduce((a, b) => a + b, 0);
  for (let i = partes.length - 1; sobra > 0; i = (i - 1 + partes.length) % partes.length) {
    partes[i] += 1;
    sobra -= 1;
  }
  return partes;
}

/** Data/hora em Brasília (UTC-03:00), formato exigido pela Sefaz. */
export function dataHoraBrasilia(data = new Date()) {
  const local = new Date(data.getTime() - 3 * 3600 * 1000);
  return local.toISOString().slice(0, 19) + "-03:00";
}

/** Valida o emitente e devolve a lista do que falta (vazia = ok). */
export function pendenciasEmitente(emitente = {}) {
  const falta = [];
  if (soDigitos(emitente.cnpj).length !== 14) falta.push("CNPJ");
  if (!soDigitos(emitente.inscricao_estadual)) falta.push("Inscrição estadual");
  if (!emitente.razao_social) falta.push("Razão social");
  if (!emitente.endereco) falta.push("Endereço");
  if (!emitente.numero) falta.push("Número do endereço");
  if (!emitente.bairro) falta.push("Bairro");
  if (!emitente.municipio) falta.push("Município");
  if (soDigitos(emitente.municipio_codigo).length !== 7) falta.push("Código IBGE do município");
  if (!CODIGO_UF[String(emitente.uf || "").toUpperCase()]) falta.push("UF");
  if (soDigitos(emitente.cep).length !== 8) falta.push("CEP");
  if (!["mei", "simples"].includes(emitente.regime_tributario)) {
    falta.push("Regime Simples Nacional ou MEI (regime normal ainda não é emitido pela NFC-e do sistema)");
  }
  return falta;
}

/**
 * Prepara os itens: valores em centavos, rateio de desconto e taxa de serviço
 * e dados fiscais (produto → padrão do emitente).
 */
export function prepararItens({ venda, itens, emitente }) {
  if (!itens?.length) throw erroNfce("Venda sem itens para emitir a NFC-e.");
  const linhas = itens.map((it, i) => {
    const qtd = Number(it.qtd ?? it.quantidade ?? 0);
    const unit = Number(it.preco_unitario ?? 0);
    if (!(qtd > 0)) throw erroNfce(`Item ${i + 1} com quantidade inválida.`);
    const produto = it.produto || it.produtos || {};
    return {
      nome: [it.nome_produto, it.opcoes ? descreverOpcoes(it.opcoes) : ""].filter(Boolean).join(" "),
      codigo: produto.codigo || (it.produto_id ? String(it.produto_id).slice(0, 8) : `ITEM${i + 1}`),
      ncm: soDigitos(produto.ncm || emitente.nfce_ncm_padrao),
      cest: soDigitos(produto.cest),
      cfop: soDigitos(produto.cfop || emitente.nfce_cfop_padrao || "5102"),
      csosn: soDigitos(produto.csosn || emitente.nfce_csosn_padrao || "102"),
      origem: String(produto.origem ?? 0),
      unidade: String(produto.sigla || "UN").toUpperCase().slice(0, 6),
      qtd,
      unit,
      vProd: Math.round(qtd * unit * 100),
    };
  });

  const semNcm = linhas.filter((l) => l.ncm.length !== 8).map((l) => l.nome);
  if (semNcm.length) {
    throw erroNfce(`Informe o NCM (8 dígitos) no produto ou um NCM padrão na configuração da NFC-e: ${semNcm.join(", ")}.`);
  }
  const cfopRuim = linhas.find((l) => !/^5\d{3}$/.test(l.cfop));
  if (cfopRuim) throw erroNfce(`CFOP inválido para NFC-e (${cfopRuim.cfop}). Use um CFOP de venda dentro do estado, ex.: 5102.`);
  const csosnOk = ["102", "103", "300", "400", "500"];
  const csosnRuim = linhas.find((l) => !csosnOk.includes(l.csosn));
  if (csosnRuim) throw erroNfce(`CSOSN ${csosnRuim.csosn} não suportado. Use 102, 103, 300, 400 ou 500.`);

  const somaProd = linhas.reduce((a, l) => a + l.vProd, 0);
  const total = centavos(venda.total);
  if (!(total > 0)) throw erroNfce("Venda com total zerado não gera NFC-e.");
  const taxa = centavos(venda.taxa_servico);
  let desconto = somaProd + taxa - total;
  let outros = taxa;
  if (desconto < 0) {
    outros += -desconto;
    desconto = 0;
  }
  if (desconto >= somaProd) throw erroNfce("Desconto maior que o valor dos produtos.");
  const bases = linhas.map((l) => l.vProd);
  const descs = ratear(desconto, bases);
  const outs = ratear(outros, bases);
  linhas.forEach((l, i) => {
    l.vDesc = descs[i];
    l.vOutro = outs[i];
  });
  return { linhas, somaProd, desconto, outros, total };
}

function descreverOpcoes(opcoes) {
  if (!opcoes) return "";
  if (typeof opcoes === "string") return opcoes;
  const lista = Array.isArray(opcoes) ? opcoes : Object.values(opcoes);
  return lista
    .map((o) => (typeof o === "string" ? o : o?.nome || o?.label || o?.valor || ""))
    .filter(Boolean)
    .join(", ");
}

function tag(nome, valor) {
  return valor === undefined || valor === null || valor === "" ? "" : `<${nome}>${valor}</${nome}>`;
}

function icmsSn(l) {
  if (l.csosn === "500") {
    return `<ICMSSN500><orig>${l.origem}</orig><CSOSN>500</CSOSN></ICMSSN500>`;
  }
  return `<ICMSSN102><orig>${l.origem}</orig><CSOSN>${l.csosn}</CSOSN></ICMSSN102>`;
}

/**
 * Monta o XML <NFe> (sem assinatura e sem infNFeSupl).
 * dados: { emitente, venda, itens, numero, serie, tpAmb, cNF, dhEmi, cpfConsumidor, nomeConsumidor, respTec }
 */
export function montarNfceXml(dados) {
  const { emitente, venda } = dados;
  const falta = pendenciasEmitente(emitente);
  if (falta.length) throw erroNfce(`Complete o emitente fiscal: ${falta.join(", ")}.`);

  const tpAmb = Number(dados.tpAmb) === 1 ? 1 : 2;
  const uf = String(emitente.uf).toUpperCase();
  const cUF = CODIGO_UF[uf];
  const serie = Number(dados.serie || 1);
  const numero = Number(dados.numero);
  if (!(numero > 0 && numero <= 999999999)) throw erroNfce("Número da NFC-e inválido.");
  if (!(serie >= 0 && serie <= 999)) throw erroNfce("Série da NFC-e inválida.");
  const dhEmi = dados.dhEmi || dataHoraBrasilia();
  const aamm = dhEmi.slice(2, 4) + dhEmi.slice(5, 7);
  const cNF = String(dados.cNF).padStart(8, "0");
  if (cNF === String(numero).padStart(8, "0")) throw erroNfce("cNF não pode ser igual ao número.");
  const chave = montarChave({ cUF, aamm, cnpj: emitente.cnpj, serie, nNF: numero, cNF });
  const cDV = chave.slice(-1);

  const { linhas, somaProd, desconto, outros, total } = prepararItens(dados);
  const indPres = venda.modalidade === "delivery" ? 4 : 1;

  const ide =
    `<ide><cUF>${cUF}</cUF><cNF>${cNF}</cNF><natOp>VENDA</natOp><mod>65</mod>` +
    `<serie>${serie}</serie><nNF>${numero}</nNF><dhEmi>${dhEmi}</dhEmi><tpNF>1</tpNF>` +
    `<idDest>1</idDest><cMunFG>${soDigitos(emitente.municipio_codigo)}</cMunFG><tpImp>4</tpImp>` +
    `<tpEmis>1</tpEmis><cDV>${cDV}</cDV><tpAmb>${tpAmb}</tpAmb><finNFe>1</finNFe>` +
    `<indFinal>1</indFinal><indPres>${indPres}</indPres>` +
    (indPres !== 1 ? "<indIntermed>0</indIntermed>" : "") +
    `<procEmi>0</procEmi><verProc>L-SISTEMA 1.0</verProc></ide>`;

  const fone = soDigitos(emitente.telefone);
  const emit =
    `<emit><CNPJ>${soDigitos(emitente.cnpj)}</CNPJ><xNome>${texto(emitente.razao_social, 60)}</xNome>` +
    tag("xFant", texto(emitente.nome_fantasia, 60)) +
    `<enderEmit><xLgr>${texto(emitente.endereco, 60)}</xLgr><nro>${texto(emitente.numero, 60)}</nro>` +
    tag("xCpl", texto(emitente.complemento, 60)) +
    `<xBairro>${texto(emitente.bairro, 60)}</xBairro><cMun>${soDigitos(emitente.municipio_codigo)}</cMun>` +
    `<xMun>${texto(emitente.municipio, 60)}</xMun><UF>${uf}</UF><CEP>${soDigitos(emitente.cep)}</CEP>` +
    `<cPais>1058</cPais><xPais>BRASIL</xPais>` +
    (fone.length >= 6 && fone.length <= 14 ? `<fone>${fone}</fone>` : "") +
    `</enderEmit><IE>${soDigitos(emitente.inscricao_estadual)}</IE>` +
    `<CRT>${crtDoRegime(emitente.regime_tributario)}</CRT></emit>`;

  let dest = "";
  const cpf = soDigitos(dados.cpfConsumidor);
  if (cpf) {
    if (cpf.length !== 11 && cpf.length !== 14) throw erroNfce("CPF/CNPJ do consumidor inválido.");
    const nome = tpAmb === 2 ? TEXTO_HOMOLOGACAO : texto(dados.nomeConsumidor, 60);
    dest =
      `<dest>${cpf.length === 11 ? `<CPF>${cpf}</CPF>` : `<CNPJ>${cpf}</CNPJ>`}` +
      tag("xNome", nome) +
      `<indIEDest>9</indIEDest></dest>`;
  }

  const det = linhas
    .map((l, i) => {
      const nome = i === 0 && tpAmb === 2 ? TEXTO_HOMOLOGACAO : texto(l.nome, 120) || "ITEM";
      const qCom = l.qtd.toFixed(4);
      const vUn = l.unit.toFixed(2);
      const prod =
        `<prod><cProd>${texto(l.codigo, 60)}</cProd><cEAN>SEM GTIN</cEAN><xProd>${nome}</xProd>` +
        `<NCM>${l.ncm}</NCM>` +
        (l.cest.length === 7 ? `<CEST>${l.cest}</CEST>` : "") +
        `<CFOP>${l.cfop}</CFOP><uCom>${texto(l.unidade, 6)}</uCom><qCom>${qCom}</qCom>` +
        `<vUnCom>${vUn}</vUnCom><vProd>${dec2(l.vProd)}</vProd><cEANTrib>SEM GTIN</cEANTrib>` +
        `<uTrib>${texto(l.unidade, 6)}</uTrib><qTrib>${qCom}</qTrib><vUnTrib>${vUn}</vUnTrib>` +
        (l.vDesc ? `<vDesc>${dec2(l.vDesc)}</vDesc>` : "") +
        (l.vOutro ? `<vOutro>${dec2(l.vOutro)}</vOutro>` : "") +
        `<indTot>1</indTot></prod>`;
      const imposto =
        `<imposto><ICMS>${icmsSn(l)}</ICMS>` +
        `<PIS><PISOutr><CST>49</CST><vBC>0.00</vBC><pPIS>0.0000</pPIS><vPIS>0.00</vPIS></PISOutr></PIS>` +
        `<COFINS><COFINSOutr><CST>49</CST><vBC>0.00</vBC><pCOFINS>0.0000</pCOFINS><vCOFINS>0.00</vCOFINS></COFINSOutr></COFINS>` +
        `</imposto>`;
      return `<det nItem="${i + 1}">${prod}${imposto}</det>`;
    })
    .join("");

  const vNF = somaProd - desconto + outros;
  if (vNF !== total) throw erroNfce("Total da NFC-e não confere com o total da venda.");

  const totalXml =
    `<total><ICMSTot><vBC>0.00</vBC><vICMS>0.00</vICMS><vICMSDeson>0.00</vICMSDeson>` +
    `<vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST>` +
    `<vFCPSTRet>0.00</vFCPSTRet><vProd>${dec2(somaProd)}</vProd><vFrete>0.00</vFrete>` +
    `<vSeg>0.00</vSeg><vDesc>${dec2(desconto)}</vDesc><vII>0.00</vII><vIPI>0.00</vIPI>` +
    `<vIPIDevol>0.00</vIPIDevol><vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS>` +
    `<vOutro>${dec2(outros)}</vOutro><vNF>${dec2(vNF)}</vNF></ICMSTot></total>`;

  const tPag = tPagDaForma(venda.forma_pagamento);
  const recebido = centavos(venda.pagamento_detalhes?.valor_recebido);
  const vPag = tPag === "01" && recebido > vNF ? recebido : vNF;
  const pag =
    `<pag><detPag><tPag>${tPag}</tPag>` +
    (tPag === "99" ? `<xPag>${texto(venda.forma_pagamento || "Outros", 60) || "Outros"}</xPag>` : "") +
    `<vPag>${dec2(vPag)}</vPag>` +
    (["03", "04"].includes(tPag) ? "<card><tpIntegra>2</tpIntegra></card>" : "") +
    `</detPag>` +
    (vPag > vNF ? `<vTroco>${dec2(vPag - vNF)}</vTroco>` : "") +
    `</pag>`;

  const infCpl = texto(dados.infCpl, 2000);
  const infAdic = infCpl ? `<infAdic><infCpl>${infCpl}</infCpl></infAdic>` : "";

  const rt = dados.respTec;
  const respTec =
    rt && soDigitos(rt.cnpj).length === 14 && rt.contato && rt.email && soDigitos(rt.fone)
      ? `<infRespTec><CNPJ>${soDigitos(rt.cnpj)}</CNPJ><xContato>${texto(rt.contato, 60)}</xContato>` +
        `<email>${texto(rt.email, 60)}</email><fone>${soDigitos(rt.fone)}</fone></infRespTec>`
      : "";

  const xml =
    `<NFe xmlns="${NS_NFE}"><infNFe versao="${VERSAO}" Id="NFe${chave}">` +
    ide + emit + dest + det + totalXml +
    `<transp><modFrete>9</modFrete></transp>` + pag + infAdic + respTec +
    `</infNFe></NFe>`;

  return { xml, chave, dhEmi, tpAmb, total: vNF / 100 };
}

/**
 * QR Code da NFC-e. Versão 2 (online, com CSC) ou 3 (online, sem CSC — NT 2025.001).
 */
export function montarQrCode({ chave, tpAmb, urlQr, versao = 2, cscId, csc }) {
  if (Number(versao) === 3) return `${urlQr}?p=${chave}|3|${tpAmb}`;
  const id = String(Number(soDigitos(cscId)));
  if (!csc || !id || id === "NaN" || id === "0") {
    throw erroNfce("Informe o ID do CSC e o CSC (código de segurança do contribuinte) gerados no portal da Sefaz.");
  }
  const base = `${chave}|2|${tpAmb}|${id}`;
  const hash = createHash("sha1").update(base + csc).digest("hex").toUpperCase();
  return `${urlQr}?p=${base}|${hash}`;
}

export function infNfeSupl(qrCode, urlChave) {
  return `<infNFeSupl><qrCode><![CDATA[${qrCode}]]></qrCode><urlChave>${esc(urlChave)}</urlChave></infNFeSupl>`;
}

/** Insere infNFeSupl entre </infNFe> e o fim do NFe (antes da assinatura). */
export function inserirSupl(xmlNfe, supl) {
  return xmlNfe.replace("</infNFe>", `</infNFe>${supl}`);
}

function soap(servico, conteudo) {
  return (
    `<?xml version="1.0" encoding="utf-8"?>` +
    `<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ` +
    `xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">` +
    `<soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/${servico}">${conteudo}</nfeDadosMsg>` +
    `</soap12:Body></soap12:Envelope>`
  );
}

export function envelopeAutorizacao(nfeAssinada, idLote) {
  return soap(
    "NFeAutorizacao4",
    `<enviNFe xmlns="${NS_NFE}" versao="${VERSAO}"><idLote>${idLote}</idLote><indSinc>1</indSinc>${nfeAssinada}</enviNFe>`
  );
}

export function envelopeStatus({ tpAmb, cUF }) {
  return soap(
    "NFeStatusServico4",
    `<consStatServ xmlns="${NS_NFE}" versao="${VERSAO}"><tpAmb>${tpAmb}</tpAmb><cUF>${cUF}</cUF><xServ>STATUS</xServ></consStatServ>`
  );
}

export function envelopeConsulta({ tpAmb, chave }) {
  return soap(
    "NFeConsultaProtocolo4",
    `<consSitNFe xmlns="${NS_NFE}" versao="${VERSAO}"><tpAmb>${tpAmb}</tpAmb><xServ>CONSULTAR</xServ><chNFe>${chave}</chNFe></consSitNFe>`
  );
}

export function envelopeEvento(eventoAssinado, idLote) {
  return soap(
    "NFeRecepcaoEvento4",
    `<envEvento xmlns="${NS_NFE}" versao="1.00"><idLote>${idLote}</idLote>${eventoAssinado}</envEvento>`
  );
}

/** XML do evento de cancelamento (sem assinatura). */
export function montarEventoCancelamento({ chave, cnpj, tpAmb, protocolo, justificativa, dhEvento }) {
  const just = texto(justificativa, 255);
  if (just.length < 15) throw erroNfce("A justificativa do cancelamento precisa ter pelo menos 15 caracteres.");
  if (!protocolo) throw erroNfce("NFC-e sem protocolo de autorização não pode ser cancelada.");
  const cOrgao = chave.slice(0, 2);
  const id = `ID110111${chave}01`;
  return (
    `<evento xmlns="${NS_NFE}" versao="1.00"><infEvento Id="${id}"><cOrgao>${cOrgao}</cOrgao>` +
    `<tpAmb>${tpAmb}</tpAmb><CNPJ>${soDigitos(cnpj)}</CNPJ><chNFe>${chave}</chNFe>` +
    `<dhEvento>${dhEvento || dataHoraBrasilia()}</dhEvento><tpEvento>110111</tpEvento>` +
    `<nSeqEvento>1</nSeqEvento><verEvento>1.00</verEvento><detEvento versao="1.00">` +
    `<descEvento>Cancelamento</descEvento><nProt>${soDigitos(protocolo)}</nProt>` +
    `<xJust>${just}</xJust></detEvento></infEvento></evento>`
  );
}

function primeiro(xml, nome) {
  const m = String(xml || "").match(new RegExp(`<(?:\\w+:)?${nome}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${nome}>`));
  return m ? m[1] : null;
}

function bloco(xml, nome) {
  const m = String(xml || "").match(new RegExp(`<(?:\\w+:)?${nome}[\\s>][\\s\\S]*?</(?:\\w+:)?${nome}>`));
  return m ? m[0] : null;
}

/**
 * Lê o retorno da autorização síncrona. Devolve status do lote e do protocolo.
 */
export function lerRetornoAutorizacao(resposta) {
  const prot = bloco(resposta, "protNFe");
  const infProt = prot ? bloco(prot, "infProt") : null;
  const cStatLote = primeiro(resposta, "cStat");
  const resultado = {
    cStatLote,
    xMotivoLote: primeiro(resposta, "xMotivo"),
    protNFe: prot,
    cStat: infProt ? primeiro(infProt, "cStat") : null,
    xMotivo: infProt ? primeiro(infProt, "xMotivo") : null,
    protocolo: infProt ? primeiro(infProt, "nProt") : null,
    dhRecbto: infProt ? primeiro(infProt, "dhRecbto") : null,
  };
  // 100 = autorizado; 150 = autorizado fora do prazo
  resultado.autorizada = ["100", "150"].includes(resultado.cStat);
  // 204 = duplicidade (já existe NFC-e com esse número)
  resultado.duplicidade = resultado.cStat === "204" || cStatLote === "204";
  return resultado;
}

export function lerRetornoEvento(resposta) {
  const ret = bloco(resposta, "retEvento");
  const inf = ret ? bloco(ret, "infEvento") : null;
  const cStat = inf ? primeiro(inf, "cStat") : primeiro(resposta, "cStat");
  return {
    cStat,
    xMotivo: inf ? primeiro(inf, "xMotivo") : primeiro(resposta, "xMotivo"),
    protocolo: inf ? primeiro(inf, "nProt") : null,
    retEvento: ret,
    // 135 = evento registrado; 155 = cancelamento homologado fora do prazo
    ok: ["135", "155"].includes(cStat),
  };
}

export function lerRetornoSimples(resposta) {
  return {
    cStat: primeiro(resposta, "cStat"),
    xMotivo: primeiro(resposta, "xMotivo"),
    protNFe: bloco(resposta, "protNFe"),
    protocolo: primeiro(resposta, "nProt"),
  };
}

/** nfeProc = NFe assinada + protNFe (XML que o cliente guarda por 5 anos). */
export function montarNfeProc(nfeAssinada, protNFe) {
  const prot = /xmlns=/.test(protNFe) ? protNFe : protNFe.replace("<protNFe", `<protNFe xmlns="${NS_NFE}"`);
  return `<?xml version="1.0" encoding="UTF-8"?><nfeProc xmlns="${NS_NFE}" versao="${VERSAO}">${nfeAssinada}${prot}</nfeProc>`;
}
