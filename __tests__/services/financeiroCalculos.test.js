import { describe, it, expect } from 'vitest'
import {
  mapearTitulo, mapearBaixa, indexarBaixas, calcularResumoTitulos,
  calcularAging, calcularCaixaPeriodo, montarFluxoCaixa, saldoPorContaMes, calcularDre,
  calcularCmvPorMes, calcularProjecao, diasEntre,
} from '../../src/sistemas/financeiro/financeiroCalculos'
import { toCents, fromCents, sumCents, centsToBRL } from '../../src/utils/money'

const HOJE = new Date('2026-01-20T12:00:00')

const titulo = (over = {}) => ({
  id: 't1', tipo: 'receita', valor: '1.000,00', status: 'aberto', origem: 'manual',
  vencimento: '2026-02-01', ...over,
})
const baixa = (over = {}) => ({
  id: 'b1', titulo_id: 't1', valor: '100,00', data: '2026-01-15', conta_id: 'c1', ...over,
})

describe('money', () => {
  it('converte formatos pt-BR e números', () => {
    expect(toCents('1.234,56')).toBe(123456)
    expect(toCents('1.234')).toBe(123400)
    expect(toCents('1,5')).toBe(150)
    expect(toCents(10.5)).toBe(1050)
    expect(toCents('R$ 2,00')).toBe(200)
  })
  it('rejeita entradas ambíguas ou inválidas', () => {
    expect(() => toCents('1.5')).toThrow()
    expect(() => toCents(null)).toThrow()
    expect(() => toCents('')).toThrow()
    expect(() => toCents(NaN)).toThrow()
  })
  it('soma em centavos sem erro de float', () => {
    expect(sumCents([0.1, 0.2, 0.3])).toBe(60)
    expect(fromCents(123456)).toBe(1234.56)
    expect(centsToBRL(1050)).toContain('10,50')
  })
})

describe('mapearTitulo', () => {
  it('converte para centavos e traz categoria/grupo_dre', () => {
    const t = mapearTitulo(titulo({
      taxa: '2,50',
      financeiro_categorias: { nome: 'Mensalidade', grupo_dre: 'receita_bruta' },
    }))
    expect(t.valor).toBe(100000)
    expect(t.taxa).toBe(250)
    expect(t.categoriaNome).toBe('Mensalidade')
    expect(t.grupoDre).toBe('receita_bruta')
    expect(t.vencimento).toBe('2026-02-01')
  })
  it('exige id e trata taxa ausente como zero', () => {
    expect(() => mapearTitulo({ ...titulo(), id: null })).toThrow()
    expect(mapearTitulo(titulo({ taxa: null })).taxa).toBe(0)
  })
})

describe('mapearBaixa / indexarBaixas', () => {
  it('marca estornada e agrupa por título ignorando estornadas', () => {
    expect(mapearBaixa(baixa({ estornada_em: '2026-01-16' })).estornada).toBe(true)
    expect(mapearBaixa(baixa()).estornada).toBe(false)
    const idx = indexarBaixas([
      mapearBaixa(baixa({ id: 'b1', valor: '100,00' })),
      mapearBaixa(baixa({ id: 'b2', valor: '50,00' })),
      mapearBaixa(baixa({ id: 'b3', valor: '999,00', estornada_em: 'x' })),
    ])
    expect(idx.resumo.get('t1').pago).toBe(15000) // R$ 150,00
  })
})

describe('calcularResumoTitulos', () => {
  const montar = () => {
    const contas = [{ id: 'c1', nome: 'Caixa', saldo_inicial: '100,00' }]
    const titulos = [
      mapearTitulo(titulo({ id: 't1', valor: '1.000,00', vencimento: '2026-01-10' })),
      mapearTitulo(titulo({ id: 't2', valor: '500,00', vencimento: '2026-01-25' })),
      mapearTitulo(titulo({ id: 't3', tipo: 'despesa', valor: '300,00', vencimento: '2026-01-18' })),
      mapearTitulo(titulo({ id: 't4', tipo: 'despesa', valor: '999,00', status: 'cancelado' })),
      mapearTitulo(titulo({ id: 't5', valor: '200,00', vencimento: '2026-02-01', competencia: '2026-01-31' })),
    ]
    const baixas = [
      mapearBaixa(baixa({ id: 'b1', titulo_id: 't1', valor: '400,00', data: '2026-01-05' })),
      mapearBaixa(baixa({ id: 'b4', titulo_id: 't4', valor: '50,00', data: '2026-01-19' })),
    ]
    return { contas, titulos, baixas }
  }

  it('caixa vem das baixas (até de título cancelado); saldo por conta inclui saldo inicial', () => {
    const { contas, titulos, baixas } = montar()
    const r = calcularResumoTitulos({ titulos, baixas, contas, hoje: HOJE, mesAtual: HOJE })
    expect(r.saldoTotal).toBe(35000)
    expect(r.saldoContasTotal).toBe(45000)
    expect(r.saldoPorConta[0].saldo).toBe(45000)
    expect(r.realizadoMes).toEqual({ receita: 40000, despesa: 5000, count: 2 })
  })
  it('a receber/pagar e atrasados consideram restante e ignoram cancelados', () => {
    const { titulos, baixas } = montar()
    const r = calcularResumoTitulos({ titulos, baixas, hoje: HOJE, mesAtual: HOJE })
    expect(r.aReceberTotal).toBe(130000)
    expect(r.aReceberMes).toBe(110000)
    expect(r.aReceberAtrasado).toBe(60000)
    expect(r.aPagarTotal).toBe(30000)
    expect(r.aPagarMes).toBe(30000)
    expect(r.aPagarAtrasado).toBe(30000)
    expect(r.atrasadosReceber[0].diasAtraso).toBe(10)
    expect(r.atrasadosPagar[0].diasAtraso).toBe(2)
    expect(r.previstoMes).toEqual({ receita: 20000, despesa: 0 })
  })
  it('exige hoje e mesAtual como Date', () => {
    expect(() => calcularResumoTitulos({ titulos: [], baixas: [] })).toThrow()
  })

  it('transferência entre contas não altera o saldo consolidado', () => {
    const contas = [
      { id: 'a', nome: 'A', saldo_inicial: '1.000,00' },
      { id: 'b', nome: 'B', saldo_inicial: '0,00' },
    ]
    const titulos = [
      mapearTitulo(titulo({ id: 'r1', valor: '300,00' })),
      mapearTitulo(titulo({ id: 'e1', tipo: 'despesa', valor: '100,00' })),
      mapearTitulo(titulo({ id: 'tr-out', tipo: 'despesa', valor: '50,00' })),
      mapearTitulo(titulo({ id: 'tr-in', tipo: 'receita', valor: '50,00' })),
    ]
    const baixas = [
      mapearBaixa(baixa({ id: 'br1', titulo_id: 'r1', valor: '300,00', conta_id: 'a' })),
      mapearBaixa(baixa({ id: 'be1', titulo_id: 'e1', valor: '100,00', conta_id: 'a' })),
      mapearBaixa(baixa({ id: 'bt1', titulo_id: 'tr-out', valor: '50,00', conta_id: 'a' })),
      mapearBaixa(baixa({ id: 'bt2', titulo_id: 'tr-in', valor: '50,00', conta_id: 'b' })),
    ]
    const r = calcularResumoTitulos({ titulos, baixas, contas, hoje: HOJE, mesAtual: HOJE })
    expect(r.saldoTotal).toBe(20000)
    expect(r.saldoContasTotal).toBe(120000)
    expect(r.saldoPorConta.find((c) => c.contaId === 'a').saldo).toBe(115000)
    expect(r.saldoPorConta.find((c) => c.contaId === 'b').saldo).toBe(5000)
  })
})

describe('calcularAging', () => {
  it('classifica restantes por faixa de atraso', () => {
    const ag = calcularAging([
      { restante: 10000, diasAtraso: 5 },
      { restante: 20000, diasAtraso: 45 },
      { restante: 30000, diasAtraso: 75 },
      { restante: 40000, diasAtraso: 120 },
    ])
    expect(ag).toEqual({ '1-30': 10000, '31-60': 20000, '61-90': 30000, '90+': 40000 })
  })
})

describe('calcularCaixaPeriodo', () => {
  const titulos = [
    mapearTitulo(titulo({ id: 't1', tipo: 'receita' })),
    mapearTitulo(titulo({ id: 't2', tipo: 'despesa' })),
  ]
  const baixas = [
    mapearBaixa(baixa({ id: 'b1', titulo_id: 't1', valor: '400,00', data: '2026-01-05' })),
    mapearBaixa(baixa({ id: 'b2', titulo_id: 't2', valor: '150,00', data: '2026-01-10' })),
    mapearBaixa(baixa({ id: 'b3', titulo_id: 't2', valor: '900,00', data: '2026-01-20', estornada_em: '2026-01-21' })),
  ]

  it('considera apenas baixas não estornadas dentro do intervalo inclusivo', () => {
    const r = calcularCaixaPeriodo({ titulos, baixas, de: '2026-01-05', ate: '2026-01-10' })
    expect(r).toEqual({
      de: '2026-01-05', ate: '2026-01-10',
      receita: 40000, despesa: 15000, resultado: 25000, count: 2,
    })
  })

  it('sem limites usa todo o histórico não estornado', () => {
    const r = calcularCaixaPeriodo({ titulos, baixas })
    expect(r.receita).toBe(40000)
    expect(r.despesa).toBe(15000)
    expect(r.count).toBe(2)
  })
})

describe('montarFluxoCaixa', () => {
  const montar = () => {
    const titulos = [
      mapearTitulo(titulo({ id: 't1' })),
      mapearTitulo(titulo({ id: 't2', tipo: 'despesa' })),
    ]
    const baixas = [
      mapearBaixa(baixa({ id: 'b1', titulo_id: 't1', valor: '400,00', data: '2026-01-05' })),
      mapearBaixa(baixa({ id: 'b2', titulo_id: 't2', valor: '80,00', data: '2025-12-20' })),
      mapearBaixa(baixa({ id: 'b3', titulo_id: 't1', valor: '100,00', data: '2025-10-15' })),
    ]
    return { titulos, baixas }
  }

  it('agrega por mês das baixas nos últimos N meses (janela inclui mês corrente)', () => {
    const { titulos, baixas } = montar()
    const linhas = montarFluxoCaixa({ baixas, titulos, hoje: HOJE, meses: 3 })
    expect(linhas.map((l) => l.mes)).toEqual(['2025-11', '2025-12', '2026-01'])
    expect(linhas[0]).toEqual({ mes: '2025-11', entradas: 0, saidas: 0 })
    expect(linhas[1].saidas).toBe(8000)
    expect(linhas[2].entradas).toBe(40000)
  })
  it('lança erro se baixa da janela não tem título correspondente', () => {
    const { titulos, baixas } = montar()
    baixas.push(mapearBaixa(baixa({ id: 'bx', titulo_id: 'nope', data: '2026-01-10' })))
    expect(() => montarFluxoCaixa({ baixas, titulos, hoje: HOJE, meses: 3 })).toThrow()
  })
})

describe('saldoPorContaMes', () => {
  it('acumula saldo por conta a partir do saldo inicial', () => {
    const titulos = [
      mapearTitulo(titulo({ id: 't1' })),
      mapearTitulo(titulo({ id: 't2', tipo: 'despesa' })),
    ]
    const baixas = [
      mapearBaixa(baixa({ id: 'b3', titulo_id: 't1', valor: '100,00', data: '2025-11-10' })),
      mapearBaixa(baixa({ id: 'b2', titulo_id: 't2', valor: '80,00', data: '2025-12-20' })),
      mapearBaixa(baixa({ id: 'b1', titulo_id: 't1', valor: '400,00', data: '2026-01-05' })),
    ]
    const conta = { id: 'c1', nome: 'Caixa', saldo_inicial: '1.000,00' }
    const linhas = saldoPorContaMes({ titulos, baixas, conta, hoje: HOJE, meses: 3 })
    // 1.000,00 + 100,00 (nov) − 80,00 (dez) + 400,00 (jan) = 1.420,00
    expect(linhas.map((l) => l.saldo)).toEqual([110000, 102000, 142000])
  })
  it('exige conta', () => {
    expect(() => saldoPorContaMes({ titulos: [], baixas: [], hoje: HOJE })).toThrow()
  })
})

describe('calcularDre', () => {
  it('estrutura DRE por grupo_dre na competência, com taxa de cartão e CMV', () => {
    const titulos = [
      mapearTitulo(titulo({ id: 't1', valor: '1.000,00', competencia: '2026-01-05' })),
      mapearTitulo(titulo({
        id: 't2', tipo: 'despesa', valor: '300,00', competencia: '2026-01-10',
        financeiro_categorias: { nome: 'Impostos', grupo_dre: 'imposto' },
      })),
      mapearTitulo(titulo({
        id: 't3', tipo: 'despesa', valor: '200,00', competencia: '2026-01-15',
        financeiro_categorias: { nome: 'Aluguel', grupo_dre: 'despesa_fixa' },
      })),
      mapearTitulo(titulo({ id: 't4', tipo: 'despesa', valor: '100,00', competencia: '2026-01-20' })),
      mapearTitulo(titulo({ id: 't5', valor: '500,00', competencia: '2026-02-01' })),
      mapearTitulo(titulo({ id: 't6', tipo: 'despesa', valor: '999,00', status: 'cancelado', competencia: '2026-01-01' })),
    ]
    const baixas = [mapearBaixa(baixa({ id: 'b1', valor: '1.000,00', taxa: '10,00' }))]
    const dre = calcularDre({ titulos, baixas, competencia: '2026-01', cmvCompetencia: '50,00' })
    expect(dre.receitaBruta).toBe(100000)
    expect(dre.impostos).toBe(30000)
    expect(dre.despesasFixas).toBe(20000)
    expect(dre.despesasFinanceiras).toBe(1000)
    expect(dre.cmv).toBe(5000)
    expect(dre.lucroBruto).toBe(95000)
    expect(dre.despesasTotal).toBe(61000)
    expect(dre.resultado).toBe(34000)
    expect(dre.despesasPorCategoria).toEqual(expect.arrayContaining([
      { nome: 'Taxas de cartão', valor: 1000 },
      { nome: 'Não classificado', valor: 10000 },
    ]))
  })
})

describe('calcularCmvPorMes', () => {
  it('soma custo×qtd só de vendas concluídas, por mês', () => {
    const mapa = calcularCmvPorMes([
      { id: 'v1', qtd: 3, custo: 10.5, status: 'concluida', mesVenda: '2026-01' },
      { id: 'v2', qtd: 2, custo: 100, status: 'cancelada', mesVenda: '2026-01' },
    ])
    expect(mapa.get('2026-01')).toBe(31.5)
  })
  it('lança erro quando venda_itens fica sem mês da venda', () => {
    expect(() => calcularCmvPorMes([
      { id: 'v3', qtd: 1, custo: 5, status: 'concluida', mesVenda: null },
    ])).toThrow()
  })
})

describe('calcularProjecao', () => {
  it('projeta restantes a vencer + recorrências ativas nos próximos meses', () => {
    const titulos = [
      mapearTitulo(titulo({ id: 't1', valor: '600,00', vencimento: '2026-01-25' })),
      mapearTitulo(titulo({ id: 't2', tipo: 'despesa', valor: '300,00', vencimento: '2026-02-10' })),
      mapearTitulo(titulo({ id: 't3', valor: '999,00', status: 'quitado', vencimento: '2026-02-01' })),
      mapearTitulo(titulo({ id: 't4', valor: '777,00', vencimento: null })),
      mapearTitulo(titulo({ id: 't5', valor: '100,00', vencimento: '2026-02-01' })),
    ]
    const baixas = [mapearBaixa(baixa({ id: 'b5', titulo_id: 't5', valor: '100,00' }))]
    const recs = [
      { id: 'r1', tipo: 'despesa', valor: '100,00', ativa: true, dia_vencimento: 10 },
      { id: 'r2', tipo: 'despesa', valor: '500,00', ativa: false },
      { id: 'r3', tipo: 'receita', valor: '50,00', ativa: true, ultimoMesGerado: '2026-01' },
    ]
    const linhas = calcularProjecao({ titulos, baixas, recorrencias: recs, hoje: HOJE, meses: 3 })
    expect(linhas.map((l) => l.mes)).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(linhas[0]).toEqual({ mes: '2026-01', receita: 60000, despesa: 10000 })
    expect(linhas[1]).toEqual({ mes: '2026-02', receita: 5000, despesa: 40000 })
    expect(linhas[2]).toEqual({ mes: '2026-03', receita: 5000, despesa: 10000 })
  })
})

describe('diasEntre', () => {
  it('calcula dias de atraso entre datas', () => {
    expect(diasEntre('2026-01-10', '2026-01-20')).toBe(10)
    expect(diasEntre('2026-01-20', '2026-01-20')).toBe(0)
  })
})
