// Cobrança dos assinantes (046). Único lugar do portal que fala com as mensalidades no banco.
import { supabase } from "../../lib/supabaseClient";
import { PLANOS_VENDA } from "./cobranca";

function erro046(error, padrao) {
  const code = error?.code;
  if (code === "PGRST202" || code === "42883" || code === "PGRST205" || code === "42P01") {
    return new Error("Rode a migration 046 no Supabase para usar a cobrança.");
  }
  return new Error(error?.message || padrao);
}

async function rpc(nome, args, padrao) {
  const { data, error } = await supabase.rpc(nome, args);
  if (error) throw erro046(error, padrao);
  return data;
}

export async function listarMensalidades({ desde = null } = {}) {
  let q = supabase
    .from("plataforma_mensalidades")
    .select("id, organizacao_id, competencia, descricao, valor, vencimento, status, pago_em, valor_pago, forma, observacao, link_pagamento, registrado_em")
    .order("vencimento", { ascending: false })
    .limit(2000);
  if (desde) q = q.gte("competencia", desde);
  const { data, error } = await q;
  if (error) throw erro046(error, "Não foi possível carregar as mensalidades.");
  return data || [];
}

export async function obterConfigCobranca() {
  const { data, error } = await supabase.from("plataforma_config").select("*").eq("id", 1).maybeSingle();
  if (error) throw erro046(error, "Não foi possível ler a configuração da cobrança.");
  return data || { dias_aviso: 5, dias_bloqueio: 10, dia_vencimento: 10 };
}

export async function salvarConfigCobranca(dados) {
  const n = (v, min, max, rot) => {
    const x = Math.floor(Number(v));
    if (!Number.isFinite(x) || x < min || x > max) throw new Error(`${rot}: use de ${min} a ${max}.`);
    return x;
  };
  const payload = {
    dias_aviso: n(dados.dias_aviso, 0, 30, "Dias de aviso"),
    dias_bloqueio: n(dados.dias_bloqueio, 1, 90, "Dias para bloquear"),
    dia_vencimento: n(dados.dia_vencimento, 1, 28, "Dia do vencimento"),
    pix_chave: String(dados.pix_chave || "").trim(),
    pix_tipo: String(dados.pix_tipo || "").trim(),
    pix_titular: String(dados.pix_titular || "").trim(),
    pix_cidade: String(dados.pix_cidade || "").trim(),
    whatsapp_suporte: String(dados.whatsapp_suporte || "").trim(),
  };
  return rpc("admin_cobranca_config", { p_dados: payload }, "Não foi possível salvar a configuração.");
}

export async function gerarMensalidades(competencia, itens) {
  if (!competencia) throw new Error("Informe o mês.");
  if (!Array.isArray(itens) || itens.length === 0) throw new Error("Nenhuma empresa para gerar.");
  const p_itens = itens.map((i) => ({ organizacao_id: i.organizacao_id, valor: Number(i.valor), vencimento: i.vencimento, descricao: i.descricao || null }));
  return rpc("admin_mensalidades_gerar", { p_competencia: competencia, p_itens }, "Não foi possível gerar as mensalidades.");
}

export async function registrarPagamentoMensalidade(id, { valorPago, pagoEm, forma, observacao }) {
  const valor = Number(String(valorPago ?? "").replace(/\./g, "").replace(",", "."));
  if (!id) throw new Error("Mensalidade inválida.");
  if (!Number.isFinite(valor) || valor <= 0) throw new Error("Informe o valor pago.");
  return rpc("admin_mensalidade_pagar", { p_id: id, p_dados: { valor_pago: valor, pago_em: pagoEm || null, forma, observacao: observacao || null } }, "Não foi possível lançar o pagamento.");
}

export async function cancelarMensalidade(id, motivo) {
  if (String(motivo || "").trim().length < 3) throw new Error("Escreva o motivo do cancelamento.");
  return rpc("admin_mensalidade_cancelar", { p_id: id, p_motivo: motivo }, "Não foi possível cancelar a mensalidade.");
}

/** O que a empresa logada deve. Sem a 046 rodada, devolve null (não bloqueia ninguém). */
export async function minhaCobranca() {
  const { data, error } = await supabase.rpc("minha_cobranca");
  if (error) return null;
  return data || null;
}

/** Planos da página de contratação, com o preço do banco quando existir. */
export async function listarPlanosVenda() {
  const { data } = await supabase
    .from("planos")
    .select("id, slug, nome, valor_mensal, valor_anual, modulos")
    .in("slug", PLANOS_VENDA.map((p) => p.slug));
  const doBanco = new Map((data || []).map((p) => [p.slug, p]));
  return PLANOS_VENDA.map((p) => {
    const b = doBanco.get(p.slug);
    const valor = Number(b?.valor_mensal) > 0 ? Number(b.valor_mensal) : p.valor;
    const anual = Number(b?.valor_anual) > 0 ? Number(b.valor_anual) : Math.round(valor * 10 * 100) / 100;
    return { ...p, id: b?.id, valor, valorAnual: anual };
  });
}

const CHAVE_PENDENTE = "lsys_assinatura_pendente";

export function guardarAssinaturaPendente(dados) {
  try { localStorage.setItem(CHAVE_PENDENTE, JSON.stringify({ ...dados, senha: undefined, em: Date.now() })); } catch { /* sem storage */ }
}
export function lerAssinaturaPendente() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_PENDENTE) || "null");
    return v && Date.now() - Number(v.em || 0) < 7 * 86400000 ? v : null;
  } catch { return null; }
}
export function limparAssinaturaPendente() {
  try { localStorage.removeItem(CHAVE_PENDENTE); } catch { /* sem storage */ }
}

/** Cria a empresa do usuário logado (uma só) no plano escolhido, em teste por 7 dias. */
export async function criarMinhaEmpresa({ plano, empresa, documento, telefone }) {
  return rpc("autoassinar_plano", { p_dados: { plano, empresa, documento, telefone } }, "Não foi possível criar a sua empresa.");
}

/**
 * Cadastro completo pela página de planos: cria a conta e, se já entrou, a empresa.
 * Retorna { pronto: true } ou { confirmarEmail: true } quando o Supabase pede confirmação.
 */
export async function assinarPlano(form) {
  const email = String(form.email).trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({ email, password: form.senha, options: { data: { nome: String(form.nome).trim() } } });
  if (error) {
    if (/registered|already/i.test(error.message)) throw new Error("Esse e-mail já tem conta. Entre pelo login.");
    throw new Error(error.message || "Não foi possível criar a conta.");
  }
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error("Esse e-mail já tem conta. Entre pelo login.");
  }
  const dadosEmpresa = { plano: form.plano, empresa: form.empresa, documento: form.documento, telefone: form.telefone };
  if (!data?.session) {
    guardarAssinaturaPendente(dadosEmpresa);
    return { confirmarEmail: true };
  }
  // o perfil é criado por trigger no cadastro; tenta de novo se ainda não apareceu
  let ultimoErro = null;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await criarMinhaEmpresa(dadosEmpresa);
      limparAssinaturaPendente();
      return { pronto: true, ...r };
    } catch (e) {
      ultimoErro = e;
      if (!/não está pronta/i.test(e.message)) break;
      await new Promise((ok) => setTimeout(ok, 800));
    }
  }
  guardarAssinaturaPendente(dadosEmpresa);
  throw ultimoErro;
}
