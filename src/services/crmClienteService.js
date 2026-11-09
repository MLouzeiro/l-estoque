import { supabase } from "../lib/supabaseClient";

export async function listarClientes(organizacaoId, filtros = {}) {
  let query = supabase
    .from("crm_clientes")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("razao_social");

  if (filtros.status && filtros.status !== "todos") {
    query = query.eq("status", filtros.status);
  }
  if (filtros.segmento && filtros.segmento !== "todos") {
    query = query.eq("segmento", filtros.segmento);
  }
  if (filtros.busca) {
    query = query.or(
      `razao_social.ilike.%${filtros.busca}%,nome_fantasia.ilike.%${filtros.busca}%,cnpj_cpf.ilike.%${filtros.busca}%`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getCliente(id) {
  const { data, error } = await supabase
    .from("crm_clientes")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function criarCliente(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("crm_clientes")
    .insert({ organizacao_id: organizacaoId, ...dados })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarCliente(id, dados) {
  const { data, error } = await supabase
    .from("crm_clientes")
    .update(dados)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarCliente(id) {
  const { error } = await supabase.from("crm_clientes").delete().eq("id", id);
  if (error) throw error;
}

export async function getCrmKPIs(organizacaoId) {
  const { data: clientes, error: e1 } = await supabase
    .from("crm_clientes")
    .select("status")
    .eq("organizacao_id", organizacaoId);
  if (e1) throw e1;

  const { data: oportunidades, error: e2 } = await supabase
    .from("crm_oportunidades")
    .select("etapa, valor")
    .eq("organizacao_id", organizacaoId);
  if (e2) throw e2;

  const { data: tarefas, error: e3 } = await supabase
    .from("crm_tarefas")
    .select("status, data_vencimento, prioridade")
    .eq("organizacao_id", organizacaoId);
  if (e3) throw e3;

  const totalClientes = clientes.length;
  const clientesAtivos = clientes.filter((c) => c.status === "ativo").length;
  const prospects = clientes.filter((c) => c.status === "prospect").length;

  const totalOportunidades = oportunidades.length;
  const abertas = oportunidades.filter(
    (o) => !["fechado_ganho", "fechado_perdido"].includes(o.etapa)
  ).length;
  const ganhas = oportunidades.filter((o) => o.etapa === "fechado_ganho").length;
  const perdidas = oportunidades.filter((o) => o.etapa === "fechado_perdido").length;
  const valorPipeline = oportunidades
    .filter((o) => !["fechado_ganho", "fechado_perdido"].includes(o.etapa))
    .reduce((acc, o) => acc + Number(o.valor || 0), 0);
  const conversao = totalOportunidades > 0
    ? ((ganhas / (ganhas + perdidas)) * 100).toFixed(1)
    : "0";

  const hoje = new Date().toISOString().split("T")[0];
  const tarefasHoje = tarefas.filter(
    (t) => t.data_vencimento === hoje && t.status !== "concluida"
  ).length;
  const tarefasPendentes = tarefas.filter((t) => t.status !== "concluida").length;

  return {
    totalClientes,
    clientesAtivos,
    prospects,
    totalOportunidades,
    abertas,
    ganhas,
    perdidas,
    valorPipeline,
    conversao: `${conversao}%`,
    tarefasHoje,
    tarefasPendentes,
  };
}
