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

export async function atualizarEmpresa(id, dados) {
  const { error } = await supabase
    .from("organizacoes")
    .update(dados)
    .eq("id", id);
  if (error) throw error;
}

export async function atualizarStatusEmpresa(id, status) {
  const { error } = await supabase
    .from("organizacoes")
    .update({ status_assinatura: status })
    .eq("id", id);
  if (error) throw error;
}

export async function atualizarModulosEmpresa(id, modulos) {
  const { error } = await supabase
    .from("organizacoes")
    .update({ modulos })
    .eq("id", id);
  if (error) throw error;
}

export async function uploadLogo(empresaId, file) {
  const ext = file.name.split(".").pop();
  const fileName = `logo_${empresaId}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("logos")
    .upload(fileName, file, { upsert: true });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage.from("logos").getPublicUrl(fileName);

  await supabase.from("organizacoes").update({ logo_url: urlData.publicUrl }).eq("id", empresaId);

  return urlData.publicUrl;
}
