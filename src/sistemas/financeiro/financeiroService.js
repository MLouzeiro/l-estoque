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

// ---------------------------------------------------------------------------
// CONCILIAÇÃO BANCÁRIA (migration 036). Sem a 036 aplicada, listar devolve
// { disponivel: false } e a tela segue funcionando sem salvar.
// ---------------------------------------------------------------------------

function recursoConciliacaoAusente(error) {
  return ["42P01", "42703", "PGRST202", "PGRST204", "PGRST205", "42883"].includes(error?.code)
    || /conciliac|schema cache|does not exist/i.test(error?.message || "");
}

export async function listarConciliacoes(organizacaoId, contaId, limite = 12) {
  if (!organizacaoId) throw new Error("Empresa não informada.");
  let q = supabase
    .from("conciliacoes_bancarias")
    .select("id, conta_id, periodo_de, periodo_ate, saldo_extrato, saldo_sistema, diferenca, status, arquivo_nome, resumo, qtd_baixas, created_at")
    .eq("organizacao_id", organizacaoId)
    .neq("status", "desfeita")
    .order("periodo_ate", { ascending: false })
    .limit(limite);
  if (contaId) q = q.eq("conta_id", contaId);
  const { data, error } = await q;
  if (error) {
    if (recursoConciliacaoAusente(error)) return { disponivel: false, itens: [] };
    throw new Error("Não foi possível carregar as conciliações salvas.");
  }
  return { disponivel: true, itens: data || [] };
}

export async function salvarConciliacao({
  organizacaoId, contaId, de, ate, saldoExtrato, saldoSistema, arquivo, resumo, baixaIds,
}) {
  if (!organizacaoId) throw new Error("Empresa não informada.");
  if (!contaId) throw new Error("Escolha a conta financeira.");
  if (!de || !ate) throw new Error("Informe o período da conciliação.");
  if (ate < de) throw new Error("A data final deve ser depois da inicial.");
  const { data, error } = await supabase.rpc("financeiro_salvar_conciliacao", {
    p_organizacao_id: organizacaoId,
    p_conta_id: contaId,
    p_de: de,
    p_ate: ate,
    p_saldo_extrato: saldoExtrato == null ? null : Number((saldoExtrato / 100).toFixed(2)),
    p_saldo_sistema: Number(((saldoSistema || 0) / 100).toFixed(2)),
    p_arquivo: arquivo || null,
    p_resumo: resumo || {},
    p_baixas: [...new Set(baixaIds || [])],
  });
  if (error) {
    if (recursoConciliacaoAusente(error)) throw new Error("Salvar conciliação exige a migration 036 no banco.");
    if (error.code === "P0001" || error.code === "42501") throw new Error(error.message);
    throw new Error("Não foi possível salvar a conciliação.");
  }
  return data;
}

export async function desfazerConciliacao(id) {
  if (!id) throw new Error("Conciliação não informada.");
  const { data, error } = await supabase.rpc("financeiro_desfazer_conciliacao", { p_id: id });
  if (error) {
    if (error.code === "P0001" || error.code === "42501") throw new Error(error.message);
    throw new Error("Não foi possível desfazer a conciliação.");
  }
  return data;
}
