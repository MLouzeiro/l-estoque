import { supabase } from "../../lib/supabaseClient";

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

const MENSAGEM_PADRAO = "Não foi possível concluir a operação com a mesa. Tente novamente.";

// Converte erros do Supabase em mensagens amigáveis, sem repassar o texto cru
// do Postgres. Só mensagens das nossas RPCs/triggers (raise exception, P0001) passam.
export function traduzirErroMesa(error, padrao = MENSAGEM_PADRAO) {
  const code = String(error?.code || "");
  const detalhe = `${error?.message || ""} ${error?.details || ""}`;
  if (code === "23505") {
    if (detalhe.includes("mesas_token_unico")) {
      return new Error("Não foi possível gerar um novo QR Code. Tente novamente.");
    }
    return new Error("Já existe uma mesa com esse nome.");
  }
  if (code === "23503") {
    return new Error("Esta mesa tem pedidos vinculados. Desative o QR em vez de excluir.");
  }
  if (code === "23514") {
    return new Error("Dados da mesa inválidos. Confira o nome (até 80 caracteres).");
  }
  if (code === "42501") {
    return new Error("Você não tem permissão para esta ação. Fale com o administrador.");
  }
  if (code === "PGRST116") {
    return new Error("Mesa não encontrada ou sem permissão para alterar.");
  }
  if (code === "P0001" && error?.message) return new Error(String(error.message));
  return new Error(padrao);
}

// Token do QR: sempre UUID v4 com gerador criptográfico.
function gerarToken() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  if (!c?.getRandomValues) throw new Error("Navegador sem suporte a geração segura de QR Code.");
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function montarLinkMesa(origem, organizacaoId, token) {
  const base = String(origem || "").replace(/\/+$/, "");
  return `${base}/catalogo/${organizacaoId}?mesa=${token}`;
}

// Link curto (/c/<slug>?mesa=<token>). Depende da rota /c/:slug no frontend.
export function montarLinkMesaCurto(origem, slug, token) {
  const base = String(origem || "").replace(/\/+$/, "");
  const slugLimpo = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slugLimpo)) throw new Error("Link da loja inválido.");
  return `${base}/c/${slugLimpo}?mesa=${encodeURIComponent(String(token || ""))}`;
}

export async function listarMesas(organizacaoId) {
  const orgId = validarOrganizacao(organizacaoId);
  const { data, error } = await supabase
    .from("mesas")
    .select("*")
    .eq("organizacao_id", orgId)
    .order("nome", { ascending: true });
  if (error) throw traduzirErroMesa(error);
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
  if (error) throw traduzirErroMesa(error);
  return normalizarMesa(data);
}

export async function atualizarMesa(id, updates = {}) {
  const mesaId = validarMesaId(id);
  const payload = { updated_at: new Date().toISOString() };

  if (updates.nome !== undefined) {
    const nomeLimpo = String(updates.nome || "").trim();
    if (!nomeLimpo) throw new Error("Informe o nome ou número da mesa.");
    if (nomeLimpo.length > 80) throw new Error("Nome da mesa muito longo.");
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
  if (error) throw traduzirErroMesa(error);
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
  if (error) throw traduzirErroMesa(error);
  return normalizarMesa(data);
}

export async function removerMesa(id) {
  const mesaId = validarMesaId(id);
  const { error } = await supabase.from("mesas").delete().eq("id", mesaId);
  if (error) throw traduzirErroMesa(error);
  return true;
}

export async function obterMesaPublica(organizacaoId, mesaToken) {
  const orgId = validarOrganizacao(organizacaoId);
  const token = validarMesaId(mesaToken);
  const { data, error } = await supabase.rpc("obter_mesa_publica", {
    p_organizacao_id: orgId,
    p_mesa_token: token,
  });
  if (error) throw traduzirErroMesa(error);
  return data || null;
}

// Mesas com pedidos_abertos e ocupada_desde numa única chamada (RLS do usuário).
export async function listarMesasSalao(organizacaoId) {
  const orgId = validarOrganizacao(organizacaoId);
  const { data, error } = await supabase.rpc("listar_mesas_salao", {
    p_organizacao_id: orgId,
  });
  if (error) throw traduzirErroMesa(error, "Não foi possível carregar as mesas.");
  return (data || []).map((mesa) => ({
    ...normalizarMesa(mesa),
    pedidos_abertos: Number(mesa.pedidos_abertos) || 0,
    ocupada_desde: mesa.ocupada_desde || null,
  }));
}

// Realtime das mesas da organização. Retorna a função que cancela a assinatura.
export function assinarMesas(organizacaoId, onMudanca) {
  const orgId = validarOrganizacao(organizacaoId);
  if (typeof supabase.channel !== "function") return () => {};
  const canal = supabase
    .channel(`mesas-${orgId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "mesas", filter: `organizacao_id=eq.${orgId}` },
      (payload) => {
        if (typeof onMudanca === "function") onMudanca(payload);
      },
    )
    .subscribe();
  return () => {
    if (typeof supabase.removeChannel === "function") supabase.removeChannel(canal);
  };
}
