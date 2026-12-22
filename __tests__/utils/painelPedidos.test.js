import { describe, expect, it } from 'vitest'
import { dentroDoPeriodo, colunaDoStatus, agruparEmColunas, contarPorFiltro } from '../../src/utils/painelPedidos'

// 22/12/2026 15:00 em Fortaleza (UTC-3)
const agora = new Date('2026-12-22T18:00:00Z')

describe('período do painel de pedidos', () => {
  it('hoje considera o fuso de Fortaleza', () => {
    expect(dentroDoPeriodo({ created_at: '2026-12-22T04:00:00Z' }, 'hoje', { agora })).toBe(true) // 01h local
    expect(dentroDoPeriodo({ created_at: '2026-12-22T02:00:00Z' }, 'hoje', { agora })).toBe(false) // 23h do dia 21
  })

  it('pedido em aberto aparece mesmo sendo antigo; "Tudo" mostra tudo', () => {
    const antigo = { created_at: '2026-12-01T12:00:00Z' }
    expect(dentroDoPeriodo(antigo, 'hoje', { agora, emAberto: true })).toBe(true)
    expect(dentroDoPeriodo(antigo, 'todos', { agora })).toBe(true)
    expect(dentroDoPeriodo(antigo, '7d', { agora })).toBe(false)
    expect(dentroDoPeriodo({ created_at: '2026-12-16T12:00:00Z' }, '7d', { agora })).toBe(true)
  })
})

describe('quadro em colunas e contadores', () => {
  it('distribui por status e separa finalizados', () => {
    expect(colunaDoStatus('pendente_pagamento')).toBe('novos')
    expect(colunaDoStatus('em_entrega')).toBe('prontos')
    expect(colunaDoStatus('finalizado')).toBeNull()
    const { colunas, fora } = agruparEmColunas([
      { id: 1, status: 'aguardando_confirmacao' }, { id: 2, status: 'em_preparo' },
      { id: 3, status: 'pronto' }, { id: 4, status: 'cancelado' },
    ])
    expect(colunas.novos.map((p) => p.id)).toEqual([1])
    expect(colunas.preparo.map((p) => p.id)).toEqual([2])
    expect(colunas.prontos.map((p) => p.id)).toEqual([3])
    expect(fora.map((p) => p.id)).toEqual([4])
  })

  it('conta pedidos por filtro', () => {
    const lista = [{ s: 'a' }, { s: 'a' }, { s: 'b' }]
    expect(contarPorFiltro(lista, [{ id: 'todos' }, { id: 'a' }], (p, f) => f === 'todos' || p.s === f)).toEqual({ todos: 3, a: 2 })
  })
})
