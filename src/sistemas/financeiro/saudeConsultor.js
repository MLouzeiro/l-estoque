// Motor de regras do Consultor & Diagnóstico — determinístico, sem IA simulada.
// Tudo em centavos (money.js). Aviso ao usuário: respostas baseadas em regras.

import { toCents, centsToBRL } from '../../utils/money'
import {
  resumoPeriodo, resumoDividas, comprometimentoRenda, saldoContas,
  simularQuitacao, parcelaPrice,
} from './saudeCalculos'
import {
  rotuloMes, simularObjetivo, distribuirRendaExtra, orcamentoVsRealizado,
} from './saudeInteligencia'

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
export function construirContexto({ espaco, transacoes, dividas, contas, metas, orcamentos, mesStr, saldoTotalOficial }) {
  const renda = toCents(espaco?.renda_referencia || 0)
  const resumo = resumoPeriodo(transacoes, mesStr + '-01', mesStr + '-31')
  const dv = resumoDividas(dividas)
  const saldoTotal = saldoTotalOficial != null
    ? saldoTotalOficial
    : (saldoContas(contas, transacoes) || []).reduce((acc, c) => acc + c.saldo, 0)
  const livreMensal = renda > 0 ? renda - resumo.fixas - dv.parcelaMensal : resumo.resultado
  return {
    espaco, renda, resumo, dividas: dv, saldoTotal,
    metas: metas || [],
    orcamentos: orcamentos || [],
    livreMensal,
    reservaNecessaria: resumo.fixas * 6,
  }
}

// Consultor: resposta a uma pergunta do usuário, por regras
export function gerarResposta(pergunta, ctx, analise = null) {
  const q = (pergunta || '').toLowerCase()
  const { renda, resumo, dividas, saldoTotal, metas } = ctx
  const comprometimento = comprometimentoRenda(renda, dividas.parcelaMensal, resumo.fixas)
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

  if (analise && sim(/fluxo|caixa|proje(ç|c)(ã|a)o|pr(ó|o)ximos? meses|saldo futuro|vou ter/)) {
    const f = analise.fluxo
    blocos.push(`Saldo projetado em 6 meses: ${centsToBRL(f.rows[f.rows.length - 1]?.saldoProjetado || 0)}. Base: média de ${f.baseMeses} mês(es) — receitas ${centsToBRL(f.mediaReceitas)} e despesas ${centsToBRL(f.mediaDespesas)} por mês, além de ${centsToBRL(f.parcelasDividas)} de parcelas.`)
    if (f.primeiroSaldoNegativo) blocos.push(`Atenção: a projeção fica negativa em ${rotuloMes(f.primeiroSaldoNegativo.mes)} (${centsToBRL(f.primeiroSaldoNegativo.saldo)}).`)
    else blocos.push('Na janela projetada não há saldo negativo, considerando as médias e parcelas atuais.')
    blocos.push('Estimativa determinística, não garantia. Veja detalhes na aba Fluxo Financeiro.')
  }

  if (analise && sim(/alerta|recomenda|prioridade|o que fazer|urgente|risco/)) {
    const recs = analise.recomendacoes || []
    if (!recs.length) blocos.push('Nenhuma recomendação prioritária com os dados atuais.')
    else {
      const top = recs.slice(0, 3)
      blocos.push('Recomendações prioritárias:\n' + top.map((r, i) => `${i + 1}. ${r.titulo} — ${r.motivo} Ação: ${r.acao}`).join('\n'))
      blocos.push('Cada recomendação traz impacto estimado, prazo e confiança na aba Alertas. Nada é alterado automaticamente.')
    }
  }

  if (sim(/or(ç|c)amento|teto|limite de gasto|planejad/)) {
    const o = analise?.orcamento || orcamentoVsRealizado([], ctx.orcamentos, analise?.mes || new Date().toISOString().slice(0, 7))
    if (!o.rows.some((r) => r.planejado > 0)) {
      blocos.push('Nenhum orçamento mensal definido ainda. Na aba Fluxo Financeiro você compara o realizado por categoria e pode gravar tetos (após a migration 012).')
    } else {
      const estouro = o.rows.filter((r) => r.status === 'estouro' || r.status === 'atencao')
      blocos.push(`Orçamento do mês: planejado ${centsToBRL(o.totalPlanejado)}, realizado ${centsToBRL(o.totalRealizado)}.`)
      blocos.push(estouro.length
        ? `Categorias em atenção/estouro: ${estouro.map((r) => `${r.categoria} (${r.uso}% do teto)`).join(', ')}.`
        : 'Nenhuma categoria estourou o teto até agora.')
    }
  }

  if (sim(/meta|objetivo|sonho|juntar|comprar|viagem|casa|carro/)) {
    const ativas = (metas || ctx.metas || []).filter((m) => m.status === 'ativa')
    if (!ativas.length) blocos.push('Você ainda não tem objetivos ativos. Cadastre um objetivo com prazo e aporte para eu simular cenários.')
    else {
      for (const m of ativas.slice(0, 3)) {
        const s = simularObjetivo(m, ctx)
        blocos.push(`${m.nome}: ${centsToBRL(s.atual)} de ${centsToBRL(s.alvo)} (${s.progresso}%). ${s.falta === 0 ? 'Concluído.' : `Faltam ${centsToBRL(s.falta)}; no aporte planejado de ${centsToBRL(s.aportePlanejado)}/mês, conclusão em ${s.mesesNoPlano ?? '—'} mês(es).`}`)
      }
    }
  }

  if (analise && sim(/renda extra|extra|freela|bico|bonus|b(ô|o)nus/)) {
    const extra = analise.mesExtra || 0
    if (extra <= 0) blocos.push('Não identifiquei receita marcada como fonte "extra" neste mês. Se recebeu, registre com fonte Extra em Meu Dinheiro.')
    else {
      const d = distribuirRendaExtra({ valor: extra, ctx, analise, metas: metas || ctx.metas || [] })
      blocos.push(`Renda extra identificada: ${centsToBRL(extra)}. Distribuição sugerida pela ordem caixa → reserva → dívidas caras → objetivos:`)
      blocos.push(d.alocacoes.map((a) => `• ${a.destino}: ${centsToBRL(a.valor)} — ${a.motivo}`).join('\n'))
      blocos.push('Ajuste as proporções na aba Objetivos antes de movimentar qualquer valor.')
    }
  }

  if (analise && sim(/cart(ã|a)o|limite|investimento|reserva financeira|render/)) {
    const cartoes = analise.cartoes || []
    if (cartoes.length) blocos.push(`Cartões: ${cartoes.map((c) => `${c.nome} usa ${centsToBRL(c.usado)} de ${centsToBRL(c.limite)}${c.usoPct == null ? '' : ` (${c.usoPct}%)`}`).join('; ')}.`)
    const inv = analise.investimentos
    if (inv && inv.total > 0) blocos.push(`Investimentos/reserva: ${centsToBRL(inv.total)} — renda fixa ${centsToBRL(inv.rendaFixa)}, renda variável ${centsToBRL(inv.rendaVariavel)}.`)
    if (!cartoes.length && (!inv || inv.total === 0)) blocos.push('Nenhum cartão ou investimento cadastrado. Cadastre em Meu Dinheiro para acompanhar limites e classes.')
  }

  if (!blocos.length) {
    blocos.push('Posso ajudar com: fluxo e projeção de caixa, alertas prioritários, orçamento, dívidas, reserva, objetivos, renda extra, cartões/investimentos e score de saúde. Sobre o que você quer conversar?')
  }
  if (saldoTotal < 0 && !sim(/saldo|caixa/)) {
    blocos.push('Atenção: seu saldo de contas está negativo — resolva isso antes de novos compromissos.')
  }

  return blocos.join('\n\n')
}

export function sugestoesIniciais() {
  return [
    'Como está meu fluxo dos próximos meses?',
    'Quais são minhas prioridades agora?',
    'Onde estou gastando mais?',
    'Como estão meus objetivos?',
    'Como distribuir uma renda extra?',
    'Como está meu score de saúde?',
  ]
}

export { parcelaPrice, simularQuitacao }
