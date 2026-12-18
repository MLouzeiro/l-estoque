import { supabase } from "../lib/supabaseClient";

export async function listarOrdensServico(organizacaoId, filtros = {}) {
  let query = supabase
    .from("ordens_servico")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("data_abertura", { ascending: false });

  if (filtros.status && filtros.status !== "todas") {
    query = query.eq("status", filtros.status);
  }
  if (filtros.prioridade && filtros.prioridade !== "todas") {
    query = query.eq("prioridade", filtros.prioridade);
  }
  if (filtros.busca) {
    query = query.or(
      `cliente_nome.ilike.%${filtros.busca}%,descricao.ilike.%${filtros.busca}%`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getOrdemServico(id) {
  const { data: os, error: err1 } = await supabase
    .from("ordens_servico")
    .select("*")
    .eq("id", id)
    .single();
  if (err1) throw err1;

  const { data: itens, error: err2 } = await supabase
    .from("ordem_servico_itens")
    .select("*")
    .eq("ordem_servico_id", id)
    .order("created_at");
  if (err2) throw err2;

  const { data: historico, error: err3 } = await supabase
    .from("ordem_servico_historico")
    .select("*")
    .eq("ordem_servico_id", id)
    .order("created_at", { ascending: false });
  if (err3) throw err3;

  return { ...os, itens, historico };
}

export async function criarOrdemServico(organizacaoId, dados, itens) {
  const valorTotal = itens.reduce(
    (acc, item) => acc + Number(item.valor_total || 0),
    0
  );

  const { data: os, error: err1 } = await supabase
    .from("ordens_servico")
    .insert({
      organizacao_id: organizacaoId,
      ...dados,
      valor_total: valorTotal - Number(dados.desconto || 0),
      status: "aberta",
    })
    .select()
    .single();
  if (err1) throw err1;

  if (itens.length > 0) {
    const itensComOs = itens.map((item) => ({
      ...item,
      ordem_servico_id: os.id,
    }));
    const { error: err2 } = await supabase
      .from("ordem_servico_itens")
      .insert(itensComOs);
    if (err2) throw err2;
  }

  return os;
}

export async function atualizarStatusOS(id, novoStatus, alteradoPor) {
  const { data, error } = await supabase
    .from("ordens_servico")
    .update({
      status: novoStatus,
      data_conclusao: novoStatus === "concluida" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function salvarAssinatura(id, dados) {
  const update = {
    responsavel_nome: dados.responsavel_nome,
    responsavel_cargo: dados.responsavel_cargo,
    responsavel_assinatura: dados.responsavel_assinatura,
    responsavel_cpf: dados.responsavel_cpf || null,
    responsavel_ip: dados.responsavel_ip || null,
  };
  const { data, error } = await supabase
    .from("ordens_servico")
    .update(update)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

function gerarUUID() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function gerarTokenAssinatura(osId) {
  const token = gerarUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("ordens_servico")
    .update({ signature_token: token, signature_token_expires_at: expiresAt, status: "aguardando_assinatura" })
    .eq("id", osId)
    .select()
    .single();
  if (error) throw error;
  return { token, expiresAt };
}

export async function getOrdemServicoPorToken(token) {
  const { data, error } = await supabase.rpc("obter_ordem_servico_publica", {
    p_token: token,
  });
  if (error) throw error;
  if (!data) throw new Error("Link invalido ou OS nao encontrada");
  return data;
}

export async function assinarOS(token, dados) {
  const { data, error } = await supabase.rpc("assinar_ordem_servico_publica", {
    p_token: token,
    p_nome: dados.nome,
    p_cpf: dados.cpf,
    p_cargo: dados.cargo,
    p_assinatura: dados.assinatura,
    p_ip: dados.ip,
  });
  if (error) throw error;
  return data;
}

export async function getKPIs(organizacaoId) {
  const { data, error } = await supabase
    .from("ordens_servico")
    .select("status, valor_total")
    .eq("organizacao_id", organizacaoId);
  if (error) throw error;

  const abertas = data.filter((o) => o.status === "aberta").length;
  const andamento = data.filter((o) => o.status === "em_andamento").length;
  const concluidas = data.filter((o) => o.status === "concluida").length;
  const canceladas = data.filter((o) => o.status === "cancelada").length;
  const totalFaturado = data
    .filter((o) => o.status === "concluida")
    .reduce((acc, o) => acc + Number(o.valor_total || 0), 0);

  return { abertas, andamento, concluidas, canceladas, totalFaturado, total: data.length };
}
