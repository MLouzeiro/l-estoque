import { supabase } from "../lib/supabaseClient";

export async function registrarAuditoria(dados) {
  const { error } = await supabase.from("audit_log").insert(dados);
  if (error) console.error("Erro ao registrar auditoria:", error);
}

export async function listarAuditoria(organizacaoId, filtros = {}) {
  let query = supabase
    .from("audit_log")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (filtros.tabela) query = query.eq("tabela", filtros.tabela);
  if (filtros.acao) query = query.eq("acao", filtros.acao);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
