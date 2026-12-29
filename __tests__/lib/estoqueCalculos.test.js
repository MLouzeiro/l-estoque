import { describe, it, expect, vi } from 'vitest'

vi.mock('../../src/lib/supabaseClient', () => ({ supabase: {} }))

import {
  previaMovimento, montarPayloadMovimento, situacaoProduto, lotesVencendo, listaDeCompra,
  produtosParados, resumoEstoque, curvaAbcPorSaida, valorPorCategoria, resumoInventario,
  rotuloMovimento, sinalMovimento, gerarCsvEstoque, parsearPlanilhaProdutos, numeroPlanilha, separarExistentes,
} from '../../src/sistemas/estoque-pdv/estoqueCalculos'
import { validarFornecedor } from '../../src/sistemas/estoque-pdv/movimentacaoService'

describe('previaMovimento', () => {
  it('entrada soma e calcula o custo médio', () => {
    const r = previaMovimento({ tipo: 'entrada', saldo: 4, quantidade: '24', custoAtual: 6.49, custoUnitario: '6,29' })
    expect(r).toMatchObject({ ok: true, saldoAnterior: 4, saldoNovo: 28, total: 150.96 })
    expect(r.custoNovo).toBe(6.32)
  })
  it('entrada sem custo mantém o custo atual', () => {
    expect(previaMovimento({ tipo: 'entrada', saldo: 2, quantidade: 3, custoAtual: 5 })).toMatchObject({ ok: true, saldoNovo: 5, custoNovo: 5, total: 0 })
  })
  it('entrada com saldo negativo usa base zero no custo médio', () => {
    expect(previaMovimento({ tipo: 'entrada', saldo: -2, quantidade: 10, custoAtual: 100, custoUnitario: 4 }).custoNovo).toBe(4)
  })
  it('saída e perda não deixam ficar negativo', () => {
    expect(previaMovimento({ tipo: 'saida', saldo: 3, quantidade: 5 })).toMatchObject({ ok: false })
    expect(previaMovimento({ tipo: 'perda', saldo: 3, quantidade: 2, custoAtual: 6.49 })).toMatchObject({ ok: true, saldoNovo: 1, total: 12.98 })
  })
  it('aceita quantidade fracionada (kg)', () => {
    expect(previaMovimento({ tipo: 'saida', saldo: 2.5, quantidade: '0,75' })).toMatchObject({ ok: true, saldoNovo: 1.75 })
  })
  it('ajuste define o saldo e recusa o mesmo valor', () => {
    expect(previaMovimento({ tipo: 'ajuste', saldo: 12, quantidade: 11 })).toMatchObject({ ok: true, saldoNovo: 11, delta: -1 })
    expect(previaMovimento({ tipo: 'ajuste', saldo: 12, quantidade: 12 }).ok).toBe(false)
    expect(previaMovimento({ tipo: 'ajuste', saldo: 12, quantidade: 0 })).toMatchObject({ ok: true, saldoNovo: 0 })
  })
  it('recusa quantidade vazia, zero e tipo inválido', () => {
    expect(previaMovimento({ tipo: 'entrada', saldo: 1, quantidade: '' }).ok).toBe(false)
    expect(previaMovimento({ tipo: 'entrada', saldo: 1, quantidade: 0 }).ok).toBe(false)
    expect(previaMovimento({ tipo: 'roubo', saldo: 1, quantidade: 1 }).ok).toBe(false)
  })
})

describe('montarPayloadMovimento', () => {
  it('só manda custo, fornecedor, lote e validade na entrada', () => {
    const base = { produto_id: 'p1', quantidade: '2,5', custo_unitario: '3', fornecedor_id: 'f1', lote: ' L1 ', validade: '2027-01-10', documento: ' NF 1 ', observacao: '' }
    expect(montarPayloadMovimento('o1', { ...base, tipo: 'entrada', natureza: 'compra' })).toMatchObject({
      organizacao_id: 'o1', tipo: 'entrada', quantidade: 2.5, custo_unitario: 3, fornecedor_id: 'f1', lote: 'L1', validade: '2027-01-10', documento: 'NF 1', observacao: null, natureza: 'compra',
    })
    expect(montarPayloadMovimento('o1', { ...base, tipo: 'saida' })).toMatchObject({ custo_unitario: null, fornecedor_id: null, lote: null, validade: null, natureza: 'saida' })
  })
})

describe('situação, lotes e compra', () => {
  const hoje = '2026-12-29'
  it('situacaoProduto', () => {
    expect(situacaoProduto({ estoque: 0 }).id).toBe('zerado')
    expect(situacaoProduto({ estoque: 4, estoque_minimo: 12 }).id).toBe('comprar')
    expect(situacaoProduto({ estoque: 30, estoque_minimo: 10 }).id).toBe('ok')
    expect(situacaoProduto({ estoque: 3, estoque_minimo: 1 }, { hoje, validadeMaisProxima: '2027-01-08' })).toMatchObject({ id: 'vencendo', label: 'Vence 08/01' })
    expect(situacaoProduto({ estoque: 3 }, { hoje, validadeMaisProxima: '2026-12-01' }).id).toBe('vencido')
  })
  it('lotesVencendo ignora lote sem saldo e ordena', () => {
    const r = lotesVencendo([
      { id: 1, validade: '2027-01-20', quantidade: 5 }, { id: 2, validade: '2027-01-05', quantidade: 1 },
      { id: 3, validade: '2027-01-02', quantidade: 0 }, { id: 4, validade: '2027-06-01', quantidade: 9 },
    ], hoje, 30)
    expect(r.map((l) => l.id)).toEqual([2, 1])
    expect(r[0].dias).toBe(7)
  })
  it('listaDeCompra sugere voltar ao dobro do mínimo', () => {
    const r = listaDeCompra([{ id: 'a', nome: 'A', estoque: 4, estoque_minimo: 12, custo: 2 }, { id: 'b', nome: 'B', estoque: 9, estoque_minimo: 5 }, { id: 'c', nome: 'C', estoque: 0, estoque_minimo: 0 }])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ id: 'a', sugestao: 20, custoPrevisto: 40 })
  })
})

describe('parados, resumo, ABC e categoria', () => {
  const hoje = '2026-12-29'
  const produtos = [
    { id: 'a', nome: 'A', estoque: 10, custo: 2, preco: 5, categoria: 'X', estoque_minimo: 2 },
    { id: 'b', nome: 'B', estoque: 3, custo: 10, preco: 20, categoria: 'Y', estoque_minimo: 5 },
    { id: 'c', nome: 'C', estoque: 0, custo: 1, preco: 2, categoria: 'X' },
  ]
  const resumo = [
    { produto_id: 'a', saidas: 100, ultima_saida: '2026-12-28T10:00:00Z' },
    { produto_id: 'b', saidas: 1, ultima_saida: '2026-09-01T10:00:00Z' },
  ]
  it('produtosParados pega quem tem saldo e não sai há N dias', () => {
    const r = produtosParados(produtos, resumo, { hoje, dias: 60 })
    expect(r.map((p) => p.id)).toEqual(['b'])
    expect(r[0].valorParado).toBe(30)
  })
  it('resumoEstoque', () => {
    expect(resumoEstoque(produtos, { resumo, hoje, lotes: [{ produto_id: 'a', validade: '2027-01-10', quantidade: 1 }] })).toMatchObject({
      totalProdutos: 3, valorCusto: 50, valorVenda: 110, abaixoMinimo: 1, semEstoque: 1, lotesVencendo: 1, parados: 1, valorParado: 30,
    })
  })
  it('curvaAbcPorSaida', () => {
    const r = curvaAbcPorSaida(produtos, resumo)
    expect(r[0]).toMatchObject({ id: 'a', classe: 'A', valorSaida: 500 })
    expect(r[1]).toMatchObject({ id: 'b', classe: 'C' })
  })
  it('valorPorCategoria', () => {
    expect(valorPorCategoria(produtos)).toEqual([{ categoria: 'Y', valor: 30 }, { categoria: 'X', valor: 20 }])
  })
})

describe('inventário e histórico', () => {
  it('resumoInventario', () => {
    expect(resumoInventario([
      { saldo_sistema: 28, contado: '27', custo: 6.32 }, { saldo_sistema: 30, contado: 30, custo: 3 },
      { saldo_sistema: 0, contado: '40', custo: 0.85 }, { saldo_sistema: 2, contado: '', custo: 1 },
    ])).toEqual({ total: 4, contados: 3, naoContados: 1, comDiferenca: 2, faltando: -6.32, sobrando: 34 })
  })
  it('rotuloMovimento e sinal', () => {
    expect(rotuloMovimento({ natureza: 'compra' })).toBe('Entrada · compra')
    expect(rotuloMovimento({ tipo: 'saida', motivo: 'Venda 123' })).toBe('Venda')
    expect(rotuloMovimento({ natureza: 'inventario' })).toBe('Ajuste de inventário')
    expect(sinalMovimento({ tipo: 'saida', quantidade: 2 })).toBe(-2)
    expect(sinalMovimento({ tipo: 'entrada', quantidade: '3' })).toBe(3)
  })
})

describe('planilha', () => {
  it('gerarCsvEstoque usa ; e escapa aspas', () => {
    const csv = gerarCsvEstoque([{ n: 'Pão "francês"', v: 1 }], [{ titulo: 'Nome', valor: 'n' }, { titulo: 'Valor', valor: (l) => l.v * 2 }])
    expect(csv).toBe('\uFEFFNome;Valor\n"Pão ""francês""";2')
  })
  it('numeroPlanilha entende formato brasileiro e americano', () => {
    expect(numeroPlanilha('1.234,56')).toBe(1234.56)
    expect(numeroPlanilha('R$ 9,90')).toBe(9.9)
    expect(numeroPlanilha('12.5')).toBe(12.5)
    expect(numeroPlanilha('')).toBe(0)
    expect(Number.isNaN(numeroPlanilha('abc'))).toBe(true)
  })
  it('parsearPlanilhaProdutos com ; acentos e aspas', () => {
    const r = parsearPlanilhaProdutos('\uFEFFProduto;Código;Preço;Custo;Estoque;Mínimo;Unidade\n"Leite; integral";789;8,90;6,49;24;12;un\n;;1;1;1;1;UN\nCafé;;x;1;1;1;UN\n')
    expect(r.separador).toBe(';')
    expect(r.produtos).toEqual([{ nome: 'Leite; integral', codigo: '789', categoria: 'Geral', marca: null, sigla: 'UN', preco: 8.9, custo: 6.49, estoque: 24, estoque_minimo: 12 }])
    expect(r.erros).toEqual([{ linha: 3, erro: 'sem nome' }, { linha: 4, erro: 'preco inválido' }])
  })
  it('parsearPlanilhaProdutos com vírgula e sem coluna nome', () => {
    expect(parsearPlanilhaProdutos('nome,preco,estoque\nPão,1.5,10').produtos[0]).toMatchObject({ nome: 'Pão', preco: 1.5, estoque: 10, estoque_minimo: 5 })
    expect(() => parsearPlanilhaProdutos('codigo,preco\n1,2')).toThrow(/nome/)
    expect(() => parsearPlanilhaProdutos('nome')).toThrow()
  })
  it('separarExistentes por código ou nome sem acento', () => {
    const r = separarExistentes([{ nome: 'Café', codigo: '1' }, { nome: 'Pão', codigo: '9' }, { nome: 'Novo', codigo: null }], [{ nome: 'cafe', codigo: '5' }, { nome: 'X', codigo: '9' }])
    expect(r.novos.map((p) => p.nome)).toEqual(['Novo'])
    expect(r.repetidos).toHaveLength(2)
  })
})

describe('validarFornecedor', () => {
  it('exige nome e valida e-mail', () => {
    expect(() => validarFornecedor({ nome: 'a' })).toThrow(/nome/)
    expect(() => validarFornecedor({ nome: 'Atacadão', email: 'x@' })).toThrow(/E-mail/)
    expect(validarFornecedor({ nome: ' Atacadão ', email: 'A@B.COM', documento: '12.345.678/0001-90 ' })).toMatchObject({ nome: 'Atacadão', email: 'a@b.com', documento: '12.345.678/0001-90', ativo: true })
  })
})
