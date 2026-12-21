import { describe, expect, it } from 'vitest'
import { parseExtrato, parseCSV, parseOFX, ehCorridaUber, plataformaDe, categoriaSugerida } from '../../src/sistemas/financeiro/extratoImport'

describe('reconhecimento de corridas', () => {
  it('identifica as plataformas mais comuns', () => {
    expect(ehCorridaUber('UBER *TRIP')).toBe(true)
    expect(ehCorridaUber('99APP *VIAGEM')).toBe(true)
    expect(ehCorridaUber('PIX RECEBIDO')).toBe(false)
    expect(plataformaDe('UBER *TRIP')).toBe('uber')
    expect(plataformaDe('99POP')).toBe('99')
    expect(plataformaDe('CABIFY')).toBe('cabify')
  })

  it('sugere categoria por tipo e descrição', () => {
    expect(categoriaSugerida('UBER *TRIP', 'receita')).toBe('Renda extra')
    expect(categoriaSugerida('POSTO SHELL', 'despesa')).toBe('Transporte')
    expect(categoriaSugerida('MERCADO PAGUE MENOS', 'despesa')).toBe('Alimentação')
  })
})

describe('parseOFX', () => {
  it('lê transações SGML sem fechamento e datas compactas', () => {
    const ofx = `<OFX><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20260115120000[-3:GMT]<TRNAMT>150.00<FITID>1<NAME>UBER *TRIP</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260203120000[-3:GMT]<TRNAMT>-45.90<FITID>2<MEMO>POSTO SHELL</STMTTRN>
</BANKTRANLIST></OFX>`
    const r = parseOFX(ofx)
    expect(r.formato).toBe('ofx')
    expect(r.transacoes).toHaveLength(2)
    expect(r.transacoes[0]).toMatchObject({ data: '2026-01-15', valorCents: 15000, tipo: 'receita' })
    expect(r.transacoes[1]).toMatchObject({ data: '2026-02-03', valorCents: 4590, tipo: 'despesa' })
  })
})

describe('parseCSV', () => {
  it('lê CSV com ponto e vírgula e valores pt-BR', () => {
    const csv = 'Data;Descrição;Valor\n' +
      '01/03/2026;UBER *TRIP;150,00\n' +
      '02/03/2026;POSTO SHELL;-45,90\n' +
      '03/03/2026;PIX RECEBIDO;1.234,56'
    const r = parseExtrato(csv)
    expect(r.formato).toBe('csv')
    expect(r.transacoes).toHaveLength(3)
    expect(r.transacoes.map((t) => t.valorCents)).toEqual([15000, 4590, 123456])
    expect(r.transacoes.map((t) => t.tipo)).toEqual(['receita', 'despesa', 'receita'])
  })

  it('lê colunas separadas de débito e crédito', () => {
    const csv = 'Data;Histórico;Débito;Crédito\n' +
      '01/03/2026;UBER *TRIP;;150,00\n' +
      '02/03/2026;POSTO SHELL;45,90;'
    const r = parseCSV(csv)
    expect(r.transacoes[0].valorCents).toBe(15000)
    expect(r.transacoes[1].valorCents).toBe(4590)
    expect(r.transacoes[0].tipo).toBe('receita')
    expect(r.transacoes[1].tipo).toBe('despesa')
  })

  it('trata coluna de tipo D/C', () => {
    const csv = 'Data,Descrição,Valor,Tipo\n' +
      '2026-03-01,UBER TRIP,150.00,C\n' +
      '2026-03-02,POSTO SHELL,45.90,D'
    const r = parseExtrato(csv)
    expect(r.transacoes[0].tipo).toBe('receita')
    expect(r.transacoes[1].tipo).toBe('despesa')
  })

  it('aceita CSV sem cabeçalho', () => {
    const r = parseCSV('01/03/2026;UBER *TRIP;150,00')
    expect(r.transacoes[0]).toMatchObject({ data: '2026-03-01', valorCents: 15000 })
  })
})
