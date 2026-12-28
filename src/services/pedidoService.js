import { normalizarOpcoesAgendamento } from "../utils/agendamento";
import { normalizarPercentualSinal } from "../utils/sinalEncomenda";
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

// Modalidades que o PDV pode lançar (delivery segue pelo catálogo/pedidos).
export const MODALIDADES_PDV = Object.freeze(["pdv", "consumo_local", "retirada", "mesa", "comanda"]);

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
  modalidade = "pdv",
  mesaRef = null,
  comandaRef = null,
} = {}) {
  if (!organizacaoId) throw new Error("Organização não informada.");
  const itens = montarItensPedidoUnificado(carrinho);
  if (!itens.length) throw new Error("Carrinho vazio.");
  const mod = MODALIDADES_PDV.includes(modalidade) ? modalidade : "pdv";
  // Mesa/comanda: lança na conta e paga no fim (fecharConta).
  const lancaNaConta = mod === "mesa" || mod === "comanda";
  const forma = String(formaPagamento ?? "").trim();
  if (!forma && !lancaNaConta) throw new Error("Forma de pagamento obrigatória.");
  const mesa = String(mesaRef ?? "").trim();
  const comanda = String(comandaRef ?? "").trim();
  if (mod === "mesa" && !mesa) throw new Error("Selecione a mesa.");
  if (mod === "comanda" && (!comanda || comanda.length > 20)) {
    throw new Error("Informe o número da comanda (até 20 caracteres).");
  }

  const payload = {
    organizacao_id: organizacaoId,
    origem: "pdv",
    modalidade: mod,
    forma_entrega: "retirada",
    cliente: String(cliente || "Consumidor Final").trim() || "Consumidor Final",
    itens,
    desconto: Math.max(0, normalizarNumero(desconto)),
    taxa_servico: 0,
    forma_pagamento: forma || "pix",
    parcelas: Math.max(1, Math.floor(Number(parcelas) || 1)),
    confirmar_pagamento: !lancaNaConta,
    exigir_disponivel: false,
    idempotency_key: idempotencyKey || gerarChaveIdempotencia("pdv"),
  };

  const unidade = String(unidadeId ?? "").trim();
  if (unidade) payload.unidade_id = unidade;
  if (mod === "mesa") payload.mesa_ref = mesa.slice(0, 80);
  if (mod === "comanda") payload.comanda_ref = comanda;

  if (
    !lancaNaConta
    && valorRecebido !== null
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

// 040: Balcão / Para viagem para pagar na retirada (senha, cozinha, Contas abertas).
export async function criarPedidoPagarNaRetirada(payload) {
  const { data, error } = await supabase.rpc("pdv_pedido_pagar_na_retirada", { p_payload: payload });
  if (error) {
    if (["PGRST202", "42883"].includes(String(error.code || ""))) {
      throw new Error("Pagar na retirada indisponível: o banco precisa da migration 040.");
    }
    throw error;
  }
  return normalizarRespostaPedido(data);
}

// 042: delivery anotado no caixa (taxa de entrega e "pagar na entrega").
export async function criarPedidoDeliveryCaixa(payload) {
  const { data, error } = await supabase.rpc("pdv_pedido_delivery", { p_payload: payload });
  if (error) {
    if (["PGRST202", "42883"].includes(String(error.code || ""))) {
      throw new Error("Delivery pelo caixa indisponível: o banco precisa da migration 042.");
    }
    throw error;
  }
  return normalizarRespostaPedido(data);
}

// 042: último pedido do cliente pelo telefone (nome, endereço e itens). null se não achar.
export async function buscarClientePorTelefone(organizacaoId, telefone) {
  const digitos = String(telefone ?? "").replace(/\D/g, "");
  if (!organizacaoId || digitos.length < 8) return null;
  const { data, error } = await supabase.rpc("pdv_cliente_por_telefone", {
    p_organizacao_id: organizacaoId,
    p_telefone: digitos,
  });
  if (error) {
    if (["PGRST202", "42883"].includes(String(error.code || ""))) return null;
    throw error;
  }
  return data && typeof data === "object" ? data : null;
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
  agendadoPara = null,
  usarAgendamento = false,
}) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const itensPedido = montarItensPedidoUnificado(itens);
  if (!itensPedido.length) throw new Error("Carrinho vazio.");
  const chave = String(idempotencyKey || gerarChaveIdempotencia("catalogo")).slice(0, 200);

  const params = {
    p_organizacao_id: orgId,
    p_cliente: cliente,
    p_telefone: telefone,
    p_endereco: formaEntrega === "entrega" ? endereco : null,
    p_forma_entrega: formaEntrega,
    p_observacoes: observacoes || null,
    p_itens: itensPedido,
    p_idempotency_key: chave,
  };
  // Empresa com encomendas ligadas usa a v3 (migration 035), que valida a data no servidor.
  const { data, error } = usarAgendamento
    ? await supabase.rpc("criar_pedido_catalogo_v3", { ...params, p_agendado_para: agendadoPara || null })
    : await supabase.rpc("criar_pedido_catalogo_v2", params);
  if (error) {
    if (usarAgendamento && error.code === "P0001" && error.message) throw new Error(String(error.message));
    throw error;
  }
  return normalizarRespostaPedido(data);
}

/** Configuração de encomendas do catálogo (migration 035). Sem a migration: desligado. */
export async function opcoesAgendamentoCatalogo(organizacaoId) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const { data, error } = await supabase.rpc("catalogo_opcoes_agendamento", { p_organizacao_id: orgId });
  if (error || !data) return { modo: "desligado", antecedencia_horas: 0, sinal_percentual: 0 };
  // sinal_percentual só existe com a migration 037
  return { ...normalizarOpcoesAgendamento(data), sinal_percentual: normalizarPercentualSinal(data.sinal_percentual) };
}

/** Cliente avisa que pagou o sinal da encomenda (a loja confere e confirma). */
export async function informarSinalCatalogo(vendaId) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("catalogo_informar_sinal", { p_venda_id: id });
  if (error) {
    throw new Error(error.code === "P0001" && error.message
      ? String(error.message)
      : "Não foi possível avisar a loja. Tente novamente.");
  }
  return data || null;
}

/** Equipe confirma o sinal recebido: lança "Sinal de encomenda" no Financeiro. */
export async function confirmarSinalPedido(vendaId, forma = "pix") {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("pedido_confirmar_sinal", { p_venda_id: id, p_forma: forma || "pix" });
  if (error) {
    if (error.code === "P0001" && error.message) throw new Error(String(error.message));
    if (["PGRST202", "42883"].includes(String(error.code || ""))) throw new Error("Aplique a migration 037 para usar o sinal.");
    throw new Error("Não foi possível confirmar o sinal.");
  }
  return data || null;
}

/** Equipe define, altera ou limpa (null) a data de retirada/entrega do pedido. */
export async function definirAgendamentoPedido(vendaId, agendadoParaIso) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("pedido_definir_agendamento", {
    p_venda_id: id,
    p_agendado_para: agendadoParaIso || null,
  });
  if (error) {
    if (recursoAusente(error)) throw new Error("Rode a migration 035 para usar a data de retirada.");
    throw erroAmigavel(error, "Não foi possível salvar a data.");
  }
  return data;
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

// --- Catálogo: pagamento escolhido pelo cliente e acompanhamento (031) -------

export async function formasPagamentoCatalogo(organizacaoId) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const { data, error } = await supabase.rpc("catalogo_formas_pagamento", {
    p_organizacao_id: orgId,
  });
  if (error) return null; // banco sem a 031: catálogo segue só com Pix
  return Array.isArray(data) ? data : [];
}

/** Dados do Pix para o catálogo público (migration 034). null = sem Pix ou banco sem a 034. */
export async function dadosPixCatalogo(organizacaoId) {
  const orgId = validarUuid(organizacaoId, "Catálogo inválido.");
  const { data, error } = await supabase.rpc("catalogo_dados_pix", { p_organizacao_id: orgId });
  if (error) return null;
  return data && data.chave ? data : null;
}

/**
 * Aviso em tempo real do pedido público (broadcast "pedido:<id>", migration 034).
 * Só avisa que mudou; quem chama recarrega pela RPC. Retorna a função de cancelar.
 */
export function assinarPedidoPublico(vendaId, aoMudar) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const canal = supabase
    .channel(`pedido:${id}`, { config: { broadcast: { self: false } } })
    .on("broadcast", { event: "pedido_atualizado" }, () => aoMudar?.())
    .subscribe();
  return () => { supabase.removeChannel(canal); };
}

export async function informarPagamentoCatalogo(
  vendaId,
  { forma, trocoPara = null, clientePagou = false } = {},
) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("catalogo_informar_pagamento", {
    p_venda_id: id,
    p_forma: String(forma || "").toLowerCase(),
    p_troco_para: trocoPara ?? null,
    p_cliente_pagou: !!clientePagou,
  });
  if (error) {
    throw new Error(error.code === "P0001" && error.message
      ? String(error.message)
      : "Não foi possível registrar o pagamento. Tente novamente.");
  }
  return data || null;
}

export async function acompanharPedidoPublico(vendaId) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const { data, error } = await supabase.rpc("acompanhar_pedido_publico", {
    p_venda_id: id,
  });
  if (error) throw new Error("Não foi possível carregar o pedido.");
  return data || null;
}

// --- Food service: contas (mesa/comanda) e cozinha (migration 026) -----------

const CODIGOS_RECURSO_AUSENTE = ["42703", "PGRST202", "PGRST204", "PGRST205", "42883", "42P01"];

function recursoAusente(error) {
  return !!error && CODIGOS_RECURSO_AUSENTE.includes(String(error.code || ""));
}

// Só mensagens das nossas RPCs (raise exception, P0001) chegam ao usuário.
function erroAmigavel(error, padrao) {
  if (error?.code === "P0001" && error?.message) return new Error(String(error.message));
  if (String(error?.code || "") === "42501") {
    return new Error("Você não tem permissão para esta ação. Fale com o administrador.");
  }
  return new Error(padrao);
}

// 'retirada' (040): Balcão / Para viagem para pagar na retirada.
export const TIPOS_CONTA = Object.freeze(["mesa", "comanda", "retirada"]);
export const STATUS_COZINHA = Object.freeze(["aguardando_confirmacao", "em_preparo", "pronto"]);

export async function listarContasAbertas(organizacaoId) {
  if (!organizacaoId) return [];
  const orgId = validarUuid(organizacaoId, "Empresa inválida.");
  const { data, error } = await supabase.rpc("listar_contas_abertas", {
    p_organizacao_id: orgId,
  });
  if (error) {
    if (recursoAusente(error)) return [];
    throw erroAmigavel(error, "Não foi possível carregar as contas abertas.");
  }
  const lista = typeof data === "string" ? JSON.parse(data) : data;
  if (!Array.isArray(lista)) return [];
  return lista.map((conta) => ({
    tipo: TIPOS_CONTA.includes(conta.tipo) ? conta.tipo : "mesa",
    ref: String(conta.ref ?? ""),
    modalidade: conta.modalidade || null,
    senhas: Array.isArray(conta.senhas) ? conta.senhas.filter((s) => s != null) : [],
    pedidos: Number(conta.pedidos) || 0,
    total: Math.round((Number(conta.total) || 0) * 100) / 100,
    aberta_desde: conta.aberta_desde || null,
    venda_ids: Array.isArray(conta.venda_ids) ? conta.venda_ids : [],
  }));
}

export async function fecharConta({
  organizacaoId,
  tipo,
  ref,
  formaPagamento,
  valorRecebido = null,
} = {}) {
  const orgId = validarUuid(organizacaoId, "Empresa inválida.");
  if (!TIPOS_CONTA.includes(tipo)) throw new Error("Tipo de conta inválido.");
  const referencia = String(ref ?? "").trim();
  if (!referencia || referencia.length > 80) throw new Error("Informe a mesa ou a comanda.");
  const forma = String(formaPagamento ?? "").trim();
  if (!forma) throw new Error("Informe a forma de pagamento.");

  let recebido = null;
  if (valorRecebido !== null && valorRecebido !== undefined && valorRecebido !== "") {
    recebido = normalizarNumero(valorRecebido);
    if (recebido < 0) throw new Error("Valor recebido inválido.");
    recebido = Math.round(recebido * 100) / 100;
  }

  const { data, error } = await supabase.rpc("fechar_conta", {
    p_organizacao_id: orgId,
    p_tipo: tipo,
    p_ref: referencia,
    p_forma_pagamento: forma,
    p_valor_recebido: recebido,
  });
  if (error) {
    if (recursoAusente(error)) {
      throw new Error("Fechamento de conta indisponível: atualize o banco de dados (migration 026).");
    }
    throw erroAmigavel(error, "Não foi possível fechar a conta. Tente novamente.");
  }
  const r = typeof data === "string" ? JSON.parse(data) : data || {};
  return {
    vendas_pagas: Number(r.vendas_pagas) || 0,
    total: Number(r.total) || 0,
    troco: Number(r.troco) || 0,
  };
}

/** Pedidos de uma conta aberta com itens e preços (para imprimir a conferência/comprovante). */
export async function obterPedidosConta(organizacaoId, vendaIds = []) {
  const orgId = validarUuid(organizacaoId, "Empresa inválida.");
  const ids = (Array.isArray(vendaIds) ? vendaIds : []).map((id) => validarUuid(id, "Pedido inválido."));
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from("vendas")
    .select("id, total, desconto, taxa_servico, created_at, venda_itens ( nome_produto, qtd, preco_unitario, subtotal, opcoes )")
    .eq("organizacao_id", orgId)
    .in("id", ids)
    .order("created_at", { ascending: true });
  if (error) throw erroAmigavel(error, "Não foi possível carregar os itens da conta.");
  return data || [];
}

const SELECT_COZINHA_BASE = `
  id, organizacao_id, cliente, status, status_operacional, pagamento_status,
  modalidade, origem, forma_entrega, mesa_ref, comanda_ref, observacoes, total, created_at,
  venda_itens ( id, nome_produto, qtd, opcoes, observacoes )
`;
const SELECT_COZINHA = SELECT_COZINHA_BASE.replace("created_at,", "created_at, senha_chamada,");
const SELECT_COZINHA_AGENDA = SELECT_COZINHA.replace("created_at,", "created_at, agendado_para,");

function mapearPedidoCozinha(v) {
  return {
    id: v.id,
    cliente: v.cliente || null,
    status_operacional: v.status_operacional,
    pagamento_status: v.pagamento_status || null,
    modalidade: v.modalidade || "pdv",
    origem: v.origem || null,
    forma_entrega: v.forma_entrega || null,
    mesa_ref: v.mesa_ref || null,
    comanda_ref: v.comanda_ref || null,
    senha_chamada: v.senha_chamada ?? null,
    observacoes: v.observacoes || null,
    total: v.total === null || v.total === undefined ? null : Number(v.total),
    created_at: v.created_at,
    agendado_para: v.agendado_para || null,
    itens: (v.venda_itens || []).map((i) => ({
      id: i.id,
      nome: i.nome_produto || "Item",
      quantidade: Number(i.qtd) || 1,
      opcoes: i.opcoes ?? null,
      observacoes: i.observacoes || null,
    })),
  };
}

export async function listarPedidosCozinha(organizacaoId) {
  if (!organizacaoId) return [];
  const orgId = validarUuid(organizacaoId, "Empresa inválida.");
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const consultar = (select, comAgenda = false) => {
    let q = supabase
      .from("vendas")
      .select(select)
      .eq("organizacao_id", orgId)
      .in("status_operacional", STATUS_COZINHA);
    q = comAgenda ? q.or(`created_at.gte.${desde},agendado_para.not.is.null`) : q.gte("created_at", desde);
    return q.order("created_at", { ascending: true }).limit(200);
  };

  let { data, error } = await consultar(SELECT_COZINHA_AGENDA, true);
  if (error && recursoAusente(error)) {
    ({ data, error } = await consultar(SELECT_COZINHA));
  }
  if (error && recursoAusente(error)) {
    ({ data, error } = await consultar(SELECT_COZINHA_BASE));
  }
  if (error) throw erroAmigavel(error, "Não foi possível carregar os pedidos da cozinha.");
  return (data || [])
    .filter((v) => !["cancelada", "cancelado"].includes(v.status))
    .map(mapearPedidoCozinha);
}

// Busca um pedido no formato da cozinha (usado para imprimir o cupom fora da tela da cozinha).
export async function obterPedidoCozinha(vendaId) {
  const id = validarUuid(vendaId, "Pedido inválido.");
  const consultar = (select) => supabase.from("vendas").select(select).eq("id", id).maybeSingle();
  let { data, error } = await consultar(SELECT_COZINHA_AGENDA);
  if (error && recursoAusente(error)) {
    ({ data, error } = await consultar(SELECT_COZINHA));
  }
  if (error && recursoAusente(error)) {
    ({ data, error } = await consultar(SELECT_COZINHA_BASE));
  }
  if (error) throw erroAmigavel(error, "Não foi possível carregar o pedido para impressão.");
  return data ? mapearPedidoCozinha(data) : null;
}

// onStatus (opcional) recebe "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";
// em erro o chamador deve cair para polling (listarPedidosCozinha).
export function assinarPedidosCozinha(organizacaoId, onChange, onStatus) {
  if (!organizacaoId || typeof onChange !== "function") return () => {};
  if (typeof supabase.channel !== "function") return () => {};
  const orgId = validarUuid(organizacaoId, "Empresa inválida.");
  const canal = supabase
    .channel(`cozinha-vendas-${orgId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "vendas", filter: `organizacao_id=eq.${orgId}` },
      (payload) => onChange(payload),
    )
    .subscribe((status) => {
      if (typeof onStatus === "function") onStatus(status);
    });
  return () => {
    if (typeof supabase.removeChannel === "function") supabase.removeChannel(canal);
  };
}
