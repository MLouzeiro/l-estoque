// API NFS-e — Vercel Serverless Function (Node)
// Modos:
//   NFSE_MODO=simulado (padrão sem certificado) → emissão simulada (grátis)
//   NFSE_MODO=real + certificado A1 por emitente (ou fallback global) →
//     emissão REAL na Sefin Nacional (mTLS + XML assinado RSA-SHA1)
//     Ambiente: NFSE_AMBIENTE=homologacao (padrão, sefin.producaorestrita) | producao (sefin.nfse.gov.br)
// Segredos somente em env vars da Vercel — nunca no frontend.
//
// Referência oficial: API NFS-e Sefin Nacional (OpenAPI nfse-nacional/nfse-php)
// e leiaute DPS v1.00 (exemplo real + DpsXmlBuilder oficial).

import { gzipSync, gunzipSync } from "node:zlib";
import https from "node:https";
import { SignedXml } from "xml-crypto";
import {
  materialDoAmbiente,
  materialDoPfx,
  lerChaveMestre,
  criptografar,
  descriptografar,
  certificadoVencido,
} from "../server/nfse/certificado.js";
import {
  tokenDoCabecalho,
  usuarioDoToken,
  organizacaoDoUsuario,
  obterEmitente,
  obterCertificado,
  salvarCertificado,
  removerCertificado,
} from "../server/nfse/supabaseAdmin.js";

const NS_NFSE = "http://www.sped.fazenda.gov.br/nfse";
const VER_APLIC = "L-ESTOQUE";
const SERIE_PADRAO = "1";

const ENDPOINTS = {
  homologacao: "https://sefin.producaorestrita.nfse.gov.br/SefinNacional",
  producao: "https://sefin.nfse.gov.br/SefinNacional",
};

const ALG = {
  c14n: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
  enveloped: "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
  rsaSha1: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  sha1: "http://www.w3.org/2000/09/xmldsig#sha1",
};

// ---------------------------------------------------------------------------
// AMBIENTE / CONFIG
// ---------------------------------------------------------------------------

function ambiente() {
  return process.env.NFSE_AMBIENTE === "producao" ? "producao" : "homologacao";
}

function tpAmb() {
  return ambiente() === "producao" ? 1 : 2;
}

function baseUrl() {
  return (
    process.env.NFSE_API_BASE_URL ||
    ENDPOINTS[ambiente()] ||
    ENDPOINTS.homologacao
  ).replace(/\/$/, "");
}

function modoReal() {
  return process.env.NFSE_MODO === "real";
}

function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

function certificado(material) {
  if (!material) {
    throw erroHttp(
      400,
      "Certificado A1 não configurado. Envie o .pfx na configuração do emitente ou configure NFSE_CERT_PFX_BASE64 / NFSE_CERT_PASSWORD."
    );
  }
  return material;
}

// ---------------------------------------------------------------------------
// HELPERS XML
// ---------------------------------------------------------------------------

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\r/g, "")
    .replace(/\n/g, " ")
    .replace(/\t/g, "");
}

function pad(s, len) {
  return String(s ?? "").padStart(len, "0");
}

function soDigitos(s) {
  return String(s ?? "").replace(/\D/g, "");
}

function dataHoraLocal() {
  const d = new Date();
  const p = (n) => String(Math.abs(n)).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const hh = pad(Math.floor(Math.abs(off) / 60), 2);
  const mm = pad(Math.abs(off) % 60, 2);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
    d.getHours()
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}${sign}${hh}:${mm}`;
}

function dataHoje() {
  return new Date().toISOString().slice(0, 10);
}

function gzipB64(xml) {
  return gzipSync(Buffer.from(xml, "utf8")).toString("base64");
}

function ungzipB64(b64) {
  return gunzipSync(Buffer.from(b64, "base64")).toString("utf8");
}

// Id da DPS: DPS + cMun(7) + tpInsc(1) + inscricao(14) + serie(5) + nDPS(15)
function montarIdDps({ cMun, documento, serie, nDps }) {
  const doc = soDigitos(documento);
  if (doc.length !== 11 && doc.length !== 14) {
    throw new Error(
      "Documento do emitente (CPF/CNPJ) inválido para montar o Id da DPS."
    );
  }
  const tpInsc = doc.length === 11 ? "1" : "2";
  const insc = pad(doc, 14);
  return `DPS${pad(cMun, 7)}${tpInsc}${insc}${pad(serie, 5)}${pad(nDps, 15)}`;
}

function documentoTag(nome, valor) {
  const d = soDigitos(valor);
  if (!d) return "";
  return `<${nome}>${esc(d)}</${nome}>`;
}

// ---------------------------------------------------------------------------
// MONTAGEM DA DPS (leiaute nacional v1.00 — ordem do DpsXmlBuilder oficial)
// ---------------------------------------------------------------------------

function montarDpsXml(dados) {
  const emit = dados.emitente || {};
  const toma = dados.tomador || {};
  const serv = dados.servico || {};

  const cMun = soDigitos(emit.municipio_codigo);
  if (cMun.length !== 7) {
    throw new Error(
      "Emitente sem municipio_codigo (IBGE de 7 dígitos) — obrigatório para a DPS."
    );
  }

  const serie = pad(dados.serie || SERIE_PADRAO, 5);
  const nDps = String(dados.nDPS || Date.now());
  const id = montarIdDps({
    cMun,
    documento: emit.cnpj || emit.cpf,
    serie,
    nDps,
  });

  const tpAmbiente = tpAmb();
  const dhEmi = dataHoraLocal();
  const dCompet = (dados.competencia || dataHoje()).slice(0, 10);

  // --- prest ---
  let prest = "<prest>";
  prest += emit.cnpj
    ? documentoTag("CNPJ", emit.cnpj)
    : documentoTag("CPF", emit.cpf);
  if (emit.inscricao_municipal) {
    prest += `<IM>${esc(soDigitos(emit.inscricao_municipal))}</IM>`;
  }
  if (emit.email) prest += `<email>${esc(emit.email)}</email>`;

  // Regime tributário: emitente.regime_tributario (mei|simples|presumido|real|isento)
  // mapeado para opSimpNac: 1=Não optante, 2=MEI, 3=Optante ME/EPP (Simples)
  const REGIME_PARA_OP = { mei: "2", simples: "3" };
  const opSimpNac =
    REGIME_PARA_OP[emit.regime_tributario] ||
    process.env.NFSE_OP_SIMP_NAC ||
    "1";
  const optanteSimples = opSimpNac === "2" || opSimpNac === "3";
  const regEspTrib = process.env.NFSE_REG_ESP_TRIB || "0";
  prest += "<regTrib>";
  prest += `<opSimpNac>${esc(opSimpNac)}</opSimpNac>`;
  if (optanteSimples) {
    const regApTribSn = process.env.NFSE_REG_AP_TRIB_SN || "1";
    prest += `<regApTribSN>${esc(regApTribSn)}</regApTribSN>`;
  }
  prest += `<regEspTrib>${esc(regEspTrib)}</regEspTrib>`;
  prest += "</regTrib>";
  prest += "</prest>";

  // --- toma ---
  const docToma = soDigitos(toma.documento);
  if (!toma.nome || !docToma) {
    throw new Error("Tomador sem nome ou documento.");
  }
  let tomaXml = "<toma>";
  tomaXml += docToma.length === 11
    ? documentoTag("CPF", docToma)
    : documentoTag("CNPJ", docToma);
  tomaXml += `<xNome>${esc(toma.nome)}</xNome>`;
  if (toma.endereco || toma.municipio_codigo || toma.cep) {
    let end = "<end>";
    const cMunToma = soDigitos(toma.municipio_codigo);
    const cep = soDigitos(toma.cep);
    if (cMunToma || cep) {
      end += "<endNac>";
      if (cMunToma) end += `<cMun>${esc(cMunToma)}</cMun>`;
      if (cep) end += `<CEP>${esc(pad(cep, 8))}</CEP>`;
      end += "</endNac>";
    }
    if (toma.endereco) {
      end += `<xLgr>${esc(toma.endereco)}</xLgr>`;
      end += `<nro>-</nro>`;
    }
    end += "</end>";
    tomaXml += end;
  }
  if (toma.email) tomaXml += `<email>${esc(toma.email)}</email>`;
  tomaXml += "</toma>";

  // --- serv ---
  const cTribNac = soDigitos(serv.codigo || emit.codigo_servico);
  if (!cTribNac || cTribNac.length < 4) {
    throw new Error("Código de serviço (cTribNac) ausente/inválido.");
  }
  const servXml =
    "<serv>" +
    `<locPrest><cLocPrestacao>${esc(cMun)}</cLocPrestacao></locPrest>` +
    "<cServ>" +
    `<cTribNac>${esc(cTribNac)}</cTribNac>` +
    `<xDescServ>${esc(serv.descricao || "Serviço")}</xDescServ>` +
    "</cServ>" +
    "</serv>";

  // --- valores ---
  const valor = Number(serv.valor) || 0;
  const deducoes = Number(serv.deducoes) || 0;
  const aliquota = Number(serv.aliquota ?? emit.aliquota_iss ?? 0);

  const tribISSQN = process.env.NFSE_TRIB_ISSQN || "1";
  const tpRetISSQN = process.env.NFSE_TP_RET_ISSQN || "1";

  let valores =
    "<valores>" +
    "<vServPrest>" +
    `<vServ>${valor.toFixed(2)}</vServ>` +
    "</vServPrest>";
  if (deducoes > 0) {
    valores += `<vDedRed><vDR>${deducoes.toFixed(2)}</vDR></vDedRed>`;
  }
  valores += "<trib><tribMun>";
  valores += `<tribISSQN>${esc(tribISSQN)}</tribISSQN>`;
  valores += `<tpRetISSQN>${esc(tpRetISSQN)}</tpRetISSQN>`;
  if (aliquota > 0) {
    valores += `<pAliq>${aliquota.toFixed(2)}</pAliq>`;
  }
  valores += "</tribMun>";

  if (optanteSimples) {
    // Optante Simples (MEI/ME-EPP): pTotTribSN obrigatório (E0712)
    const pTot = Number(process.env.NFSE_P_TOT_TRIB_SN || aliquota || 0);
    valores += `<totTrib><pTotTribSN>${pTot.toFixed(2)}</pTotTribSN></totTrib>`;
  } else {
    valores += `<totTrib><indTotTrib>0</indTotTrib></totTrib>`;
  }
  valores += "</trib></valores>";

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<DPS xmlns="${NS_NFSE}" versao="1.00">` +
    `<infDPS Id="${esc(id)}">` +
    `<tpAmb>${tpAmbiente}</tpAmb>` +
    `<dhEmi>${esc(dhEmi)}</dhEmi>` +
    `<verAplic>${esc(VER_APLIC)}</verAplic>` +
    `<serie>${esc(serie)}</serie>` +
    `<nDPS>${esc(nDps)}</nDPS>` +
    `<dCompet>${esc(dCompet)}</dCompet>` +
    `<tpEmit>1</tpEmit>` +
    `<cLocEmi>${esc(cMun)}</cLocEmi>` +
    prest +
    tomaXml +
    servXml +
    valores +
    `</infDPS>` +
    `</DPS>`;

  return { xml, id };
}

// ---------------------------------------------------------------------------
// ASSINATURA DIGITAL XMLDSig (RSA-SHA1 + C14N — padrão Sefin Nacional)
// ---------------------------------------------------------------------------

function assinarXml(xml, nomeTag, material) {
  const { privateKeyPem, certPem } = certificado(material);

  const sig = new SignedXml({
    privateKey: privateKeyPem,
    publicCert: certPem,
    signatureAlgorithm: ALG.rsaSha1,
    canonicalizationAlgorithm: ALG.c14n,
  });

  sig.addReference({
    xpath: `//*[local-name()='${nomeTag}']`,
    transforms: [ALG.enveloped, ALG.c14n],
    digestAlgorithm: ALG.sha1,
  });

  sig.computeSignature(xml, {
    location: {
      reference: `//*[local-name()='${nomeTag}']`,
      action: "after",
    },
  });

  return sig.getSignedXml().replace(/<\?xml[^?]*\?>\s*/i, "");
}

// ---------------------------------------------------------------------------
// HTTP mTLS Sefin Nacional
// ---------------------------------------------------------------------------

function chamarSefin({ method = "POST", path, body, material }) {
  const { pfx, passphrase } = certificado(material);
  const url = new URL(path, baseUrl() + "/");
  const payload = body ? JSON.stringify(body) : null;

  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method,
        pfx,
        passphrase,
        minVersion: "TLSv1.2",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(payload
            ? { "Content-Length": Buffer.byteLength(payload) }
            : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            /* resposta não-JSON */
          }
          resolve({ status: res.statusCode, json, raw });
        });
      }
    );
    req.setTimeout(45000, () => req.destroy(new Error("Timeout na Sefin Nacional")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function erroSefin(resposta) {
  const erros = resposta.json?.erros || [];
  const detalhes = erros
    .map(
      (e) =>
        [e.codigo, e.descricao || e.mensagem, e.complemento]
          .filter(Boolean)
          .join(" — ")
    )
    .filter(Boolean);
  if (detalhes.length) return new Error(detalhes.join(" | "));
  return new Error(
    `Sefin Nacional HTTP ${resposta.status}: ${(resposta.raw || "").slice(0, 500)}`
  );
}

// ---------------------------------------------------------------------------
// AÇÕES REAIS
// ---------------------------------------------------------------------------

async function emitirReal(dados, material) {
  const { xml } = montarDpsXml(dados);
  const assinada = assinarXml(xml, "infDPS", material);

  const resposta = await chamarSefin({
    method: "POST",
    path: "nfse",
    body: { dpsXmlGZipB64: gzipB64(assinada) },
    material,
  });

  if (resposta.status < 200 || resposta.status >= 300 || !resposta.json) {
    throw erroSefin(resposta);
  }
  const r = resposta.json;
  if (r.erros?.length) throw erroSefin(resposta);

  let numero = null;
  try {
    const nfseXml = ungzipB64(r.nfseXmlGZipB64);
    numero = nfseXml.match(/<nNFSe>(\d+)<\/nNFSe>/)?.[1] || null;
  } catch {
    /* XML ilegível — chave de acesso continua válida */
  }

  return {
    ok: true,
    simulada: false,
    status: "emitida",
    numero: numero || (r.idDps ? String(r.idDps).slice(-10) : null),
    serie: pad(dados.serie || SERIE_PADRAO, 5),
    identificador_dps: r.idDps || null,
    codigo_verificacao: null,
    chave_acesso: r.chaveAcesso || null,
    data_autorizacao: r.dataHoraProcessamento || new Date().toISOString(),
    xml: null,
    xml_url: null,
    pdf_url: null,
    alertas: r.alertas || [],
    ambiente: ambiente(),
    erro: null,
  };
}

async function consultarReal(chave, material) {
  const ch = soDigitos(chave);
  if (ch.length !== 50) {
    throw new Error("Chave de acesso deve conter 50 dígitos.");
  }
  const resposta = await chamarSefin({
    method: "GET",
    path: `nfse/${ch}`,
    material,
  });
  if (resposta.status < 200 || resposta.status >= 300 || !resposta.json) {
    throw erroSefin(resposta);
  }
  let numero = null;
  try {
    numero =
      ungzipB64(resposta.json.nfseXmlGZipB64).match(
        /<nNFSe>(\d+)<\/nNFSe>/
      )?.[1] || null;
  } catch {
    /* ignora */
  }
  return {
    ok: true,
    simulada: false,
    chave_acesso: resposta.json.chaveAcesso || ch,
    numero,
    data_autorizacao: resposta.json.dataHoraProcessamento || null,
  };
}

async function cancelarReal(chave, dadosAutor = {}, material) {
  const ch = soDigitos(chave);
  if (ch.length !== 50) {
    throw new Error("Chave de acesso deve conter 50 dígitos.");
  }

  const docAutor = soDigitos(dadosAutor.cnpj || dadosAutor.cpf || "");
  if (docAutor.length !== 11 && docAutor.length !== 14) {
    throw new Error(
      "Informe o CNPJ/CPF do emitente (autor) para registrar o evento de cancelamento."
    );
  }
  const id = `PRE${ch}101101`;
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<pedRegEvento xmlns="${NS_NFSE}" versao="1.00">` +
    `<infPedReg Id="${esc(id)}">` +
    `<tpAmb>${tpAmb()}</tpAmb>` +
    `<verAplic>${esc(VER_APLIC)}</verAplic>` +
    `<dhEvento>${esc(dataHoraLocal())}</dhEvento>` +
    (docAutor.length === 14
      ? `<CNPJAutor>${esc(docAutor)}</CNPJAutor>`
      : docAutor.length === 11
        ? `<CPFAutor>${esc(docAutor)}</CPFAutor>`
        : "") +
    `<chNFSe>${esc(ch)}</chNFSe>` +
    "<e101101>" +
    `<xDesc>Cancelamento de NFS-e</xDesc>` +
    `<cMotivo>1</cMotivo>` +
    `<xMotivo>${esc(dadosAutor.motivo || "Cancelamento solicitado pelo emitente")}</xMotivo>` +
    "</e101101>" +
    `</infPedReg>` +
    `</pedRegEvento>`;

  const assinada = assinarXml(xml, "infPedReg", material);
  const resposta = await chamarSefin({
    method: "POST",
    path: `nfse/${ch}/eventos`,
    body: { pedidoRegistroEventoXmlGZipB64: gzipB64(assinada) },
    material,
  });

  if (resposta.status < 200 || resposta.status >= 300 || !resposta.json) {
    throw erroSefin(resposta);
  }
  return {
    ok: true,
    simulada: false,
    evento: resposta.json,
  };
}

// ---------------------------------------------------------------------------
// SIMULAÇÃO (grátis — sem certificado, sem chamada externa)
// ---------------------------------------------------------------------------

function gerarSimulacao(dados) {
  const numero = String(Math.floor(Math.random() * 900000) + 100000);
  const codigoVerificacao = Math.random().toString(36).slice(2, 10).toUpperCase();
  const agora = new Date().toISOString();
  return {
    ok: true,
    simulada: true,
    status: "simulada",
    numero,
    serie: dados?.serie || SERIE_PADRAO,
    identificador_dps: `SIM-${Date.now()}`,
    codigo_verificacao: codigoVerificacao,
    chave_acesso: null,
    data_autorizacao: agora,
    xml: null,
    xml_url: null,
    pdf_url: null,
    erro: null,
  };
}

// ---------------------------------------------------------------------------
// CERTIFICADO POR ORGANIZAÇÃO / AÇÕES DE APOIO
// ---------------------------------------------------------------------------

function validarCertificadoDoEmitente(emitenteDb, material) {
  if (!material) return;
  if (certificadoVencido(material.validade)) {
    throw erroHttp(
      400,
      `Certificado A1 do emitente vencido em ${material.validade}.`
    );
  }
  const docEmitente = soDigitos(emitenteDb?.cnpj || emitenteDb?.cpf || "");
  const docCertificado = soDigitos(material.documento || "");
  if (docEmitente && docCertificado && docEmitente !== docCertificado) {
    throw erroHttp(
      400,
      "O certificado A1 não corresponde ao CPF/CNPJ do emitente."
    );
  }
}

async function resolverContexto(dados, req, { exigirEmitente = false } = {}) {
  const token = tokenDoCabecalho(req);
  const emitenteId = dados?.emitente_id || dados?.emitente?.id || null;

  if (!token) throw erroHttp(401, "Autenticação obrigatória.");
  const usuario = await usuarioDoToken(token);
  const perfil = await organizacaoDoUsuario(usuario.id, token);

  let emitenteDb = null;
  if (emitenteId) {
    emitenteDb = await obterEmitente(emitenteId, token);
    if (!emitenteDb) throw erroHttp(404, "Emitente não encontrado.");
    if (emitenteDb.organizacao_id !== perfil.organizacao_id) {
      throw erroHttp(403, "Emitente não pertence à sua organização.");
    }
  } else if (exigirEmitente) {
    throw erroHttp(
      400,
      "emitente_id obrigatório para emissão real com certificado por empresa."
    );
  }

  let material = null;
  if (emitenteId) {
    const registro = await obterCertificado(emitenteId, token);
    if (registro) {
      if (registro.organizacao_id !== perfil.organizacao_id) {
        throw erroHttp(403, "Certificado não pertence à sua organização.");
      }
      const chave = lerChaveMestre();
      const pfx = descriptografar(registro.pfx_cifrado, chave);
      const senha = descriptografar(registro.senha_cifrada, chave);
      material = materialDoPfx(pfx, senha);
    }
  }

  if (!material) material = materialDoAmbiente();
  if (!material) {
    throw erroHttp(
      400,
      "Certificado A1 da empresa não configurado. Envie o .pfx na configuração do emitente ou configure NFSE_CERT_PFX_BASE64 / NFSE_CERT_PASSWORD."
    );
  }
  validarCertificadoDoEmitente(emitenteDb, material);
  return { material, emitenteDb, perfil };
}

function dicasConfiguracao() {
  const dicas = [];
  if (process.env.NFSE_MODO !== "real") {
    dicas.push("NFSE_MODO=real não definido: emissões continuam simuladas.");
  }
  if (
    !process.env.NFSE_CERT_PFX_BASE64 ||
    !process.env.NFSE_CERT_PASSWORD
  ) {
    dicas.push(
      "Certificado global ausente: envie o A1 por emitente (recomendado) ou configure NFSE_CERT_PFX_BASE64/NFSE_CERT_PASSWORD."
    );
  }
  if (
    !(process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY)
  ) {
    dicas.push(
      "SUPABASE_ANON_KEY/VITE_SUPABASE_ANON_KEY ausente: certificado por organização desabilitado."
    );
  }
  if (!process.env.NFSE_CERT_MASTER_KEY) {
    dicas.push(
      "NFSE_CERT_MASTER_KEY ausente: não é possível criptografar certificados por organização."
    );
  }
  return dicas;
}

function statusConfiguracao() {
  let certificadoGlobal = { configurado: false };
  let erroCertificadoGlobal = null;
  try {
    if (process.env.NFSE_CERT_PFX_BASE64 && process.env.NFSE_CERT_PASSWORD) {
      const material = materialDoAmbiente();
      certificadoGlobal = {
        configurado: true,
        titular: material.titular,
        validade: material.validade,
        vencido: certificadoVencido(material.validade),
      };
    }
  } catch (erro) {
    erroCertificadoGlobal = erro.message;
  }
  return {
    ok: true,
    modo: modoReal() ? "real" : "simulado",
    ambiente: ambiente(),
    baseUrl: baseUrl(),
    certificadoGlobal,
    erroCertificadoGlobal,
    porOrganizacao: {
      serviceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      anonKey: !!(
        process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
      ),
      chaveMestre: !!process.env.NFSE_CERT_MASTER_KEY,
    },
    dicas: dicasConfiguracao(),
  };
}

async function salvarCertificadoHandler(dados, req) {
  const token = tokenDoCabecalho(req);
  const usuario = await usuarioDoToken(token);
  const perfil = await organizacaoDoUsuario(usuario.id, token);
  const emitenteId = dados?.emitente_id;
  if (!emitenteId) throw erroHttp(400, "emitente_id obrigatório.");

  const emitenteDb = await obterEmitente(emitenteId, token);
  if (!emitenteDb || emitenteDb.organizacao_id !== perfil.organizacao_id) {
    throw erroHttp(403, "Emitente não pertence à sua organização.");
  }

  const senha = String(dados?.senha || "");
  if (!senha) throw erroHttp(400, "Informe a senha do certificado.");

  lerChaveMestre();
  const material = materialDoPfx(dados?.pfx_base64, senha);
  validarCertificadoDoEmitente(emitenteDb, material);

  const pfxBase64 = Buffer.from(material.pfx).toString("base64");
  await salvarCertificado({
    organizacaoId: perfil.organizacao_id,
    emitenteId,
    pfxCifrado: criptografar(pfxBase64),
    senhaCifrada: criptografar(senha),
    titular: material.titular,
    validade: material.validade,
    usuarioId: usuario.id,
    token,
  });

  return {
    ok: true,
    emitente_id: emitenteId,
    certificado: {
      titular: material.titular,
      documento: material.documento,
      validade: material.validade,
    },
  };
}

async function removerCertificadoHandler(dados, req) {
  const token = tokenDoCabecalho(req);
  const usuario = await usuarioDoToken(token);
  const perfil = await organizacaoDoUsuario(usuario.id, token);
  const emitenteId = dados?.emitente_id;
  if (!emitenteId) throw erroHttp(400, "emitente_id obrigatório.");

  const emitenteDb = await obterEmitente(emitenteId, token);
  if (!emitenteDb || emitenteDb.organizacao_id !== perfil.organizacao_id) {
    throw erroHttp(403, "Emitente não pertence à sua organização.");
  }

  await removerCertificado({
    organizacaoId: perfil.organizacao_id,
    emitenteId,
    token,
  });
  return { ok: true, emitente_id: emitenteId };
}

// ---------------------------------------------------------------------------
// HANDLER
// ---------------------------------------------------------------------------

async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, erro: "Método não permitido" });
    return;
  }

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    res.status(400).json({ ok: false, erro: "JSON inválido" });
    return;
  }

  const { acao, dados } = body || {};

  try {
    if (acao === "status") {
      res.status(200).json(statusConfiguracao());
      return;
    }

    if (acao === "certificado_salvar") {
      res.status(200).json(await salvarCertificadoHandler(dados, req));
      return;
    }

    if (acao === "certificado_remover") {
      res.status(200).json(await removerCertificadoHandler(dados, req));
      return;
    }

    if (acao === "emitir") {
      if (!dados?.emitente || !dados?.tomador || !dados?.servico) {
        res.status(400).json({
          ok: false,
          erro: "Dados incompletos (emitente, tomador, servico)",
        });
        return;
      }
      if (!modoReal()) {
        res.status(200).json(gerarSimulacao(dados));
        return;
      }
      const { material } = await resolverContexto(dados, req, {
        exigirEmitente: true,
      });
      res.status(200).json(await emitirReal(dados, material));
      return;
    }

    if (acao === "consultar") {
      if (!modoReal()) {
        res.status(200).json({
          ok: true,
          simulada: true,
          erro: "Modo simulado — nota simulada não é consultável na API nacional",
        });
        return;
      }
      const { material } = await resolverContexto(dados, req, {
        exigirEmitente: true,
      });
      res
        .status(200)
        .json(
          await consultarReal(dados?.chave_acesso || dados?.chave, material)
        );
      return;
    }

    if (acao === "cancelar") {
      if (!modoReal()) {
        res.status(200).json({
          ok: true,
          simulada: true,
          erro: "Cancelamento simulado registrado localmente",
        });
        return;
      }
      const { material } = await resolverContexto(dados, req, {
        exigirEmitente: true,
      });
      res
        .status(200)
        .json(
          await cancelarReal(
            dados?.chave_acesso || dados?.chave,
            dados || {},
            material
          )
        );
      return;
    }

    res.status(400).json({ ok: false, erro: `Ação desconhecida: ${acao}` });
  } catch (erro) {
    res.status(erro.status || 500).json({ ok: false, erro: erro.message });
  }
}

export default handler;

export {
  montarDpsXml,
  assinarXml,
  gerarSimulacao,
  montarIdDps,
  modoReal,
  validarCertificadoDoEmitente,
};
