import { describe, expect, it } from 'vitest'
import { dadosClientePedido, podePagarNaRetirada, refContaRetirada, rotuloConta, MODALIDADES_PDV } from '../../src/sistemas/lanchonete/pdv/modalidadesPdv'

describe('pedido de balcão no caixa', () => {
  it('limpa e limita os dados do cliente', () => {
    expect(dadosClientePedido({ nome: '  Ana   Maria ', telefone: ' 98 9999 ', observacao: ' sem  cebola ' }))
      .toEqual({ nome: 'Ana Maria', telefone: '98 9999', observacao: 'sem cebola' })
    expect(dadosClientePedido().nome).toBe('')
    expect(dadosClientePedido({ nome: 'x'.repeat(100) }).nome).toHaveLength(60)
  })

  it('pagar na retirada só para balcão e viagem, e só se comanda estiver liberada', () => {
    expect(podePagarNaRetirada('consumo_local')).toBe(true)
    expect(podePagarNaRetirada('retirada')).toBe(true)
    expect(podePagarNaRetirada('pdv')).toBe(false)
    expect(podePagarNaRetirada('mesa')).toBe(false)
    expect(podePagarNaRetirada('comanda')).toBe(false)
  })

  it('rótulo da conta aberta mostra balcão/viagem com nome e senha', () => {
    expect(rotuloConta({ tipo: 'mesa', ref: '3' })).toBe('Mesa 3')
    expect(rotuloConta({ tipo: 'mesa', ref: 'Mesa 2' })).toBe('Mesa 2')
    expect(rotuloConta({ tipo: 'mesa', ref: 'Varanda 1' })).toBe('Varanda 1')
    expect(rotuloConta({ tipo: 'comanda', ref: '12' })).toBe('Comanda 12')
    expect(rotuloConta({ tipo: 'retirada', ref: 'Ana', modalidade: 'consumo_local', senhas: [4] })).toBe('Balcão · Ana · senha 004')
    expect(rotuloConta({ tipo: 'retirada', ref: 'Bia', modalidade: 'retirada', senhas: [] })).toBe('Para viagem · Bia')
  })

  it('referência da conta usa o nome com até 20 caracteres', () => {
    expect(refContaRetirada('  Ana  ')).toBe('Ana')
    expect(refContaRetirada('Maria Aparecida dos Santos')).toHaveLength(20)
  })

  it('mantém o nome Venda direta e dá uma dica para cada tipo', () => {
    expect(MODALIDADES_PDV.find((m) => m.id === 'pdv').label).toBe('Venda direta')
    expect(MODALIDADES_PDV.every((m) => m.dica)).toBe(true)
  })
})
