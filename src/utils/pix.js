// Pix "copia e cola" estatico (BR Code / EMV) com valor fixo.

function semAcento(texto) {
  return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function campo(id, valor) {
  return `${id}${String(valor.length).padStart(2, "0")}${valor}`;
}

export function crc16Pix(texto) {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export const TIPOS_CHAVE_PIX = [
  { id: "cpf", label: "CPF" },
  { id: "cnpj", label: "CNPJ" },
  { id: "email", label: "E-mail" },
  { id: "telefone", label: "Celular" },
  { id: "aleatoria", label: "Chave aleatória" },
];

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_ALEATORIA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Valida a chave conforme o tipo. Retorna { ok, chave (normalizada), erro }. */
export function validarChavePix(tipo, chave) {
  const limpa = String(chave || "").trim();
  if (!limpa) return { ok: false, chave: "", erro: "Informe a chave Pix." };
  const numeros = limpa.replace(/\D/g, "");
  switch (tipo) {
    case "cpf":
      return numeros.length === 11 ? { ok: true, chave: numeros } : { ok: false, chave: limpa, erro: "CPF deve ter 11 números." };
    case "cnpj":
      return numeros.length === 14 ? { ok: true, chave: numeros } : { ok: false, chave: limpa, erro: "CNPJ deve ter 14 números." };
    case "email":
      return RE_EMAIL.test(limpa) ? { ok: true, chave: limpa.toLowerCase() } : { ok: false, chave: limpa, erro: "E-mail inválido." };
    case "telefone": {
      const nac = numeros.startsWith("55") && numeros.length >= 12 ? numeros.slice(2) : numeros;
      return nac.length === 10 || nac.length === 11
        ? { ok: true, chave: `+55${nac}` }
        : { ok: false, chave: limpa, erro: "Celular deve ter DDD + número (ex.: 85 99999-0000)." };
    }
    case "aleatoria":
      return RE_ALEATORIA.test(limpa) ? { ok: true, chave: limpa.toLowerCase() } : { ok: false, chave: limpa, erro: "Chave aleatória inválida (formato 0000…-0000-…)." };
    default:
      return { ok: false, chave: limpa, erro: "Escolha o tipo da chave." };
  }
}

export function normalizarChavePix(chave, tipo = null) {
  const limpa = String(chave || "").trim();
  if (!limpa) return "";
  if (tipo) {
    const v = validarChavePix(tipo, limpa);
    if (v.ok) return v.chave;
  }
  if (limpa.includes("@") || limpa.startsWith("+")) return limpa;
  const numeros = limpa.replace(/\D/g, "");
  if (numeros.length === 11 || numeros.length === 14) return numeros; // CPF / CNPJ
  return limpa; // chave aleatoria
}

/**
 * Gera o codigo Pix copia e cola. Retorna "" sem chave ou sem valor positivo.
 */
export function gerarPixCopiaECola({ chave, tipo = null, nome, cidade, txid, valor }) {
  const chaveOk = normalizarChavePix(chave, tipo);
  const numero = Number(valor);
  if (!chaveOk || !Number.isFinite(numero) || numero <= 0) return "";

  const nomeOk = semAcento(nome).substring(0, 25) || "Recebedor";
  const cidadeOk = semAcento(cidade).substring(0, 15) || "Cidade";
  const txidOk = String(txid || "***").replace(/[^A-Za-z0-9]/g, "").substring(0, 25) || "***";

  const partes = [
    campo("00", "01"),
    campo("26", campo("00", "BR.GOV.BCB.PIX") + campo("01", chaveOk)),
    campo("52", "0000"),
    campo("53", "986"),
    campo("54", numero.toFixed(2)),
    campo("58", "BR"),
    campo("59", nomeOk),
    campo("60", cidadeOk),
    campo("62", campo("05", txidOk)),
    "6304",
  ].join("");
  return partes + crc16Pix(partes);
}
