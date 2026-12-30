// Itens já lançados numa conta aberta (mesa/comanda), separados por pedido, para o caixa mostrar ao lado do novo lançamento.
import { resumirOpcoesSalvas } from "../../../utils/cardapioConfig";
import { numeroPedido } from "../cozinha/pedidoCozinha";

const centavos = (v) => Math.round((Number(v) || 0) * 100);

function horaCurta(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** vendas (obterPedidosConta) → [{ id, numero, hora, itens: [{ nome, opcoes, quantidade, subtotal }], total }] em ordem de lançamento. */
export function agruparPedidosConta(vendas = []) {
  const lista = (Array.isArray(vendas) ? vendas : []).filter((v) => v && v.id);
  lista.sort((a, b) => String(a.created_at || "").localeCompare(String(b.created_at || "")));
  return lista.map((v) => {
    const itens = (v.venda_itens || v.itens || []).map((i) => {
      const quantidade = Number(i?.qtd ?? i?.quantidade ?? 1) || 1;
      const subtotal = i?.subtotal != null ? centavos(i.subtotal) : centavos(i?.preco_unitario) * quantidade;
      return {
        nome: String(i?.nome_produto ?? i?.nome ?? "Item"),
        opcoes: resumirOpcoesSalvas(i?.opcoes) || "",
        quantidade,
        subtotal: subtotal / 100,
      };
    });
    return { id: v.id, numero: numeroPedido(v.id), hora: horaCurta(v.created_at), itens, total: centavos(v.total) / 100 };
  });
}

/** Mesas com o total da conta aberta de cada uma (contas = listarContasAbertas). */
export function mesasComConta(mesas = [], contas = []) {
  const porRef = new Map();
  for (const c of Array.isArray(contas) ? contas : []) {
    if (c?.tipo === "mesa") porRef.set(String(c.ref).trim().toLowerCase(), c);
  }
  return (Array.isArray(mesas) ? mesas : [])
    .filter((m) => m && m.nome && m.ativa !== false)
    .map((m) => {
      const conta = porRef.get(String(m.nome).trim().toLowerCase()) || null;
      return { id: m.id || m.nome, nome: m.nome, status: m.status || "livre", conta, total: conta ? Number(conta.total || 0) : 0 };
    });
}
