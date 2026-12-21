// Cálculos puros do módulo Saúde Financeira — sempre em centavos (money.js)

import { toCents, sumCents, centsToBRL } from '../../utils/money'
export { centsToBRL }

const num = (v) => toCents(v)
export const S = (l) => sumCents(l || []) // recebe valores BRUTOS (reais), converte 1×

// Troca apenas a parte financeira pelos dados oficiais do Financeiro.
// Dívidas, metas e orçamentos continuam pertencendo ao espaço pessoal.
export function mesclarFinanceiroOficial(pessoal, financeiro) {
  if (!financeiro?.financeiro || !financeiro?.indicadores) return pessoal
  return {
    ...pessoal,
    contas: financeiro.contas || [],
    transacoes: financeiro.transacoes || [],
    financeiro: financeiro.financeiro,
    indicadores: financeiro.indicadores,
  }
}

// Saldo por conta = saldo_inicial + receitas − despesas (efetivadas)
export function saldoContas(contas, transacoes) {
  const map = new Map((contas || []).map((c) => [c.id, { ...c, saldo: num(c.saldo_inicial) }]))
  for (const t of transacoes || []) {
    if (t.conta_id && map.has(t.conta_id) && t.efetivada !== false) {
      const c = map.get(t.conta_id)
      c.saldo = t.tipo === 'receita' ? c.saldo + num(t.valor) : c.saldo - num(t.valor)
    }
  }
  return [...map.values()]
}

// Resumo do período realizado: [de, até] 'YYYY-MM-DD'.
// Segue a mesma regra de realizadoMes(): previstos (efetivada === false) ficam fora.
export function resumoPeriodo(transacoes, de, ate) {
  const noPeriodo = (transacoes || []).filter(
    (t) => t.efetivada !== false && t.data >= de && t.data <= ate,
  )
  const receitas = noPeriodo.filter((t) => t.tipo === 'receita')
  const despesas = noPeriodo.filter((t) => t.tipo === 'despesa')
  const rec = S(receitas.map((t) => t.valor))
  const desp = S(despesas.map((t) => t.valor))
  const fixas = S(despesas.filter((t) => t.classificacao === 'fixa').map((t) => t.valor))
  const variaveis = desp - fixas
  const temporarias = S(receitas.filter((t) => t.fonte === 'temporaria').map((t) => t.valor))
  return {
    receitas: rec, despesas: desp, fixas, variaveis, temporarias,
    resultado: rec - desp, count: noPeriodo.length,
    porCategoria: Object.entries(despesas.reduce((m, t) => {
      m[t.categoria] = (m[t.categoria] || 0) + num(t.valor); return m
    }, {})).sort((a, b) => b[1] - a[1]).map(([cat, cents]) => ({ cat, cents })),
  }
}

// Dívidas: saldo devedor declarado ou reconstruído; parcela mensal total
export function resumoDividas(dividas) {
  const ativas = (dividas || []).filter((d) => d.situacao === 'ativa' || d.situacao === 'inadimplente')
  const saldoBruto = (d) => (d.saldo_devedor != null ? d.saldo_devedor : d.valor_original)
  const saldoDevedor = S(ativas.map(saldoBruto))
  const parcelaMensal = S(ativas.map((d) => d.valor_parcela))
  const porModalidade = Object.entries(ativas.reduce((m, d) => {
    m[d.modalidade] = (m[d.modalidade] || 0) + num(saldoBruto(d)); return m
  }, {}))
  return { ativas: ativas.length, saldoDevedor, parcelaMensal, porModalidade, lista: ativas, todas: dividas || [] }
}

// Comprometimento da renda = (parcelas dívidas + despesas fixas) / renda, em %
export function comprometimentoRenda(rendaCents, dividaParcelaCents, fixasCents) {
  if (!rendaCents || rendaCents <= 0) return null
  return Math.round(((dividaParcelaCents + fixasCents) / rendaCents) * 10000) / 100
}

// principal em centavos, juros em % mensal — NÃO converte entrada
export function parcelaPrice(principalCents, jurosMensalPct, nParcelas) {
  const p = Math.max(0, Math.round(Number(principalCents) || 0))
  const i = Math.max(0, Number(jurosMensalPct) || 0) / 100
  const n = Math.max(1, Math.floor(Number(nParcelas) || 1))
  if (i === 0) return Math.ceil(p / n)
  const fator = i / (1 - Math.pow(1 + i, -n))
  return Math.ceil(p * fator)
}

export function simularQuitacao(divida) {
  const saldo = num(divida.saldo_devedor != null ? divida.saldo_devedor : divida.valor_original)
  const restantes = Math.max(0, (Number(divida.parcelas_total) || 0) - (Number(divida.parcelas_pagas) || 0))
  const jurosMensal = Number(divida.juros_mensal) || 0
  const parcelaAtual = parcelaPrice(saldo, jurosMensal, Math.max(1, restantes))
  const custoContinuando = parcelaAtual * restantes
  const jurosFuturos = custoContinuando - saldo
  return {
    saldo, restantes, parcelaAtual, custoContinuando, jurosFuturos,
    quitarAntecipado: saldo,
    economia: Math.max(0, jurosFuturos),
  }
}

// Comparação de taxas: dado saldo total de reserva X, quais dívidas quitar primeiro?
export function ordemQuitacao(dividas, reservaCents) {
  const lista = (dividas || [])
    .filter((d) => d.situacao === 'ativa' || d.situacao === 'inadimplente')
    .map((d) => ({ id: d.id, instituicao: d.instituicao, ...simularQuitacao(d), jurosMensal: Number(d.juros_mensal) || 0 }))
    .sort((a, b) => b.jurosMensal - a.jurosMensal)
  let restante = Math.max(0, num(reservaCents))
  let reservaRestante = restante
  const plano = lista.map((d) => {
    const pode = reservaRestante >= d.saldo
    if (pode) reservaRestante -= d.saldo
    return { ...d, podeQuitar: pode }
  })
  return { ordem: plano, reservaSobra: reservaRestante }
}

// Projeção simples: saldo atual + resultado médio mensal × meses
export function projetarSaldo(saldoCents, resultadoMedioCents, meses) {
  return saldoCents + resultadoMedioCents * Number(meses || 0)
}

// Renda extra: rentabilidade por hora
export function rentabilidadeHora(brutoCents, custosCents, horas) {
  const h = Number(horas) || 0
  if (h <= 0) return 0
  const lucro = num(brutoCents) - num(custosCents)
  return Math.round(lucro / h)
}
