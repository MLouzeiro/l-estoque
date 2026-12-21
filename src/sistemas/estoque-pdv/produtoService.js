import { supabase } from "../../lib/supabaseClient";

export async function listarCategorias(organizacaoId) {
  const { data, error } = await supabase
    .from("categorias")
    .select("id, nome")
    .or(`organizacao_id.is.null,organizacao_id.eq.${organizacaoId}`)
    .order("nome");
  if (error) throw error;
  return data || [];
}

export async function listarMarcas(organizacaoId) {
  const { data, error } = await supabase
    .from("marcas")
    .select("id, nome")
    .or(`organizacao_id.is.null,organizacao_id.eq.${organizacaoId}`)
    .order("nome");
  if (error) throw error;
  return data || [];
}

export async function listarProdutos(organizacaoId) {
  const { data, error } = await supabase
    .from("produtos")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("nome");
  if (error) throw error;
  return data || [];
}

export async function criarProduto(organizacaoId, dados) {
  const { data, error } = await supabase
    .from("produtos")
    .insert({ ...dados, organizacao_id: organizacaoId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function atualizarProduto(id, dados) {
  const { data, error } = await supabase
    .from("produtos")
    .update(dados)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deletarProduto(id) {
  const { error } = await supabase.from("produtos").delete().eq("id", id);
  if (error) throw error;
}

export async function upsertEstoqueUnidade({ empresaId, produtoId, unidadeId, delta }) {
  const { data: row } = await supabase
    .from("estoque_unidade")
    .select("id, quantidade")
    .eq("organizacao_id", empresaId)
    .eq("produto_id", produtoId)
    .eq("unidade_id", unidadeId)
    .maybeSingle();

  const atual = Number(row?.quantidade || 0);
  const novo = atual + Number(delta || 0);
  if (novo < 0) throw new Error("Saldo insuficiente nesta unidade.");

  const { error } = await supabase.from("estoque_unidade").upsert(
    {
      organizacao_id: empresaId,
      produto_id: produtoId,
      unidade_id: unidadeId,
      quantidade: novo,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organizacao_id,produto_id,unidade_id" }
  );
  if (error) throw error;
  return novo;
}

export async function recalcularTotalProduto({ empresaId, produtoId }) {
  const { data } = await supabase
    .from("estoque_unidade")
    .select("quantidade")
    .eq("organizacao_id", empresaId)
    .eq("produto_id", produtoId);

  const total = (data || []).reduce((sum, r) => sum + Number(r.quantidade || 0), 0);

  const { error } = await supabase
    .from("produtos")
    .update({ estoque: total })
    .eq("id", produtoId)
    .eq("organizacao_id", empresaId);
  if (error) throw error;
  return total;
}
