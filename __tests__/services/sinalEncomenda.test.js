import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ respostas: [], chamadas: [], rpc: [], canais: [] }))
const proxima = () => (state.respostas.length > 1 ? state.respostas.shift() : state.respostas[0]) || { data: null, error: null }

vi.mock('../../src/lib/supabaseClient', () => {
  const builder = (tabela) => {
    const reg = { tabela, ops: [] }
    state.chamadas.push(reg)
    const b = {}
    for (const op of ['select', 'insert', 'update', 'eq', 'in', 'gte', 'or', 'order', 'limit']) {
      b[op] = (...args) => { reg.ops.push([op, ...args]); return b }
    }
    b.maybeSingle = () => Promise.resolve(proxima())
    b.then = (ok, fail) => Promise.resolve(proxima()).then(ok, fail)
    return b
  }
  return {
    supabase: {
      from: (t) => builder(t),
      rpc: async (nome, params) => { state.rpc.push({ nome, params }); return proxima() },
      channel: (nome) => {
        const canal = { nome, on: (...a) => { canal.args = a; return canal }, subscribe: (cb) => { canal.cb = cb; return canal } }
        state.canais.push(canal)
        return canal
      },
      removeChannel: (c) => { c.removido = true },
    },
  }
})

import { obterFoodConfig, salvarFoodConfig } from '../../src/services/empresaService'

import { obterConfigSinal, salvarConfigSinal } from '../../src/services/empresaService'
import { confirmarSinalPedido, informarSinalCatalogo, opcoesAgendamentoCatalogo } from '../../src/services/pedidoService'
import {
  calcularSinal, normalizarPercentualSinal, rotuloPercentualSinal, sinalAguardandoConfirmacao, situacaoSinal, valorAReceber,
} from '../../src/utils/sinalEncomenda'

const ORG = '11111111-1111-4111-8111-111111111111'
const VENDA = '33333333-3333-4333-8333-333333333333'
const ok = (data) => ({ data, error: null })
const falha = (code, message = 'erro interno do postgres') => ({ data: null, error: { code, message } })

beforeEach(() => { state.respostas = []; state.chamadas = []; state.rpc = []; state.canais = [] })

describe('regras do sinal', () => {
  it('calcula sinal e restante em centavos, como o servidor', () => {
    expect(calcularSinal(199.9, 50)).toEqual({ sinal: 99.95, restante: 99.95 })
    expect(calcularSinal(100.01, 50)).toEqual({ sinal: 50.01, restante: 50 })
    expect(calcularSinal(90, 30)).toEqual({ sinal: 27, restante: 63 })
    expect(calcularSinal(80, 0)).toEqual({ sinal: 0, restante: 80 })
    expect(calcularSinal(80, 100)).toEqual({ sinal: 80, restante: 0 })
  })

  it('normaliza percentual e rótulos', () => {
    expect(normalizarPercentualSinal('50')).toBe(50)
    expect(normalizarPercentualSinal(-3)).toBe(0)
    expect(normalizarPercentualSinal(250)).toBe(100)
    expect(rotuloPercentualSinal(0)).toBe('Sem sinal')
    expect(rotuloPercentualSinal(50)).toBe('Sinal de 50%')
  })

  it('situação do sinal: pendente, informado e pago', () => {
    expect(situacaoSinal({ total: 100 })).toBeNull()
    const base = { total: 150, sinal_valor: 75 }
    expect(situacaoSinal(base)).toMatchObject({ status: 'pendente', valor: 75, restante: 75, pago: false })
    const informado = { ...base, sinal_informado_em: '2026-12-23T10:00:00Z' }
    expect(sinalAguardandoConfirmacao(informado)).toBe(true)
    const pago = { ...informado, sinal_pago_em: '2026-12-23T11:00:00Z' }
    expect(situacaoSinal(pago).status).toBe('pago')
    expect(sinalAguardandoConfirmacao(pago)).toBe(false)
  })

  it('valor a receber desconta só o sinal confirmado', () => {
    expect(valorAReceber({ total: 150, sinal_valor: 75 })).toBe(150)
    expect(valorAReceber({ total: 150, sinal_valor: 75, sinal_pago_em: '2026-12-23T11:00:00Z' })).toBe(75)
    expect(valorAReceber({ total: 42.5 })).toBe(42.5)
  })
})

describe('serviços do sinal', () => {
  it('opcoesAgendamentoCatalogo devolve o percentual do sinal', async () => {
    state.respostas = [ok({ modo: 'obrigatorio', antecedencia_horas: 24, sinal_percentual: 50 })]
    expect(await opcoesAgendamentoCatalogo(ORG)).toEqual({ modo: 'obrigatorio', antecedencia_horas: 24, sinal_percentual: 50 })
  })

  it('informarSinalCatalogo chama a RPC pública e repassa a mensagem do servidor', async () => {
    state.respostas = [ok({ ok: true, pago: false })]
    await informarSinalCatalogo(VENDA)
    expect(state.rpc[0]).toEqual({ nome: 'catalogo_informar_sinal', params: { p_venda_id: VENDA } })
    state.respostas = [falha('P0001', 'Este pedido não tem sinal.')]
    await expect(informarSinalCatalogo(VENDA)).rejects.toThrow('Este pedido não tem sinal.')
    state.respostas = [falha('XX000')]
    await expect(informarSinalCatalogo(VENDA)).rejects.toThrow('Não foi possível avisar a loja')
  })

  it('confirmarSinalPedido envia a forma e avisa quando falta a migration', async () => {
    state.respostas = [ok({ id: VENDA, sinal_valor: 50, restante: 50 })]
    expect(await confirmarSinalPedido(VENDA)).toMatchObject({ restante: 50 })
    expect(state.rpc[0]).toEqual({ nome: 'pedido_confirmar_sinal', params: { p_venda_id: VENDA, p_forma: 'pix' } })
    state.respostas = [falha('PGRST202')]
    await expect(confirmarSinalPedido(VENDA)).rejects.toThrow('migration 037')
    await expect(confirmarSinalPedido('x')).rejects.toThrow()
  })

  it('config do sinal: lê, salva normalizado e fica indisponível sem a migration', async () => {
    state.respostas = [ok({ catalogo_sinal_percentual: 50 })]
    expect(await obterConfigSinal(ORG)).toEqual({ percentual: 50, disponivel: true })
    state.respostas = [falha('42703')]
    expect(await obterConfigSinal(ORG)).toEqual({ percentual: 0, disponivel: false })
    state.respostas = [ok([{ id: ORG }])]
    expect(await salvarConfigSinal(ORG, 130)).toBe(100)
    const upd = state.chamadas.at(-1).ops.find((o) => o[0] === 'update')
    expect(upd[1]).toEqual({ catalogo_sinal_percentual: 100 })
    state.respostas = [ok([])]
    await expect(salvarConfigSinal(ORG, 50)).rejects.toThrow('administrador')
  })
})
