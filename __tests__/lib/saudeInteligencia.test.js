import { describe, expect, it } from 'vitest'
import {
  addMeses, rotuloMes, realizadoMes, serieRealizada, saldoAtual, contasFuturas,
  projetarFluxo, orcamentoVsRealizado, variacaoDespesas, resumoInvestimentos,
  resumoCartoes, proveniencia, distribuirRendaExtra, simularObjetivo,
  estrategiaObjetivo, gerarRecomendacoes, construirAnalise,
} from '../../src/sistemas/financeiro/saudeInteligencia'
import { resumoDividas } from '../../src/sistemas/financeiro/saudeCalculos'
import { construirContexto } from '../../src/sistemas/financeiro/saudeConsultor'

// Entradas do banco em REAIS; saídas do motor em CENTAVOS.
const t = (tipo, valor, data, extra = {}) => ({ tipo, valor, data, efetivada: true, ...extra })
const conta = (id, tipo, saldoInicial, extra = {}) => ({ id, nome: id, tipo, saldo_inicial: saldoInicial, ...extra })
const divida = (extra = {}) => ({
  id: 'd1', instituicao: 'Banco', situacao: 'ativa', saldo_devedor: 1000,
  valor_original: 1000, valor_parcela: 100, parcelas_total: 10, parcelas_pagas: 0,
  juros_mensal: 3, ...extra,
})

function ctxBase({ metas = [], dividas = [divida()], fixas = 300000, saldoTotal = 200000 } = {}) {
  const dv = resumoDividas(dividas)
  return {
    renda: 1000000,
    resumo: { fixas, variaveis: 150000, receitas: 1000000, despesas: 450000, resultado: 550000 },
    dividas: dv,
    saldoTotal,
    metas,
    orcamentos: [],
    livreMensal: 1000000 - fixas - dv.parcelaMensal,
    reservaNecessaria: fixas * 6,
  }
}

describe('datas', () => {
  it('addMeses cruza ano e formata rótulo', () => {
    expect(addMeses('2026-01', -1)).toBe('2025-12')
    expect(addMeses('2026-12', 2)).toBe('2027-02')
    expect(rotuloMes('2026-03')).toBe('mar/26')
  })
})

describe('realizadoMes / serieRealizada', () => {
  const ts = [
    t('receita', 5000, '2026-05-01', { fonte: 'recorrente' }),
    t('receita', 1000, '2026-05-02', { fonte: 'extra' }),
    t('despesa', 1200, '2026-05-03', { classificacao: 'fixa', categoria: 'Moradia' }),
    t('despesa', 300, '2026-05-04', { classificacao: 'variavel', categoria: 'Lazer' }),
    t('despesa', 999, '2026-05-05', { efetivada: false, classificacao: 'variavel' }),
  ]
  it('ignora previstos e separa fixas, variáveis e extra', () => {
    const r = realizadoMes(ts, '2026-05')
    expect(r.receitas).toBe(600000)
    expect(r.despesas).toBe(150000)
    expect(r.fixas).toBe(120000)
    expect(r.variaveis).toBe(30000)
    expect(r.extra).toBe(100000)
    expect(r.resultado).toBe(450000)
    expect(r.count).toBe(4)
  })
  it('série cobre a janela pedida em ordem cronológica', () => {
    const s = serieRealizada(ts, '2026-05', 3)
    expect(s.map((x) => x.mes)).toEqual(['2026-03', '2026-04', '2026-05'])
    expect(s[2].receitas).toBe(600000)
  })
})

describe('saldoAtual / contasFuturas', () => {
  const contas = [conta('a', 'conta_corrente', 1000)]
  const ts = [
    t('receita', 500, '2026-05-01', { conta_id: 'a' }),
    t('despesa', 200, '2026-05-02', { conta_id: 'a' }),
    t('despesa', 900, '2026-05-03', { efetivada: false, conta_id: 'a' }),
  ]
  it('considera apenas efetivadas', () => {
    expect(saldoAtual(contas, ts)).toBe(130000)
  })
  it('separa vencidas e futuras dentro da janela', () => {
    const r = contasFuturas(ts, '2026-05-10', 30)
    expect(r.vencidas.map((x) => x.data)).toEqual(['2026-05-03'])
    expect(r.futuras).toHaveLength(0)
    expect(r.vencidasDespesa).toBe(90000)
    expect(r.janelaDias).toBe(30)
  })
})

describe('projetarFluxo', () => {
  const contas = [conta('a', 'conta_corrente', 1000)]
  const ts = [
    t('receita', 5000, '2026-03-01', { conta_id: 'a' }),
    t('despesa', 3000, '2026-03-02', { conta_id: 'a' }),
    t('receita', 5000, '2026-04-01', { conta_id: 'a' }),
    t('despesa', 3000, '2026-04-02', { conta_id: 'a' }),
  ]
  it('usa a média dos meses anteriores e projeta o saldo', () => {
    const r = projetarFluxo({ contas, transacoes: ts, dividas: [], hojeMes: '2026-05', meses: 6, baseMeses: 3 })
    expect(r.saldoInicial).toBe(500000)
    expect(r.mediaReceitas).toBe(500000)
    expect(r.mediaDespesas).toBe(300000)
    expect(r.rows).toHaveLength(6)
    expect(r.rows[0].saldoProjetado).toBe(700000)
    expect(r.rows[5].saldoProjetado).toBe(1700000)
    expect(r.menorSaldo).toBe(500000)
    expect(r.primeiroSaldoNegativo).toBeNull()
    expect(r.baseMeses).toBe(2)
  })
  it('marca o primeiro mês negativo e inclui parcelas de dívidas', () => {
    const r = projetarFluxo({
      contas: [conta('a', 'conta_corrente', 0)],
      transacoes: [], dividas: [divida({ saldo_devedor: 3000, valor_parcela: 500 })],
      hojeMes: '2026-05', meses: 3, baseMeses: 3,
    })
    expect(r.parcelasDividas).toBe(50000)
    expect(r.primeiroSaldoNegativo.mes).toBe('2026-05')
    expect(r.menorSaldo).toBe(-150000)
    expect(r.rows[0].despesa).toBe(50000)
  })
})

describe('orçamento e variações', () => {
  const ts = [
    t('despesa', 600, '2026-05-01', { categoria: 'Alimentação' }),
    t('despesa', 300, '2026-05-02', { categoria: 'Lazer', classificacao: 'variavel' }),
  ]
  it('compara planejado x realizado e classifica estouro', () => {
    const r = orcamentoVsRealizado(ts, [
      { mes: '2026-05', categoria: 'Alimentação', valor_planejado: 500 },
      { mes: '2026-05', categoria: 'Transporte', valor_planejado: 200 },
    ], '2026-05')
    const alim = r.rows.find((x) => x.categoria === 'Alimentação')
    expect(alim.uso).toBe(120)
    expect(alim.status).toBe('estouro')
    expect(r.estouros).toBe(1)
    expect(r.totalPlanejado).toBe(70000)
    expect(r.totalRealizado).toBe(90000)
    expect(r.rows[0].categoria).toBe('Alimentação')
  })
  it('encontra aumento relevante de categoria contra a média', () => {
    const r = variacaoDespesas([
      ...ts,
      t('despesa', 100, '2026-03-01', { categoria: 'Lazer' }),
      t('despesa', 100, '2026-04-01', { categoria: 'Lazer' }),
    ], '2026-05', 3)
    const lazer = r.rows.find((x) => x.categoria === 'Lazer')
    expect(lazer.mediaBase).toBe(10000)
    expect(lazer.diferenca).toBe(20000)
    expect(lazer.variacaoPct).toBe(200)
    expect(lazer.relevante).toBe(true)
  })
})

describe('investimentos e cartões', () => {
  const contas = [
    conta('rf', 'investimento', 1000, { classe_investimento: 'renda_fixa' }),
    conta('rv', 'investimento', 500, { classe_investimento: 'renda_variavel' }),
    conta('res', 'reserva', 200),
    conta('sem', 'investimento', 100),
  ]
  it('separa renda fixa, variável e sem classe', () => {
    const r = resumoInvestimentos(contas, [])
    expect(r.total).toBe(180000)
    expect(r.rendaFixa).toBe(120000)
    expect(r.rendaVariavel).toBe(50000)
    expect(r.semClasse).toBe(10000)
  })
  it('calcula uso de cartão a partir do saldo negativo e do limite', () => {
    const [c] = resumoCartoes([
      conta('card', 'cartao_credito', 0, { limite_cartao: 1000 }),
    ], [t('despesa', 800, '2026-05-01', { conta_id: 'card' })])
    expect(c.usado).toBe(80000)
    expect(c.limite).toBe(100000)
    expect(c.disponivel).toBe(20000)
    expect(c.usoPct).toBe(80)
  })
})

describe('proveniência', () => {
  it('resume última movimentação e origens', () => {
    const p = proveniencia({
      transacoes: [t('receita', 100, '2026-05-01', { origem: 'manual', created_at: '2026-05-01T10:00:00Z' })],
      contas: [conta('a', 'conta_corrente', 0)],
    })
    expect(p.ultimaMovimentacao).toBe('2026-05-01')
    expect(p.origens[0]).toEqual({ origem: 'manual', total: 1 })
  })
})

describe('distribuirRendaExtra', () => {
  it('prioriza caixa, reserva, dívida cara e objetivos, sem estourar o valor', () => {
    const ctx = ctxBase({
      metas: [{ id: 'm1', nome: 'Viagem', status: 'ativa', valor_alvo: 5000, valor_atual: 1000, prioridade: 'alta' }],
      fixas: 300000,
      saldoTotal: 200000,
    })
    const r = distribuirRendaExtra({ valor: 20000, ctx, analise: { fluxo: { menorSaldo: 0 } }, metas: ctx.metas })
    expect(r.valor).toBe(2000000)
    expect(r.sobra).toBe(0)
    expect(r.alocacoes[0].destino).toBe('Reserva de emergência')
    expect(r.alocacoes.find((a) => a.destino.startsWith('Quitar'))).toBeTruthy()
    expect(r.alocacoes.find((a) => a.destino.startsWith('Objetivo:')).valor).toBeGreaterThan(0)
    expect(r.alocacoes.reduce((s, a) => s + a.valor, 0)).toBe(2000000)
  })
})

describe('simularObjetivo / estrategiaObjetivo', () => {
  const meta = {
    id: 'm1', nome: 'Reserva', status: 'ativa', valor_alvo: 6000, valor_atual: 1000,
    prazo: '2026-11-30', aporte_mensal: 500, prioridade: 'alta',
  }
  const ctx = ctxBase()
  it('calcula necessário, viabilidade e cenários', () => {
    const s = simularObjetivo(meta, ctx, { hoje: '2026-05-01' })
    expect(s.falta).toBe(500000)
    expect(s.necessario).toBe(71429)
    expect(s.mesesNoPlano).toBe(10)
    expect(s.viavel).toBe(true)
    expect(s.cabeNoPrazo).toBe(false)
    expect(s.cenarios[0].chave).toBe('prazo')
    expect(s.cenarios[0].viavel).toBe(true)
    expect(s.aviso).toMatch(/não há garantia/i)
  })
  it('gera passos de estratégia coerentes', () => {
    const s = simularObjetivo(meta, ctx, { hoje: '2026-05-01' })
    const e = estrategiaObjetivo(meta, ctx, s)
    expect(e.passos.length).toBeGreaterThan(0)
    expect(e.resumo).toMatch(/compatível|ajuste/i)
  })
})

describe('recomendações', () => {
  it('gera recomendações estruturadas, ordenadas e limitadas', () => {
    const metas = [{ id: 'm1', nome: 'Viagem', status: 'ativa', valor_alvo: 100000, valor_atual: 0, prioridade: 'alta', prazo: '2026-08-01' }]
    const ctx = ctxBase({ metas, fixas: 450000, saldoTotal: -1000 })
    const transacoes = [
      t('receita', 10000, '2026-05-01', { fonte: 'extra' }),
      t('despesa', 6000, '2026-05-02', { categoria: 'Alimentação', classificacao: 'variavel' }),
      t('despesa', 500, '2026-05-03', { efetivada: false, categoria: 'Moradia' }),
    ]
    const base = construirAnalise({ transacoes, contas: [], dividas: [divida({ saldo_devedor: 20000 })], metas, orcamentos: [], ctx: { ...ctx, resumo: { ...ctx.resumo, fixas: 450000 } }, hoje: '2026-05-10' })
    const recs = gerarRecomendacoes({ ctx, analise: base, metas })
    expect(recs.length).toBeGreaterThan(0)
    expect(recs.length).toBeLessThanOrEqual(12)
    expect(recs[0].severidade).toBe('critico')
    for (const r of recs) {
      expect(r).toMatchObject({
        chave: expect.any(String), tipo: expect.any(String), severidade: expect.any(String),
        titulo: expect.any(String), motivo: expect.any(String), impacto: expect.any(Object),
        prazo: expect.any(String), confianca: expect.any(Number), acao: expect.any(String),
      })
      expect(r.confianca).toBeGreaterThanOrEqual(0)
      expect(r.confianca).toBeLessThanOrEqual(1)
    }
    expect(new Set(recs.map((r) => r.chave)).size).toBe(recs.length)
  })
})

describe('construirContexto', () => {
  it('usa o mesmo saldo por conta da projeção e calcula o livre mensal', () => {
    const ctx = construirContexto({
      espaco: { renda_referencia: 10000 },
      transacoes: [
        t('receita', 5000, '2026-05-01', { conta_id: 'a' }),
        t('despesa', 1000, '2026-05-02', { conta_id: 'a', classificacao: 'fixa' }),
        t('despesa', 999, '2026-05-03', { classificacao: 'variavel' }),
      ],
      dividas: [divida({ valor_parcela: 100 })],
      contas: [conta('a', 'conta_corrente', 1000)],
      metas: [], orcamentos: [], mesStr: '2026-05',
    })
    expect(ctx.saldoTotal).toBe(500000)
    expect(ctx.livreMensal).toBe(1000000 - 100000 - 10000)
    expect(ctx.reservaNecessaria).toBe(600000)
  })

  it('aceita o saldo oficial do Financeiro sem recalcular pelos dados pessoais', () => {
    const ctx = construirContexto({
      espaco: { renda_referencia: 10000 },
      transacoes: [], contas: [conta('a', 'conta_corrente', 1)], dividas: [], metas: [], orcamentos: [],
      mesStr: '2026-05', saldoTotalOficial: 65000,
    })
    expect(ctx.saldoTotal).toBe(65000)
  })
})

describe('construirAnalise', () => {
  it('orquestra fluxo, futuras, orçamento e proveniência', () => {
    const ctx = ctxBase()
    const a = construirAnalise({
      transacoes: [t('receita', 6000, '2026-05-01', { fonte: 'extra' })],
      contas: [conta('a', 'conta_corrente', 1000)],
      dividas: [], metas: [], orcamentos: [], ctx, hoje: '2026-05-10',
    })
    expect(a.mes).toBe('2026-05')
    expect(a.fluxo.rows).toHaveLength(6)
    expect(a.mesExtra).toBe(600000)
    expect(a.proveniencia.ultimaMovimentacao).toBe('2026-05-01')
    expect(a.investimentos).toBeTruthy()
    expect(a.cartoes).toEqual([])
  })
})
