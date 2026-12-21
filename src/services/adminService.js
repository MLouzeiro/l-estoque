import { supabase } from "../lib/supabaseClient";

// Serviços do Super Admin: empresas, módulos, usuários e solicitações de adesão.
// A RLS (app_is_super_admin) é a defesa final; aqui só validamos a entrada.

export const MODULOS_ADMIN = [
  { id: "dashboard", label: "Dashboard" },
  { id: "estoque", label: "Produtos & Estoque" },
  { id: "pdv", label: "PDV" },
  { id: "financeiro", label: "Financeiro" },
  { id: "crm", label: "CRM" },
  { id: "contratos", label: "Contratos" },
  { id: "ordens_servico", label: "Ordens de Serviço" },
  { id: "catalogo", label: "Catálogo, Mesas & Cozinha" },
  { id: "relatorios", label: "Relatórios" },
];

export const CARGOS_ADMIN = [
  { id: "dono", label: "Dono" },
  { id: "admin", label: "Administrador" },
  { id: "gestor", label: "Gestor" },
  { id: "vendedor", label: "Vendedor / operador" },
];

export const STATUS_SOLICITACAO = [
  { id: "nova", label: "Nova", cor: "blue" },
  { id: "em_contato", label: "Em contato", cor: "amber" },
  { id: "convertida", label: "Virou cliente", cor: "green" },
  { id: "descartada", label: "Descartada", cor: "red" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IDS_MODULOS = MODULOS_ADMIN.map((m) => m.id);
const IDS_CARGOS = CARGOS_ADMIN.map((c) => c.id);

function exigirId(id, msg = "Registro inválido.") {
  const v = String(id || "").trim();
  if (!UUID_RE.test(v)) throw new Error(msg);
  return v;
}

export function validarEmail(email) {
  const v = String(email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(v) || v.length > 160) throw new Error("Informe um e-mail válido.");
  return v;
}

export function normalizarModulos(lista) {
  return [...new Set((lista || []).filter((m) => IDS_MODULOS.includes(m)))];
}

// Nunca repassa texto cru do Postgres; mensagens das nossas RPCs já vêm em PT.
function traduzir(error, padrao) {
  const msg = String(error?.message || "");
  if (/permission denied|row-level security|violates row-level/i.test(msg)) {
    return new Error("Sem permissão. Só o Super Admin pode fazer isso.");
  }
  if (/solicitacoes_adesao|solicitar_adesao/i.test(msg) && /does not exist|not find/i.test(msg)) {
    return new Error("Rode a migration 028 no Supabase para ativar as solicitações.");
  }
  if (msg && !error?.code?.startsWith?.("42") && !/violates|constraint|relation|column|syntax|jwt/i.test(msg)) {
    return new Error(msg);
  }
  return new Error(padrao);
}

export async function listarEmpresasAdmin() {
  const { data, error } = await supabase
    .from("organizacoes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw traduzir(error, "Não foi possível carregar as empresas.");
  return data || [];
}

export async function listarPlanosAdmin() {
  const { data, error } = await supabase.from("planos").select("id, nome, slug").order("ordem", { ascending: true });
  if (error) return [];
  return data || [];
}

export async function criarEmpresaAdmin({ nome, documento, modulos, planoId }) {
  const n = String(nome || "").trim();
  if (n.length < 2) throw new Error("Informe o nome da empresa.");
  const payload = {
    nome: n.slice(0, 160),
    cnpj: String(documento || "").trim() || null,
    ativo: true,
    status_assinatura: "ativo",
    modulos: normalizarModulos(modulos?.length ? modulos : ["dashboard", "pdv", "estoque", "financeiro"]),
  };
  if (planoId) payload.plano_id = exigirId(planoId, "Plano inválido.");
  const { data, error } = await supabase.from("organizacoes").insert([payload]).select("*").single();
  if (error) throw traduzir(error, "Não foi possível criar a empresa.");
  return data;
}

export async function atualizarEmpresaAdmin(id, { nome, documento, planoId, status, ativo, modulos }) {
  const orgId = exigirId(id, "Empresa inválida.");
  const n = String(nome || "").trim();
  if (n.length < 2) throw new Error("Informe o nome da empresa.");
  if (!["ativo", "atrasado", "suspenso"].includes(status)) throw new Error("Status inválido.");
  const payload = {
    nome: n.slice(0, 160),
    cnpj: String(documento || "").trim() || null,
    status_assinatura: status,
    ativo: ativo !== false,
    modulos: normalizarModulos(modulos),
    plano_id: planoId ? exigirId(planoId, "Plano inválido.") : null,
  };
  const { data, error } = await supabase.from("organizacoes").update(payload).eq("id", orgId).select("*");
  if (error) throw traduzir(error, "Não foi possível salvar a empresa.");
  if (!data?.length) throw new Error("Empresa não encontrada ou sem permissão para alterar.");
  return data[0];
}

// Usuários da empresa: perfis com organizacao_id + vínculos em usuario_empresas.
export async function listarUsuariosAdmin(organizacaoId) {
  const orgId = exigirId(organizacaoId, "Empresa inválida.");
  const [perfis, links, convites] = await Promise.all([
    supabase.from("perfis").select("id, nome, email, cargo, is_admin, permissoes, organizacao_id").eq("organizacao_id", orgId),
    supabase.from("usuario_empresas").select("usuario_id").eq("organizacao_id", orgId),
    supabase.from("convites").select("email, nome, cargo, created_at").eq("organizacao_id", orgId),
  ]);
  if (perfis.error) throw traduzir(perfis.error, "Não foi possível carregar os usuários.");
  const lista = [...(perfis.data || [])];
  const extras = (links.data || []).map((l) => l.usuario_id).filter((id) => !lista.some((p) => p.id === id));
  if (extras.length) {
    const { data } = await supabase
      .from("perfis")
      .select("id, nome, email, cargo, is_admin, permissoes, organizacao_id")
      .in("id", extras);
    lista.push(...(data || []).map((p) => ({ ...p, vinculado: true })));
  }
  return { usuarios: lista, convites: convites.data || [] };
}

export async function atualizarUsuarioAdmin(usuarioId, { cargo, permissoes }) {
  const id = exigirId(usuarioId, "Usuário inválido.");
  const payload = {};
  if (cargo !== undefined) {
    if (!IDS_CARGOS.includes(cargo)) throw new Error("Cargo inválido.");
    payload.cargo = cargo;
    payload.is_admin = ["dono", "admin"].includes(cargo);
  }
  if (permissoes !== undefined) {
    const mapa = {};
    normalizarModulos(Object.keys(permissoes).filter((k) => permissoes[k] === true)).forEach((m) => { mapa[m] = true; });
    mapa.editar = permissoes.editar !== false;
    mapa.excluir = permissoes.excluir === true;
    payload.permissoes = mapa;
  }
  const { data, error } = await supabase.from("perfis").update(payload).eq("id", id).select("id");
  if (error) throw traduzir(error, "Não foi possível salvar o usuário.");
  if (!data?.length) throw new Error("Usuário não encontrado ou sem permissão.");
  return true;
}

// Solicitações de adesão (migration 028).
export async function solicitarAdesao(form) {
  const nome = String(form?.nome || "").trim();
  if (nome.length < 2) throw new Error("Informe seu nome.");
  const email = validarEmail(form?.email);
  const { data, error } = await supabase.rpc("solicitar_adesao", {
    p_nome: nome,
    p_email: email,
    p_telefone: String(form?.telefone || "").trim() || null,
    p_empresa: String(form?.empresa || "").trim() || null,
    p_documento: String(form?.documento || "").trim() || null,
    p_segmento: String(form?.segmento || "").trim() || null,
    p_mensagem: String(form?.mensagem || "").trim().slice(0, 1000) || null,
    p_modulos: normalizarModulos(form?.modulos),
  });
  if (error) throw traduzir(error, "Não foi possível enviar. Tente novamente.");
  return data;
}

export async function listarSolicitacoes() {
  const { data, error } = await supabase
    .from("solicitacoes_adesao")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw traduzir(error, "Não foi possível carregar as solicitações.");
  return data || [];
}

export async function atualizarSolicitacao(id, { status, observacao, organizacaoId }) {
  const sid = exigirId(id);
  const payload = { updated_at: new Date().toISOString() };
  if (status !== undefined) {
    if (!STATUS_SOLICITACAO.some((s) => s.id === status)) throw new Error("Status inválido.");
    payload.status = status;
  }
  if (observacao !== undefined) payload.observacao_interna = String(observacao || "").slice(0, 2000) || null;
  if (organizacaoId) payload.organizacao_id = exigirId(organizacaoId, "Empresa inválida.");
  const { error } = await supabase.from("solicitacoes_adesao").update(payload).eq("id", sid);
  if (error) throw traduzir(error, "Não foi possível atualizar a solicitação.");
  return true;
}
