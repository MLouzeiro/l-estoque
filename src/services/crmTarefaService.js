import { supabase } from "../lib/supabaseClient";

export async function listarTarefas(organizacaoId, filtros = {}) {
  let query = supabase
    .from("crm_tarefas")
    .select("*, crm_clientes(razao_social, nome_fantasia)")
    .eq("organizacao_id", organizacaoId)
    .order("data_vencimento", { ascending: true, nullsLast: true });

  if (filtros.status && filtros.status !== "todas") {
    query = query.eq("status", filtros.status);
  }
  if (filtros.prioridade && filtros.prioridade !== "todas") {
    query = query.eq("prioridade", filtros.prioridade);
  }
  if (filtros.responsavel) {
    query = query.eq("responsavel", filtros.responsavel);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function criarTarefa(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("crm_tarefas")
    .insert({ organizacao_id: organizacaoId, ...dados })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarTarefa(id, dados) {
  const { data, error } = await supabase
    .from("crm_tarefas")
    .update(dados)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarTarefa(id) {
  const { error } = await supabase.from("crm_tarefas").delete().eq("id", id);
  if (error) throw error;
}
