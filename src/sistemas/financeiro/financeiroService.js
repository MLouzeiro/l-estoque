import { supabase } from "../../lib/supabaseClient";

const BUCKET_COMPROVANTES = "financeiro-comprovantes";
const TAMANHO_MAX_COMPROVANTE = 10 * 1024 * 1024;
const TIPOS_COMPROVANTE = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function colunaAusente(error) {
  return /comprovante_path|schema cache|column .* does not exist/i.test(error?.message || "");
}

function tipoDoArquivo(file) {
  if (file?.type) return file.type;
  const nome = String(file?.name || "").toLowerCase();
  if (nome.endsWith(".pdf")) return "application/pdf";
  if (nome.endsWith(".png")) return "image/png";
  if (nome.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

function extensaoDoTipo(tipo) {
  return tipo === "application/pdf" ? "pdf" : tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
}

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
  const payload = { ...dados, organizacao_id: organizacaoId };
  let { data, error } = await supabase.from("despesas").insert(payload).select().single();
  if (error && payload.comprovante_path && colunaAusente(error)) {
    const { comprovante_path: _ignorado, ...semComprovante } = payload;
    ;({ data, error } = await supabase.from("despesas").insert(semComprovante).select().single());
  }
  if (error) throw error;
  return data;
}

export async function atualizarDespesa(id, dados) {
  let { data, error } = await supabase.from("despesas").update(dados).eq("id", id).select().single();
  if (error && dados.comprovante_path && colunaAusente(error)) {
    const { comprovante_path: _ignorado, ...semComprovante } = dados;
    ;({ data, error } = await supabase.from("despesas").update(semComprovante).eq("id", id).select().single());
  }
  if (error) throw error;
  return data;
}

export async function garantirCategoriaFinanceira(organizacaoId, nome, tipo) {
  const nomeLimpo = String(nome || "").trim().toLowerCase();
  if (!organizacaoId || !nomeLimpo) return null;
  const { data: existentes, error: erroBusca } = await supabase
    .from("financeiro_categorias")
    .select("id, nome")
    .eq("organizacao_id", organizacaoId)
    .ilike("nome", nomeLimpo)
    .limit(1);
  if (erroBusca) return null;
  if (existentes?.length) return existentes[0];
  const slug = nomeLimpo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'outros';
  const { data, error } = await supabase
    .from("financeiro_categorias")
    .insert({
      organizacao_id: organizacaoId,
      slug,
      nome: nomeLimpo,
      grupo_dre: tipo === "entrada" ? "receita_bruta" : "despesa_variavel",
    })
    .select("id, nome")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: achada } = await supabase
        .from("financeiro_categorias")
        .select("id, nome")
        .eq("organizacao_id", organizacaoId)
        .ilike("nome", nomeLimpo)
        .limit(1);
      return achada?.[0] || null;
    }
    return null;
  }
  return data;
}

export async function enviarComprovanteFinanceiro(organizacaoId, file) {
  if (!organizacaoId) throw new Error("Sessão inválida para enviar o comprovante.");
  if (!file) throw new Error("Arquivo do comprovante ausente.");
  if (file.size > TAMANHO_MAX_COMPROVANTE) throw new Error("O comprovante deve ter até 10 MB.");
  const tipo = tipoDoArquivo(file);
  if (!TIPOS_COMPROVANTE.includes(tipo)) {
    throw new Error("Envie uma imagem JPG/PNG/WebP ou um PDF.");
  }
  const caminho = `${organizacaoId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensaoDoTipo(tipo)}`;
  const { error } = await supabase.storage.from(BUCKET_COMPROVANTES)
    .upload(caminho, file, { contentType: tipo, upsert: false });
  if (error) {
    if (/bucket|not found|mime|not supported|invalid/i.test(error.message || "")) {
      throw new Error("Comprovante indisponível. Aplique a migration 017_financeiro_comprovantes.sql.");
    }
    throw error;
  }
  return caminho;
}

export async function urlComprovanteFinanceiro(caminho, segundos = 3600) {
  if (!caminho) return null;
  const { data, error } = await supabase.storage.from(BUCKET_COMPROVANTES).createSignedUrl(caminho, segundos);
  if (error) throw error;
  return data?.signedUrl || null;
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
