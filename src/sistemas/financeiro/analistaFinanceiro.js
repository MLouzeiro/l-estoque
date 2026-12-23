// Agente Analista Contábil & Econômico do Financeiro da EMPRESA.
// Lê o resultado de resumoCompleto() (títulos, baixas, contas, DRE, fluxo,
// projeção) e devolve indicadores, score, alertas detalhados e respostas.
// Tudo em CENTAVOS. Funções puras: sem Supabase, sem Date argless.
// Orientação gerencial/educativa: não substitui o contador da empresa.

import { calcularDre, calcularCmvPorMes, centsToBRL, diaDe, mesDe, diasEntre } from './financeiroCalculos'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))
const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(1).replace('.', ',')}%`)
const razao = (a, b) => (b ? a / b : null)

export const NIVEIS_ALERTA = { critico: 0, atencao: 1, info: 2, ok: 3 }
export const ROTULO_NIVEL = { critico: 'Crítico', atencao: 'Atenção', info: 'Informativo', ok: 'Em ordem' }

function mesAnterior(mes, n = 1) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(a, m - 1 - n, 1)
  return mesDe(d)
}

function addDiasStr(dia, n) {
  const d = new Date(`${dia}T12:00:00`)
  d.setDate(d.getDate() + n)
  return diaDe(d)
}

// ---------------------------------------------------------------------------
// INDICADORES
// ---------------------------------------------------------------------------

export function calcularIndicadores(fin, hoje) {
  if (!fin) throw new Error('analista: dados do financeiro ausentes')
  if (!(hoje instanceof Date)) throw new Error('analista: hoje deve ser Date')
  const titulos = fin.titulos || []
  const baixas = fin.baixas || []
  const resumo = fin.resumo || {}
  const hojeStr = diaDe(hoje)
  const mesAtual = mesDe(hoje)
  const mesAnt = mesAnterior(mesAtual)
  const cmvPorMes = calcularCmvPorMes(fin.vendaItens || [])

  const dre = fin.dre && fin.dre.competencia === mesAtual
    ? fin.dre
    : calcularDre({ titulos, baixas, competencia: mesAtual, cmvCompetencia: cmvPorMes.get(mesAtual) || 0 })
  const dreAnt = calcularDre({ titulos, baixas, competencia: mesAnt, cmvCompetencia: cmvPorMes.get(mesAnt) || 0 })

  // Base de análise: mês anterior fechado quando o mês atual ainda tem pouca receita
  const diaDoMes = hoje.getDate()
  const usarAnterior = diaDoMes < 10 && dreAnt.receitaBruta > 0
  const base = usarAnterior ? dreAnt : dre

  const receita = base.receitaBruta
  const custosVariaveis = base.deducoes + base.cmv + base.despesasVariaveis + base.despesasFinanceiras + base.impostos
  const margemContribuicao = receita - custosVariaveis
  const pcMargemContrib = razao(margemContribuicao, receita)
  // Sem despesa fixa lançada o PE daria R$ 0,00 (enganoso): fica sem cálculo
  const pontoEquilibrio = base.despesasFixas > 0 && pcMargemContrib && pcMargemContrib > 0
    ? Math.round(base.despesasFixas / pcMargemContrib)
    : null
  const margemSeguranca = pontoEquilibrio != null && receita > 0 ? (receita - pontoEquilibrio) / receita : null

  // Caixa: média de saídas dos 3 meses fechados (fluxo = últimos 6 meses, o último é o atual)
  const fluxo = fin.fluxo || []
  const fechados = fluxo.filter((l) => l.mes < mesAtual).slice(-3)
  const mediaSaidas = fechados.length ? Math.round(fechados.reduce((a, l) => a + l.saidas, 0) / fechados.length) : 0
  const mediaEntradas = fechados.length ? Math.round(fechados.reduce((a, l) => a + l.entradas, 0) / fechados.length) : 0
  const saldo = resumo.saldoContasTotal ?? resumo.saldoTotal ?? 0
  const coberturaDias = mediaSaidas > 0 ? Math.floor(saldo / (mediaSaidas / 30)) : null
  const queimaMensal = mediaSaidas - mediaEntradas
  const runwayMeses = queimaMensal > 0 && saldo > 0 ? saldo / queimaMensal : null

  // Próximos 30 / 7 dias (títulos em aberto)
  const pagoPorTitulo = new Map()
  for (const b of baixas) {
    if (b.estornada) continue
    pagoPorTitulo.set(b.tituloId, (pagoPorTitulo.get(b.tituloId) || 0) + b.valor)
  }
  const lim30 = addDiasStr(hojeStr, 30)
  const lim7 = addDiasStr(hojeStr, 7)
  let receber30 = 0, pagar30 = 0, pagar7 = 0
  const vencendo7 = []
  for (const t of titulos) {
    if (t.status === 'cancelado' || !t.vencimento) continue
    const restante = t.valor - (pagoPorTitulo.get(t.id) || 0)
    if (restante <= 0 || t.vencimento > lim30) continue
    if (t.tipo === 'receita') {
      if (t.vencimento >= hojeStr) receber30 += restante
    } else {
      pagar30 += restante
      if (t.vencimento <= lim7) { pagar7 += restante; vencendo7.push({ titulo: t, restante }) }
    }
  }
  const liquidezCorrente = razao(saldo + receber30, pagar30)
  const liquidezImediata = razao(saldo, pagar30)

  // Recebíveis
  const aReceberTotal = resumo.aReceberTotal || 0
  const inadimplencia = razao(resumo.aReceberAtrasado || 0, aReceberTotal)
  const agingReceber = resumo.agingReceber || {}
  const atrasoAntigo = (agingReceber['61-90'] || 0) + (agingReceber['90+'] || 0)

  // Atraso médio de recebimento (baixas de receita dos últimos 90 dias)
  const tituloPorId = new Map(titulos.map((t) => [t.id, t]))
  const desde90 = addDiasStr(hojeStr, -90)
  let somaAtraso = 0, nAtraso = 0
  for (const b of baixas) {
    if (b.estornada || !b.data || b.data < desde90) continue
    const t = tituloPorId.get(b.tituloId)
    if (!t || t.tipo !== 'receita' || !t.vencimento) continue
    somaAtraso += Math.max(0, diasEntre(t.vencimento, b.data))
    nAtraso++
  }
  const atrasoMedioRecebimento = nAtraso ? Math.round(somaAtraso / nAtraso) : null

  // Qualidade contábil
  const desdeMes = `${mesAnt}-01`
  const recentes = titulos.filter((t) => t.status !== 'cancelado' && (t.competencia || t.vencimento || '') >= desdeMes)
  const despesasRecentes = recentes.filter((t) => t.tipo === 'despesa')
  const semCategoria = despesasRecentes.filter((t) => !t.grupoDre)
  const baixasSemConta = baixas.filter((b) => !b.estornada && !b.contaId && (b.data || '') >= desdeMes)
  const naoClassificado = (base.despesasPorCategoria || []).find((c) => c.nome === 'Não classificado')?.valor || 0

  // Concentração de despesas
  const cats = base.despesasPorCategoria || []
  const totalCats = cats.reduce((a, c) => a + c.valor, 0)
  const maiorCategoria = cats[0] ? { ...cats[0], peso: razao(cats[0].valor, totalCats) } : null

  // Variação entre os dois últimos meses fechados (caixa)
  const [penultimo, ultimo] = fechados.slice(-2)
  const variacaoEntradas = ultimo && penultimo.entradas > 0 ? (ultimo.entradas - penultimo.entradas) / penultimo.entradas : null
  const variacaoSaidas = ultimo && penultimo.saidas > 0 ? (ultimo.saidas - penultimo.saidas) / penultimo.saidas : null

  // Projeção de saldo
  let saldoProj = saldo
  const projecao = (fin.projecao || []).map((p) => {
    saldoProj += (p.receita || 0) - (p.despesa || 0)
    return { mes: p.mes, receita: p.receita || 0, despesa: p.despesa || 0, saldo: saldoProj }
  })
  const primeiroNegativo = projecao.find((p) => p.saldo < 0) || null

  return {
    competencia: base.competencia,
    usouMesAnterior: usarAnterior,
    dre: base,
    dreAnterior: dreAnt,
    receita,
    margemBruta: razao(base.lucroBruto, receita),
    margemLiquida: razao(base.resultado, receita),
    margemContribuicao,
    pcMargemContrib,
    pontoEquilibrio,
    margemSeguranca,
    pesoFixas: razao(base.despesasFixas, receita),
    pesoCmv: razao(base.cmv, receita),
    pesoImpostos: razao(base.impostos, receita),
    saldo,
    mediaEntradas,
    mediaSaidas,
    coberturaDias,
    queimaMensal,
    runwayMeses,
    receber30,
    pagar30,
    pagar7,
    vencendo7: vencendo7.sort((a, b) => (a.titulo.vencimento < b.titulo.vencimento ? -1 : 1)),
    liquidezCorrente,
    liquidezImediata,
    aReceberTotal,
    aReceberAtrasado: resumo.aReceberAtrasado || 0,
    aPagarAtrasado: resumo.aPagarAtrasado || 0,
    inadimplencia,
    atrasoAntigo,
    atrasoMedioRecebimento,
    qtdSemCategoria: semCategoria.length,
    valorSemCategoria: semCategoria.reduce((a, t) => a + t.valor, 0),
    qtdBaixasSemConta: baixasSemConta.length,
    naoClassificado,
    maiorCategoria,
    variacaoEntradas,
    variacaoSaidas,
    projecao,
    primeiroNegativo,
    semDados: titulos.length === 0,
  }
}

// ---------------------------------------------------------------------------
// SCORE (0–100) por pilares
// ---------------------------------------------------------------------------

function nota(valor, faixas) {
  // faixas: [[limite, pontos], ...] em ordem decrescente de exigência
  if (valor == null) return null
  for (const [lim, pts] of faixas) if (valor >= lim) return pts
  return 0
}

export function calcularScoreEmpresa(ind, alertas = []) {
  const pilares = [
    { id: 'liquidez', nome: 'Liquidez', peso: 25, pontos: nota(ind.liquidezCorrente, [[2, 100], [1.5, 85], [1.2, 70], [1, 50], [0.7, 25]]) ?? (ind.pagar30 === 0 ? 90 : null) },
    { id: 'rentabilidade', nome: 'Rentabilidade', peso: 25, pontos: nota(ind.margemLiquida, [[0.15, 100], [0.1, 85], [0.05, 65], [0, 45], [-0.05, 20]]) },
    { id: 'caixa', nome: 'Reserva de caixa', peso: 20, pontos: nota(ind.coberturaDias, [[90, 100], [60, 85], [30, 65], [15, 40], [7, 20]]) },
    { id: 'recebiveis', nome: 'Recebíveis', peso: 15, pontos: ind.aReceberTotal === 0 ? 100 : nota(1 - (ind.inadimplencia || 0), [[0.97, 100], [0.92, 80], [0.85, 60], [0.75, 35]]) },
    { id: 'contabil', nome: 'Organização contábil', peso: 15, pontos: Math.max(0, 100 - ind.qtdSemCategoria * 8 - ind.qtdBaixasSemConta * 10) },
  ]
  const validos = pilares.filter((p) => p.pontos != null)
  const pesoTotal = validos.reduce((a, p) => a + p.peso, 0)
  let score = pesoTotal ? Math.round(validos.reduce((a, p) => a + p.pontos * p.peso, 0) / pesoTotal) : null
  // Alerta crítico limita a nota: empresa com risco imediato não pode aparecer como "Saudável"
  const criticos = alertas.filter((x) => x.nivel === 'critico').length
  let limitadoPor = null
  if (score != null && criticos) {
    const teto = Math.max(20, 59 - (criticos - 1) * 10)
    if (score > teto) { score = teto; limitadoPor = `Nota limitada por ${criticos} alerta(s) crítico(s)` }
  }
  const faixa = score == null ? 'sem dados'
    : score >= 80 ? 'Saudável' : score >= 60 ? 'Estável' : score >= 40 ? 'Atenção' : 'Crítica'
  return { score, faixa, pilares, limitadoPor }
}

// ---------------------------------------------------------------------------
// ALERTAS
// ---------------------------------------------------------------------------

export function gerarAlertasEmpresa(ind) {
  const a = []
  const add = (nivel, area, titulo, detalhe, acao) => a.push({ id: `${area}-${a.length}`, nivel, area, titulo, detalhe, acao })

  if (ind.semDados) {
    add('info', 'Dados', 'Ainda não há lançamentos suficientes',
      'Sem títulos a pagar/receber o diagnóstico fica vazio.',
      'Registre vendas, despesas e contas fixas para o agente analisar.')
    return a
  }

  // Caixa
  if (ind.saldo < 0) {
    add('critico', 'Caixa', `Saldo consolidado negativo (${fmt(ind.saldo)})`,
      'As contas financeiras somam valor negativo: há pagamentos acima do dinheiro disponível ou saldos iniciais incorretos.',
      'Confira o saldo inicial de cada conta e faça a conciliação bancária.')
  }
  if (ind.pagar7 > 0 && ind.pagar7 > ind.saldo) {
    add('critico', 'Caixa', `Contas dos próximos 7 dias (${fmt(ind.pagar7)}) maiores que o saldo (${fmt(ind.saldo)})`,
      `${ind.vencendo7.length} título(s) vencem até a próxima semana.`,
      'Antecipe recebimentos, negocie prazo com fornecedores ou priorize os pagamentos com multa.')
  }
  if (ind.liquidezCorrente != null && ind.liquidezCorrente < 1) {
    add('critico', 'Liquidez', `Liquidez de 30 dias em ${ind.liquidezCorrente.toFixed(2).replace('.', ',')}`,
      `Saldo + a receber em 30 dias (${fmt(ind.saldo + ind.receber30)}) não cobre o a pagar em 30 dias (${fmt(ind.pagar30)}).`,
      'Abaixo de 1,0 falta dinheiro para honrar o mês. Reveja compras e cobre clientes em atraso.')
  } else if (ind.liquidezCorrente != null && ind.liquidezCorrente < 1.2) {
    add('atencao', 'Liquidez', `Liquidez de 30 dias apertada (${ind.liquidezCorrente.toFixed(2).replace('.', ',')})`,
      'Há dinheiro para pagar o mês, mas com pouca folga.', 'O ideal é ficar acima de 1,5.')
  }
  if (ind.coberturaDias != null && ind.coberturaDias < 15 && ind.saldo >= 0) {
    add(ind.coberturaDias < 7 ? 'critico' : 'atencao', 'Caixa', `Reserva cobre só ${ind.coberturaDias} dia(s) de despesas`,
      `Média de saídas: ${fmt(ind.mediaSaidas)}/mês nos últimos meses fechados.`,
      'Monte capital de giro de pelo menos 30 dias (ideal 60–90) separando um % das vendas.')
  }
  if (ind.queimaMensal > 0 && ind.mediaEntradas > 0) {
    add('atencao', 'Caixa', `Saídas superam entradas em ${fmt(ind.queimaMensal)}/mês`,
      ind.runwayMeses != null ? `No ritmo atual o saldo dura cerca de ${ind.runwayMeses.toFixed(1).replace('.', ',')} mês(es).` : 'O caixa vem diminuindo.',
      'Corte despesas variáveis e reveja preços.')
  }
  if (ind.primeiroNegativo) {
    add('critico', 'Projeção', `Saldo projetado negativo em ${ind.primeiroNegativo.mes.split('-').reverse().join('/')}`,
      `Considerando títulos em aberto e recorrências, o saldo chega a ${fmt(ind.primeiroNegativo.saldo)}.`,
      'Planeje agora: renegocie vencimentos ou programe recebimentos antes dessa data.')
  }

  // Rentabilidade
  if (ind.receita > 0) {
    if (ind.margemLiquida != null && ind.margemLiquida < 0) {
      add('critico', 'Rentabilidade', `Prejuízo na competência ${ind.competencia} (${fmt(ind.dre.resultado)})`,
        `Margem líquida de ${pct(ind.margemLiquida)} sobre receita de ${fmt(ind.receita)}.`,
        'A empresa gasta mais do que fatura. Reveja preços, CMV e despesas fixas.')
    } else if (ind.margemLiquida != null && ind.margemLiquida < 0.05) {
      add('atencao', 'Rentabilidade', `Margem líquida baixa (${pct(ind.margemLiquida)})`,
        'Sobra pouco de cada R$ 100 vendidos.', 'Meta saudável para comércio/alimentação: 8% a 15%.')
    }
    if (ind.pontoEquilibrio != null && ind.receita < ind.pontoEquilibrio) {
      add('critico', 'Rentabilidade', `Faturamento abaixo do ponto de equilíbrio`,
        `Precisa faturar ${fmt(ind.pontoEquilibrio)} para cobrir as despesas fixas; faturou ${fmt(ind.receita)}.`,
        `Faltam ${fmt(ind.pontoEquilibrio - ind.receita)}. Aumente ticket médio/volume ou reduza custos fixos.`)
    } else if (ind.margemSeguranca != null && ind.margemSeguranca < 0.15) {
      add('atencao', 'Rentabilidade', `Margem de segurança pequena (${pct(ind.margemSeguranca)})`,
        `Uma queda de vendas acima disso leva a prejuízo. Ponto de equilíbrio: ${fmt(ind.pontoEquilibrio)}.`,
        'Busque margem de segurança acima de 20%.')
    }
    if (ind.pcMargemContrib != null && ind.pcMargemContrib <= 0) {
      add('critico', 'Custos', 'Margem de contribuição negativa',
        'Os custos variáveis (CMV, taxas, impostos) já consomem toda a receita.', 'Cada venda dá prejuízo: reajuste preços imediatamente.')
    }
    if (ind.pesoCmv != null && ind.pesoCmv > 0.4) {
      add('atencao', 'Custos', `CMV alto: ${pct(ind.pesoCmv)} da receita`,
        'Custo das mercadorias acima de 40% aperta a margem.', 'Em alimentação, a referência é 25%–35%. Reveja ficha técnica, desperdício e fornecedores.')
    }
    if (ind.pesoFixas != null && ind.pesoFixas > 0.45) {
      add('atencao', 'Custos', `Despesas fixas pesam ${pct(ind.pesoFixas)} da receita`,
        `Fixas de ${fmt(ind.dre.despesasFixas)} na competência.`, 'Renegocie aluguel, contratos e assinaturas.')
    }
    if (ind.dre.impostos === 0) {
      add('atencao', 'Contábil', 'Nenhum imposto lançado na competência',
        'Sem provisão de impostos o lucro aparece maior do que é.',
        'Lance o DAS/Simples (ou impostos do seu regime) com categoria de grupo "Impostos". Confirme a alíquota com seu contador.')
    }
  } else {
    add('info', 'Rentabilidade', `Sem receita na competência ${ind.competencia}`,
      'A DRE do mês ainda não tem receitas.', 'Verifique se as vendas estão gerando títulos com competência no mês.')
  }

  if (ind.maiorCategoria && ind.maiorCategoria.peso > 0.4 && ind.maiorCategoria.nome !== 'Não classificado') {
    add('info', 'Custos', `"${ind.maiorCategoria.nome}" concentra ${pct(ind.maiorCategoria.peso)} das despesas`,
      `${fmt(ind.maiorCategoria.valor)} na competência.`, 'Concentração alta é ponto de negociação prioritário.')
  }
  if (ind.variacaoSaidas != null && ind.variacaoSaidas > 0.25) {
    add('atencao', 'Custos', `Saídas de caixa subiram ${pct(ind.variacaoSaidas)} no último mês fechado`,
      'Aumento expressivo em relação ao mês anterior.', 'Veja "Despesas por categoria" para achar a origem.')
  }
  if (ind.variacaoEntradas != null && ind.variacaoEntradas < -0.2) {
    add('atencao', 'Receita', `Entradas caíram ${pct(Math.abs(ind.variacaoEntradas))} no último mês fechado`,
      'Queda relevante de faturamento recebido.', 'Analise sazonalidade, ticket médio e inadimplência.')
  }

  // Recebíveis
  if (ind.inadimplencia != null && ind.inadimplencia > 0.1) {
    add(ind.inadimplencia > 0.25 ? 'critico' : 'atencao', 'Recebíveis', `Inadimplência de ${pct(ind.inadimplencia)}`,
      `${fmt(ind.aReceberAtrasado)} vencidos de ${fmt(ind.aReceberTotal)} a receber.`,
      'Cobre os mais antigos primeiro e exija sinal/pagamento antecipado de novos pedidos.')
  }
  if (ind.atrasoAntigo > 0) {
    add('atencao', 'Recebíveis', `${fmt(ind.atrasoAntigo)} vencidos há mais de 60 dias`,
      'Quanto mais antigo, menor a chance de receber.', 'Negocie acordo ou avalie com o contador a baixa como perda (PDD).')
  }
  if (ind.atrasoMedioRecebimento != null && ind.atrasoMedioRecebimento > 7) {
    add('info', 'Recebíveis', `Clientes pagam em média ${ind.atrasoMedioRecebimento} dia(s) após o vencimento`,
      'Calculado com os recebimentos dos últimos 90 dias.', 'Envie lembrete antes do vencimento e ofereça Pix.')
  }
  if (ind.aPagarAtrasado > 0) {
    add('atencao', 'Caixa', `${fmt(ind.aPagarAtrasado)} em contas a pagar atrasadas`,
      'Atrasos geram multa, juros e podem negativar a empresa.', 'Regularize ou dê baixa se já foram pagas.')
  }

  // Qualidade contábil (base para conciliação e para o contador)
  if (ind.qtdSemCategoria > 0) {
    add('atencao', 'Contábil', `${ind.qtdSemCategoria} despesa(s) sem categoria (${fmt(ind.valorSemCategoria)})`,
      'Sem categoria a DRE joga o valor em "Não classificado" e o contador não consegue enquadrar.',
      'Edite os lançamentos e escolha a categoria (fixa, variável, imposto, CMV…).')
  }
  if (ind.qtdBaixasSemConta > 0) {
    add('atencao', 'Contábil', `${ind.qtdBaixasSemConta} pagamento(s)/recebimento(s) sem conta financeira`,
      'Baixa sem conta não aparece no saldo do banco e impede a conciliação.', 'Informe a conta (Caixa ou Banco/Pix) em cada baixa.')
  }

  if (!a.some((x) => x.nivel === 'critico' || x.nivel === 'atencao')) {
    add('ok', 'Geral', 'Nenhum ponto crítico encontrado', 'Indicadores dentro das faixas recomendadas.', 'Mantenha a conciliação mensal e o lançamento dos impostos em dia.')
  }
  return a.sort((x, y) => NIVEIS_ALERTA[x.nivel] - NIVEIS_ALERTA[y.nivel])
}

// ---------------------------------------------------------------------------
// ANÁLISE COMPLETA + PERGUNTAS
// ---------------------------------------------------------------------------

export function analisarEmpresa(fin, hoje) {
  const indicadores = calcularIndicadores(fin, hoje)
  const alertas = gerarAlertasEmpresa(indicadores)
  const score = calcularScoreEmpresa(indicadores, alertas)
  return { indicadores, score, alertas }
}

const PERGUNTAS = [
  { chave: ['saude', 'saúde', 'como esta', 'como está', 'resumo', 'diagnostico', 'diagnóstico'], titulo: 'Como está a saúde financeira da empresa?', resp: respSaude },
  { chave: ['equilibrio', 'equilíbrio', 'quanto preciso vender', 'faturar'], titulo: 'Quanto preciso faturar para não ter prejuízo?', resp: respEquilibrio },
  { chave: ['caixa', 'dinheiro', 'saldo', 'reserva', 'giro'], titulo: 'Meu caixa aguenta quanto tempo?', resp: respCaixa },
  { chave: ['margem', 'lucro', 'prejuizo', 'prejuízo', 'dre'], titulo: 'Estou tendo lucro de verdade?', resp: respMargem },
  { chave: ['receber', 'inadimpl', 'cliente', 'cobran'], titulo: 'Como estão os recebíveis e a inadimplência?', resp: respRecebiveis },
  { chave: ['concilia', 'extrato', 'banco'], titulo: 'Como faço a conciliação bancária?', resp: respConciliacao },
  { chave: ['contador', 'contabil', 'contábil', 'imposto', 'categoria'], titulo: 'O que preciso organizar para o contador?', resp: respContador },
  { chave: ['custo', 'cortar', 'economizar', 'despesa'], titulo: 'Onde posso cortar custos?', resp: respCustos },
]

export const SUGESTOES_ANALISTA = PERGUNTAS.map((p) => p.titulo)

function respSaude({ indicadores: i, score, alertas }) {
  const crit = alertas.filter((x) => x.nivel === 'critico')
  const at = alertas.filter((x) => x.nivel === 'atencao')
  return [
    `Nota geral: ${score.score ?? '—'}/100 (${score.faixa}).`,
    `Competência analisada: ${i.competencia}${i.usouMesAnterior ? ' (mês anterior fechado, pois o mês atual está no início)' : ''}.`,
    `Receita ${fmt(i.receita)} · resultado ${fmt(i.dre.resultado)} · margem líquida ${pct(i.margemLiquida)}.`,
    `Saldo em contas ${fmt(i.saldo)} · liquidez 30 dias ${i.liquidezCorrente == null ? '—' : i.liquidezCorrente.toFixed(2).replace('.', ',')}.`,
    crit.length ? `Pontos críticos: ${crit.map((x) => x.titulo).join('; ')}.` : 'Nenhum ponto crítico.',
    at.length ? `Pontos de atenção: ${at.length}. Veja a lista de alertas.` : '',
  ].filter(Boolean).join('\n')
}
function respEquilibrio({ indicadores: i }) {
  if (i.pontoEquilibrio == null) return 'Ainda não dá para calcular: preciso de receita e despesas classificadas (fixas e variáveis) na competência.'
  return [
    `Ponto de equilíbrio: ${fmt(i.pontoEquilibrio)} por mês.`,
    `Conta: despesas fixas ${fmt(i.dre.despesasFixas)} ÷ margem de contribuição ${pct(i.pcMargemContrib)}.`,
    `Você faturou ${fmt(i.receita)}; margem de segurança ${pct(i.margemSeguranca)}.`,
    'Margem de contribuição = receita − (CMV + despesas variáveis + taxas + impostos).',
  ].join('\n')
}
function respCaixa({ indicadores: i }) {
  return [
    `Saldo consolidado: ${fmt(i.saldo)}.`,
    i.coberturaDias != null ? `Cobre cerca de ${i.coberturaDias} dia(s) de despesas (média de saídas ${fmt(i.mediaSaidas)}/mês).` : 'Sem histórico de saídas para medir a cobertura.',
    `Próximos 30 dias: entra ${fmt(i.receber30)} e sai ${fmt(i.pagar30)}.`,
    i.runwayMeses != null ? `Com saídas maiores que entradas, o saldo dura ~${i.runwayMeses.toFixed(1).replace('.', ',')} mês(es).` : '',
    i.primeiroNegativo ? `Atenção: a projeção fica negativa em ${i.primeiroNegativo.mes}.` : 'A projeção dos próximos meses não fica negativa.',
  ].filter(Boolean).join('\n')
}
function respMargem({ indicadores: i }) {
  const d = i.dre
  return [
    `DRE ${i.competencia}: receita ${fmt(d.receitaBruta)} − deduções ${fmt(d.deducoes)} − CMV ${fmt(d.cmv)} = lucro bruto ${fmt(d.lucroBruto)} (${pct(i.margemBruta)}).`,
    `− fixas ${fmt(d.despesasFixas)} − variáveis ${fmt(d.despesasVariaveis)} − financeiras ${fmt(d.despesasFinanceiras)} − impostos ${fmt(d.impostos)}.`,
    `= resultado ${fmt(d.resultado)} (margem líquida ${pct(i.margemLiquida)}).`,
    d.impostos === 0 ? 'Obs.: sem imposto lançado, o lucro real é menor.' : '',
  ].filter(Boolean).join('\n')
}
function respRecebiveis({ indicadores: i }) {
  return [
    `A receber: ${fmt(i.aReceberTotal)}, dos quais ${fmt(i.aReceberAtrasado)} vencidos (${pct(i.inadimplencia)}).`,
    i.atrasoAntigo ? `${fmt(i.atrasoAntigo)} estão vencidos há mais de 60 dias.` : '',
    i.atrasoMedioRecebimento != null ? `Atraso médio de pagamento dos clientes: ${i.atrasoMedioRecebimento} dia(s).` : '',
    'Dica: cobre por ordem de antiguidade e peça sinal em encomendas.',
  ].filter(Boolean).join('\n')
}
function respConciliacao({ indicadores: i }) {
  return [
    'Na aba "Conciliação bancária": 1) escolha a conta (ex.: Banco/Pix); 2) envie o extrato OFX ou CSV do banco; 3) informe o saldo final do extrato.',
    'O sistema casa cada linha do extrato com as baixas pelo valor e data (até 3 dias de diferença) e mostra o que está só no banco e só no sistema.',
    'Lance no sistema o que só aparece no banco (tarifas, rendimentos, Pix sem pedido) e revise o que só está no sistema (baixa em conta errada ou data errada).',
    i.qtdBaixasSemConta ? `Antes, corrija ${i.qtdBaixasSemConta} baixa(s) sem conta: elas não entram na conciliação.` : '',
  ].filter(Boolean).join('\n')
}
function respContador({ indicadores: i }) {
  return [
    'Checklist mensal para o contador:',
    `• Categorizar despesas (${i.qtdSemCategoria} pendente(s)).`,
    `• Informar a conta em todas as baixas (${i.qtdBaixasSemConta} pendente(s)).`,
    '• Conciliar cada conta bancária com o extrato e exportar o relatório.',
    `• Lançar impostos da competência${i.dre.impostos === 0 ? ' (nenhum lançado ainda)' : ''}.`,
    '• Enviar notas fiscais emitidas/recebidas e a DRE do mês.',
  ].join('\n')
}
function respCustos({ indicadores: i }) {
  const top = (i.dre.despesasPorCategoria || []).slice(0, 3)
  return [
    top.length ? `Maiores despesas: ${top.map((c) => `${c.nome} ${fmt(c.valor)}`).join(' · ')}.` : 'Sem despesas categorizadas na competência.',
    i.pesoCmv != null ? `CMV ${pct(i.pesoCmv)} da receita · fixas ${pct(i.pesoFixas)}.` : '',
    'Comece pelas maiores categorias: renegociar 10% nelas rende mais que cortar várias pequenas.',
  ].filter(Boolean).join('\n')
}

export function responderAnalista(pergunta, analise) {
  if (!analise) return 'Carregando os dados do financeiro…'
  const q = String(pergunta || '').toLowerCase()
  const achada = PERGUNTAS.find((p) => p.titulo.toLowerCase() === q) || PERGUNTAS.find((p) => p.chave.some((c) => q.includes(c)))
  if (!achada) {
    return `Posso responder sobre: ${SUGESTOES_ANALISTA.join(' · ')}`
  }
  return achada.resp(analise)
}
