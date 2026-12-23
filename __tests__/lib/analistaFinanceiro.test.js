import { describe, expect, it } from 'vitest'
import {
  analisarEmpresa, calcularIndicadores, responderAnalista, SUGESTOES_ANALISTA,
} from '../../src/sistemas/financeiro/analistaFinanceiro'

const HOJE = new Date(2026, 11, 20, 12) // 20/12/2026

const tit = (id, tipo, valor, extra = {}) => ({
  id, tipo, valor, taxa: 0, descricao: id, status: 'aberto',
  vencimento: '2026-12-15', competencia: '2026-12-01', grupoDre: null, categoriaNome: null, ...extra,
})
const bx = (id, tituloId, valor, data, contaId = 'banco') => ({ id, tituloId, valor, data, contaId, taxa: 0, estornada: false })

function finBase(over = {}) {
  return {
    titulos: [], baixas: [], vendaItens: [], fluxo: [], projecao: [],
    resumo: { saldoContasTotal: 0, aReceberTotal: 0, aReceberAtrasado: 0, aPagarAtrasado: 0, agingReceber: {} },
    ...over,
  }
}

describe('agente analista contábil', () => {
  it('sem lançamentos devolve alerta informativo', () => {
    const a = analisarEmpresa(finBase(), HOJE)
    expect(a.alertas[0].area).toBe('Dados')
  })

  it('calcula DRE, margem, ponto de equilíbrio e liquidez', () => {
    const titulos = [
      tit('venda', 'receita', 1000000, { status: 'quitado' }),
      tit('aluguel', 'despesa', 300000, { grupoDre: 'despesa_fixa', categoriaNome: 'Aluguel', status: 'quitado' }),
      tit('insumos', 'despesa', 400000, { grupoDre: 'cmv', categoriaNome: 'Insumos', status: 'quitado' }),
      tit('das', 'despesa', 60000, { grupoDre: 'imposto', categoriaNome: 'DAS', status: 'quitado' }),
      tit('luz', 'despesa', 50000, { grupoDre: 'despesa_fixa', vencimento: '2026-12-24' }),
    ]
    const baixas = [bx('b1', 'venda', 1000000, '2026-12-10'), bx('b2', 'aluguel', 300000, '2026-12-05'),
      bx('b3', 'insumos', 400000, '2026-12-06'), bx('b4', 'das', 60000, '2026-12-15')]
    const ind = calcularIndicadores(finBase({
      titulos, baixas, resumo: { saldoContasTotal: 240000, aReceberTotal: 0, aReceberAtrasado: 0, aPagarAtrasado: 0, agingReceber: {} },
    }), HOJE)
    expect(ind.receita).toBe(1000000)
    expect(ind.dre.resultado).toBe(1000000 - 400000 - 350000 - 60000)
    expect(ind.margemLiquida).toBeCloseTo(0.19)
    // margem de contribuição = 10.000 - 4.000 - 600 = 5.400 (54%) → PE = 3.500/0,54
    expect(ind.pontoEquilibrio).toBe(Math.round(350000 / 0.54))
    expect(ind.pagar7).toBe(50000)
    expect(ind.liquidezCorrente).toBeCloseTo(240000 / 50000)
  })

  it('gera alertas críticos de caixa, prejuízo e organização contábil', () => {
    const titulos = [
      tit('venda', 'receita', 100000, { status: 'quitado' }),
      tit('aluguel', 'despesa', 300000, { grupoDre: 'despesa_fixa', vencimento: '2026-12-22' }),
      tit('sem-cat', 'despesa', 20000, { status: 'quitado' }),
    ]
    const baixas = [bx('b1', 'venda', 100000, '2026-12-10'), bx('b2', 'sem-cat', 20000, '2026-12-11', null)]
    const a = analisarEmpresa(finBase({
      titulos, baixas,
      resumo: { saldoContasTotal: 80000, aReceberTotal: 0, aReceberAtrasado: 0, aPagarAtrasado: 0, agingReceber: {} },
    }), HOJE)
    const titulosAlertas = a.alertas.map((x) => x.titulo).join(' | ')
    expect(a.alertas[0].nivel).toBe('critico')
    expect(titulosAlertas).toMatch(/próximos 7 dias/)
    expect(titulosAlertas).toMatch(/Prejuízo/)
    expect(titulosAlertas).toMatch(/sem categoria/)
    expect(titulosAlertas).toMatch(/sem conta financeira/)
    expect(titulosAlertas).toMatch(/Nenhum imposto/)
    expect(a.score.score).toBeLessThan(60)
  })

  it('projeção negativa vira alerta crítico', () => {
    const a = analisarEmpresa(finBase({
      titulos: [tit('x', 'receita', 100, { status: 'quitado' })],
      projecao: [{ mes: '2026-12', receita: 0, despesa: 50000 }, { mes: '2027-01', receita: 0, despesa: 100000 }],
      resumo: { saldoContasTotal: 100000, aReceberTotal: 0, aReceberAtrasado: 0, aPagarAtrasado: 0, agingReceber: {} },
    }), HOJE)
    expect(a.indicadores.primeiroNegativo.mes).toBe('2027-01')
    expect(a.alertas.some((x) => x.area === 'Projeção' && x.nivel === 'critico')).toBe(true)
    expect(a.score.score).toBeLessThanOrEqual(59)
    expect(a.score.limitadoPor).toMatch(/crítico/)
  })

  it('responde perguntas por palavra-chave e lista sugestões', () => {
    const a = analisarEmpresa(finBase({ titulos: [tit('v', 'receita', 100000, { status: 'quitado' })] }), HOJE)
    expect(responderAnalista('quanto preciso faturar?', a)).toMatch(/equilíbrio|calcular/)
    expect(responderAnalista('como faço a conciliação?', a)).toMatch(/extrato/)
    expect(responderAnalista('xyz', a)).toMatch(/Posso responder/)
    expect(SUGESTOES_ANALISTA.length).toBeGreaterThan(5)
  })
})

describe('ponto de equilíbrio sem despesa fixa', () => {
  it('não mostra R$ 0,00 enganoso', () => {
    const ind = calcularIndicadores(finBase({ titulos: [tit('v', 'receita', 100000, { status: 'quitado' })] }), HOJE)
    expect(ind.pontoEquilibrio).toBeNull()
  })
})
