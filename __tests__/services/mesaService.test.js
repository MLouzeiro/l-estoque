import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  calls: [],
}))

vi.mock('../../src/lib/supabaseClient', () => ({
  supabase: {
    rpc: async (nome, params) => {
      state.calls.push({ nome, params })
      if (nome === 'criar_pedido_catalogo_mesa') {
        return {
          data: {
            venda_id: '22222222-2222-4222-8222-222222222222',
            total: 42.5,
            status: 'pendente',
          },
          error: null,
        }
      }
      if (nome === 'obter_mesa_publica') {
        return {
          data: {
            id: '33333333-3333-4333-8333-333333333333',
            nome: 'Mesa 1',
            status: 'livre',
            ativa: true,
          },
          error: null,
        }
      }
      return { data: null, error: null }
    },
  },
}))

import { montarLinkMesa, obterMesaPublica } from '../../src/sistemas/lanchonete/mesaService'
import { criarPedidoCatalogoMesa } from '../../src/services/pedidoService'

const ORG_ID = '11111111-1111-4111-8111-111111111111'
const MESA_TOKEN = '44444444-4444-4444-8444-444444444444'

beforeEach(() => {
  state.calls = []
})

describe('mesaService', () => {
  it('monta o link público da mesa com o token', () => {
    expect(montarLinkMesa('https://l-sistema.vercel.app/', ORG_ID, MESA_TOKEN))
      .toBe(`https://l-sistema.vercel.app/catalogo/${ORG_ID}?mesa=${MESA_TOKEN}`)
  })

  it('consulta a mesa pública pelo token', async () => {
    const mesa = await obterMesaPublica(ORG_ID, MESA_TOKEN)

    expect(mesa).toMatchObject({ nome: 'Mesa 1', ativa: true })
    expect(state.calls[0]).toEqual({
      nome: 'obter_mesa_publica',
      params: { p_organizacao_id: ORG_ID, p_mesa_token: MESA_TOKEN },
    })
  })

  it('envia pedido de mesa usando a RPC unificada', async () => {
    const pedido = await criarPedidoCatalogoMesa({
      organizacaoId: ORG_ID,
      mesaToken: MESA_TOKEN,
      cliente: 'Maria',
      telefone: null,
      observacoes: 'Sem cebola',
      itens: [{ id: '55555555-5555-4555-8555-555555555555', qtd: 2 }],
      idempotencyKey: 'mesa:chave-teste-123',
    })

    expect(pedido).toMatchObject({ venda_id: '22222222-2222-4222-8222-222222222222', total: 42.5 })
    expect(state.calls[0]).toEqual({
      nome: 'criar_pedido_catalogo_mesa',
      params: {
        p_organizacao_id: ORG_ID,
        p_mesa_token: MESA_TOKEN,
        p_cliente: 'Maria',
        p_telefone: null,
        p_observacoes: 'Sem cebola',
        p_itens: [{ produto_id: '55555555-5555-4555-8555-555555555555', qtd: 2 }],
        p_idempotency_key: 'mesa:chave-teste-123',
      },
    })
  })

  it('rejeita token de mesa inválido antes de chamar a RPC', async () => {
    await expect(criarPedidoCatalogoMesa({
      organizacaoId: ORG_ID,
      mesaToken: 'mesa-invalida',
      cliente: 'Maria',
      itens: [{ id: '55555555-5555-4555-8555-555555555555', qtd: 1 }],
      idempotencyKey: 'mesa:chave-teste-123',
    })).rejects.toThrow('Mesa inválida.')

    expect(state.calls).toHaveLength(0)
  })
})
