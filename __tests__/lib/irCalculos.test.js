import { describe, expect, it } from 'vitest'
import {
  tabelaDoAno, aplicarTabela, reducaoMensal, reducaoAnual, agregarCorridas,
  calcularCarneLeaoAgregado, calcularIrAnual, calcularMei, dataVencimentoCarneLeao, diagnosticarIr,
  LIMITE_MEI,
} from '../../src/sistemas/financeiro/irCalculos'

const t2026 = tabelaDoAno(2026)

describe('tabela e reduções do IR', () => {
  it('aplica a tabela mensal de 2026 em centavos', () => {
    expect(aplicarTabela(242880, t2026.mensal).imposto).toBe(0)
    expect(aplicarTabela(300000, t2026.mensal).imposto).toBe(5584)
    expect(aplicarTabela(500000, t2026.mensal).aliquota).toBe(27.5)
  })

  it('calcula a redução mensal da Lei 15.270/2025', () => {
    expect(reducaoMensal(500000, t2026.mensal)).toBe(31289)
    expect(reducaoMensal(600000, t2026.mensal)).toBe(17975)
    expect(reducaoMensal(735000, t2026.mensal)).toBe(0)
    expect(reducaoMensal(900000, t2026.mensal)).toBe(0)
  })

  it('calcula a redução anual e zera no limite', () => {
    expect(reducaoAnual(6000000, t2026.anual)).toBe(269415)
    expect(reducaoAnual(7000000, t2026.anual)).toBe(173948)
    expect(reducaoAnual(8820000, t2026.anual)).toBe(0)
  })
})

describe('agregarCorridas', () => {
  it('separa total e meses em centavos', () => {
    const { total, porMes } = agregarCorridas([
      { data: '2026-01-10', valor_bruto: 100, gorjeta: 10, taxa_plataforma: 20, combustivel: 5, manutencao: 3, outros_custos: 2, km: 10, horas: 1 },
      { data: '2026-02-10', valor_bruto: 50.5, gorjeta: 0, taxa_plataforma: 5 },
    ])
    expect(total.corridas).toBe(2)
    expect(total.bruto).toBe(15050)
    expect(total.gorjeta).toBe(1000)
    expect(total.taxa).toBe(2500)
    expect(total.custos).toBe(1000)
    expect(total.liquido).toBe(13550)
    expect(total.base).toBe(12550)
    expect(porMes.size).toBe(2)
    expect(porMes.get('2026-02').liquido).toBe(4550)
  })
})

describe('calcularCarneLeaoAgregado', () => {
  it('usa o desconto simplificado mensal quando mais vantajoso', () => {
    const r = calcularCarneLeaoAgregado(
      { bruto: 600000, gorjeta: 0, taxa: 0, custos: 0 },
      { tabela: t2026.mensal },
    )
    expect(r.usarSimplificado).toBe(true)
    expect(r.despesas).toBe(60720)
    expect(r.base).toBe(539280)
    expect(r.impostoTabela).toBe(57429)
    expect(r.reducao).toBe(17975)
    expect(r.imposto).toBe(39454)
  })

  it('zera o carnê-leão até R$ 5.000 de rendimento', () => {
    const r = calcularCarneLeaoAgregado(
      { bruto: 500000, gorjeta: 0, taxa: 0, custos: 0 },
      { tabela: t2026.mensal },
    )
    expect(r.usarSimplificado).toBe(true)
    expect(r.base).toBe(439280)
    expect(r.impostoTabela).toBe(31289)
    expect(r.reducao).toBe(31289)
    expect(r.imposto).toBe(0)
  })

  it('prefere as deduções legais quando superam o desconto simplificado', () => {
    const r = calcularCarneLeaoAgregado(
      { bruto: 600000, gorjeta: 0, taxa: 90000, custos: 50000 },
      { tabela: t2026.mensal, dependentes: 1 },
    )
    expect(r.usarSimplificado).toBe(false)
    expect(r.despesas).toBe(140000 + 18959)
    expect(r.base).toBe(441041)
    expect(r.imposto).toBeGreaterThan(0)
  })

  it('pode desligar a redução mensal', () => {
    const r = calcularCarneLeaoAgregado(
      { bruto: 600000, gorjeta: 0, taxa: 0, custos: 0 },
      { tabela: t2026.mensal, aplicarReducao: false },
    )
    expect(r.imposto).toBe(r.impostoTabela)
  })
})

describe('calcularIrAnual', () => {
  it('escolhe o modelo simplificado quando mais vantajoso', () => {
    const r = calcularIrAnual({ rendaClt: 100000, uberBruto: 30000, uberDespesas: 6000 })
    expect(r.rendimentos).toBe(13000000)
    expect(r.usarSimplificado).toBe(true)
    expect(r.base).toBe(11236000)
    expect(r.impostoDevido).toBe(1999434)
    expect(r.saldo).toBe(1999434)
    expect(r.efetivaPct).toBe(15.38)
  })

  it('respeita o regime completo e desconta IRRF e guias', () => {
    const r = calcularIrAnual({
      rendaClt: 100000, uberBruto: 30000, uberDespesas: 6000, regime: 'completo',
      irrfClt: 1000, carneLeaoPago: 500,
    })
    expect(r.usarSimplificado).toBe(false)
    expect(r.base).toBe(12400000)
    expect(r.impostoDevido).toBe(2319534)
    expect(r.jaPago).toBe(150000)
    expect(r.saldo).toBe(2169534)
  })

  it('limita a dedução de instrução e desconta dependentes', () => {
    const r = calcularIrAnual({
      rendaClt: 130000, dependentes: 1, instrucao: 10000, regime: 'completo',
    })
    expect(r.deducoesCompletas).toBe(227508 + 356150)
  })
})

describe('calcularMei', () => {
  it('calcula faturamento, limite e DAS anual', () => {
    const r = calcularMei({ faturamentoBruto: 5000000, dasMensalCents: 8200, mesesDas: 12 })
    expect(r.faturamento).toBe(5000000)
    expect(r.dasAnual).toBe(98400)
    expect(r.limite).toBe(LIMITE_MEI.anual)
    expect(r.dentroDoLimite).toBe(true)
    expect(r.excedente).toBe(0)
    expect(r.irEstimado).toBe(0)
  })

  it('sinaliza excedente dentro e acima da tolerância', () => {
    expect(calcularMei({ faturamentoBruto: 9000000 }).dentroDaTolerancia).toBe(true)
    const acima = calcularMei({ faturamentoBruto: 10000000 })
    expect(acima.dentroDaTolerancia).toBe(false)
    expect(acima.excedente).toBe(1900000)
  })
})

describe('dataVencimentoCarneLeao', () => {
  it('usa o último dia útil do mês seguinte', () => {
    expect(dataVencimentoCarneLeao('2026-03')).toBe('2026-04-30')
    expect(dataVencimentoCarneLeao('2026-01')).toBe('2026-02-27')
    expect(dataVencimentoCarneLeao('2026-05')).toBe('2026-06-30')
    expect(dataVencimentoCarneLeao('2026-12')).toBe('2027-01-29')
  })
})

describe('diagnosticarIr', () => {
  it('alerta quando há receita sem custos e sempre inclui o aviso fiscal', () => {
    const agregado = {
      total: { corridas: 2, bruto: 600000, gorjeta: 0, taxa: 60000, custos: 0, liquido: 540000, km: 100 },
      porMes: new Map(),
    }
    const achados = diagnosticarIr({ agregado, meses: [], anual: null, tabela: t2026 })
    expect(achados.some((a) => a.severidade === 'alerta' && /Custos/i.test(a.titulo))).toBe(true)
    expect(achados.some((a) => /contador/i.test(a.detalhe))).toBe(true)
  })

  it('diagnostica MEI sem carnê-leão e alerta sobre o limite', () => {
    const agregado = {
      total: { corridas: 1, bruto: 9000000, gorjeta: 0, taxa: 0, custos: 0, liquido: 9000000, km: 0 },
      porMes: new Map(),
    }
    const mei = calcularMei({ faturamentoBruto: 9000000, dasMensalCents: 8200 })
    const achados = diagnosticarIr({ agregado, meses: [], anual: null, tabela: t2026, mei })
    expect(achados.some((a) => /limite do MEI/i.test(a.titulo))).toBe(true)
    expect(achados.some((a) => /carnê-leão/i.test(a.detalhe))).toBe(true)
    expect(achados.some((a) => a.titulo === 'Carnê-leão mensal')).toBe(false)
  })
})
