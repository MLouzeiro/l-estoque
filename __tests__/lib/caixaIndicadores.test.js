import { describe, expect, it, vi } from 'vitest'
import { conferirFechamento, lerValorCaixa, payloadContado, situacaoDiferenca } from '../../src/sistemas/estoque-pdv/caixaCalculos'
import { calcularIndicadores, diaBrasilia, grupoForma, inicioBuscaIndicadores, temposCozinha } from '../../src/sistemas/lanchonete/indicadoresGestor'

describe('caixaCalculos', () => {
  it('lê valores digitados em formato brasileiro', () => {
    expect(lerValorCaixa('1.234,50')).toBe(1234.5)
    expect(lerValorCaixa('12,5')).toBe(12.5)
    expect(lerValorCaixa('12.5')).toBe(12.5)
    expect(lerValorCaixa('')).toBe(0)
    expect(Number.isNaN(lerValorCaixa('abc'))).toBe(true)
  })

  it('confere o fechamento por forma e no total', () => {
    const esperado = { dinheiro: 129.9, pix: 260, cartao: 50, outros: 0 }
    const r = conferirFechamento(esperado, { dinheiro: '129,90', pix: '220', cartao: '50' })
    expect(r.validas).toBe(true)
    expect(r.linhas.find((l) => l.id === 'pix').diferenca).toBe(-40)
    expect(r.diferenca).toBe(-40)
    expect(r.situacao).toBe('falta')
    expect(conferirFechamento(esperado, { dinheiro: '129,90', pix: '260', cartao: '50' }).situacao).toBe('ok')
    expect(conferirFechamento(esperado, { dinheiro: 'x' }).validas).toBe(false)
  })

  it('situação e payload', () => {
    expect(situacaoDiferenca(0.004)).toBe('ok')
    expect(situacaoDiferenca(5)).toBe('sobra')
    expect(situacaoDiferenca(NaN)).toBe('invalido')
    expect(payloadContado({ dinheiro: '10,5', pix: '' })).toEqual({ dinheiro: 10.5, pix: 0, cartao: 0, outros: 0 })
  })
})

describe('indicadoresGestor', () => {
  // 24/12/2026 15:00 em Brasília (18:00 UTC)
  const AGORA = new Date('2026-12-24T18:00:00Z')
  const em = (dias, hora = 12) => new Date(Date.UTC(2026, 11, 24 - dias, hora + 3)).toISOString()
  const venda = (id, dias, total, extra = {}) => ({
    id, total, created_at: em(dias, extra.hora ?? 12), pagamento_confirmado_em: em(dias, extra.hora ?? 12),
    pagamento_status: 'pago', status: 'concluida', modalidade: 'pdv', origem: 'pdv', forma_pagamento: 'dinheiro', venda_itens: [], ...extra,
  })

  it('usa o dia de Brasília', () => {
    expect(diaBrasilia('2026-12-25T02:00:00Z')).toBe('2026-12-24')
    expect(inicioBuscaIndicadores(AGORA)).toBe('2026-12-01T03:00:00.000Z')
    expect(inicioBuscaIndicadores(new Date('2026-12-05T18:00:00Z'))).toBe('2026-11-22T03:00:00.000Z')
    expect(grupoForma('credito')).toBe('cartao')
  })

  it('calcula hoje, semana, mês, canais, mais vendidos, pico e cancelados', () => {
    const vendas = [
      venda('a', 0, 60, { hora: 19, modalidade: 'delivery', origem: 'online', forma_pagamento: 'pix', venda_itens: [{ nome_produto: 'Pizza calabresa', qtd: 1, subtotal: 60 }] }),
      venda('b', 0, 40, { hora: 19, modalidade: 'mesa', origem: 'online', mesa_ref: 'Mesa 2', venda_itens: [{ nome_produto: 'Pizza calabresa', qtd: 1, subtotal: 40 }] }),
      venda('c', 7, 50), // mesmo dia da semana passada
      venda('d', 3, 100, { hora: 20, venda_itens: [{ nome_produto: 'Refrigerante', qtd: 4, subtotal: 40 }] }),
      venda('e', 10, 200), // 7 dias anteriores
      venda('f', 1, 999, { status: 'cancelada', pagamento_status: 'estornado' }),
      venda('g', 0, 30, { pagamento_status: 'pendente', status: 'pendente_pagamento', pagamento_confirmado_em: null, status_operacional: 'em_preparo' }),
    ]
    const r = calcularIndicadores(vendas, [], AGORA)
    expect(r.hoje).toMatchObject({ faturamento: 100, pedidos: 2, ticket: 50, variacao: 100 })
    expect(r.semana).toMatchObject({ faturamento: 200, pedidos: 3, variacao: -20 }) // 200 contra 250
    expect(r.mes.faturamento).toBe(450)
    expect(r.canais.map((c) => c.label)).toEqual(['Balcão / PDV', 'Catálogo online', 'QR da mesa'])
    expect(r.maisVendidos[0]).toMatchObject({ nome: 'Refrigerante', qtd: 4 })
    expect(r.maisVendidos[1]).toMatchObject({ nome: 'Pizza calabresa', qtd: 2, valor: 100 })
    expect(r.pico).toEqual({ hora: 19, pedidos: 2 })
    expect(r.cancelados).toEqual({ pedidos: 1, valor: 999 })
    expect(r.formas.find((f) => f.id === 'pix').valor).toBe(60)
    expect(r.abertos).toBe(1)
    expect(r.cozinha).toBeNull()
  })

  it('tempo de cozinha: do início do preparo (ou da criação) até pronto', () => {
    const vendas = new Map([['x', { created_at: '2026-12-24T18:00:00Z' }]])
    const eventos = [
      { venda_id: 'v1', created_at: '2026-12-24T18:00:00Z', dados: { status_novo: 'em_preparo' } },
      { venda_id: 'v1', created_at: '2026-12-24T18:12:00Z', dados: { status_novo: 'pronto' } },
      { venda_id: 'x', created_at: '2026-12-24T18:30:00Z', dados: { status_novo: 'pronto' } },
      { venda_id: 'v3', created_at: '2026-12-24T18:30:00Z', dados: { status_novo: 'em_preparo' } },
    ]
    expect(temposCozinha(eventos, vendas)).toEqual([12, 30])
    const r = calcularIndicadores([], eventos, new Date('2026-12-24T19:00:00Z'))
    expect(r.cozinha).toEqual({ pedidos: 1, mediaMin: 12, acima20: 0 })
  })
})

vi.mock('../../src/lib/supabaseClient', () => ({ supabase: {} }))

describe('caixaService', () => {
  it('formata valores do banco nas mensagens no padrão brasileiro', async () => {
    const { formatarValoresMensagem } = await import('../../src/sistemas/estoque-pdv/caixaService')
    expect(formatarValoresMensagem('Sangria maior que o dinheiro esperado no caixa (R$ 120.00).'))
      .toBe('Sangria maior que o dinheiro esperado no caixa (R$ 120,00).')
    expect(formatarValoresMensagem('Faltam R$ 1500.5')).toBe('Faltam R$ 1.500,50')
    expect(formatarValoresMensagem('Caixa já aberto.')).toBe('Caixa já aberto.')
  })
})
