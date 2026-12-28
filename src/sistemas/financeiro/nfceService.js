// NFC-e (cupom fiscal eletrônico): configuração, emissão, cancelamento e lista.
// Emissão/cancelamento passam pela API /api/nfce (certificado e CSC só no servidor).
import { supabase } from "../../lib/supabaseClient";

const CAMPOS_CONFIG = [
  "inscricao_estadual",
  "nfce_ativa",
  "nfce_ambiente",
  "nfce_serie",
  "nfce_numero_inicial",
  "nfce_qr_versao",
  "nfce_ncm_padrao",
  "nfce_cfop_padrao",
  "nfce_csosn_padrao",
];

const soDigitos = (v) => String(v ?? "").replace(/\D/g, "");

/** Valida e normaliza os campos não secretos da configuração da NFC-e. */
export function normalizarConfigNfce(form = {}) {
  const serie = Number(form.nfce_serie ?? 1);
  const inicial = Number(form.nfce_numero_inicial ?? 1);
  const ncm = soDigitos(form.nfce_ncm_padrao);
  const cfop = soDigitos(form.nfce_cfop_padrao || "5102");
  const csosn = soDigitos(form.nfce_csosn_padrao || "102");
  if (!Number.isInteger(serie) || serie < 0 || serie > 999) throw new Error("Série deve ser um número de 0 a 999.");
  if (!Number.isInteger(inicial) || inicial < 1 || inicial > 999999999) throw new Error("Número inicial inválido.");
  if (ncm && ncm.length !== 8) throw new Error("NCM padrão deve ter 8 dígitos.");
  if (!/^5\d{3}$/.test(cfop)) throw new Error("CFOP padrão deve ser de venda dentro do estado (ex.: 5102).");
  if (!["102", "103", "300", "400", "500"].includes(csosn)) throw new Error("CSOSN padrão deve ser 102, 103, 300, 400 ou 500.");
  return {
    inscricao_estadual: soDigitos(form.inscricao_estadual) || null,
    nfce_ativa: !!form.nfce_ativa,
    nfce_ambiente: form.nfce_ambiente === "producao" ? "producao" : "homologacao",
    nfce_serie: serie,
    nfce_numero_inicial: inicial,
    nfce_qr_versao: Number(form.nfce_qr_versao) === 3 ? 3 : 2,
    nfce_ncm_padrao: ncm || null,
    nfce_cfop_padrao: cfop,
    nfce_csosn_padrao: csosn,
  };
}

export function configNfceDoEmitente(emitente = {}) {
  const base = Object.fromEntries(CAMPOS_CONFIG.map((c) => [c, emitente?.[c] ?? ""]));
  return {
    ...base,
    nfce_ativa: !!emitente?.nfce_ativa,
    nfce_ambiente: emitente?.nfce_ambiente || "homologacao",
    nfce_serie: emitente?.nfce_serie ?? 1,
    nfce_numero_inicial: emitente?.nfce_numero_inicial ?? 1,
    nfce_qr_versao: emitente?.nfce_qr_versao ?? 2,
    nfce_cfop_padrao: emitente?.nfce_cfop_padrao || "5102",
    nfce_csosn_padrao: emitente?.nfce_csosn_padrao || "102",
  };
}

export async function salvarConfigNfce(organizacaoId, emitenteId, form) {
  if (!organizacaoId || !emitenteId) throw new Error("Cadastre o emitente fiscal primeiro.");
  const payload = normalizarConfigNfce(form);
  const { data, error } = await supabase
    .from("emitentes_fiscais")
    .update(payload)
    .eq("id", emitenteId)
    .eq("organizacao_id", organizacaoId)
    .select()
    .single();
  if (error) throw new Error(error.message || "Não foi possível salvar a configuração da NFC-e.");
  return data;
}

async function chamarApi(acao, dados) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  let resposta;
  try {
    resposta = await fetch("/api/nfce", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ acao, dados }),
    });
  } catch {
    throw new Error("Sem conexão com o servidor da NFC-e.");
  }
  const json = await resposta.json().catch(() => null);
  if (resposta.status === 404 && !json) {
    throw new Error("A emissão de NFC-e só funciona no site publicado (o servidor local não tem a API).");
  }
  if (!resposta.ok) throw new Error(json?.erro || `Erro ${resposta.status} na NFC-e.`);
  return json;
}

export function salvarCscNfce(emitenteId, { cscId, csc, remover = false } = {}) {
  return chamarApi("config_salvar", { emitente_id: emitenteId, csc_id: cscId, csc, remover_csc: remover });
}

export function testarNfce(emitenteId) {
  return chamarApi("testar", { emitente_id: emitenteId });
}

export async function emitirNfce({ vendaId, vendaIds, cpf, emitenteId } = {}) {
  const ids = (vendaIds?.length ? vendaIds : [vendaId]).filter(Boolean);
  if (!ids.length) throw new Error("Venda não informada.");
  const doc = soDigitos(cpf);
  if (doc && doc.length !== 11 && doc.length !== 14) throw new Error("CPF/CNPJ do consumidor inválido.");
  return chamarApi("emitir", { venda_ids: ids, cpf: doc || null, emitente_id: emitenteId || null });
}

export function cancelarNfce(id, justificativa) {
  const just = String(justificativa || "").trim();
  if (just.length < 15) return Promise.reject(new Error("Explique o motivo com pelo menos 15 caracteres."));
  return chamarApi("cancelar", { id, justificativa: just });
}

export function consultarNfce(id) {
  return chamarApi("consultar", { id });
}

export async function listarNfce(organizacaoId, { limite = 100 } = {}) {
  if (!organizacaoId) return [];
  const { data, error } = await supabase
    .from("nfce_emissoes")
    .select("id,venda_id,ambiente,serie,numero,status,chave,protocolo,cstat,motivo,valor_total,cpf_consumidor,created_at,autorizada_em,cancelada_em")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw new Error(error.message || "Não foi possível carregar as NFC-e.");
  return data || [];
}

export async function obterXmlNfce(organizacaoId, id) {
  const { data, error } = await supabase
    .from("nfce_emissoes")
    .select("xml_autorizado,chave")
    .eq("organizacao_id", organizacaoId)
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message || "XML não encontrado.");
  if (!data?.xml_autorizado) throw new Error("Esta NFC-e não tem XML autorizado.");
  return data;
}

/** Emitente com NFC-e ativada (ou null). Usado pelo PDV para mostrar o botão. */
export async function emitenteNfceAtivo(organizacaoId) {
  if (!organizacaoId) return null;
  const { data, error } = await supabase
    .from("emitentes_fiscais")
    .select("id,razao_social,nfce_ambiente")
    .eq("organizacao_id", organizacaoId)
    .eq("ativo", true)
    .eq("nfce_ativa", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return data || null;
}

/** O que falta no emitente para emitir NFC-e (mesma regra do servidor). */
export function pendenciasEmitenteNfce(e = {}) {
  const falta = [];
  if (soDigitos(e.cnpj).length !== 14) falta.push("CNPJ");
  if (!soDigitos(e.inscricao_estadual)) falta.push("Inscrição estadual");
  if (!e.razao_social) falta.push("Razão social");
  if (!e.endereco) falta.push("Endereço");
  if (!e.numero) falta.push("Número");
  if (!e.bairro) falta.push("Bairro");
  if (!e.municipio) falta.push("Município");
  if (soDigitos(e.municipio_codigo).length !== 7) falta.push("Código IBGE do município");
  if (!e.uf) falta.push("UF");
  if (soDigitos(e.cep).length !== 8) falta.push("CEP");
  if (!["mei", "simples"].includes(e.regime_tributario)) falta.push("Regime Simples Nacional ou MEI");
  if (!e.certificado_ativo) falta.push("Certificado A1");
  if (Number(e.nfce_qr_versao ?? 2) !== 3 && !e.nfce_csc_cifrado) falta.push("CSC");
  return falta;
}
