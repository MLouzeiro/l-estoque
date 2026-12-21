import { supabase } from "../lib/supabaseClient";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarUuid(valor, mensagem) {
  const texto = String(valor ?? "").trim();
  if (!UUID_RE.test(texto)) throw new Error(mensagem);
  return texto;
}

export function normalizarRespostaPedido(data) {
  const pedido =
    typeof data === "string"
      ? (() => {
          try {
            return JSON.parse(data);
          } catch {
            return null;
          }
        })()
      : data;

  if (!pedido || typeof pedido !== "object" || (!pedido.venda_id && !pedido.id)) {
    throw new Error("Resposta inválida ao registrar o pedido.");
  }
  return pedido;
}

function normalizarNumero(valor) {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
  const texto = String(valor ?? "").trim().replace(/\s/g, "");
  if (!texto) return 0;
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : 0;
}

export function gerarChaveIdempotencia(prefixo = "pedido") {
  const limpo = String(prefixo)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "pedido";

  const aleatorio = globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

  return `${limpo}:${aleatorio}`.slice(0, 200);
}

export function montarItensPedidoUnificado(carrinho = []) {
  return carrinho.map((item) => {
    const produtoId = item?.produto_id ?? item?.id;
    if (produtoId === null || produtoId === undefined || String(produtoId).trim() === "") {
      throw new Error("Item do pedido sem produto.");
    }
    const qtd = Math.max(1, Math.floor(Number(item?.qtd || 1)));
    const pedidoItem = {
      produto_id: String(produtoId),
      qtd,
    };
    if (item?.opcoes !== undefined && item?.opcoes !== null) {
      pedidoItem.opcoes = item.opcoes;
    }
    if (item?.observacoes) {
      pedidoItem.observacoes = String(item.observacoes);
    }
    return pedidoItem;
  });
}

export function montarPayloadVendaPdv({
  organizacaoId,
  carrinho = [],
  desconto = 0,
  formaPagamento,
  parcelas = 1,
  valorRecebido = null,
  unidadeId = null,
  cliente = "Consumidor Final",
  idempotencyKey = null,
} = {}) {
  if (!organizacaoId) throw new Error("Organização não informada.");
  const itens = montarItensPedidoUnificado(carrinho);
  if (!itens.length) throw new Error("Carrinho vazio.");
  const forma = String(formaPagamento ?? "").trim();
  if (!forma) throw new Error("Forma de pagamento obrigatória.");

  const payload = {
    organizacao_id: organizacaoId,
    origem: "pdv",
    modalidade: "pdv",
    forma_entrega: "retirada",
    cliente: String(cliente || "Consumidor Final").trim() || "Consumidor Final",
    itens,
    desconto: Math.max(0, normalizarNumero(desconto)),
    taxa_servico: 0,
    forma_pagamento: forma,
    parcelas: Math.max(1, Math.floor(Number(parcelas) || 1)),
    confirmar_pagamento: true,
    exigir_disponivel: false,
    idempotency_key: idempotencyKey || gerarChaveIdempotencia("pdv"),
  };

  const unidade = String(unidadeId ?? "").trim();
  if (unidade) payload.unidade_id = unidade;

  if (
    valorRecebido !== null
    && valorRecebido !== undefined
    && String(valorRecebido).trim() !== ""
  ) {
    payload.valor_recebido = Math.max(0, normalizarNumero(valorRecebido));
  }

  return payload;
}

export async function listarUnidades(organizacaoId) {
  if (!organizacaoId) return [];
  const { data, error } = await supabase
    .from("unidades")
    .select("id, nome, sigla")
    .eq("organizacao_id", organizacaoId)
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return data || [];
}

const SELECT_PEDIDO = `
  *,
  venda_itens (
    id,
    produto_id,
    nome_produto,
    qtd,
    preco_unitario,
    preco_original,
    desconto,
    subtotal,
    opcoes,
    observacoes,
    estoque_controlado
  )
`;

export async function listarPedidos(organizacaoId, filtros = {}) {
  if (!organizacaoId) return [];
  let query = supabase
    .from("vendas")
    .select(SELECT_PEDIDO)
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false })
    .limit(filtros.limite || 200);

  if (filtros.origem) query = query.eq("origem", filtros.origem);
  if (filtros.modalidade) query = query.eq("modalidade", filtros.modalidade);
  if (filtros.status) query = query.eq("status", filtros.status);
  if (filtros.statusOperacional) {
    query = query.eq("status_operacional", filtros.statusOperacional);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function listarPedidosPendentesOnline(organizacaoId) {
  if (!organizacaoId) return [];
  const { data, error } = await supabase
    .from("vendas")
    .select(SELECT_PEDIDO)
    .eq("organizacao_id", organizacaoId)
    .eq("origem", "online")
    .eq("status", "pendente_aprovacao")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function listarPedidosLegados(organizacaoId) {
  if (!organizacaoId) return [];
  const { data, error } = await supabase
    .from("pedidos")
    .select(`
      *,
      pedido_itens (
        id,
        qtd,
        preco_unitario,
        produtos (nome, img_url)
      )
    `)
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "42P01" || /does not exist/i.test(error.message || "")) {
      return [];
    }
    throw error;
  }
  return data || [];
}

export async function carregarPainelPedidos(organizacaoId, filtros = {}) {
  const [pedidos, legados] = await Promise.all([
    listarPedidos(organizacaoId, filtros),
    listarPedidosLegados(organizacaoId),
  ]);
  return { pedidos, legados };
}

export function assinarPedidos(organizacaoId, onChange) {
  if (!organizacaoId || typeof onChange !== "function") return () => {};
  const canal = supabase
    .channel(`pedidos-vendas-${organizacaoId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "vendas",
        filter: `organizacao_id=eq.${organizacaoId}`,
      },
      (payload) => onChange(payload),
    )
    .subscribe();

  return () => {
    supabase.removeChannel(canal);
  };
}

export async function criarPedidoUnificado(payload) {
  const { data, error } = await supabase.rpc("criar_pedido_unificado", {
    p_payload: payload,
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function confirmarPagamentoPedido(
  vendaId,
  { formaPagamento = null, valorRecebido = null, detalhes = {} } = {},
) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("pedido_confirmar_pagamento", {
    p_venda_id: id,
    p_forma_pagamento: formaPagamento || null,
    p_valor_recebido: valorRecebido ?? null,
    p_detalhes: detalhes && typeof detalhes === "object" ? detalhes : {},
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function atualizarStatusPedido(
  vendaId,
  statusOperacional,
  observacao = null,
) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const status = String(statusOperacional ?? "").trim();
  if (!status) throw new Error("Informe o status operacional.");
  const { data, error } = await supabase.rpc("pedido_atualizar_status", {
    p_venda_id: id,
    p_status_operacional: status,
    p_observacao: observacao || null,
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function cancelarPedido(vendaId, motivo = null) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("pedido_cancelar", {
    p_venda_id: id,
    p_motivo: motivo || null,
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function aceitarPedidoOnline(vendaId) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("aceitar_pedido_online", {
    p_venda_id: id,
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function criarPedidoCatalogo({
  organizacaoId,
  cliente,
  telefone,
  endereco = null,
  formaEntrega = "retirada",
  observacoes = null,
  itens = [],
  idempotencyKey = null,
}) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const itensPedido = montarItensPedidoUnificado(itens);
  if (!itensPedido.length) throw new Error("Carrinho vazio.");
  const chave = String(idempotencyKey || gerarChaveIdempotencia("catalogo")).slice(0, 200);

  const { data, error } = await supabase.rpc("criar_pedido_catalogo_v2", {
    p_organizacao_id: orgId,
    p_cliente: cliente,
    p_telefone: telefone,
    p_endereco: formaEntrega === "entrega" ? endereco : null,
    p_forma_entrega: formaEntrega,
    p_observacoes: observacoes || null,
    p_itens: itensPedido,
    p_idempotency_key: chave,
  });
  if (error) throw error;
  return normalizarRespostaPedido(data);
}

export async function criarPedidoCatalogoMesa({
  organizacaoId,
  mesaToken,
  cliente,
  telefone = null,
  observacoes = null,
  itens = [],
  idempotencyKey = null,
}) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const token = validarUuid(mesaToken, "Mesa inválida.");
  const itensPedido = montarItensPedidoUnificado(itens);
  if (!itensPedido.length) throw new Error("Carrinho vazio.");
  const chave = String(idempotencyKey || gerarChaveIdempotencia("mesa")).slice(0, 200);

  const { data, error } = await supabase.rpc("criar_pedido_catalogo_mesa", {
    p_organizacao_id: orgId,
    p_mesa_token: token,
    p_cliente: cliente,
    p_telefone: telefone || null,
    p_observacoes: observacoes || null,
    p_itens: itensPedido,
    p_idempotency_key: chave,
  });
  if (error) {
    throw new Error(error.code === "P0001" && error.message
      ? String(error.message)
      : "Não foi possível enviar o pedido. Chame um atendente.");
  }
  return normalizarRespostaPedido(data);
}

export async function consultarStatusPedido(vendaId) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("consultar_status_pedido_catalogo", {
    p_venda_id: id,
  });
  if (error) throw error;
  return data || null;
}
