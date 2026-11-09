import { supabase } from "../lib/supabaseClient";

export async function listarContatos(clienteId) {
  const { data, error } = await supabase
    .from("crm_contatos")
    .select("*")
    .eq("cliente_id", clienteId)
    .order("data_contato", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function criarContato(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("crm_contatos")
    .insert({ organizacao_id: organizacaoId, ...dados })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarContato(id) {
  const { error } = await supabase.from("crm_contatos").delete().eq("id", id);
  if (error) throw error;
}
