import { supabase } from "../lib/supabaseClient";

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
