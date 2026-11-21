import { supabase } from "../lib/supabaseClient";

export async function listarDespesas(organizacaoId, filtros = {}) {
  let query = supabase
    .from("despesas")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("data_vencimento", { ascending: false });

  if (filtros.tipo) query = query.eq("tipo", filtros.tipo);
  if (filtros.categoria) query = query.eq("categoria", filtros.categoria);
  if (filtros.pago !== undefined) query = query.eq("pago", filtros.pago);
  if (filtros.mes) {
    const inicio = `${filtros.mes}-01`;
    const fim = new Date(filtros.mes + "-01");
    fim.setMonth(fim.getMonth() + 1);
    query = query.gte("data_vencimento", inicio).lt("data_vencimento", fim.toISOString().split("T")[0]);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function criarDespesa(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("despesas")
    .insert({ ...dados, organizacao_id: organizacaoId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarDespesa(id, dados) {
  const { data, error } = await supabase
    .from("despesas")
    .update(dados)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarDespesa(id) {
  const { error } = await supabase.from("despesas").delete().eq("id", id);
  if (error) throw error;
}

export async function registrarBaixaTitulo({
  organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id,
}) {
  const { data: baixa, error } = await supabase
    .from("titulo_baixas")
    .insert({ organizacao_id, titulo_id, valor, data, forma_pagamento, conta_id })
    .select()
    .single();
  if (error) throw error;
  return baixa;
}
