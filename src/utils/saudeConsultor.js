// Motor de regras do Consultor & Diagnóstico — determinístico, sem IA simulada.
// Tudo em centavos (money.js). Aviso ao usuário: respostas baseadas em regras.

import { toCents, centsToBRL } from './money'
import {
  S, resumoPeriodo, resumoDividas, comprometimentoRenda,
  simularQuitacao, parcelaPrice,
} from './saudeCalculos'

// Score 0–100 a partir do contexto do espaço
export function calcularScore(ctx) {
  const { renda, resumo, dividas, saldoTotal, reservaNecessaria } = ctx
  let score = 100
  const achados = []

  const compromet = comprometimentoRenda(renda, dividas.parcelaMensal, resumo.fixas)
  if (compromet == null) {
    achados.push({ peso: 15, texto: 'Renda de referência não configurada — informe sua renda para diagnóstico preciso.', tipo: 'info' })
  } else if (compromet > 70) {
    score -= 35; achados.push({ peso: 35, texto: `Comprometimento crítico: ${compromet}% da renda vai para obrigações fixas e parcelas de dívida.`, tipo: 'critico' })
  } else if (compromet > 50) {
    score -= 20; achados.push({ peso: 20, texto: `Comprometimento alto (${compromet}%). Sinal amarelo: reserve margem antes de novas parcelas.`, tipo: 'alerta' })
  } else if (compromet > 30) {
    score -= 8; achados.push({ peso: 8, texto: `Comprometimento moderado (${compromet}%). Aceitável, mas acompanhável.`, tipo: 'ok' })
  } else {
    achados.push({ peso: 0, texto: `Comprometimento saudável (${compromet}%).`, tipo: 'ok' })
  }

  if (saldoTotal < 0) {
    score -= 20; achados.push({ peso: 20, texto: `Saldo em contas negativo (${centsToBRL(saldoTotal)}). Priorize reequilíbrio de caixa imediato.`, tipo: 'critico' })
  }

  const razaoDividaRenda = renda > 0 ? dividas.saldoDevedor / renda : null
  if (razaoDividaRenda != null && razaoDividaRenda > 12) {
    score -= 25; achados.push({ peso: 25, texto: `Dívidas totalizam ${Math.round(razaoDividaRenda)} meses de renda. Cenário de dívida crônica.`, tipo: 'critico' })
  } else if (razaoDividaRenda != null && razaoDividaRenda > 6) {
    score -= 12; achados.push({ peso: 12, texto: `Dívidas equivalem a ${Math.round(razaoDividaRenda)} meses de renda — acima do saudável (≤ 6).`, tipo: 'alerta' })
  }

  if (resumo.fixas > 0 && renda > 0) {
    const reservaMeses = reservaNecessaria / renda
    if (saldoTotal < reservaNecessaria * 0.5) {
      score -= 10; achados.push({ peso: 10, texto: `Reserva de emergência abaixo do ideal (sugestão: ${Math.round(reservaMeses)}× despesas fixas ≈ ${centsToBRL(reservaNecessaria)}).`, tipo: 'alerta' })
    }
  }

  const pctVariaveis = resumo.receitas > 0 ? (resumo.variaveis / resumo.receitas) * 100 : null
  if (pctVariaveis != null && pctVariaveis > 40) {
    score -= 10; achados.push({ peso: 10, texto: `Gastos variáveis consomem ${Math.round(pctVariaveis)}% das receitas. Alvo saudável: ≤ 40%.`, tipo: 'alerta' })
  }

  if (resumo.resultado < 0) {
    score -= 15; achados.push({ peso: 15, texto: `Resultado do mês negativo (${centsToBRL(resumo.resultado)}). O caixa encolhe.`, tipo: 'critico' })
  } else if (resumo.resultado > 0) {
    achados.push({ peso: 0, texto: `Resultado positivo no mês: ${centsToBRL(resumo.resultado)}.`, tipo: 'ok' })
  }

  score = Math.max(0, Math.min(100, score))
  const nivel = score >= 80 ? 'saudavel' : score >= 60 ? 'atencao' : score >= 40 ? 'fragil' : 'critico'
  return { score, nivel, achados, comprometimento: compromet }
}

// Plano de ação priorizado a partir dos achados + contexto
export function planoDeAcao(ctx) {
  const passos = []
  const { renda, resumo, dividas, saldoTotal } = ctx
  if (dividas.ativas > 0) {
    const caras = (dividas.porModalidade || [])
    passos.push({
      prioridade: 1, titulo: 'Quitar as dívidas mais caras primeiro',
      detalhe: caras.length
        ? `Ordem sugerida por taxa: ${caras.map(([m]) => m).join(' → ')}. Use o simulador em Minhas Dívidas.`
        : 'Liste as dívidas em Minhas Dívidas para gerar a ordem de quitação.',
    })
    passos.push({
      prioridade: 2, titulo: 'Renegociar parcelas acima de 30% da renda',
      detalhe: `Parcela mensal total hoje: ${centsToBRL(dividas.parcelaMensal)}${renda > 0 ? ` (${Math.round((dividas.parcelaMensal / renda) * 100)}% da renda)` : ''}.`,
    })
  }
  if (resumo.fixas > 0) {
    passos.push({
      prioridade: 3, titulo: 'Reserva de emergência',
      detalhe: `Meta: 6× despesas fixas ≈ ${centsToBRL(resumo.fixas * 6)}. Comece com 1× (${centsToBRL(resumo.fixas)}) em conta separada.`,
    })
  }
  if (resumo.variaveis > 0) {
    passos.push({
      prioridade: 4, titulo: 'Cortar 20% dos gastos variáveis',
      detalhe: `Economia estimada: ${centsToBRL(Math.round(resumo.variaveis * 0.2))}/mês. Categorias que mais pesam: ${resumo.porCategoria.slice(0, 3).map((c) => c.cat).join(', ') || '—'}.`,
    })
  }
  if (resumo.resultado > 0 && dividas.ativas === 0) {
    passos.push({
      prioridade: 5, titulo: 'Fazer o excedente render',
      detalhe: `Excedente de ${centsToBRL(resumo.resultado)}/mês — direcione para reserva e metas em Metas & Estratégias.`,
    })
  }
  if (saldoTotal < 0) {
    passos.unshift({ prioridade: 0, titulo: 'Reequilibrar caixa imediatamente', detalhe: `Saldo atual ${centsToBRL(saldoTotal)}. Cancele/pause despesas temporárias e priorize pagamentos essenciais.` })
  }
  return passos.sort((a, b) => a.prioridade - b.prioridade).slice(0, 6)
}

// Constrói contexto a partir dos dados do espaço
export function construirContexto({ espaco, transacoes, dividas, contas, metas, mesStr }) {
  const renda = toCents(espaco?.renda_referencia || 0)
  const resumo = resumoPeriodo(transacoes, mesStr + '-01', mesStr + '-31')
  const dv = resumoDividas(dividas)
  const saldos = S(contas.map((c) => c.saldo_inicial))
  const mov = S(transacoes.filter((t) => t.efetivada !== false).map((t) => t.tipo === 'receita' ? t.valor : -t.valor))
  const saldoTotal = saldos + mov
  return {
    espaco, renda, resumo, dividas: dv, saldoTotal,
    metas: metas || [],
    reservaNecessaria: resumo.fixas * 6,
  }
}

// Consultor: resposta a uma pergunta do usuário, por regras
export function gerarResposta(pergunta, ctx) {
  const q = (pergunta || '').toLowerCase()
  const { renda, resumo, dividas, saldoTotal, comprometimento } = ctx
  const blocos = []

  const sim = (regx) => regx.test(q)

  if (sim(/div(í|i)da|devo|quitar|renegociar|parcela/)) {
    if (!dividas.ativas) {
      blocos.push('Você não tem dívidas ativas registradas. Ótimo ponto de partida — construa a reserva e as metas.')
    } else {
      blocos.push(`Dívidas ativas: ${dividas.ativas} · saldo devedor ${centsToBRL(dividas.saldoDevedor)} · parcela mensal ${centsToBRL(dividas.parcelaMensal)}.`)
      const ordem = (dividas.porModalidade || []).map(([m]) => m).join(' → ')
      if (ordem) blocos.push(`Ordem de ataque por custo: ${ordem}. Quite primeiro a de juros mais altos (use o simulador na aba Minhas Dívidas).`)
      const conta = dividas.porModalidade.reduce((acc, [, v]) => acc + (typeof v === 'number' ? v : 0), 0)
      if (renda > 0) blocos.push(`Para quitar em 12 meses: ${(conta / 12 > 0 ? centsToBRL(Math.ceil(conta / 12)) : '—')}/mês acima das parcelas vigentes.`)
    }
  }

  if (sim(/reserva|emerg(ê|e)ncia|guardar|poupar/)) {
    const alvo = ctx.reservaNecessaria
    blocos.push(`Reserva de emergência sugerida: ${centsToBRL(alvo)} (6× despesas fixas de ${centsToBRL(resumo.fixas)}).`)
    if (resumo.resultado > 0) blocos.push(`Com o excedente atual de ${centsToBRL(resumo.resultado)}/mês, a reserva completa sai em ${Math.ceil(alvo / Math.max(1, resumo.resultado))} meses.`)
    else blocos.push('Hoje o resultado mensal não gera excedente — corte de gastos variáveis é o caminho mais rápido para começar a reserva.')
  }

  if (sim(/gasto|despesa|onde.*(dinheiro|gasto)|apertar|cortar/)) {
    const top = resumo.porCategoria.slice(0, 3)
    blocos.push(top.length ? `Seus maiores gastos do mês: ${top.map((c) => `${c.cat} (${centsToBRL(c.cents)})`).join(', ')}.` : 'Nenhuma despesa registrada neste mês.')
    if (resumo.variaveis > 0) blocos.push(`Cortando 20% dos variáveis você libera ${centsToBRL(Math.round(resumo.variaveis * 0.2))}/mês — direcionar para reserva ou dívidas.`)
  }

  if (sim(/sal(á|a)rio|renda|quanto (posso|posso gastar)/)) {
    if (renda <= 0) blocos.push('Configure sua renda de referência no espaço (editar espaço) para eu calcular quanto pode gastar.')
    else {
      const livre = Math.max(0, renda - resumo.fixas - dividas.parcelaMensal)
      blocos.push(`Renda ${centsToBRL(renda)} − fixas ${centsToBRL(resumo.fixas)} − parcelas ${centsToBRL(dividas.parcelaMensal)} = ${centsToBRL(livre)} disponíveis para variáveis e metas.`)
      blocos.push(`Regra prática: 50% essenciais, 30% estilo de vida, 20% futuro — adaptada ao seu caso: alvo variáveis ≤ ${centsToBRL(Math.round(renda * 0.3))}.`)
    }
  }

  if (sim(/score|sa(ú|u)de|diagn(ó|o)stico|situa(ç|c)(ã|a)o/)) {
    const { score, nivel } = calcularScore(ctx)
    const rotulo = { saudavel: 'saudável', atencao: 'atenção', fragil: 'frágil', critico: 'crítico' }[nivel]
    blocos.push(`Seu score é ${score}/100 — situação ${rotulo}. ${comprometimento != null ? `Comprometimento: ${comprometimento}%.` : ''} Veja o detalhe na aba Diagnóstico.`)
  }

  if (!blocos.length) {
    blocos.push('Posso ajudar com: dívidas (quitação/renegociação), reserva de emergência, análise de gastos, uso da renda e score de saúde. Sobre o que você quer conversar?')
  }
  if (saldoTotal < 0 && !sim(/saldo|caixa/)) {
    blocos.push('Atenção: seu saldo de contas está negativo — resolva isso antes de novos compromissos.')
  }

  return blocos.join('\n\n')
}

export function sugestoesIniciais() {
  return [
    'Onde estou gastando mais?',
    'Como quitar minhas dívidas?',
    'Quanto posso guardar por mês?',
    'Como está meu score de saúde?',
    'Quanto falta para minha reserva?',
  ]
}

export { parcelaPrice, simularQuitacao }
