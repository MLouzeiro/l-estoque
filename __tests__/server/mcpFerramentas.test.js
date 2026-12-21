import { describe, expect, it } from 'vitest'
import { criarFerramentas, filtrarEstoqueBaixo, inicioDoPeriodo, resumirVendas } from '../../integracao/mcp-l-sistema/ferramentas.mjs'

describe('MCP do L-Sistema: cálculos', () => {
  it('resume vendas ignorando canceladas e agrupando por modalidade', () => {
    const r = resumirVendas([
      { total: 10, modalidade: 'pdv', status: 'concluida' },
      { total: 20.5, modalidade: 'mesa', status: 'concluida' },
      { total: 99, modalidade: 'mesa', status: 'cancelada' },
      { total: 5, modalidade: 'mesa', status_operacional: 'cancelado' },
    ])
    expect(r).toMatchObject({ quantidade: 2, total: 30.5, ticket_medio: 15.25, canceladas: 2 })
    expect(r.por_modalidade.mesa).toEqual({ quantidade: 1, total: 20.5 })
  })

  it('lista estoque baixo do menor para o maior, com mínimo padrão 5', () => {
    const r = filtrarEstoqueBaixo([
      { id: 1, nome: 'A', estoque: 4 },
      { id: 2, nome: 'B', estoque: 9, estoque_minimo: 10 },
      { id: 3, nome: 'C', estoque: 30 },
      { id: 4, nome: 'D', estoque: 0 },
    ])
    expect(r.map((p) => p.nome)).toEqual(['D', 'A', 'B'])
  })

  it('período de 7 dias começa 6 dias antes, à meia-noite', () => {
    const d = new Date(inicioDoPeriodo('7d', new Date(2026, 11, 21, 15, 30)))
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([15, 0, 0])
  })
})

describe('MCP do L-Sistema: permissões', () => {
  const clienteFalso = (cargo) => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: () => {
      const b = { select: () => b, eq: () => b, maybeSingle: async () => ({ data: { id: 'u1', cargo, organizacao_id: null }, error: null }) }
      return b
    },
  })

  it('bloqueia ferramentas de Super Admin para usuário comum', async () => {
    const f = criarFerramentas(clienteFalso('admin'))
    await expect(f.listar_solicitacoes()).rejects.toThrow('Só o Super Admin')
    await expect(f.atualizar_empresa({ organizacao_id: '11111111-1111-4111-8111-111111111111', status: 'suspenso' })).rejects.toThrow('Só o Super Admin')
  })

  it('valida status antes de ir ao banco', async () => {
    const f = criarFerramentas(clienteFalso('super_admin'))
    await expect(f.atualizar_empresa({ organizacao_id: '11111111-1111-4111-8111-111111111111', status: 'pago' })).rejects.toThrow('Status deve ser')
    await expect(f.atualizar_empresa({ organizacao_id: 'x', status: 'ativo' })).rejects.toThrow('Empresa inválido')
  })
})
