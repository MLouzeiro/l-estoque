import { describe, expect, it } from 'vitest'
import {
  saldoContas, resumoPeriodo, resumoDividas, comprometimentoRenda,
  parcelaPrice, simularQuitacao, ordemQuitacao, rentabilidadeHora,
  mesclarFinanceiroOficial,
} from '../../src/sistemas/financeiro/saudeCalculos'

// Convenção: funções recebem valores do banco em REAIS e retornam CENTAVOS.
const conta = (id, saldoInicial = 0) => ({ id, nome: id, saldo_inicial: saldoInicial })
const trans = (conta_id, tipo, valor, extra = {}) => ({ conta_id, tipo, valor, efetivada: true, ...extra })

describe('saldoContas', () => {
  it('soma saldo inicial + receitas − despesas', () => {
    const cs = [conta('a', 100), conta('b', 50)]
    const ts = [
      trans('a', 'receita', 300),
      trans('a', 'despesa', 150),
      trans('b', 'despesa', 200),
    ]
    const r = saldoContas(cs, ts)
    expect(r.find((c) => c.id === 'a').saldo).toBe(25000)
    expect(r.find((c) => c.id === 'b').saldo).toBe(-15000)
  })
  it('ignora transações não efetivadas', () => {
    const cs = [conta('a', 0)]
    const ts = [trans('a', 'receita', 10000, { efetivada: false })]
    expect(saldoContas(cs, ts)[0].saldo).toBe(0)
  })
})

describe('mesclarFinanceiroOficial', () => {
  it('usa contas e lançamentos oficiais, preservando dívidas e metas pessoais', () => {
    const pessoal = {
      contas: [conta('pessoal', 0)],
      transacoes: [],
      dividas: [{ id: 'd1' }],
      metas: [{ id: 'm1' }],
      orcamentos: [{ id: 'o1' }],
    }
    const financeiro = {
      contas: [conta('oficial', 650)],
      transacoes: [trans(null, 'receita', 650)],
      financeiro: { resumo: {} },
      indicadores: { saldoContas: 65000 },
    }

    const r = mesclarFinanceiroOficial(pessoal, financeiro)
    expect(r.contas).toBe(financeiro.contas)
    expect(r.transacoes).toBe(financeiro.transacoes)
    expect(r.indicadores.saldoContas).toBe(65000)
    expect(r.dividas).toBe(pessoal.dividas)
    expect(r.metas).toBe(pessoal.metas)
    expect(r.orcamentos).toBe(pessoal.orcamentos)
  })

  it('mantém os dados pessoais quando o Financeiro ainda não carregou', () => {
    const pessoal = { contas: [], transacoes: [], dividas: [], metas: [], orcamentos: [] }
    expect(mesclarFinanceiroOficial(pessoal, { loading: true })).toBe(pessoal)
  })
})

describe('resumoPeriodo', () => {
  const ts = [
    trans(null, 'receita', 5000, { data: '2026-01-05', classificacao: 'fixa', fonte: 'recorrente', categoria: 'Salário' }),
    trans(null, 'despesa', 1000, { data: '2026-01-10', classificacao: 'fixa', categoria: 'Moradia' }),
    trans(null, 'despesa', 500, { data: '2026-01-20', classificacao: 'variavel', categoria: 'Lazer' }),
    trans(null, 'despesa', 900, { data: '2026-02-01', classificacao: 'variavel', categoria: 'Lazer' }),
  ]
  it('separa fixas/variáveis e resultado no período', () => {
    const r = resumoPeriodo(ts, '2026-01-01', '2026-01-31')
    expect(r.receitas).toBe(500000)
    expect(r.fixas).toBe(100000)
    expect(r.variaveis).toBe(50000)
    expect(r.resultado).toBe(350000)
  })
  it('ordena categorias por valor', () => {
    const r = resumoPeriodo(ts, '2026-01-01', '2026-01-31')
    expect(r.porCategoria[0].cat).toBe('Moradia')
    expect(r.porCategoria[0].cents).toBe(100000)
  })
  it('ignora lançamentos previstos (não efetivados)', () => {
    const comPrevisto = [
      ...ts,
      trans(null, 'despesa', 7000, { data: '2026-01-15', classificacao: 'variavel', categoria: 'Lazer', efetivada: false }),
    ]
    const r = resumoPeriodo(comPrevisto, '2026-01-01', '2026-01-31')
    expect(r.despesas).toBe(150000)
    expect(r.variaveis).toBe(50000)
    expect(r.resultado).toBe(350000)
  })
})

describe('resumoDividas', () => {
  const ds = [
    { instituicao: 'A', situacao: 'ativa', valor_original: 1000, parcelas_total: 10, parcelas_pagas: 2, valor_parcela: 100 },
    { instituicao: 'B', situacao: 'inadimplente', valor_original: 500, saldo_devedor: 400, valor_parcela: 50 },
    { instituicao: 'C', situacao: 'quitada', valor_original: 900, valor_parcela: 90 },
  ]
  it('só considera ativas/inadimplentes', () => {
    const r = resumoDividas(ds)
    expect(r.ativas).toBe(2)
    expect(r.saldoDevedor).toBe(140000)
    expect(r.parcelaMensal).toBe(15000)
  })
})

describe('comprometimentoRenda', () => {
  it('retorna percentual com 2 casas (entradas em centavos)', () => {
    expect(comprometimentoRenda(300000, 60000, 120000)).toBe(60)
    expect(comprometimentoRenda(0, 100, 100)).toBeNull()
  })
})

describe('parcelaPrice / simularQuitacao', () => {
  it('price sem juros = divisão simples (entrada em centavos)', () => {
    expect(parcelaPrice(100000, 0, 4)).toBe(25000)
  })
  it('price com juros > parcela sem juros', () => {
    expect(parcelaPrice(100000, 2, 10)).toBeGreaterThan(10000)
  })
  it('simularQuitacao calcula juros futuros (valores em reais)', () => {
    const s = simularQuitacao({ valor_original: 1000, saldo_devedor: 1000, parcelas_total: 10, parcelas_pagas: 0, juros_mensal: 2 })
    expect(s.custoContinuando).toBeGreaterThan(100000)
    expect(s.economia).toBe(s.custoContinuando - s.saldo)
  })
})

describe('ordemQuitacao', () => {
  it('ordena por juros e marca o que a reserva alcança', () => {
    const ds = [
      { id: 'barato', instituicao: 'Barato', situacao: 'ativa', valor_original: 1000, saldo_devedor: 1000, juros_mensal: 1, parcelas_total: 10, parcelas_pagas: 0 },
      { id: 'caro', instituicao: 'Caro', situacao: 'ativa', valor_original: 800, saldo_devedor: 800, juros_mensal: 4, parcelas_total: 10, parcelas_pagas: 0 },
    ]
    const r = ordemQuitacao(ds, '800')
    expect(r.ordem[0].id).toBe('caro')
    expect(r.ordem[0].podeQuitar).toBe(true)
    expect(r.ordem[1].podeQuitar).toBe(false)
    expect(r.reservaSobra).toBe(0)
  })
})

describe('rentabilidadeHora', () => {
  it('lucro / horas (valores em reais, saída em centavos)', () => {
    expect(rentabilidadeHora(1000, 200, 10)).toBe(8000)
    expect(rentabilidadeHora(1000, 0, 0)).toBe(0)
  })
})
