import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ resposta: { data: null, error: null }, rpc: [], canais: [] }))

vi.mock('../../src/lib/supabaseClient', () => {
  const builder = () => {
    const b = {
      select: () => b, insert: () => b, update: () => b, delete: () => b,
      eq: () => b, order: () => b, single: () => b,
      then: (ok, fail) => Promise.resolve(state.resposta).then(ok, fail),
    }
    return b
  }
  return {
    supabase: {
      from: () => builder(),
      rpc: async (nome, params) => { state.rpc.push({ nome, params }); return state.resposta },
      channel: (nome) => {
        const canal = { nome, on: (...args) => { canal.args = args; return canal }, subscribe: () => canal }
        state.canais.push(canal)
        return canal
      },
      removeChannel: (c) => { c.removido = true },
    },
  }
})

import {
  assinarMesas, atualizarMesa, criarMesa, listarMesas, listarMesasSalao,
  montarLinkMesaCurto, obterMesaPublica, removerMesa, traduzirErroMesa,
} from '../../src/sistemas/lanchonete/mesaService'
import { criarPedidoCatalogoMesa } from '../../src/services/pedidoService'

const ORG = '11111111-1111-4111-8111-111111111111'
const MESA = '33333333-3333-4333-8333-333333333333'
const TOKEN = '44444444-4444-4444-8444-444444444444'
const erroDb = (code, message = 'duplicate key value violates unique constraint "mesas_org_nome_unico"') =>
  ({ data: null, error: { code, message, details: 'Key (organizacao_id, nome)=(x) already exists.' } })

beforeEach(() => { state.resposta = { data: null, error: null }; state.rpc = []; state.canais = [] })

describe('mesaService - erros amigáveis', () => {
  it('23505 ao criar vira "Já existe uma mesa com esse nome."', async () => {
    state.resposta = erroDb('23505')
    await expect(criarMesa({ organizacaoId: ORG, nome: 'Mesa 1' })).rejects.toThrow('Já existe uma mesa com esse nome.')
  })

  it('23505 ao renomear também é traduzido', async () => {
    state.resposta = erroDb('23505')
    await expect(atualizarMesa(MESA, { nome: 'Mesa 2' })).rejects.toThrow('Já existe uma mesa com esse nome.')
  })

  it('23503 ao excluir orienta a desativar o QR', async () => {
    state.resposta = erroDb('23503', 'update or delete on table "mesas" violates foreign key constraint')
    await expect(removerMesa(MESA)).rejects.toThrow('Esta mesa tem pedidos vinculados. Desative o QR em vez de excluir.')
  })

  it('erro desconhecido não repassa a mensagem crua do banco', async () => {
    state.resposta = erroDb('XX000', 'relation "public.mesas" internal detail')
    const err = await listarMesas(ORG).catch((e) => e)
    expect(err.message).not.toMatch(/relation|public\.mesas/)
    expect(err.message).toBe('Não foi possível concluir a operação com a mesa. Tente novamente.')
  })

  it('42501 vira mensagem de permissão', () => {
    expect(traduzirErroMesa({ code: '42501', message: 'new row violates row-level security policy' }).message)
      .toBe('Você não tem permissão para esta ação. Fale com o administrador.')
  })

  it('P0001 (mensagem da RPC/trigger) é repassada', async () => {
    state.resposta = { data: null, error: { code: 'P0001', message: 'Este QR Code não está mais ativo. Chame um atendente para pedir.' } }
    await expect(obterMesaPublica(ORG, TOKEN)).rejects.toThrow('Este QR Code não está mais ativo. Chame um atendente para pedir.')
  })

  it('nome com mais de 80 caracteres é recusado ao renomear', async () => {
    await expect(atualizarMesa(MESA, { nome: 'x'.repeat(81) })).rejects.toThrow('Nome da mesa muito longo.')
  })
})

describe('mesaService - salão e realtime', () => {
  it('listarMesasSalao usa uma única RPC e normaliza contagem', async () => {
    state.resposta = { data: [{ id: MESA, nome: 'Mesa 1', status: 'ocupada', ativa: true, pedidos_abertos: '2', ocupada_desde: '2026-12-21T12:00:00.000Z' }], error: null }
    const mesas = await listarMesasSalao(ORG)
    expect(state.rpc).toEqual([{ nome: 'listar_mesas_salao', params: { p_organizacao_id: ORG } }])
    expect(mesas[0]).toMatchObject({ pedidos_abertos: 2, ocupada_desde: '2026-12-21T12:00:00.000Z', status: 'ocupada' })
  })

  it('assinarMesas filtra pela organização e cancela', () => {
    const cb = vi.fn()
    const cancelar = assinarMesas(ORG, cb)
    const canal = state.canais[0]
    expect(canal.args[1]).toMatchObject({ table: 'mesas', filter: `organizacao_id=eq.${ORG}` })
    canal.args[2]({ new: { id: MESA } })
    expect(cb).toHaveBeenCalledTimes(1)
    cancelar()
    expect(canal.removido).toBe(true)
  })

  it('montarLinkMesaCurto usa slug e recusa slug inválido', () => {
    expect(montarLinkMesaCurto('https://app.exemplo/', 'pizzaria-sao-joao', TOKEN))
      .toBe(`https://app.exemplo/c/pizzaria-sao-joao?mesa=${TOKEN}`)
    expect(() => montarLinkMesaCurto('https://app.exemplo', '../x', TOKEN)).toThrow('Link da loja inválido.')
  })
})

describe('pedidoService - pedido pela mesa', () => {
  const base = { organizacaoId: ORG, mesaToken: TOKEN, cliente: 'Ana', itens: [{ id: '55555555-5555-4555-8555-555555555555', qtd: 1 }], idempotencyKey: 'mesa:chave-teste-123' }

  it('repassa a mensagem amigável da RPC (rate limit)', async () => {
    state.resposta = { data: null, error: { code: 'P0001', message: 'Muitos pedidos nesta mesa em pouco tempo. Chame um atendente.' } }
    await expect(criarPedidoCatalogoMesa(base)).rejects.toThrow('Muitos pedidos nesta mesa')
  })

  it('não repassa erro técnico do banco', async () => {
    state.resposta = { data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid' } }
    await expect(criarPedidoCatalogoMesa(base)).rejects.toThrow('Não foi possível enviar o pedido. Chame um atendente.')
  })
})
