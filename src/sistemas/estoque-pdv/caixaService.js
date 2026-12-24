// Controle de caixa (migration 039) e dados do painel do gestor.
import { supabase } from "../../lib/supabaseClient";
import { payloadContado } from "./caixaCalculos";
import { inicioBuscaIndicadores } from "../lanchonete/indicadoresGestor";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MSG_SEM_039 = "Controle de caixa indisponível: rode a migration 039 no Supabase.";

function exigirOrg(id) {
  if (!UUID_RE.test(String(id || ""))) throw new Error("Empresa inválida.");
  return id;
}

export function formatarValoresMensagem(msg) {
  return String(msg).replace(/R\$ ?(-?\d+)\.(\d{1,2})\b/g, (_, int, dec) =>
    `R$ ${Number(int).toLocaleString("pt-BR")},${dec.padEnd(2, "0")}`);
}

function traduzir(error, padrao) {
  const code = String(error?.code || "");
  const msg = String(error?.message || "");
  if (code === "PGRST202" || code === "42883" || code === "42P01" || /caixa_(sessao|abrir|fechar|movimentar)|caixa_sessoes/i.test(msg) && /not find|does not exist/i.test(msg)) {
    const e = new Error(MSG_SEM_039);
    e.semMigration = true;
    return e;
  }
  if (code === "42501") return new Error("Sem permissão para o caixa desta empresa.");
  // Mensagens das RPCs já vêm em português; valores do banco chegam como "R$ 120.00"
  if (msg && code === "P0001") return new Error(formatarValoresMensagem(msg));
  return new Error(padrao);
}

export async function obterCaixaAtual(organizacaoId) {
  const { data, error } = await supabase.rpc("caixa_sessao_atual", { p_organizacao_id: exigirOrg(organizacaoId) });
  if (error) throw traduzir(error, "Não foi possível carregar o caixa.");
  return data || null;
}

export async function abrirCaixa(organizacaoId, { valorAbertura, observacao } = {}) {
  const v = Number(valorAbertura);
  if (!Number.isFinite(v) || v < 0) throw new Error("Informe o fundo de troco (pode ser 0).");
  const { data, error } = await supabase.rpc("caixa_abrir", {
    p_organizacao_id: exigirOrg(organizacaoId), p_valor_abertura: Math.round(v * 100) / 100, p_observacao: observacao || null,
  });
  if (error) throw traduzir(error, "Não foi possível abrir o caixa.");
  return data;
}

export async function movimentarCaixa(organizacaoId, { tipo, valor, motivo } = {}) {
  if (!["sangria", "reforco"].includes(tipo)) throw new Error("Tipo de movimento inválido.");
  const v = Number(valor);
  if (!Number.isFinite(v) || v <= 0) throw new Error("Informe um valor maior que zero.");
  const { data, error } = await supabase.rpc("caixa_movimentar", {
    p_organizacao_id: exigirOrg(organizacaoId), p_tipo: tipo, p_valor: Math.round(v * 100) / 100, p_motivo: motivo || null,
  });
  if (error) throw traduzir(error, "Não foi possível registrar o movimento.");
  return data;
}

export async function fecharCaixa(organizacaoId, { contado, observacao } = {}) {
  const { data, error } = await supabase.rpc("caixa_fechar", {
    p_organizacao_id: exigirOrg(organizacaoId), p_contado: payloadContado(contado), p_observacao: observacao || null,
  });
  if (error) throw traduzir(error, "Não foi possível fechar o caixa.");
  return data;
}

export async function listarCaixasFechados(organizacaoId, limite = 10) {
  const { data, error } = await supabase
    .from("caixa_sessoes")
    .select("id, aberto_em, aberto_por_nome, valor_abertura, fechado_em, fechado_por_nome, esperado, contado, diferenca, observacao_fechamento")
    .eq("organizacao_id", exigirOrg(organizacaoId))
    .eq("status", "fechado")
    .order("fechado_em", { ascending: false })
    .limit(Math.min(Math.max(Number(limite) || 10, 1), 50));
  if (error) throw traduzir(error, "Não foi possível carregar os fechamentos.");
  return data || [];
}

async function paginar(montar, max = 10000) {
  const tam = 1000;
  const saida = [];
  for (let de = 0; de < max; de += tam) {
    const { data, error } = await montar().range(de, de + tam - 1);
    if (error) throw error;
    saida.push(...(data || []));
    if (!data || data.length < tam) break;
  }
  return saida;
}

/** Vendas (com itens) e eventos de status para o painel do gestor. */
export async function carregarDadosIndicadores(organizacaoId, agora = new Date()) {
  const org = exigirOrg(organizacaoId);
  const desde = inicioBuscaIndicadores(agora);
  const desde7 = new Date(agora.getTime() - 7 * 86400000).toISOString();
  try {
    const vendas = await paginar(() => supabase
      .from("vendas")
      .select("id, total, status, status_operacional, pagamento_status, pagamento_confirmado_em, data_venda, created_at, modalidade, origem, mesa_ref, forma_pagamento, pagamento, venda_itens(nome_produto, qtd, subtotal)")
      .eq("organizacao_id", org)
      .gte("created_at", desde)
      .order("created_at", { ascending: true }));
    let eventos = [];
    try {
      eventos = await paginar(() => supabase
        .from("venda_eventos")
        .select("venda_id, created_at, dados")
        .eq("organizacao_id", org)
        .eq("tipo", "status_atualizado")
        .gte("created_at", desde7)
        .order("created_at", { ascending: true }), 5000);
    } catch { eventos = []; /* sem eventos: só não mostra o tempo da cozinha */ }
    return { vendas, eventos };
  } catch {
    throw new Error("Não foi possível carregar os indicadores.");
  }
}
