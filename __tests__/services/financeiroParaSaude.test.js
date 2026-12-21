import { describe, it, expect } from 'vitest'
import { adaptarFinanceiroParaSaude, CONTA_EMPRESA_ID } from '../../src/sistemas/financeiro/financeiroParaSaude'
import { mapearTitulo, mapearBaixa, calcularResumoTitulos } from '../../src/sistemas/financeiro/financeiroCalculos'
import { saldoContas } from '../../src/sistemas/financeiro/saudeCalculos'

const HOJE = new Date('2026-01-20T12:00:00')

const titulo = (over = {}) => ({
  id: 't1', tipo: 'receita', valor: '1.000,00', status: 'aberto', origem: 'manual',
  vencimento: '2026-01-10', ...over,
})
const baixa = (over = {}) => ({
  id: 'b1', titulo_id: 't1', valor: '100,00', data: '2026-01-10', conta_id: 'a', ...over,
})

function financeiroComTransferencia() {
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
    mapearBaixa(baixa({ id: 'br1', titulo_id: 'r1', valor: '300,00' })),
    mapearBaixa(baixa({ id: 'be1', titulo_id: 'e1', valor: '100,00' })),
    mapearBaixa(baixa({ id: 'bt1', titulo_id: 'tr-out', valor: '50,00', conta_id: 'a' })),
    mapearBaixa(baixa({ id: 'bt2', titulo_id: 'tr-in', valor: '50,00', conta_id: 'b' })),
  ]
  const resumo = calcularResumoTitulos({ titulos, baixas, contas, hoje: HOJE, mesAtual: HOJE })
  return { titulos, baixas, contas, resumo }
}

describe('adaptarFinanceiroParaSaude', () => {
  it('reutiliza o saldo oficial sem duplicar as baixas nas contas sintéticas', () => {
    const fin = financeiroComTransferencia()
    const adaptado = adaptarFinanceiroParaSaude(fin)

    expect(adaptado.indicadores.saldoContas).toBe(fin.resumo.saldoContasTotal)
    expect(adaptado.contas[0].id).toBe(CONTA_EMPRESA_ID)
    expect(Math.round(adaptado.contas[0].saldo_inicial * 100)).toBe(fin.resumo.saldoContasTotal)
    expect(adaptado.transacoes.every((t) => t.conta_id === null)).toBe(true)

    const saldoSintetico = saldoContas(adaptado.contas, adaptado.transacoes)
      .reduce((acc, c) => acc + c.saldo, 0)
    expect(saldoSintetico).toBe(fin.resumo.saldoContasTotal)
  })
})
