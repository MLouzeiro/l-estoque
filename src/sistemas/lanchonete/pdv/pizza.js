// Regras puras do montador de pizza da Frente de caixa (tipo de loja "pizzaria").
// A pizza é um produto com opções de cardápio (cardapio_config): o preço final
// continua sendo calculado por calcularPrecoSelecao e recalculado no servidor.
import {
  calcularPrecoSelecao,
  chaveItemCarrinho,
  gruposAtivosCardapio,
  montarOpcoesSnapshot,
  normalizarSelecao,
  resumirSelecao,
  validarSelecao,
} from "../../../utils/cardapioConfig";

const RE_TAMANHO = /tamanho/i;
const RE_SABOR = /sabor/i;
const RE_BORDA = /borda/i;

/** Separa os grupos da pizza: tamanho, sabores, borda e o resto (adicionais etc.). */
export function gruposPizza(produto) {
  const grupos = gruposAtivosCardapio(produto);
  const tamanho = grupos.find((g) => RE_TAMANHO.test(g.nome)) || null;
  const sabores = grupos.find((g) => RE_SABOR.test(g.nome) && g !== tamanho) || null;
  const borda = grupos.find((g) => RE_BORDA.test(g.nome) && g !== tamanho && g !== sabores) || null;
  const outros = grupos.filter((g) => g !== tamanho && g !== sabores && g !== borda);
  return { tamanho, sabores, borda, outros };
}

/** É pizza para o montador quando tem o grupo de sabores (tamanho é opcional). */
export function ehProdutoPizza(produto) {
  return Boolean(gruposPizza(produto).sabores);
}

/** Quantidades de sabores que o atendente pode escolher (1..max do grupo, até 4). */
export function opcoesQtdSabores(grupoSabores) {
  if (!grupoSabores) return [1];
  const max = Math.max(1, Math.min(4, Number(grupoSabores.max) || 1));
  const min = Math.max(1, Math.min(max, Number(grupoSabores.min) || 1));
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

export function rotuloQtdSabores(n) {
  return n === 1 ? "Inteira" : `${n} sabores`;
}

/** Fração mostrada em cada sabor: "1/2", "1/3", "1/4" (inteira = ""). */
export function fracaoSabor(qtd) {
  return qtd > 1 ? `1/${qtd}` : "";
}

// Cores fixas para as fatias do desenho (até 4 sabores).
export const CORES_FATIAS = ["#f59e0b", "#ef4444", "#10b981", "#8b5cf6"];

/** background conic-gradient com as fatias escolhidas (cinza para fatia vazia). */
export function gradienteFatias(qtd, escolhidos = []) {
  const n = Math.max(1, qtd);
  const passo = 360 / n;
  const partes = [];
  for (let i = 0; i < n; i += 1) {
    const cor = escolhidos[i] ? CORES_FATIAS[i % CORES_FATIAS.length] : "#e2e8f0";
    partes.push(`${cor} ${Math.round(i * passo)}deg ${Math.round((i + 1) * passo)}deg`);
  }
  return `conic-gradient(${partes.join(", ")})`;
}

/**
 * Alterna um sabor respeitando a quantidade escolhida: se já está, sai;
 * se está cheio, troca o último (atendente não precisa desmarcar antes).
 */
export function alternarSabor(escolhidos = [], saborId, qtd = 1) {
  const lista = [...escolhidos];
  const idx = lista.indexOf(saborId);
  if (idx >= 0) {
    lista.splice(idx, 1);
    return lista;
  }
  if (qtd <= 1) return [saborId];
  if (lista.length >= qtd) lista[lista.length - 1] = saborId;
  else lista.push(saborId);
  return lista;
}

/** Monta a seleção do cardápio a partir das escolhas do montador. */
export function montarSelecaoPizza(produto, { tamanhoId = null, sabores = [], bordaId = null, outros = {} } = {}) {
  const g = gruposPizza(produto);
  const selecao = {};
  for (const grupo of gruposAtivosCardapio(produto)) selecao[grupo.id] = [];
  if (g.tamanho && tamanhoId) selecao[g.tamanho.id] = [tamanhoId];
  if (g.sabores) selecao[g.sabores.id] = [...sabores];
  if (g.borda && bordaId) selecao[g.borda.id] = [bordaId];
  for (const grupo of g.outros) {
    if (Array.isArray(outros[grupo.id])) selecao[grupo.id] = [...outros[grupo.id]];
  }
  return selecao;
}

/**
 * Valida e gera o item no mesmo formato do ModalOpcoesProduto (o PDV adiciona
 * com adicionarAoCarrinho(produto, qtd, payload)). Exige a quantidade exata de
 * sabores escolhida no montador.
 */
export function montarItemPizza(produto, escolhas = {}, observacao = "") {
  const g = gruposPizza(produto);
  const qtd = Number(escolhas.qtdSabores) || 1;
  if (g.tamanho && !escolhas.tamanhoId) return { ok: false, mensagem: "Escolha o tamanho." };
  if (g.sabores && (escolhas.sabores || []).length !== qtd) {
    return { ok: false, mensagem: qtd === 1 ? "Escolha o sabor." : `Escolha ${qtd} sabores.` };
  }
  const selecao = montarSelecaoPizza(produto, escolhas);
  const validacao = validarSelecao(produto, selecao);
  if (!validacao.ok) return { ok: false, mensagem: validacao.mensagem };
  const normalizada = normalizarSelecao(produto, selecao);
  const obs = String(observacao || "").trim().slice(0, 500);
  return {
    ok: true,
    payload: {
      produto,
      selecao: normalizada,
      preco: calcularPrecoSelecao(produto, selecao),
      opcoes: montarOpcoesSnapshot(produto, selecao),
      resumo: resumirSelecao(produto, selecao),
      observacao: obs,
      chave: chaveItemCarrinho(produto.id, normalizada, obs),
    },
  };
}
