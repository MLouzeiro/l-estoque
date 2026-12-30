import { describe, it, expect } from 'vitest'
import { agruparPedidosConta, mesasComConta } from '../../src/sistemas/lanchonete/pdv/contaPedidos'

describe('agruparPedidosConta', () => {
  it('separa os itens por pedido, na ordem em que foram lançados', () => {
    const vendas = [
      { id: 'bbbbbbbb-0000-4000-8000-000000000002', total: 18, created_at: '2026-12-30T22:32:00Z', venda_itens: [{ nome_produto: 'Batata frita', qtd: 1, preco_unitario: 18, subtotal: 18 }] },
      { id: 'aaaaaaaa-0000-4000-8000-000000000001', total: 64, created_at: '2026-12-30T22:05:00Z', venda_itens: [{ nome_produto: 'X-Bacon', qtd: 2, preco_unitario: 26, subtotal: 52 }, { nome_produto: 'Refrigerante', qtd: 2, preco_unitario: 6 }] },
    ]
    const r = agruparPedidosConta(vendas)
    expect(r.map((p) => p.total)).toEqual([64, 18])
    expect(r[0].itens).toEqual([
      { nome: 'X-Bacon', opcoes: '', quantidade: 2, subtotal: 52 },
      { nome: 'Refrigerante', opcoes: '', quantidade: 2, subtotal: 12 },
    ])
    expect(r[0].numero).toBeTruthy()
    expect(r[0].hora).toMatch(/\d{2}:\d{2}/)
  })

  it('aceita lista vazia ou inválida', () => {
    expect(agruparPedidosConta()).toEqual([])
    expect(agruparPedidosConta([null, {}])).toEqual([])
  })
})

describe('mesasComConta', () => {
  it('liga cada mesa à conta aberta pelo nome e ignora mesa desativada', () => {
    const mesas = [{ id: 1, nome: 'Mesa 1', status: 'livre' }, { id: 2, nome: 'Mesa 2', status: 'ocupada' }, { id: 3, nome: 'Mesa 3', ativa: false }]
    const contas = [{ tipo: 'mesa', ref: 'mesa 2', total: 87.5 }, { tipo: 'comanda', ref: 'Mesa 1', total: 10 }]
    const r = mesasComConta(mesas, contas)
    expect(r.map((m) => [m.nome, m.total])).toEqual([['Mesa 1', 0], ['Mesa 2', 87.5]])
  })
})
