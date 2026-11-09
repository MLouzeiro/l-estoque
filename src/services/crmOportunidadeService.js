import { supabase } from "../lib/supabaseClient";

export async function listarOportunidades(organizacaoId, filtros = {}) {
  let query = supabase
    .from("crm_oportunidades")
    .select("*, crm_clientes!inner(razao_social, nome_fantasia)")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false });

  if (filtros.etapa) {
    query = query.eq("etapa", filtros.etapa);
  }
  if (filtros.responsavel) {
    query = query.eq("responsavel", filtros.responsavel);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getOportunidade(id) {
  const { data, error } = await supabase
    .from("crm_oportunidades")
    .select("*, crm_clientes(razao_social, nome_fantasia, telefone, email)")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function criarOportunidade(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("crm_oportunidades")
    .insert({ organizacao_id: organizacaoId, ...dados })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarOportunidade(id, dados) {
  const { data, error } = await supabase
    .from("crm_oportunidades")
    .update(dados)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarOportunidade(id) {
  const { error } = await supabase.from("crm_oportunidades").delete().eq("id", id);
  if (error) throw error;
}

export const ETAPAS = [
  { key: "prospeccao", label: "Prospeccao", color: "bg-blue-100 text-blue-700 border-blue-200" },
  { key: "proposta", label: "Proposta", color: "bg-purple-100 text-purple-700 border-purple-200" },
  { key: "negociacao", label: "Negociacao", color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  { key: "fechado_ganho", label: "Fechado Ganho", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { key: "fechado_perdido", label: "Fechado Perdido", color: "bg-red-100 text-red-700 border-red-200" },
];
