import { describe, expect, it } from 'vitest'
import {
  agregarOutrasRendas, calcularCarneLeaoAgregado, calcularIrAnual, diagnosticarIr, tabelaDoAno,
} from '../../src/sistemas/financeiro/irCalculos'
import {
  gerarRelatorioContador, responderContador, SUGESTOES_CONTADOR,
} from '../../src/sistemas/financeiro/contadorAgent'
import { categoriaDaNota, formatarCnpj, parseNotaFiscal } from '../../src/sistemas/financeiro/ocrNota'

const t2026 = tabelaDoAno(2026)

describe('agregarOutrasRendas', () => {
  it('soma receitas extras tributaveis do ano e ignora categorias e corridas excluidas', () => {
    const transacoes = [
      { tipo: 'receita', categoria: 'Freelance', valor: 1200.5, data: '2026-01-10' },
      { tipo: 'receita', categoria: 'Renda extra', valor: 300, data: '2026-02-05' },
      { tipo: 'receita', categoria: 'Outros', valor: 50, data: '2026-02-20' },
      { tipo: 'receita', categoria: 'Salário', valor: 5000, data: '2026-01-05' },
      { tipo: 'receita', categoria: 'Dividendos', valor: 200, data: '2026-01-06' },
      { tipo: 'receita', categoria: 'Presente', valor: 100, data: '2026-01-07' },
      { tipo: 'receita', categoria: 'Outros', valor: 80, data: '2026-03-01', corrida_id: 'abc' },
      { tipo: 'despesa', categoria: 'Outros', valor: 40, data: '2026-03-02' },
      { tipo: 'receita', categoria: 'Freelance', valor: 70, data: '2026-03-03', efetivada: false },
      { tipo: 'receita', categoria: 'Freelance', valor: 900, data: '2025-12-31' },
    ]
    const { total, porMes } = agregarOutrasRendas(transacoes, { ano: 2026 })
    expect(total).toBe(155050)
    expect(porMes.get('2026-01')).toBe(120050)
    expect(porMes.get('2026-02')).toBe(35000)
    expect(porMes.has('2025-12')).toBe(false)
  })

  it('retorna zero sem transacoes', () => {
    expect(agregarOutrasRendas([], { ano: 2026 })).toEqual({ total: 0, porMes: new Map() })
  })
})

describe('IR com rendas extras', () => {
  it('campos de renda extra entram no carne-leao mensal', () => {
    const base = { bruto: 300000, gorjeta: 0, taxa: 30000, custos: 10000 }
    const semExtra = calcularCarneLeaoAgregado(base, { tabela: t2026.mensal })
    const comExtra = calcularCarneLeaoAgregado(base, { tabela: t2026.mensal, rendimentoExtraCents: 700000 })
    expect(comExtra.rendimento).toBe(semExtra.rendimento + 700000)
    expect(comExtra.rendimentoUber).toBe(semExtra.rendimentoUber)
    expect(comExtra.imposto).toBeGreaterThan(semExtra.imposto)
  })

  it('rendas extras e despesas extras entram no ajuste anual', () => {
    const sem = calcularIrAnual({ rendaClt: 60000, uberBruto: 12000, uberDespesas: 2000 })
    const com = calcularIrAnual({
      rendaClt: 60000, uberBruto: 12000, uberDespesas: 2000,
      outrasRendasBruto: 3000, outrasRendasDespesas: 500,
    })
    expect(com.outrasRendas).toBe(300000)
    expect(com.rendimentos).toBe(sem.rendimentos + 300000)
    expect(com.deducoesCompletas).toBe(sem.deducoesCompletas + 50000)
    expect(com.baseCompleta).toBe(sem.baseCompleta + 250000)
  })

  it('diagnostico cita rendas extras quando presentes', () => {
    const achados = diagnosticarIr({
      agregado: { total: { corridas: 0, bruto: 0, gorjeta: 0, taxa: 0, custos: 0, liquido: 0 } },
      meses: [], anual: null, tabela: t2026, outrasRendas: 150000,
    })
    expect(achados.some((a) => a.titulo === 'Rendas extras tributáveis')).toBe(true)
  })
})

describe('agente contador', () => {
  const ctx = {
    ano: 2026,
    ehMei: false,
    config: {
      regime: 'autonomo', dependentes: 1, renda_clt_anual: 60000, irrf_clt_anual: 1200,
      previdencia_anual: 0, instrucao_anual: 0, saude_anual: 1200, pensao_anual: 0,
      outras_deducoes_anual: 0, outras_deducoes_mensais: 0, das_mensal: 0,
    },
    agregado: { total: { corridas: 10, bruto: 5000, gorjeta: 100, taxa: 500, custos: 300, liquido: 4300 } },
    outrasRendas: { total: 150000, porMes: new Map([['2026-03', 150000]]) },
    meses: [{
      mes: '2026-03', mesNum: 3, extraMes: 150000,
      carneLeao: { rendimento: 525000, imposto: 12000 },
      vencimento: '2026-04-30',
    }],
    guias: {},
    anual: calcularIrAnual({
      rendaClt: 60000, irrfClt: 1200, saude: 1200, dependentes: 1,
      uberBruto: 5100, uberDespesas: 800, outrasRendasBruto: 1500,
      tabela: t2026.anual,
    }),
    mei: null,
    tabela: t2026,
    diagnosticos: [],
  }

  it('gera relatorio com secoes, checklist, roteiro e aviso', () => {
    const rel = gerarRelatorioContador(ctx)
    expect(rel.titulo).toContain('2026')
    expect(rel.secoes.map((s) => s.titulo)).toContain('Rendimentos tributáveis')
    expect(rel.secoes.map((s) => s.titulo)).toContain('Ajuste anual')
    expect(rel.checklist.map((i) => i.id)).toEqual(expect.arrayContaining(['informe', 'extratos', 'extras', 'darf', 'bens']))
    expect(rel.instrucoes.length).toBeGreaterThanOrEqual(6)
    expect(rel.aviso).toMatch(/não substitui/i)
  })

  it('responde perguntas com os dados do contexto', () => {
    expect(responderContador('preciso declarar?', ctx).id).toBe('obrigatoriedade')
    expect(responderContador('como funciona o carnê-leão?', ctx).resposta).toContain('120,00')
    expect(responderContador('documentos para guardar', ctx).resposta).toContain('DARF')
    expect(responderContador('como declarar', ctx).resposta).toContain('1. Reúna')
    expect(responderContador('pergunta sem palavra-chave', ctx).titulo).toBe('Resumo geral')
    expect(SUGESTOES_CONTADOR).toContain('MEI e DAS')
    expect(responderContador('', ctx).id).toBe('vazio')
  })
})

describe('ocrNota', () => {
  it('extrai loja, CNPJ, data, itens, total e categoria de um cupom', () => {
    const texto = [
      'SUPERMERCADO BOM PRECO LTDA',
      'CNPJ: 12.345.678/0001-90',
      '15/03/2026 10:20:33',
      'ARROZ TIPO 1 5KG 25,90',
      'LEITE INTEGRAL 1L 5,49',
      'TOTAL R$ 31,39',
      'PAGAMENTO PIX 31,39',
    ].join('\n')
    const nota = parseNotaFiscal(texto)
    expect(nota.loja).toBe('SUPERMERCADO BOM PRECO LTDA')
    expect(nota.cnpj).toBe('12.345.678/0001-90')
    expect(nota.data).toBe('2026-03-15')
    expect(nota.total).toBe(31.39)
    expect(nota.itens).toHaveLength(2)
    expect(nota.categoria).toBe('Alimentação')
    expect(nota.descricao).toBe('Compra SUPERMERCADO BOM PRECO LTDA')
  })

  it('usa o maior valor quando nao ha linha de total', () => {
    const nota = parseNotaFiscal('POSTO SHELL\nGASOLINA COMUM 100,00\n25/12/2026')
    expect(nota.total).toBe(100)
    expect(nota.categoria).toBe('Transporte')
    expect(nota.data).toBe('2026-12-25')
  })

  it('lida com texto vazio e formata CNPJ', () => {
    const nota = parseNotaFiscal('')
    expect(nota.total).toBe(0)
    expect(nota.descricao).toBe('')
    expect(categoriaDaNota('DROGARIA SAO PAULO')).toBe('Saúde')
    expect(formatarCnpj('12345678000190')).toBe('12.345.678/0001-90')
    expect(formatarCnpj('123')).toBe('')
  })
})
