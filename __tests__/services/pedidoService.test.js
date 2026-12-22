import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  rpcCalls: [],
  rpcResponses: {},
  queries: [],
  channels: [],
  removedChannels: [],
}))

function createQueryBuilder(table) {
  const query = { table, filters: [], orders: [], limit: null }
  const builder = {
    select: () => builder,
    eq: (key, value) => {
      query.filters.push(['eq', key, value])
      return builder
    },
    order: (key, options) => {
      query.orders.push([key, options])
      return builder
    },
    limit: (value) => {
      query.limit = value
      return builder
    },
    then: (resolve, reject) => {
      state.queries.push(query)
      const response = state.rpcResponses[`table:${table}`] || { data: [], error: null }
      return Promise.resolve(response).then(resolve, reject)
    },
  }
  return builder
}

vi.mock('../../src/lib/supabaseClient', () => ({
  supabase: {
    from: (table) => createQueryBuilder(table),
    rpc: async (name, params) => {
      state.rpcCalls.push({ name, params })
      const response = state.rpcResponses[name]
      if (typeof response === 'function') return response(params)
      return response ?? { data: { venda_id: 'venda-1', id: 'venda-1' }, error: null }
    },
    channel: (name) => {
      const channel = {
        name,
        onChange: null,
        on: (_event, _options, callback) => {
          channel.onChange = callback
          return channel
        },
        subscribe: () => channel,
      }
      state.channels.push(channel)
      return channel
    },
    removeChannel: (channel) => {
      state.removedChannels.push(channel)
    },
  },
}))

import {
  aceitarPedidoOnline,
  assinarPedidos,
  atualizarStatusPedido,
  cancelarPedido,
  carregarPainelPedidos,
  confirmarPagamentoPedido,
  acompanharPedidoPublico,
  consultarStatusPedido,
  formasPagamentoCatalogo,
  informarPagamentoCatalogo,
  criarPedidoCatalogo,
  criarPedidoUnificado,
  gerarChaveIdempotencia,
  listarPedidosLegados,
  listarPedidosPendentesOnline,
  montarItensPedidoUnificado,
  montarPayloadVendaPdv,
} from '../../src/services/pedidoService'

const ORG_ID = '11111111-1111-4111-8111-111111111111'
const VENDA_ID = '22222222-2222-4222-8222-222222222222'

beforeEach(() => {
  state.rpcCalls = []
  state.rpcResponses = {}
  state.queries = []
  state.channels = []
  state.removedChannels = []
})

describe('payloads unificados', () => {
  it('envia itens brutos sem preços calculados no cliente', () => {
    const itens = montarItensPedidoUnificado([
      {
        id: ORG_ID,
        qtd: 2.9,
        preco: 10,
        nome: 'Pizza',
        opcoes: [{ grupo: 'Tamanho', opcoes: [{ id: 'g' }] }],
        observacoes: 'Sem cebola',
      },
      { produto_id: VENDA_ID, qtd: 1, preco: 5, opcoes: null, observacoes: '' },
    ])

    expect(itens).toEqual([
      {
        produto_id: ORG_ID,
        qtd: 2,
        opcoes: [{ grupo: 'Tamanho', opcoes: [{ id: 'g' }] }],
        observacoes: 'Sem cebola',
      },
      { produto_id: VENDA_ID, qtd: 1 },
    ])
    expect(itens[0]).not.toHaveProperty('preco')
    expect(itens[0]).not.toHaveProperty('nome_produto')
  })

  it('rejeita item sem produto e carrinho vazio', () => {
    expect(() => montarItensPedidoUnificado([{ qtd: 1 }])).toThrow('sem produto')
    expect(() => montarPayloadVendaPdv({ organizacaoId: ORG_ID, carrinho: [] })).toThrow('Carrinho vazio')
  })

  it('monta o PDV com desconto separado e pagamento confirmado', () => {
    const payload = montarPayloadVendaPdv({
      organizacaoId: ORG_ID,
      carrinho: [{ id: VENDA_ID, qtd: 2, preco: 45, opcoes: null }],
      desconto: '10,50',
      formaPagamento: 'credito',
      parcelas: '3',
      unidadeId: '33333333-3333-4333-8333-333333333333',
      idempotencyKey: 'pdv:chave-existente',
    })

    expect(payload).toEqual({
      organizacao_id: ORG_ID,
      origem: 'pdv',
      modalidade: 'pdv',
      forma_entrega: 'retirada',
      cliente: 'Consumidor Final',
      itens: [{ produto_id: VENDA_ID, qtd: 2 }],
      desconto: 10.5,
      taxa_servico: 0,
      forma_pagamento: 'credito',
      parcelas: 3,
      confirmar_pagamento: true,
      exigir_disponivel: false,
      idempotency_key: 'pdv:chave-existente',
      unidade_id: '33333333-3333-4333-8333-333333333333',
    })
    expect(payload).not.toHaveProperty('valor_recebido')
  })

  it('inclui valor recebido apenas quando informado', () => {
    const base = {
      organizacaoId: ORG_ID,
      carrinho: [{ id: VENDA_ID, qtd: 1 }],
      formaPagamento: 'dinheiro',
      idempotencyKey: 'pdv:teste-1',
    }
    expect(montarPayloadVendaPdv({ ...base, valorRecebido: '50,00' }).valor_recebido).toBe(50)
    expect(montarPayloadVendaPdv(base)).not.toHaveProperty('valor_recebido')
  })

  it('gera chave de idempotência válida', () => {
    const chave = gerarChaveIdempotencia('Catálogo Online')
    expect(chave).toMatch(/^catalogo-online:/)
    expect(chave.length).toBeGreaterThanOrEqual(8)
    expect(chave.length).toBeLessThanOrEqual(200)
    expect(gerarChaveIdempotencia()).not.toBe(gerarChaveIdempotencia())
  })
})

describe('RPCs de pedidos', () => {
  it('cria pedido unificado e valida a resposta', async () => {
    const payload = { organizacao_id: ORG_ID, itens: [{ produto_id: VENDA_ID, qtd: 1 }] }
    const pedido = await criarPedidoUnificado(payload)

    expect(state.rpcCalls[0]).toEqual({ name: 'criar_pedido_unificado', params: { p_payload: payload } })
    expect(pedido.venda_id).toBe('venda-1')

    state.rpcResponses.criar_pedido_unificado = { data: {}, error: null }
    await expect(criarPedidoUnificado(payload)).rejects.toThrow('Resposta inválida')
  })

  it('cria pedido do catálogo pela v2 com idempotência', async () => {
    await criarPedidoCatalogo({
      organizacaoId: ORG_ID,
      cliente: 'Maria',
      telefone: '85999999999',
      endereco: 'Rua A, 10',
      formaEntrega: 'retirada',
      observacoes: 'Sem cebola',
      itens: [{ id: VENDA_ID, qtd: 2, preco: 10 }],
      idempotencyKey: 'catalogo:chave-1',
    })

    expect(state.rpcCalls[0]).toEqual({
      name: 'criar_pedido_catalogo_v2',
      params: {
        p_organizacao_id: ORG_ID,
        p_cliente: 'Maria',
        p_telefone: '85999999999',
        p_endereco: null,
        p_forma_entrega: 'retirada',
        p_observacoes: 'Sem cebola',
        p_itens: [{ produto_id: VENDA_ID, qtd: 2 }],
        p_idempotency_key: 'catalogo:chave-1',
      },
    })
  })

  it('envia endereço no catálogo somente para entrega', async () => {
    await criarPedidoCatalogo({
      organizacaoId: ORG_ID,
      cliente: 'João',
      telefone: '85988888888',
      endereco: 'Rua B, 20',
      formaEntrega: 'entrega',
      itens: [{ id: VENDA_ID, qtd: 1 }],
    })
    const params = state.rpcCalls[0].params
    expect(params.p_endereco).toBe('Rua B, 20')
    expect(params.p_forma_entrega).toBe('entrega')
    expect(params.p_idempotency_key.length).toBeGreaterThanOrEqual(8)
  })

  it('chama as RPCs de confirmação, status, cancelamento e aceite', async () => {
    await confirmarPagamentoPedido(VENDA_ID, {
      formaPagamento: 'pix',
      valorRecebido: 50,
      detalhes: { canal: 'pdv' },
    })
    await atualizarStatusPedido(VENDA_ID, 'em_preparo', 'Cozinha iniciou')
    await cancelarPedido(VENDA_ID, 'Cliente desistiu')
    await aceitarPedidoOnline(VENDA_ID)
    state.rpcResponses.consultar_status_pedido_catalogo = { data: 'pendente_aprovacao', error: null }
    const status = await consultarStatusPedido(VENDA_ID)

    expect(state.rpcCalls).toEqual([
      {
        name: 'pedido_confirmar_pagamento',
        params: {
          p_venda_id: VENDA_ID,
          p_forma_pagamento: 'pix',
          p_valor_recebido: 50,
          p_detalhes: { canal: 'pdv' },
        },
      },
      {
        name: 'pedido_atualizar_status',
        params: { p_venda_id: VENDA_ID, p_status_operacional: 'em_preparo', p_observacao: 'Cozinha iniciou' },
      },
      { name: 'pedido_cancelar', params: { p_venda_id: VENDA_ID, p_motivo: 'Cliente desistiu' } },
      { name: 'aceitar_pedido_online', params: { p_venda_id: VENDA_ID } },
      { name: 'consultar_status_pedido_catalogo', params: { p_venda_id: VENDA_ID } },
    ])
    expect(status).toBe('pendente_aprovacao')
  })

  it('rejeita uuid inválido antes de chamar RPC', async () => {
    await expect(aceitarPedidoOnline('nao-e-uuid')).rejects.toThrow('Pedido inválido')
    expect(state.rpcCalls).toHaveLength(0)
  })
})

describe('consultas e tempo real', () => {
  it('busca pedidos online pendentes da organização', async () => {
    state.rpcResponses['table:vendas'] = { data: [{ id: VENDA_ID }], error: null }
    const pedidos = await listarPedidosPendentesOnline(ORG_ID)

    expect(pedidos).toHaveLength(1)
    expect(state.queries[0]).toMatchObject({
      table: 'vendas',
      filters: [
        ['eq', 'organizacao_id', ORG_ID],
        ['eq', 'origem', 'online'],
        ['eq', 'status', 'pendente_aprovacao'],
      ],
    })
  })

  it('carrega painel com vendas e pedidos legados', async () => {
    state.rpcResponses['table:vendas'] = { data: [{ id: VENDA_ID }], error: null }
    state.rpcResponses['table:pedidos'] = { data: [{ id: 'legado-1' }], error: null }

    const painel = await carregarPainelPedidos(ORG_ID)
    expect(painel.pedidos).toHaveLength(1)
    expect(painel.legados).toHaveLength(1)
  })

  it('tolera ausência da tabela legada de pedidos', async () => {
    state.rpcResponses['table:pedidos'] = {
      data: null,
      error: { code: '42P01', message: 'relation "public.pedidos" does not exist' },
    }
    await expect(listarPedidosLegados(ORG_ID)).resolves.toEqual([])
  })

  it('assina mudanças de vendas e remove o canal ao cancelar', () => {
    const onChange = vi.fn()
    const cancelar = assinarPedidos(ORG_ID, onChange)

    expect(state.channels).toHaveLength(1)
    expect(state.channels[0].name).toBe(`pedidos-vendas-${ORG_ID}`)
    state.channels[0].onChange({ eventType: 'INSERT' })
    expect(onChange).toHaveBeenCalledTimes(1)

    cancelar()
    expect(state.removedChannels).toEqual([state.channels[0]])
  })
})

describe('pagamento e acompanhamento do catálogo (031)', () => {
  it('lista formas, informa pagamento e acompanha o pedido', async () => {
    state.rpcResponses.catalogo_formas_pagamento = { data: ['pix', 'dinheiro'], error: null }
    state.rpcResponses.catalogo_informar_pagamento = { data: { ok: true, pago: false }, error: null }
    state.rpcResponses.acompanhar_pedido_publico = { data: { id: VENDA_ID, status_operacional: 'em_preparo' }, error: null }

    expect(await formasPagamentoCatalogo(ORG_ID)).toEqual(['pix', 'dinheiro'])
    await informarPagamentoCatalogo(VENDA_ID, { forma: 'Dinheiro', trocoPara: 50 })
    const pedido = await acompanharPedidoPublico(VENDA_ID)

    expect(pedido.status_operacional).toBe('em_preparo')
    expect(state.rpcCalls[1]).toEqual({
      name: 'catalogo_informar_pagamento',
      params: { p_venda_id: VENDA_ID, p_forma: 'dinheiro', p_troco_para: 50, p_cliente_pagou: false },
    })
  })

  it('retorna null quando o banco ainda não tem a 031', async () => {
    state.rpcResponses.catalogo_formas_pagamento = { data: null, error: { code: 'PGRST202' } }
    expect(await formasPagamentoCatalogo(ORG_ID)).toBeNull()
  })

  it('só repassa mensagens das RPCs e valida o id', async () => {
    state.rpcResponses.catalogo_informar_pagamento = { data: null, error: { code: 'P0001', message: 'Pedido expirado. Fale com a loja.' } }
    await expect(informarPagamentoCatalogo(VENDA_ID, { forma: 'pix', clientePagou: true }))
      .rejects.toThrow('Pedido expirado')
    state.rpcResponses.catalogo_informar_pagamento = { data: null, error: { code: '42P01', message: 'relation x' } }
    await expect(informarPagamentoCatalogo(VENDA_ID, { forma: 'pix' }))
      .rejects.toThrow('Não foi possível registrar o pagamento')
    await expect(acompanharPedidoPublico('abc')).rejects.toThrow()
  })
})
