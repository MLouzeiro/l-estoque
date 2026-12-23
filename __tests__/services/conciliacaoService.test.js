import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ resposta: { data: null, error: null }, rpc: [] }))

vi.mock('../../src/lib/supabaseClient', () => {
  const builder = () => {
    const b = {
      select: () => b, eq: () => b, neq: () => b, order: () => b, limit: () => b,
      then: (ok, fail) => Promise.resolve(state.resposta).then(ok, fail),
    }
    return b
  }
  return {
    supabase: {
      from: () => builder(),
      rpc: async (nome, params) => { state.rpc.push({ nome, params }); return state.resposta },
    },
  }
})

import { listarConciliacoes, salvarConciliacao, desfazerConciliacao } from '../../src/sistemas/financeiro/financeiroService'

beforeEach(() => { state.resposta = { data: null, error: null }; state.rpc = [] })

describe('conciliação bancária (service)', () => {
  it('sem a migration 036 devolve disponivel=false', async () => {
    state.resposta = { data: null, error: { code: '42P01', message: 'relation "conciliacoes_bancarias" does not exist' } }
    expect(await listarConciliacoes('org', 'conta')).toEqual({ disponivel: false, itens: [] })
  })

  it('salva convertendo centavos para reais e sem baixas duplicadas', async () => {
    state.resposta = { data: { id: 'c1', status: 'conciliada', baixas: 2 }, error: null }
    const r = await salvarConciliacao({
      organizacaoId: 'org', contaId: 'conta', de: '2026-12-01', ate: '2026-12-31',
      saldoExtrato: 123456, saldoSistema: 123456, arquivo: 'x.ofx', resumo: { soNoExtrato: 0 }, baixaIds: ['b1', 'b2', 'b1'],
    })
    expect(r.status).toBe('conciliada')
    const p = state.rpc[0]
    expect(p.nome).toBe('financeiro_salvar_conciliacao')
    expect(p.params.p_saldo_extrato).toBe(1234.56)
    expect(p.params.p_baixas).toEqual(['b1', 'b2'])
  })

  it('valida entrada e repassa mensagem do servidor', async () => {
    await expect(salvarConciliacao({ organizacaoId: 'org', contaId: 'c', de: '2026-12-10', ate: '2026-12-01' })).rejects.toThrow(/depois da inicial/)
    await expect(salvarConciliacao({ organizacaoId: 'org', de: '2026-12-01', ate: '2026-12-02' })).rejects.toThrow(/conta/)
    state.resposta = { data: null, error: { code: '42501', message: 'Sem permissão para o financeiro desta empresa.' } }
    await expect(desfazerConciliacao('c1')).rejects.toThrow(/Sem permissão/)
  })
})
