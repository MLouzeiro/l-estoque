import { supabase } from "../lib/supabaseClient";

export async function listarContratos(organizacaoId) {
  const { data, error } = await supabase
    .from("contratos")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getContratoComItens(id) {
  const { data: contrato, error: err1 } = await supabase
    .from("contratos")
    .select("*")
    .eq("id", id)
    .single();
  if (err1) throw err1;

  const { data: itens, error: err2 } = await supabase
    .from("contrato_itens")
    .select("*")
    .eq("contrato_id", id);
  if (err2) throw err2;

  return { ...contrato, itens: itens || [] };
}

export async function criarContrato(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("contratos")
    .insert({ ...dados, organizacao_id: organizacaoId })
    .select()
    .single();
  if (error) throw error;
  return data;
}
