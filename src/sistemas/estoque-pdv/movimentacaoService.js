// Movimentações de estoque, fornecedores, lotes e inventário (migration 043).
// Escrita de saldo só por RPC security definer; leitura filtrada por organizacao_id (RLS é a defesa final).
import { supabase } from "../../lib/supabaseClient";

function erro043(error, padrao) {
  const msg = error?.message || "";
  if (error?.code === "PGRST202" || error?.code === "42883" || error?.code === "PGRST205" || /schema cache|does not exist/i.test(msg)) {
    return new Error("Rode a migration 043 (estoque) no Supabase para usar esta função.");
  }
  return new Error(msg || padrao);
}

function exigirOrg(organizacaoId) {
  if (!organizacaoId) throw new Error("Empresa não identificada.");
}

export async function movimentarEstoque(payload) {
  exigirOrg(payload?.organizacao_id);
  if (!payload?.produto_id) throw new Error("Escolha o produto.");
  const { data, error } = await supabase.rpc("estoque_movimentar", { p_payload: payload });
  if (error) throw erro043(error, "Não foi possível registrar a movimentação.");
  return data;
}

export async function listarMovimentacoes(organizacaoId, { produtoId = null, limite = 100, desde = null, tipo = null } = {}) {
  exigirOrg(organizacaoId);
  let q = supabase
    .from("historico_estoque")
    .select("*, produtos(nome, codigo, sigla)")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(Number(limite) || 100, 1), 1000));
  if (produtoId) q = q.eq("produto_id", produtoId);
  if (desde) q = q.gte("created_at", desde);
  if (tipo) q = q.eq("tipo", tipo);
  const { data, error } = await q;
  if (error) throw new Error(error.message || "Não foi possível ler o histórico.");
  return data || [];
}

export async function resumoMovimentos(organizacaoId, dias = 90) {
  exigirOrg(organizacaoId);
  const { data, error } = await supabase.rpc("estoque_resumo_movimentos", { p_organizacao_id: organizacaoId, p_dias: dias });
  if (error) throw erro043(error, "Não foi possível ler o resumo de movimentos.");
  return data || [];
}

export async function listarLotesEmpresa(organizacaoId) {
  exigirOrg(organizacaoId);
  const { data, error } = await supabase
    .from("lotes")
    .select("*, produtos(nome, sigla)")
    .eq("organizacao_id", organizacaoId)
    .gt("quantidade", 0)
    .order("validade", { ascending: true })
    .limit(1000);
  if (error) throw new Error(error.message || "Não foi possível ler os lotes.");
  return data || [];
}

// ----------------------------- Fornecedores -----------------------------

export function validarFornecedor(dados = {}) {
  const nome = String(dados.nome || "").trim();
  if (nome.length < 2) throw new Error("Informe o nome do fornecedor.");
  const email = String(dados.email || "").trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("E-mail do fornecedor inválido.");
  return {
    nome: nome.slice(0, 120),
    documento: String(dados.documento || "").replace(/[^\d./-]/g, "").slice(0, 20) || null,
    telefone: String(dados.telefone || "").trim().slice(0, 30) || null,
    email: email || null,
    observacao: String(dados.observacao || "").trim().slice(0, 500) || null,
    ativo: dados.ativo !== false,
  };
}

export async function listarFornecedores(organizacaoId) {
  exigirOrg(organizacaoId);
  const { data, error } = await supabase
    .from("estoque_fornecedores")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("nome");
  if (error) throw erro043(error, "Não foi possível ler os fornecedores.");
  return data || [];
}

export async function salvarFornecedor(organizacaoId, dados, id = null) {
  exigirOrg(organizacaoId);
  const payload = { ...validarFornecedor(dados), updated_at: new Date().toISOString() };
  const q = id
    ? supabase.from("estoque_fornecedores").update(payload).eq("id", id).eq("organizacao_id", organizacaoId)
    : supabase.from("estoque_fornecedores").insert({ ...payload, organizacao_id: organizacaoId });
  const { data, error } = await q.select().single();
  if (error) throw erro043(error, "Não foi possível salvar o fornecedor.");
  return data;
}

export async function excluirFornecedor(organizacaoId, id) {
  exigirOrg(organizacaoId);
  const { error } = await supabase.from("estoque_fornecedores").delete().eq("id", id).eq("organizacao_id", organizacaoId);
  if (error) throw erro043(error, "Não foi possível excluir o fornecedor.");
}

// ------------------------------ Inventário ------------------------------

export async function obterInventarioAberto(organizacaoId) {
  exigirOrg(organizacaoId);
  const { data: inv, error } = await supabase
    .from("estoque_inventarios")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .eq("status", "aberto")
    .maybeSingle();
  if (error) throw erro043(error, "Não foi possível ler o inventário.");
  if (!inv) return null;
  const { data: itens, error: e2 } = await supabase
    .from("estoque_inventario_itens")
    .select("*, produtos(nome, codigo, sigla, categoria)")
    .eq("inventario_id", inv.id)
    .eq("organizacao_id", organizacaoId)
    .limit(5000);
  if (e2) throw erro043(e2, "Não foi possível ler os itens do inventário.");
  const ordenados = (itens || []).sort((a, b) => String(a.produtos?.nome || "").localeCompare(String(b.produtos?.nome || ""), "pt-BR"));
  return { ...inv, itens: ordenados };
}

export async function listarInventarios(organizacaoId, limite = 20) {
  exigirOrg(organizacaoId);
  const { data, error } = await supabase
    .from("estoque_inventarios")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw erro043(error, "Não foi possível ler os inventários.");
  return data || [];
}

export async function abrirInventario(organizacaoId, { descricao = null, categoria = null, somenteAlerta = false } = {}) {
  exigirOrg(organizacaoId);
  const { data, error } = await supabase.rpc("estoque_inventario_abrir", {
    p_organizacao_id: organizacaoId, p_descricao: descricao, p_categoria: categoria || null, p_somente_alerta: !!somenteAlerta,
  });
  if (error) throw erro043(error, "Não foi possível abrir o inventário.");
  return data;
}

export async function salvarContagem(inventarioId, itens) {
  if (!inventarioId) throw new Error("Inventário não identificado.");
  const lista = (itens || []).map((i) => ({ produto_id: i.produto_id, contado: i.contado === "" || i.contado === null || i.contado === undefined ? null : Number(String(i.contado).replace(",", ".")) }));
  if (lista.some((i) => i.contado !== null && !(i.contado >= 0))) throw new Error("Quantidade contada inválida.");
  const { data, error } = await supabase.rpc("estoque_inventario_contar", { p_inventario_id: inventarioId, p_itens: lista });
  if (error) throw erro043(error, "Não foi possível salvar a contagem.");
  return data;
}

export async function aplicarInventario(inventarioId) {
  const { data, error } = await supabase.rpc("estoque_inventario_aplicar", { p_inventario_id: inventarioId });
  if (error) throw erro043(error, "Não foi possível aplicar o inventário.");
  return data;
}

export async function cancelarInventario(inventarioId) {
  const { error } = await supabase.rpc("estoque_inventario_cancelar", { p_inventario_id: inventarioId });
  if (error) throw erro043(error, "Não foi possível cancelar o inventário.");
}
