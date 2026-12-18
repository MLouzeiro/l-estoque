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

export async function criarConvite({ email, nome, organizacaoId, cargo }) {
  const emailNormalizado = String(email || "").trim().toLowerCase();
  const { error } = await supabase.from("convites").upsert([
    {
      email: emailNormalizado,
      nome: nome || emailNormalizado,
      organizacao_id: organizacaoId,
      cargo,
    },
  ]);
  if (error) throw error;
}

export async function removerConvite(email) {
  const emailNormalizado = String(email || "").trim().toLowerCase();
  const { error } = await supabase
    .from("convites")
    .delete()
    .eq("email", emailNormalizado);
  if (error) throw error;
}

export async function desvincularUsuarioEmpresa(usuarioId, organizacaoId) {
  const { error } = await supabase.rpc("remover_usuario_da_organizacao", {
    p_usuario_id: usuarioId,
    p_organizacao_id: organizacaoId,
  });

  if (error) throw error;
}

export async function buscarPerfilPorEmail(email) {
  const { data, error } = await supabase
    .from("perfis")
    .select("id, nome, email, organizacao_id, cargo")
    .ilike("email", email)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function definirOrganizacaoPerfil(perfilId, organizacaoId) {
  const { data, error } = await supabase
    .from("perfis")
    .update({ organizacao_id: organizacaoId })
    .eq("id", perfilId)
    .select("id");

  if (error) throw error;
  if (!data?.length) {
    throw new Error("Sem permissão para alterar a empresa deste usuário.");
  }
}
