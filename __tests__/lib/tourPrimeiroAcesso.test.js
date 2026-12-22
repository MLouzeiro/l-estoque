import { describe, it, expect } from 'vitest'
import { chaveTour, marcarTourVisto, passosTour, tourJaVisto } from '../../src/data/tourPrimeiroAcesso'

describe('tour de primeiro acesso', () => {
  it('mostra só passos dos módulos liberados', () => {
    const ids = passosTour({ podeModulo: (m) => m === 'pdv', isOrgAdmin: false }).map((p) => p.id)
    expect(ids).toContain('pdv')
    expect(ids).not.toContain('pedidos')
    expect(ids).not.toContain('financeiro')
    expect(ids).not.toContain('equipe')
    expect(ids[0]).toBe('boas-vindas')
    expect(ids.at(-1)).toBe('ajuda')
  })

  it('administrador vê Equipe; todos os módulos mostram o caixa do catálogo', () => {
    const ids = passosTour({ isOrgAdmin: true }).map((p) => p.id)
    expect(ids).toEqual(expect.arrayContaining(['equipe', 'pedidos', 'mesas', 'cozinha']))
  })

  it('lembra que o usuário já viu o tour', () => {
    const mem = new Map()
    const arm = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }
    expect(tourJaVisto(arm, 'u1')).toBe(false)
    marcarTourVisto(arm, 'u1')
    expect(tourJaVisto(arm, 'u1')).toBe(true)
    expect(tourJaVisto(arm, 'u2')).toBe(false)
    expect(chaveTour('u1')).toMatch(/^lsistema_tour_v\d+_u1$/)
  })
})
