import { supabase } from "../lib/supabaseClient";

export async function listarUsuariosDaEmpresa(organizacaoId) {
  const { data: links } = await supabase
    .from("usuario_empresas")
    .select("usuario_id")
    .eq("organizacao_id", organizacaoId);

  const linkedIds = (links || []).map(l => l.usuario_id);

  let query = supabase.from("perfis").select("*");

  if (linkedIds.length > 0) {
    query = query.or(`organizacao_id.eq.${organizacaoId},id.in.(${linkedIds.join(",")})`);
  } else {
    query = query.eq("organizacao_id", organizacaoId);
  }

  const { data, error } = await query.order("nome");

  if (error) throw error;
  const seen = new Map();
  (data || []).forEach(u => seen.set(u.id, u));
  return [...seen.values()];
}

export async function vincularUsuarioEmpresa(usuarioId, organizacaoId) {
  const { data, error } = await supabase
    .from("usuario_empresas")
    .insert({ usuario_id: usuarioId, organizacao_id: organizacaoId })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return data;
    throw error;
  }
  return data;
}

export async function desvincularUsuarioEmpresa(usuarioId, organizacaoId) {
  const { error } = await supabase
    .from("usuario_empresas")
    .delete()
    .eq("usuario_id", usuarioId)
    .eq("organizacao_id", organizacaoId);

  if (error) throw error;
}

export async function buscarPerfilPorEmail(email) {
  const { data, error } = await supabase
    .from("perfis")
    .select("id, nome, email")
    .ilike("email", email)
    .maybeSingle();

  if (error) throw error;
  return data;
}
