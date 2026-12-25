import { describe, expect, it } from 'vitest'
import { dadosClientePedido, podePagarNaRetirada, refContaRetirada, MODALIDADES_PDV } from '../../src/sistemas/lanchonete/pdv/modalidadesPdv'

describe('pedido de balcão no caixa', () => {
  it('limpa e limita os dados do cliente', () => {
    expect(dadosClientePedido({ nome: '  Ana   Maria ', telefone: ' 98 9999 ', observacao: ' sem  cebola ' }))
      .toEqual({ nome: 'Ana Maria', telefone: '98 9999', observacao: 'sem cebola' })
    expect(dadosClientePedido().nome).toBe('')
    expect(dadosClientePedido({ nome: 'x'.repeat(100) }).nome).toHaveLength(60)
  })

  it('pagar na retirada só para balcão e viagem, e só se comanda estiver liberada', () => {
    expect(podePagarNaRetirada('consumo_local', null)).toBe(true)
    expect(podePagarNaRetirada('retirada', ['pdv', 'retirada', 'comanda'])).toBe(true)
    expect(podePagarNaRetirada('retirada', ['pdv', 'retirada'])).toBe(false)
    expect(podePagarNaRetirada('pdv', null)).toBe(false)
    expect(podePagarNaRetirada('mesa', null)).toBe(false)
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
