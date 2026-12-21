import { supabase } from "../lib/supabaseClient";

export const STATUS_MESA = ["livre", "ocupada", "reservada"];

export const MESA_STATUS_LABEL = {
  livre: "Livre",
  ocupada: "Ocupada",
  reservada: "Reservada",
};

function validarOrganizacao(organizacaoId) {
  const id = String(organizacaoId || "").trim();
  if (!id) throw new Error("Organização inválida.");
  return id;
}

function validarMesaId(id) {
  const texto = String(id || "").trim();
  if (!texto) throw new Error("Mesa inválida.");
  return texto;
}

function normalizarMesa(mesa) {
  if (!mesa) return null;
  return {
    ...mesa,
    nome: String(mesa.nome || "").trim(),
    status: STATUS_MESA.includes(mesa.status) ? mesa.status : "livre",
    ativa: mesa.ativa !== false,
  };
}

function gerarToken() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

export function montarLinkMesa(origem, organizacaoId, token) {
  const base = String(origem || "").replace(/\/+$/, "");
  return `${base}/catalogo/${organizacaoId}?mesa=${token}`;
}

export async function listarMesas(organizacaoId) {
  const orgId = validarOrganizacao(organizacaoId);
  const { data, error } = await supabase
    .from("mesas")
    .select("*")
    .eq("organizacao_id", orgId)
    .order("nome", { ascending: true });
  if (error) throw error;
  return (data || []).map(normalizarMesa);
}

export async function criarMesa({ organizacaoId, nome, status = "livre", ativa = true, observacao = null }) {
  const orgId = validarOrganizacao(organizacaoId);
  const nomeLimpo = String(nome || "").trim();
  if (!nomeLimpo) throw new Error("Informe o nome ou número da mesa.");
  if (nomeLimpo.length > 80) throw new Error("Nome da mesa muito longo.");

  const { data, error } = await supabase
    .from("mesas")
    .insert({
      organizacao_id: orgId,
      nome: nomeLimpo,
      status: STATUS_MESA.includes(status) ? status : "livre",
      ativa: ativa !== false,
      observacao: String(observacao || "").trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return normalizarMesa(data);
}

export async function atualizarMesa(id, updates = {}) {
  const mesaId = validarMesaId(id);
  const payload = { updated_at: new Date().toISOString() };

  if (updates.nome !== undefined) {
    const nomeLimpo = String(updates.nome || "").trim();
    if (!nomeLimpo) throw new Error("Informe o nome ou número da mesa.");
    payload.nome = nomeLimpo;
  }
  if (updates.status !== undefined) {
    payload.status = STATUS_MESA.includes(updates.status) ? updates.status : "livre";
  }
  if (updates.ativa !== undefined) payload.ativa = updates.ativa !== false;
  if (updates.observacao !== undefined) {
    payload.observacao = String(updates.observacao || "").trim() || null;
  }

  const { data, error } = await supabase
    .from("mesas")
    .update(payload)
    .eq("id", mesaId)
    .select()
    .single();
  if (error) throw error;
  return normalizarMesa(data);
}

export async function regenerarTokenMesa(id) {
  const mesaId = validarMesaId(id);
  const { data, error } = await supabase
    .from("mesas")
    .update({ token: gerarToken(), updated_at: new Date().toISOString() })
    .eq("id", mesaId)
    .select()
    .single();
  if (error) throw error;
  return normalizarMesa(data);
}

export async function removerMesa(id) {
  const mesaId = validarMesaId(id);
  const { error } = await supabase.from("mesas").delete().eq("id", mesaId);
  if (error) throw error;
  return true;
}

export async function obterMesaPublica(organizacaoId, mesaToken) {
  const orgId = validarOrganizacao(organizacaoId);
  const token = validarMesaId(mesaToken);
  const { data, error } = await supabase.rpc("obter_mesa_publica", {
    p_organizacao_id: orgId,
    p_mesa_token: token,
  });
  if (error) throw error;
  return data || null;
}
