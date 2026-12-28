// NFC-e — assinatura XMLDSig e chamadas SOAP 1.2 com mTLS (certificado A1).

import https from "node:https";
import process from "node:process";
import { Buffer } from "node:buffer";
import { SignedXml } from "xml-crypto";
import { erroNfce } from "./nfceXml.js";

const ALG = {
  c14n: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
  enveloped: "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
  rsaSha1: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  sha1: "http://www.w3.org/2000/09/xmldsig#sha1",
};

/**
 * Assina `alvo` (infNFe ou infEvento) e coloca <Signature> como último filho
 * de `pai` (NFe ou evento), como pede o leiaute da NF-e/NFC-e.
 */
export function assinar(xml, { alvo, pai }, material) {
  if (!material?.privateKeyPem || !material?.certPem) {
    throw erroNfce("Certificado A1 da empresa não configurado.");
  }
  const sig = new SignedXml({
    privateKey: material.privateKeyPem,
    publicCert: material.certPem,
    signatureAlgorithm: ALG.rsaSha1,
    canonicalizationAlgorithm: ALG.c14n,
  });
  sig.addReference({
    xpath: `//*[local-name()='${alvo}']`,
    transforms: [ALG.enveloped, ALG.c14n],
    digestAlgorithm: ALG.sha1,
  });
  sig.computeSignature(xml, {
    location: { reference: `//*[local-name()='${pai}']`, action: "append" },
  });
  return sig.getSignedXml().replace(/<\?xml[^?]*\?>\s*/i, "");
}

/** POST SOAP 1.2 com o certificado do cliente (mTLS). */
export function postarSoap(url, envelope, material, { timeoutMs = 30000, acao } = {}) {
  if (!material?.pfx) throw erroNfce("Certificado A1 da empresa não configurado.");
  const corpo = Buffer.from(envelope, "utf8");
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: "POST",
        pfx: material.pfx,
        passphrase: material.passphrase,
        minVersion: "TLSv1.2",
        // Algumas Sefaz usam cadeia ICP-Brasil não reconhecida pelo Node.
        // Só desligue a verificação se precisar (NFCE_TLS_INSEGURO=1).
        rejectUnauthorized: process.env.NFCE_TLS_INSEGURO !== "1",
        headers: {
          "Content-Type": `application/soap+xml; charset=utf-8${acao ? `; action="${acao}"` : ""}`,
          "Content-Length": corpo.length,
        },
      },
      (res) => {
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          if (res.statusCode >= 500 && !/cStat/.test(raw)) {
            reject(erroNfce(`Sefaz respondeu HTTP ${res.statusCode}. Tente de novo em instantes.`, 502));
            return;
          }
          resolve({ status: res.statusCode, xml: raw });
        });
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(erroNfce("Tempo esgotado aguardando a Sefaz.", 504)));
    req.on("error", (e) =>
      reject(e.status ? e : erroNfce(`Falha de conexão com a Sefaz: ${e.code || e.message}`, 502))
    );
    req.write(corpo);
    req.end();
  });
}
