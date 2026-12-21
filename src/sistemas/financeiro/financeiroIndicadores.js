import { calcularCaixaPeriodo } from './financeiroCalculos'

export function indicadoresEmpresa(fin, { de, ate } = {}) {
  const resumo = fin?.resumo || {}
  const periodo = calcularCaixaPeriodo({
    titulos: fin?.titulos || [],
    baixas: fin?.baixas || [],
    de,
    ate,
  })

  return {
    saldoContas: resumo.saldoContasTotal ?? resumo.saldoTotal ?? 0,
    aReceberTotal: resumo.aReceberTotal ?? 0,
    aReceberMes: resumo.aReceberMes ?? 0,
    aPagarMes: resumo.aPagarMes ?? 0,
    aPagarTotal: resumo.aPagarTotal ?? 0,
    aPagarAtrasado: resumo.aPagarAtrasado ?? 0,
    aReceberAtrasado: resumo.aReceberAtrasado ?? 0,
    recebido: periodo.receita,
    pago: periodo.despesa,
    resultado: periodo.resultado,
    lancamentos: periodo.count,
  }
}
