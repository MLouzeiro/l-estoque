import { describe, expect, it } from 'vitest'
import {
  movimentosDaConta, conciliar, saldoSistemaAte, diagnosticoConciliacao, exportarConciliacaoCsv, saldoFinalOfx,
} from '../../src/sistemas/financeiro/conciliacaoBancaria'

const titulos = [
  { id: 't1', tipo: 'receita', descricao: 'Venda 1' },
  { id: 't2', tipo: 'despesa', descricao: 'Fornecedor' },
  { id: 't3', tipo: 'receita', descricao: 'Cartão' },
  { id: 't4', tipo: 'despesa', descricao: 'Pago em dinheiro' },
]
const baixas = [
  { id: 'b1', tituloId: 't1', valor: 5000, data: '2026-12-02', contaId: 'banco', taxa: 0 },
  { id: 'b2', tituloId: 't2', valor: 12000, data: '2026-12-03', contaId: 'banco', taxa: 0 },
  { id: 'b3', tituloId: 't3', valor: 10000, data: '2026-12-04', contaId: 'banco', taxa: 300 },
  { id: 'b4', tituloId: 't4', valor: 2000, data: '2026-12-05', contaId: 'banco', taxa: 0 },
  { id: 'b5', tituloId: 't1', valor: 999, data: '2026-12-05', contaId: 'caixa', taxa: 0 },
  { id: 'b6', tituloId: 't1', valor: 777, data: '2026-12-05', contaId: 'banco', taxa: 0, estornada: true },
]
const extrato = [
  { data: '2026-12-04', valorCents: 5000, tipo: 'receita', descricao: 'PIX RECEBIDO' }, // b1 (2 dias)
  { data: '2026-12-03', valorCents: 12000, tipo: 'despesa', descricao: 'PAGTO BOLETO' }, // b2
  { data: '2026-12-05', valorCents: 9700, tipo: 'receita', descricao: 'CIELO' },        // b3 líquido
  { data: '2026-12-06', valorCents: 1590, tipo: 'despesa', descricao: 'TARIFA' },       // só no extrato
]

describe('conciliação bancária', () => {
  const movs = movimentosDaConta({ titulos, baixas, contaId: 'banco' })

  it('usa só baixas válidas da conta', () => {
    expect(movs.map((m) => m.id)).toEqual(['b1', 'b2', 'b3', 'b4'])
    expect(() => movimentosDaConta({ titulos, baixas })).toThrow(/conta/)
  })

  it('concilia por valor e data, sugere líquido de taxa e separa pendências', () => {
    const r = conciliar({ extrato, movimentos: movs })
    expect(r.conciliados.map((c) => c.sistema.id).sort()).toEqual(['b1', 'b2'])
    expect(r.sugeridos[0].sistema.id).toBe('b3')
    expect(r.sugeridos[0].motivo).toMatch(/taxa/)
    expect(r.soNoExtrato.map((l) => l.descricao)).toEqual(['TARIFA'])
    expect(r.soNoSistema.map((m) => m.id)).toEqual(['b4'])
    expect(r.totais.percentual).toBe(50)
  })

  it('não usa a mesma baixa duas vezes', () => {
    const dup = [...extrato, { data: '2026-12-02', valorCents: 5000, tipo: 'receita', descricao: 'PIX 2' }]
    const r = conciliar({ extrato: dup, movimentos: movs })
    const ids = [...r.conciliados, ...r.sugeridos].map((c) => c.sistema.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(r.soNoExtrato.length).toBe(2)
  })

  it('compara saldo e exporta CSV', () => {
    const r = conciliar({ extrato, movimentos: movs })
    const saldoSistema = saldoSistemaAte({ conta: { saldo_inicial: 100 }, movimentos: movs, ate: r.ate })
    expect(saldoSistema).toBe(10000 + 5000 - 12000 + 10000 - 2000)
    const d = diagnosticoConciliacao({ resultado: r, saldoSistema, saldoExtrato: saldoSistema - 100 })
    expect(d.status).toBe('pendente')
    expect(d.diferenca).toBe(-100)
    expect(d.avisos.some((a) => a.nivel === 'critico')).toBe(true)
    const csv = exportarConciliacaoCsv({ resultado: r, conta: { nome: 'Banco' }, saldoSistema, saldoExtrato: saldoSistema })
    expect(csv).toMatch(/Só no extrato;2026-12-06;TARIFA;-15,90/)
    expect(csv).toMatch(/Diferença;0,00/)
  })

  it('lê saldo final do OFX', () => {
    expect(saldoFinalOfx('<LEDGERBAL><BALAMT>1234.56<DTASOF>20261231</LEDGERBAL>')).toBe(123456)
    expect(saldoFinalOfx('sem saldo')).toBeNull()
  })
})

describe('conciliação salva antes', () => {
  it('baixa já conciliada não vira pendência nem é marcada de novo', async () => {
    const { baixasParaSalvar, resumoParaSalvar } = await import('../../src/sistemas/financeiro/conciliacaoBancaria')
    const bx = baixas.map((b) => (b.id === 'b1' || b.id === 'b4' ? { ...b, conciliacaoId: 'antiga' } : b))
    const movs = movimentosDaConta({ titulos, baixas: bx, contaId: 'banco' })
    const r = conciliar({ extrato, movimentos: movs })
    expect(r.soNoSistema.map((m) => m.id)).toEqual([]) // b4 já conciliada antes
    expect(r.totais.jaConciliados).toBe(1)
    expect(baixasParaSalvar(r)).toEqual(['b2'])
    expect(baixasParaSalvar(r, new Set(['b3']))).toEqual(['b2', 'b3'])
    const res = resumoParaSalvar(r, new Set(['b3']))
    expect(res.sugeridos).toBe(0)
    expect(res.pendenciasExtrato[0].valor).toBe(-1590)
  })
})
