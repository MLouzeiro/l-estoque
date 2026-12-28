// Regras puras do delivery anotado no caixa (042).
import {
  calcularPrecoSelecao,
  chaveItemCarrinho,
  montarOpcoesSnapshot,
  normalizarSelecao,
  produtoTemOpcoes,
  resumirSelecao,
  validarSelecao,
} from "../../../utils/cardapioConfig";

const limpa = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Taxa de entrega válida (0 a 999, 2 casas). */
export function normalizarTaxaEntrega(valor) {
  const n = Number(String(valor ?? "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(Math.min(n, 999) * 100) / 100;
}

export function totalComTaxa(total, taxa) {
  return Math.round((Number(total || 0) + normalizarTaxaEntrega(taxa)) * 100) / 100;
}

/** Valida os dados do cliente do delivery; devolve { ok, mensagem, dados }. */
export function validarClienteDelivery({ nome = "", telefone = "", endereco = "" } = {}) {
  const dados = { nome: limpa(nome, 60), telefone: limpa(telefone, 30), endereco: limpa(endereco, 300) };
  if (!dados.nome) return { ok: false, mensagem: "Informe o nome do cliente." };
  if (dados.telefone.replace(/\D/g, "").length < 8) return { ok: false, mensagem: "Informe o telefone do cliente com DDD." };
  if (dados.endereco.length < 5) return { ok: false, mensagem: "Informe o endereço de entrega." };
  return { ok: true, dados };
}

/**
 * Converte os itens do último pedido em itens do carrinho, com o cadastro atual
 * (preço e opções de hoje). Itens de produto removido/inativo ou com opção que
 * não existe mais ficam em `ignorados`.
 */
export function itensParaRepetir(itensPedido = [], produtos = []) {
  const porId = new Map(produtos.map((p) => [String(p.id), p]));
  const itens = [];
  const ignorados = [];
  for (const item of itensPedido || []) {
    const produto = porId.get(String(item?.produto_id));
    const qtd = Math.max(1, Math.min(1000, Math.trunc(Number(item?.qtd) || 1)));
    if (!produto) { ignorados.push(`${item?.nome_produto || "Produto"} (fora do cardápio)`); continue; }
    const obs = limpa(item?.observacoes, 500);
    if (!produtoTemOpcoes(produto)) {
      itens.push({ produto, qtd, payload: obs ? { preco: Number(produto.preco), observacao: obs, selecao: {}, opcoes: [], resumo: "", chave: chaveItemCarrinho(produto.id, {}, obs) } : null });
      continue;
    }
    const selecao = {};
    for (const grupo of Array.isArray(item?.opcoes) ? item.opcoes : []) {
      if (grupo?.grupo_id) selecao[grupo.grupo_id] = (grupo.opcoes || []).map((o) => o?.id).filter(Boolean);
    }
    if (!validarSelecao(produto, selecao).ok) { ignorados.push(`${item?.nome_produto || produto.nome} (opção mudou)`); continue; }
    const normalizada = normalizarSelecao(produto, selecao);
    itens.push({
      produto,
      qtd,
      payload: {
        produto,
        selecao: normalizada,
        preco: calcularPrecoSelecao(produto, selecao),
        opcoes: montarOpcoesSnapshot(produto, selecao),
        resumo: resumirSelecao(produto, selecao),
        observacao: obs,
        chave: chaveItemCarrinho(produto.id, normalizada, obs),
      },
    });
  }
  return { itens, ignorados };
}
