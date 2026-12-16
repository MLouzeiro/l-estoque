import crypto from "node:crypto";
import { Buffer } from "node:buffer";
import process from "node:process";
import forge from "node-forge";

const TAMANHO_CHAVE = 32;
const MAX_PFX_BYTES = 512 * 1024;
const VERSAO_PACOTE = "v1";

function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

export function lerChaveMestre() {
  const bruta = process.env.NFSE_CERT_MASTER_KEY || "";
  if (!bruta) {
    throw erroHttp(
      500,
      "NFSE_CERT_MASTER_KEY não configurada (chave AES-256 em Base64 com 32 bytes)."
    );
  }
  const chave = Buffer.from(bruta, "base64");
  if (chave.length !== TAMANHO_CHAVE) {
    throw erroHttp(
      500,
      "NFSE_CERT_MASTER_KEY deve ser uma chave Base64 de 32 bytes (AES-256)."
    );
  }
  return chave;
}

export function criptografar(texto, chave = lerChaveMestre()) {
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv("aes-256-gcm", chave, iv);
  const dados = Buffer.concat([
    cifra.update(String(texto ?? ""), "utf8"),
    cifra.final(),
  ]);
  const tag = cifra.getAuthTag();
  return [
    VERSAO_PACOTE,
    iv.toString("base64"),
    tag.toString("base64"),
    dados.toString("base64"),
  ].join(":");
}

export function descriptografar(pacote, chave = lerChaveMestre()) {
  const [versao, ivB64, tagB64, dadosB64] = String(pacote || "").split(":");
  if (versao !== VERSAO_PACOTE || !ivB64 || !tagB64 || !dadosB64) {
    throw new Error("Pacote criptografado inválido.");
  }
  const decifra = crypto.createDecipheriv(
    "aes-256-gcm",
    chave,
    Buffer.from(ivB64, "base64")
  );
  decifra.setAuthTag(Buffer.from(tagB64, "base64"));
  const dados = Buffer.concat([
    decifra.update(Buffer.from(dadosB64, "base64")),
    decifra.final(),
  ]);
  return dados.toString("utf8");
}

export function limparBase64(valor) {
  return String(valor || "")
    .replace(/^data:[^,]+,/, "")
    .replace(/\s+/g, "");
}

export function materialDoPfx(pfxBase64, senha) {
  const limpo = limparBase64(pfxBase64);
  const der = Buffer.from(limpo, "base64");
  if (!der.length) {
    throw erroHttp(400, "Arquivo PFX vazio ou Base64 inválido.");
  }
  if (der.length > MAX_PFX_BYTES) {
    throw erroHttp(400, "Arquivo PFX maior que o limite permitido.");
  }

  let pfx;
  try {
    const asn1 = forge.asn1.fromDer(der.toString("binary"));
    pfx = forge.pkcs12.pkcs12FromAsn1(asn1, String(senha ?? ""));
  } catch {
    throw erroHttp(
      400,
      "Não foi possível abrir o PFX. Verifique o arquivo e a senha do certificado."
    );
  }

  const keyBags =
    pfx.getBags({ bagType: forge.oids.pkcs8ShroudedKeyBag })[
      forge.oids.pkcs8ShroudedKeyBag
    ] || pfx.getBags({ bagType: forge.oids.keyBag })[forge.oids.keyBag];
  const certBags = pfx.getBags({ bagType: forge.oids.certBag })[
    forge.oids.certBag
  ];

  if (!keyBags?.length || !certBags?.length) {
    throw erroHttp(
      400,
      "PFX inválido: chave privada ou certificado não encontrado."
    );
  }

  const cert = certBags[0].cert;
  const titular = cert.subject?.getField("CN")?.value || null;
  const validade = cert.validity?.notAfter
    ? new Date(cert.validity.notAfter).toISOString().slice(0, 10)
    : null;
  const documento = String(titular || "").match(/\d{11,14}/)?.[0] || null;

  return {
    pfx: der,
    passphrase: String(senha ?? ""),
    privateKeyPem: forge.pki.privateKeyToPem(keyBags[0].key),
    certPem: forge.pki.certificateToPem(cert),
    titular,
    documento,
    validade,
  };
}

export function materialDoAmbiente() {
  const pfxBase64 = process.env.NFSE_CERT_PFX_BASE64;
  const senha = process.env.NFSE_CERT_PASSWORD;
  if (!pfxBase64 || !senha) return null;
  return materialDoPfx(pfxBase64, senha);
}

export function certificadoVencido(validade) {
  if (!validade) return false;
  const fim = new Date(`${String(validade).slice(0, 10)}T23:59:59`);
  return Number.isFinite(fim.getTime()) && fim < new Date();
}
