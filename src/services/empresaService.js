import { supabase } from "../lib/supabaseClient";
// Regra pura (sem tela): o core pode importar direto, sem passar pelo index com componentes.
import { normalizarFoodConfig } from "../sistemas/lanchonete/regras";
import { normalizarFormasCatalogo } from "../utils/pagamentoCatalogo";

export async function listarEmpresas() {
  const { data, error } = await supabase
    .from("organizacoes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function criarEmpresa(dados) {
  const { error } = await supabase.from("organizacoes").insert({
    nome: dados.nome,
    cnpj: dados.cnpj,
    ativo: true,
    status_assinatura: "ativo",
    modulos: ["pdv", "estoque", "financeiro", "contratos", "relatorios"],
  });
  if (error) throw error;
}

async function atualizarOrganizacao(id, dados) {
  const { data, error } = await supabase
    .from("organizacoes")
    .update(dados)
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) {
    throw new Error("Empresa não encontrada ou sem permissão para alterar.");
  }
}

export async function atualizarEmpresa(id, dados) {
  await atualizarOrganizacao(id, dados);
}

export async function atualizarStatusEmpresa(id, status) {
  await atualizarOrganizacao(id, { status_assinatura: status });
}

export async function atualizarModulosEmpresa(id, modulos) {
  await atualizarOrganizacao(id, { modulos });
}

export async function uploadLogo(empresaId, file) {
  const ext = file.name.split(".").pop();
  const fileName = `logo_${empresaId}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("logos")
    .upload(fileName, file, { upsert: true });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage.from("logos").getPublicUrl(fileName);

  await atualizarOrganizacao(empresaId, { logo_url: urlData.publicUrl });

  return urlData.publicUrl;
}

// --- Configuração de atendimento (food service, migration 026) ---------------

const CODIGOS_RECURSO_AUSENTE = ["42703", "PGRST204", "PGRST205", "42P01"];

function recursoAusente(error) {
  if (!error) return false;
  if (CODIGOS_RECURSO_AUSENTE.includes(String(error.code || ""))) return true;
  return /food_config/i.test(String(error.message || "")) &&
    /does not exist|could not find|schema cache/i.test(String(error.message || ""));
}

export async function obterFoodConfig(organizacaoId) {
  if (!organizacaoId) return normalizarFoodConfig(null);
  const { data, error } = await supabase
    .from("organizacoes")
    .select("food_config")
    .eq("id", organizacaoId)
    .maybeSingle();
  if (error) {
    if (recursoAusente(error)) return normalizarFoodConfig(null);
    throw new Error("Não foi possível carregar a configuração de atendimento.");
  }
  return normalizarFoodConfig(data?.food_config);
}

export async function salvarFoodConfig(organizacaoId, config) {
  if (!organizacaoId) throw new Error("Empresa inválida.");
  const normalizado = normalizarFoodConfig(config);
  const { data, error } = await supabase
    .from("organizacoes")
    .update({ food_config: normalizado })
    .eq("id", organizacaoId)
    .select("food_config");
  if (error) {
    if (recursoAusente(error)) {
      throw new Error("Configuração de atendimento indisponível: atualize o banco de dados (migration 026).");
    }
    if (error.code === "P0001" && error.message) throw new Error(String(error.message));
    throw new Error("Não foi possível salvar a configuração de atendimento.");
  }
  if (!data?.length) {
    throw new Error("Somente o administrador da empresa pode alterar a configuração de atendimento.");
  }
  return normalizarFoodConfig(data[0]?.food_config ?? normalizado);
}

// --- Formas de pagamento do catálogo público (migration 031) -----------------

export async function obterPagamentosCatalogo(organizacaoId) {
  if (!organizacaoId) return normalizarFormasCatalogo(null);
  const { data, error } = await supabase
    .from("organizacoes")
    .select("catalogo_pagamentos")
    .eq("id", organizacaoId)
    .maybeSingle();
  if (error) {
    if (CODIGOS_RECURSO_AUSENTE.includes(String(error.code || "")) || /catalogo_pagamentos/i.test(String(error.message || ""))) {
      return null; // banco sem a 031
    }
    throw new Error("Não foi possível carregar as formas de pagamento do catálogo.");
  }
  return normalizarFormasCatalogo(data?.catalogo_pagamentos);
}

export async function salvarPagamentosCatalogo(organizacaoId, formas) {
  if (!organizacaoId) throw new Error("Empresa inválida.");
  const lista = normalizarFormasCatalogo(formas);
  if (!lista.length) throw new Error("Mantenha ao menos uma forma de pagamento ligada.");
  const { data, error } = await supabase
    .from("organizacoes")
    .update({ catalogo_pagamentos: lista })
    .eq("id", organizacaoId)
    .select("catalogo_pagamentos");
  if (error) throw new Error("Não foi possível salvar as formas de pagamento do catálogo.");
  if (!data?.length) {
    throw new Error("Somente o administrador da empresa pode alterar as formas de pagamento.");
  }
  return normalizarFormasCatalogo(data[0]?.catalogo_pagamentos ?? lista);
}
