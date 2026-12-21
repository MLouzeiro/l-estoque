// Motor determinístico de Inteligência Financeira Contínua.
// Regras:
//  - entradas vindas do banco em REAIS; cálculos internos em CENTAVOS inteiros.
//  - nenhuma chamada de rede, nenhuma IA generativa, nenhuma transação automática.
//  - toda recomendação expõe motivo, dados usados, impacto, prazo, confiança e ação.
//  - projeções são estimativas; não representam garantia de resultado.

import { toCents, centsToBRL } from '../../utils/money'
import {
  resumoDividas, saldoContas, comprometimentoRenda, simularQuitacao,
} from './saudeCalculos'
import { diaFortaleza } from '../../utils/data'

export { centsToBRL }

export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const PRIORIDADE_PESO = { alta: 0, media: 1, baixa: 2 }
export const CATEGORIAS_OBJETIVO = [
  ['reserva', 'Reserva de emergência'],
  ['guardar', 'Guardar dinheiro'],
  ['veiculo', 'Comprar veículo'],
  ['casa', 'Comprar casa/terreno'],
  ['reforma', 'Reformar imóvel'],
  ['divida', 'Quitar dívidas'],
  ['viagem', 'Viagem'],
  ['investimento', 'Investimentos'],
  ['outro', 'Outro objetivo'],
]

const cent = (v) => {
  try {
    if (v === null || v === undefined || v === '') return 0
    return toCents(v)
  } catch {
    return 0
  }
}
const r2 = (n) => Math.round(Number(n) || 0)
const pct2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const max0 = (n) => Math.max(0, r2(n))

export function mesDeData(v) {
  if (!v) return null
  const s = String(v)
  return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : null
}

export function addMeses(mes, delta) {
  const [y, m] = String(mes).split('-').map(Number)
  const d = new Date(y, (m || 1) - 1 + Number(delta || 0), 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function rotuloMes(mes) {
  const [y, m] = String(mes).split('-').map(Number)
  if (!y || !m) return String(mes || '')
  return `${MESES_CURTOS[m - 1]}/${String(y).slice(2)}`
}

export function addDias(dia, delta) {
  const d = new Date(`${dia}T12:00:00`)
  d.setDate(d.getDate() + Number(delta || 0))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function diasAte(hoje, alvo) {
  if (!alvo) return null
  const a = new Date(`${hoje}T12:00:00`)
  const b = new Date(`${alvo}T12:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  return Math.ceil((b - a) / 86400000)
}

// ---------------------------------------------------------------------------
// Agregações básicas
// ---------------------------------------------------------------------------

export function realizadoMes(transacoes, mes) {
  let receitas = 0
  let despesas = 0
  let fixas = 0
  let variaveis = 0
  let extra = 0
  let count = 0
  for (const t of transacoes || []) {
    if (!t.data || String(t.data).slice(0, 7) !== mes) continue
    if (t.efetivada === false) continue
    const v = cent(t.valor)
    count += 1
    if (t.tipo === 'receita') {
      receitas += v
      if (t.fonte === 'extra') extra += v
    } else {
      despesas += v
      if (t.classificacao === 'fixa') fixas += v
      else variaveis += v
    }
  }
  return { mes, rotulo: rotuloMes(mes), receitas, despesas, fixas, variaveis, extra, resultado: receitas - despesas, count }
}

export function serieRealizada(transacoes, hojeMes, meses = 6) {
  const linhas = []
  for (let i = meses - 1; i >= 0; i--) {
    linhas.push(realizadoMes(transacoes, addMeses(hojeMes, -i)))
  }
  return linhas
}

export function saldoAtual(contas, transacoes) {
  return r2((saldoContas(contas, transacoes) || []).reduce((acc, c) => acc + c.saldo, 0))
}

export function contasFuturas(transacoes, hoje, dias = 60) {
  const limite = addDias(hoje, dias)
  const previstas = (transacoes || []).filter((t) => t.efetivada === false && t.data)
  const vencidas = previstas
    .filter((t) => t.data < hoje)
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((t) => ({ ...t, valorCents: cent(t.valor) }))
  const futuras = previstas
    .filter((t) => t.data >= hoje && t.data <= limite)
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((t) => ({ ...t, valorCents: cent(t.valor) }))
  const somar = (lista, tipo) => lista.filter((t) => t.tipo === tipo).reduce((acc, t) => acc + t.valorCents, 0)
  return {
    vencidas,
    futuras,
    vencidasReceita: somar(vencidas, 'receita'),
    vencidasDespesa: somar(vencidas, 'despesa'),
    futurasReceita: somar(futuras, 'receita'),
    futurasDespesa: somar(futuras, 'despesa'),
    janelaDias: dias,
    limite,
  }
}

// ---------------------------------------------------------------------------
// Fluxo e projeção
// ---------------------------------------------------------------------------

export function projetarFluxo({ contas, transacoes, dividas, hojeMes, meses = 6, baseMeses = 3 }) {
  const saldoInicial = saldoAtual(contas, transacoes)
  const anteriores = []
  for (let i = baseMeses; i >= 1; i--) {
    anteriores.push(realizadoMes(transacoes, addMeses(hojeMes, -i)))
  }
  const comDados = anteriores.filter((m) => m.count > 0)
  const amostra = comDados.length ? comDados : [realizadoMes(transacoes, hojeMes)]
  const divisor = Math.max(1, amostra.length)
  const mediaReceitas = r2(amostra.reduce((a, m) => a + m.receitas, 0) / divisor)
  const mediaDespesas = r2(amostra.reduce((a, m) => a + m.despesas, 0) / divisor)
  const dv = resumoDividas(dividas)
  const parcelasDividas = dv.parcelaMensal

  const rows = []
  let saldo = saldoInicial
  let menorSaldo = saldoInicial
  let primeiroSaldoNegativo = null
  let totalPrevistoReceitas = 0
  let totalPrevistoDespesas = 0

  for (let i = 0; i < meses; i++) {
    const mes = addMeses(hojeMes, i)
    let agendadaReceita = 0
    let agendadaDespesa = 0
    for (const t of transacoes || []) {
      if (t.efetivada !== false || !t.data || String(t.data).slice(0, 7) !== mes) continue
      if (t.tipo === 'receita') agendadaReceita += cent(t.valor)
      else agendadaDespesa += cent(t.valor)
    }
    const receita = Math.max(mediaReceitas, agendadaReceita)
    const despesa = Math.max(mediaDespesas, agendadaDespesa) + parcelasDividas
    const resultado = receita - despesa
    saldo += resultado
    if (saldo < menorSaldo) menorSaldo = saldo
    if (!primeiroSaldoNegativo && saldo < 0) primeiroSaldoNegativo = { mes, saldo }
    totalPrevistoReceitas += receita
    totalPrevistoDespesas += despesa
    rows.push({
      mes, rotulo: rotuloMes(mes), receita, despesa, resultado,
      parcelasDividas, saldoProjetado: saldo,
      agendadaReceita, agendadaDespesa,
    })
  }

  return {
    saldoInicial, mediaReceitas, mediaDespesas, parcelasDividas,
    baseMeses: amostra.length, baseInsuficiente: comDados.length === 0,
    rows, menorSaldo, primeiroSaldoNegativo,
    totalPrevistoReceitas, totalPrevistoDespesas,
  }
}

// ---------------------------------------------------------------------------
// Orçamento, variações, investimentos e cartões
// ---------------------------------------------------------------------------

export function orcamentoVsRealizado(transacoes, orcamentos, mes) {
  const realizadas = new Map()
  for (const t of transacoes || []) {
    if (t.tipo !== 'despesa' || t.efetivada === false) continue
    if (!t.data || String(t.data).slice(0, 7) !== mes) continue
    const cat = t.categoria || 'Outros'
    realizadas.set(cat, (realizadas.get(cat) || 0) + cent(t.valor))
  }
  const planejadas = new Map()
  for (const o of orcamentos || []) {
    if (!o || o.mes !== mes) continue
    const cat = o.categoria || 'Outros'
    planejadas.set(cat, (planejadas.get(cat) || 0) + cent(o.valor_planejado))
  }
  const categorias = new Set([...realizadas.keys(), ...planejadas.keys()])
  const rows = [...categorias].map((categoria) => {
    const planejado = planejadas.get(categoria) || 0
    const realizado = realizadas.get(categoria) || 0
    const variacao = realizado - planejado
    const uso = planejado > 0 ? pct2((realizado / planejado) * 100) : null
    let status = 'sem_orcamento'
    if (planejado > 0) status = uso > 110 ? 'estouro' : uso > 100 ? 'atencao' : 'ok'
    return { categoria, planejado, realizado, variacao, uso, status }
  }).sort((a, b) => {
    const ordem = { estouro: 0, atencao: 1, ok: 2, sem_orcamento: 3 }
    return ordem[a.status] - ordem[b.status] || b.realizado - a.realizado
  })
  return {
    mes,
    rows,
    totalPlanejado: rows.reduce((a, r) => a + r.planejado, 0),
    totalRealizado: rows.reduce((a, r) => a + r.realizado, 0),
    estouros: rows.filter((r) => r.status === 'estouro').length,
  }
}

export function variacaoDespesas(transacoes, hojeMes, baseMeses = 3) {
  const atual = new Map()
  for (const t of transacoes || []) {
    if (t.tipo !== 'despesa' || t.efetivada === false) continue
    if (!t.data || String(t.data).slice(0, 7) !== hojeMes) continue
    const cat = t.categoria || 'Outros'
    atual.set(cat, (atual.get(cat) || 0) + cent(t.valor))
  }
  const bases = []
  for (let i = baseMeses; i >= 1; i--) bases.push(realizadoMes(transacoes, addMeses(hojeMes, -i)))
  const mesesValidos = Math.max(1, bases.filter((b) => b.count > 0).length)
  const basePorCategoria = new Map()
  for (const b of bases) {
    for (const t of transacoes || []) {
      if (t.tipo !== 'despesa' || t.efetivada === false) continue
      if (!t.data || String(t.data).slice(0, 7) !== b.mes) continue
      const cat = t.categoria || 'Outros'
      basePorCategoria.set(cat, (basePorCategoria.get(cat) || 0) + cent(t.valor))
    }
  }
  const rows = [...atual.entries()].map(([categoria, valorAtual]) => {
    const mediaBase = r2((basePorCategoria.get(categoria) || 0) / mesesValidos)
    const diferenca = valorAtual - mediaBase
    const variacaoPct = mediaBase > 0 ? pct2((diferenca / mediaBase) * 100) : null
    return {
      categoria, atual: valorAtual, mediaBase, diferenca, variacaoPct,
      nova: mediaBase === 0 && valorAtual >= 5000,
      relevante: diferenca >= 5000 && (variacaoPct == null || variacaoPct >= 20),
    }
  }).sort((a, b) => b.diferenca - a.diferenca)
  return { mes: hojeMes, mesesBase: mesesValidos, rows, relevantes: rows.filter((r) => r.relevante) }
}

export function resumoInvestimentos(contas, transacoes) {
  const saldos = saldoContas(contas, transacoes) || []
  const inv = saldos.filter((c) => c.tipo === 'investimento' || c.tipo === 'reserva')
  const rendaFixa = inv.filter((c) => c.classe_investimento === 'renda_fixa' || c.tipo === 'reserva')
  const rendaVariavel = inv.filter((c) => c.classe_investimento === 'renda_variavel')
  const semClasse = inv.filter((c) => c.tipo === 'investimento' && !c.classe_investimento)
  const soma = (l) => l.reduce((a, c) => a + c.saldo, 0)
  return {
    total: soma(inv), rendaFixa: soma(rendaFixa), rendaVariavel: soma(rendaVariavel),
    semClasse: soma(semClasse), contas: inv,
  }
}

export function resumoCartoes(contas, transacoes) {
  const saldos = saldoContas(contas, transacoes) || []
  return saldos.filter((c) => c.tipo === 'cartao_credito').map((c) => {
    const limite = cent(c.limite_cartao)
    const usado = Math.abs(Math.min(0, c.saldo))
    return {
      ...c, limite, usado, disponivel: Math.max(0, limite - usado),
      usoPct: limite > 0 ? pct2((usado / limite) * 100) : null,
    }
  })
}

// ---------------------------------------------------------------------------
// Proveniência / atualização dos dados
// ---------------------------------------------------------------------------

function maiorData(valores) {
  let max = null
  for (const v of valores || []) {
    if (!v) continue
    const s = String(v)
    if (!max || s > max) max = s
  }
  return max
}

export function proveniencia(dados = {}) {
  const transacoes = dados.transacoes || []
  const dividas = dados.dividas || []
  const contas = dados.contas || []
  const metas = dados.metas || []
  const origens = {}
  for (const t of transacoes) {
    const o = t.origem || 'manual'
    origens[o] = (origens[o] || 0) + 1
  }
  const criados = [
    ...transacoes.map((t) => t.created_at),
    ...dividas.map((d) => d.created_at),
    ...contas.map((c) => c.created_at),
    ...metas.map((m) => m.created_at || m.atualizado_em),
  ]
  return {
    ultimaAtualizacao: maiorData(criados) || dados.atualizado_em || null,
    ultimaMovimentacao: maiorData(transacoes.map((t) => t.data)),
    origens: Object.entries(origens).map(([origem, total]) => ({ origem, total })).sort((a, b) => b.total - a.total),
    fontes: [
      { nome: 'Lançamentos manuais', total: transacoes.length },
      { nome: 'Contas', total: contas.length },
      { nome: 'Dívidas', total: dividas.length },
      { nome: 'Objetivos', total: metas.length },
    ],
  }
}

// ---------------------------------------------------------------------------
// Distribuição de renda extra
// ---------------------------------------------------------------------------

export function distribuirRendaExtra({ valor, ctx, analise, metas = [] }) {
  let restante = max0(cent(valor))
  const alocacoes = []
  const push = (destino, v, motivo) => {
    const valorAloc = Math.min(restante, max0(v))
    if (valorAloc <= 0) return
    restante -= valorAloc
    alocacoes.push({ destino, valor: valorAloc, motivo })
  }

  const deficit = analise?.fluxo?.menorSaldo < 0 ? -analise.fluxo.menorSaldo : 0
  if (deficit > 0) push('Cobertura de caixa', deficit, 'Evita saldo negativo na projeção dos próximos meses.')

  const reservaMinima = max0((ctx?.resumo?.fixas || 0) * 3)
  const reservaGap = Math.max(0, reservaMinima - max0(ctx?.saldoTotal || 0))
  if (reservaGap > 0) push('Reserva de emergência', reservaGap, 'Primeiro colchão de 3× as despesas fixas antes de novos compromissos.')

  const dividas = (ctx?.dividas?.lista || []).filter((d) => d.situacao === 'ativa' || d.situacao === 'inadimplente')
    .map((d) => ({ ...d, _saldo: simularQuitacao(d).saldo, _juros: Number(d.juros_mensal) || 0 }))
    .sort((a, b) => b._juros - a._juros)
  for (const d of dividas) {
    push(`Quitar ${d.instituicao}`, d._saldo, `Prioridade por custo: ${d._juros.toFixed(2)}% ao mês. Simule a economia antes de decidir.`)
  }

  const metasAtivas = (metas || []).filter((m) => m.status === 'ativa')
    .sort((a, b) => (PRIORIDADE_PESO[a.prioridade] ?? 1) - (PRIORIDADE_PESO[b.prioridade] ?? 1))
  for (const m of metasAtivas) {
    const gap = Math.max(0, cent(m.valor_alvo) - cent(m.valor_atual))
    push(`Objetivo: ${m.nome}`, gap, `Prioridade ${m.prioridade || 'média'} e faltam ${centsToBRL(gap)} para a meta.`)
  }

  if (restante > 0) push('Reserva adicional', restante, 'Mantenha em liquidez; rendimentos futuros não são garantidos.')

  return { valor: max0(cent(valor)), alocacoes, sobra: restante }
}

// ---------------------------------------------------------------------------
// Objetivos: simulação e estratégia
// ---------------------------------------------------------------------------

export function simularObjetivo(meta, ctx, overrides = {}) {
  const alvo = max0(cent(meta?.valor_alvo))
  const atual = max0(cent(meta?.valor_atual))
  const falta = Math.max(0, alvo - atual)
  const hoje = overrides.hoje || diaFortaleza()
  const livre = max0(overrides.livre != null ? overrides.livre : (ctx?.livreMensal != null ? ctx.livreMensal : ctx?.resumo?.resultado))
  const prazoMeses = overrides.prazoMeses != null
    ? Math.max(0, Math.round(Number(overrides.prazoMeses) || 0))
    : (meta?.prazo ? Math.max(0, Math.ceil((diasAte(hoje, meta.prazo) || 0) / 30.44)) : null)
  const necessario = prazoMeses && prazoMeses > 0 ? Math.ceil(falta / prazoMeses) : null
  const aporteInformado = overrides.aporteMensal != null ? max0(cent(overrides.aporteMensal)) : max0(cent(meta?.aporte_mensal))
  const aportePlanejado = aporteInformado || necessario || Math.min(livre, falta)
  const mesesNoPlano = aportePlanejado > 0 ? Math.ceil(falta / aportePlanejado) : null
  const mesesNoLivre = livre > 0 ? Math.ceil(falta / livre) : null
  const comprometePct = livre > 0 ? pct2((aportePlanejado / livre) * 100) : null
  const viavel = falta === 0 ? true : (aportePlanejado > 0 && livre > 0 && aportePlanejado <= livre)
  const cabeNoPrazo = prazoMeses != null ? (falta === 0 || (mesesNoPlano != null && mesesNoPlano <= prazoMeses)) : null
  const mesConclusao = mesesNoPlano != null ? addMeses(hoje.slice(0, 7), mesesNoPlano) : null
  const progresso = alvo > 0 ? Math.min(100, pct2((atual / alvo) * 100)) : 0

  const cenarios = []
  if (necessario != null && prazoMeses > 0) {
    cenarios.push({ chave: 'prazo', nome: 'Dentro do prazo', aporteMensal: necessario, meses: prazoMeses, viavel: necessario <= livre })
  }
  cenarios.push({ chave: 'planejado', nome: 'Aporte planejado', aporteMensal: aportePlanejado, meses: mesesNoPlano, viavel })
  if (livre > 0) {
    const aporteLivre = Math.min(livre, falta)
    cenarios.push({ chave: 'ritmo', nome: 'Ritmo que cabe no caixa', aporteMensal: aporteLivre, meses: falta > 0 ? Math.ceil(falta / Math.max(1, aporteLivre)) : 0, viavel: true })
  }
  if (mesesNoLivre != null && mesesNoPlano != null && mesesNoLivre !== mesesNoPlano) {
    cenarios.push({ chave: 'alternativo', nome: 'Prazo alternativo', aporteMensal: falta > 0 ? Math.ceil(falta / Math.max(1, mesesNoLivre)) : 0, meses: mesesNoLivre, viavel: true })
  }

  return {
    alvo, atual, falta, progresso, livre, necessario, aportePlanejado,
    mesesNoPlano, mesesNoLivre, prazoMeses, comprometePct, viavel, cabeNoPrazo,
    mesConclusao, cenarios,
    aviso: 'Simulação determinística com os dados informados; não há garantia de rentabilidade ou de prazo.',
  }
}

export function estrategiaObjetivo(meta, ctx, sim) {
  const passos = []
  if (!sim) return { resumo: 'Sem dados suficientes para simular.', passos }
  if (sim.falta === 0) {
    return { resumo: 'Objetivo concluído com os valores registrados.', passos: ['Mantenha o histórico de aportes para auditoria.'] }
  }
  if (sim.viavel) {
    passos.push(`Reserve ${centsToBRL(sim.aportePlanejado)} por mês, preferencialmente logo após receber a renda.`)
    passos.push(`Isso compromete ${sim.comprometePct == null ? '—' : `${sim.comprometePct}%`} do seu fluxo mensal livre (${centsToBRL(sim.livre)}).`)
  } else {
    passos.push(`O aporte necessário supera o fluxo livre mensal estimado. Ajuste o prazo, reduza o valor-alvo ou aumente a renda.`)
    if (sim.necessario != null) passos.push(`Para o prazo atual seriam necessários ${centsToBRL(sim.necessario)}/mês.`)
  }
  if (ctx?.reservaNecessaria && ctx.saldoTotal < ctx.reservaNecessaria) {
    passos.push(`Antes de acelerar este objetivo, priorize a reserva de emergência (referência: ${centsToBRL(ctx.reservaNecessaria)}).`)
  }
  if (ctx?.dividas?.parcelaMensal > 0) {
    passos.push('Não aumente aportes se as parcelas de dívida já comprometem mais de 30% da renda.')
  }
  passos.push('Registre cada aporte no histórico. Rendimentos só devem ser lançados quando efetivamente recebidos.')
  return { resumo: sim.viavel ? 'Meta compatível com o fluxo estimado.' : 'Meta exige ajuste para caber no fluxo.', passos }
}

// ---------------------------------------------------------------------------
// Recomendações estruturadas
// ---------------------------------------------------------------------------

export function gerarRecomendacoes({ ctx, analise, metas = [] }) {
  const lista = []
  if (!ctx || !analise) return lista
  const mes = analise.mes
  const renda = ctx.renda || 0
  const fixas = ctx.resumo?.fixas || 0
  const parcelas = ctx.dividas?.parcelaMensal || 0
  const livre = max0(ctx.livreMensal != null ? ctx.livreMensal : (renda > 0 ? renda - fixas - parcelas : ctx.resumo?.resultado))
  const compromet = comprometimentoRenda(renda, parcelas, fixas)
  const add = (rec) => lista.push(rec)

  if (analise.futuras.vencidas.length) {
    add({
      chave: `contas-vencidas-${mes}`, tipo: 'contas_vencidas', severidade: 'critico',
      titulo: 'Contas previstas já vencidas',
      motivo: `Existem ${analise.futuras.vencidas.length} lançamento(s) marcados como previstos com data anterior a hoje.`,
      dados: [
        { rotulo: 'Total vencido', valor: centsToBRL(analise.futuras.vencidasDespesa - analise.futuras.vencidasReceita) },
        { rotulo: 'Lançamentos', valor: String(analise.futuras.vencidas.length) },
      ],
      impacto: { valor: Math.max(0, analise.futuras.vencidasDespesa), texto: 'Risco de multa/juros e de distorcer o caixa realizado.' },
      prazo: 'Imediato', confianca: 0.95,
      acaoTab: 'dinheiro', acao: 'Abra Meu Dinheiro, confirme os pagamentos e atualize a data/efetivação.',
    })
  }

  if (analise.fluxo.primeiroSaldoNegativo) {
    const p = analise.fluxo.primeiroSaldoNegativo
    add({
      chave: `saldo-negativo-${p.mes}`, tipo: 'saldo_negativo', severidade: 'critico',
      titulo: 'Risco de saldo negativo na projeção',
      motivo: `Com a média dos últimos ${analise.fluxo.baseMeses} mês(es) e as parcelas de dívidas, o saldo projetado fica negativo em ${rotuloMes(p.mes)}.`,
      dados: [
        { rotulo: 'Saldo projetado', valor: centsToBRL(p.saldo) },
        { rotulo: 'Média de despesas', valor: `${centsToBRL(analise.fluxo.mediaDespesas)}/mês` },
        { rotulo: 'Parcelas de dívidas', valor: `${centsToBRL(analise.fluxo.parcelasDividas)}/mês` },
      ],
      impacto: { valor: Math.abs(p.saldo), texto: `Falta de caixa estimada de ${centsToBRL(Math.abs(p.saldo))}.` },
      prazo: rotuloMes(p.mes), confianca: 0.65,
      acaoTab: 'fluxo', acao: 'Antecipe recebíveis, renegocie vencimentos ou reduza despesas variáveis antes do mês crítico.',
    })
  }

  if (compromet != null && compromet > 50) {
    const excedente = renda > 0 ? r2(renda * (compromet - 30) / 100) : 0
    add({
      chave: `comprometimento-${mes}`, tipo: 'comprometimento_renda', severidade: compromet > 70 ? 'critico' : 'alerta',
      titulo: 'Comprometimento da renda acima do saudável',
      motivo: `${compromet}% da renda está comprometida com despesas fixas e parcelas de dívidas. Referência de atenção: acima de 50%; crítico acima de 70%.`,
      dados: [
        { rotulo: 'Renda de referência', valor: centsToBRL(renda) },
        { rotulo: 'Fixas + parcelas', valor: centsToBRL(fixas + parcelas) },
        { rotulo: 'Fluxo livre estimado', valor: centsToBRL(livre) },
      ],
      impacto: { valor: excedente, texto: `Reduzir até 30% de comprometimento liberaria cerca de ${centsToBRL(excedente)}/mês.` },
      prazo: 'Próximos 30 a 60 dias', confianca: 0.85,
      acaoTab: 'dividas', acao: 'Renegocie parcelas, corte assinaturas e evite novos compromissos parcelados.',
    })
  }

  const relevantes = analise.variacao.relevantes.slice(0, 2)
  for (const v of relevantes) {
    add({
      chave: `despesa-aumento-${v.categoria}-${mes}`, tipo: 'despesa_aumento', severidade: 'alerta',
      titulo: `Aumento de despesa: ${v.categoria}`,
      motivo: v.variacaoPct == null
        ? `Categoria sem histórico nos últimos meses e já soma ${centsToBRL(v.atual)} neste mês.`
        : `Gasto ${v.variacaoPct}% acima da média dos últimos ${analise.variacao.mesesBase} mês(es).`,
      dados: [
        { rotulo: 'Realizado no mês', valor: centsToBRL(v.atual) },
        { rotulo: 'Média histórica', valor: centsToBRL(v.mediaBase) },
        { rotulo: 'Diferença', valor: centsToBRL(v.diferenca) },
      ],
      impacto: { valor: max0(v.diferenca), texto: `Se mantiver o ritmo, o excesso anualizado pode chegar a ${centsToBRL(max0(v.diferenca) * 12)}.` },
      prazo: 'Próximo ciclo mensal', confianca: 0.75,
      acaoTab: 'fluxo', acao: `Revise os lançamentos de ${v.categoria} e defina um teto mensal.`,
    })
  }

  for (const o of analise.orcamento.rows.filter((r) => r.status === 'estouro').slice(0, 2)) {
    add({
      chave: `orcamento-estouro-${o.categoria}-${mes}`, tipo: 'orcamento_estouro', severidade: 'alerta',
      titulo: `Orçamento estourado: ${o.categoria}`,
      motivo: `O realizado está em ${o.uso}% do planejado para o mês.`,
      dados: [
        { rotulo: 'Planejado', valor: centsToBRL(o.planejado) },
        { rotulo: 'Realizado', valor: centsToBRL(o.realizado) },
        { rotulo: 'Excedente', valor: centsToBRL(max0(o.variacao)) },
      ],
      impacto: { valor: max0(o.variacao), texto: `Excedente de ${centsToBRL(max0(o.variacao))} no orçamento.` },
      prazo: 'Até o fim do mês', confianca: 0.9,
      acaoTab: 'fluxo', acao: 'Suspenda gastos não essenciais nesta categoria ou revise o planejado com justificativa.',
    })
  }

  const dividasAtivas = (ctx.dividas?.lista || []).filter((d) => d.situacao === 'ativa' || d.situacao === 'inadimplente')
  const cara = dividasAtivas
    .map((d) => ({ ...d, _sim: simularQuitacao(d), _juros: Number(d.juros_mensal) || 0 }))
    .filter((d) => d._juros >= 1.5)
    .sort((a, b) => b._juros - a._juros)[0]
  if (cara) {
    add({
      chave: `divida-cara-${cara.id}-${mes}`, tipo: 'divida_cara', severidade: 'alerta',
      titulo: `Dívida com juros altos: ${cara.instituicao}`,
      motivo: `A taxa informada é de ${cara._juros.toFixed(2)}% ao mês. Juros futuros estimados até o fim das parcelas.`,
      dados: [
        { rotulo: 'Saldo devedor', valor: centsToBRL(cara._sim.saldo) },
        { rotulo: 'Parcela estimada', valor: centsToBRL(cara._sim.parcelaAtual) },
        { rotulo: 'Juros futuros', valor: centsToBRL(cara._sim.jurosFuturos) },
      ],
      impacto: { valor: cara._sim.jurosFuturos, texto: `Economia potencial de até ${centsToBRL(cara._sim.jurosFuturos)} se quitar hoje, antes de encargos não previstos.` },
      prazo: '30 dias', confianca: 0.6,
      acaoTab: 'dividas', acao: 'Simule a quitação em Minhas Dívidas e negocie desconto; só antecipe se preservar a reserva mínima.',
    })
  }

  const reservaMin = max0(fixas * 3)
  if (fixas > 0 && max0(ctx.saldoTotal) < reservaMin) {
    const gap = reservaMin - max0(ctx.saldoTotal)
    add({
      chave: `reserva-insuficiente-${mes}`, tipo: 'reserva', severidade: 'alerta',
      titulo: 'Reserva de emergência abaixo do mínimo',
      motivo: `Referência mínima de 3× as despesas fixas (${centsToBRL(reservaMin)}); saldo atual em contas é ${centsToBRL(ctx.saldoTotal)}.`,
      dados: [
        { rotulo: 'Despesas fixas', valor: centsToBRL(fixas) },
        { rotulo: 'Saldo em contas', valor: centsToBRL(ctx.saldoTotal) },
        { rotulo: 'Gap para 3×', valor: centsToBRL(gap) },
      ],
      impacto: { valor: gap, texto: `Faltam ${centsToBRL(gap)} para o colchão mínimo.` },
      prazo: 'Próximos 3 a 6 meses', confianca: 0.8,
      acaoTab: 'dinheiro', acao: 'Separe um valor fixo por mês em conta de reserva e evite usá-la para consumo.',
    })
  }

  for (const m of metas.filter((x) => x.status === 'ativa').slice(0, 3)) {
    const sim = simularObjetivo(m, ctx)
    if (!sim.falta) continue
    const incompativel = sim.necessario != null && sim.necessario > sim.livre
    const aperto = sim.necessario != null && sim.livre > 0 && sim.necessario > sim.livre * 0.6
    if (incompativel || aperto) {
      add({
        chave: `meta-incompativel-${m.id}-${mes}`, tipo: 'meta_incompativel', severidade: incompativel ? 'alerta' : 'oportunidade',
        titulo: `Objetivo exige ajuste: ${m.nome}`,
        motivo: incompativel
          ? 'O aporte necessário para o prazo supera o fluxo livre mensal estimado.'
          : 'O aporte necessário consome mais de 60% do fluxo livre mensal.',
        dados: [
          { rotulo: 'Falta', valor: centsToBRL(sim.falta) },
          { rotulo: 'Necessário/mês', valor: sim.necessario == null ? '—' : centsToBRL(sim.necessario) },
          { rotulo: 'Fluxo livre', valor: centsToBRL(sim.livre) },
        ],
        impacto: {
          valor: sim.necessario == null ? 0 : Math.max(0, sim.necessario - sim.livre),
          texto: sim.necessario == null ? 'Sem prazo definido — simule um prazo.' : `Faltam ${centsToBRL(Math.max(0, sim.necessario - sim.livre))}/mês para caber no fluxo atual.`,
        },
        prazo: m.prazo || 'Definir prazo', confianca: 0.7,
        acaoTab: 'metas', acao: 'Abra Objetivos, ajuste prazo/valor-alvo e escolha um cenário compatível.',
      })
    }
  }

  const variaveis = ctx.resumo?.variaveis || 0
  if (renda > 0 && variaveis > renda * 0.3) {
    const economia = r2(variaveis * 0.15)
    add({
      chave: `economia-variaveis-${mes}`, tipo: 'oportunidade_economia', severidade: 'oportunidade',
      titulo: 'Oportunidade de economia em gastos variáveis',
      motivo: `Gastos variáveis representam ${pct2((variaveis / renda) * 100)}% da renda. Uma redução de 15% libera caixa sem mexer nas obrigações fixas.`,
      dados: [
        { rotulo: 'Gastos variáveis', valor: centsToBRL(variaveis) },
        { rotulo: 'Redução de 15%', valor: centsToBRL(economia) },
      ],
      impacto: { valor: economia, texto: `Cerca de ${centsToBRL(economia)}/mês para reserva, dívidas ou objetivos.` },
      prazo: 'Próximo mês', confianca: 0.7,
      acaoTab: 'fluxo', acao: 'Escolha duas categorias não essenciais e defina um teto para o próximo mês.',
    })
  }

  const extra = analise.mesExtra || 0
  if (extra > 0) {
    const dist = distribuirRendaExtra({ valor: extra, ctx, analise, metas })
    const destinos = dist.alocacoes.map((a) => `${a.destino}: ${centsToBRL(a.valor)}`).join(' · ')
    add({
      chave: `renda-extra-${mes}`, tipo: 'renda_extra', severidade: 'oportunidade',
      titulo: 'Distribuição sugerida para a renda extra',
      motivo: `Foi identificada renda extra de ${centsToBRL(extra)} neste mês. A ordem prioriza caixa, reserva, dívidas caras e objetivos.`,
      dados: [
        { rotulo: 'Renda extra', valor: centsToBRL(extra) },
        { rotulo: 'Distribuição proposta', valor: destinos || '—' },
      ],
      impacto: { valor: extra, texto: 'Uso direcionado reduz risco de consumo impulsivo.' },
      prazo: 'Este mês', confianca: 0.65,
      acaoTab: 'metas', acao: 'Ajuste as proporções em Objetivos > Renda extra antes de movimentar qualquer valor.',
    })
  }

  if (analise.fluxo.menorSaldo > 0 && ctx.reservaNecessaria > 0 && ctx.saldoTotal > ctx.reservaNecessaria * 1.5) {
    const excedente = ctx.saldoTotal - ctx.reservaNecessaria
    const metasAtivas = metas.filter((m) => m.status === 'ativa')
    if (metasAtivas.length) {
      add({
        chave: `caixa-ocioso-${mes}`, tipo: 'caixa_ocioso', severidade: 'oportunidade',
        titulo: 'Caixa acima da reserva pode acelerar objetivos',
        motivo: 'O saldo projetado permanece positivo e há excedente acima da reserva de referência.',
        dados: [
          { rotulo: 'Saldo em contas', valor: centsToBRL(ctx.saldoTotal) },
          { rotulo: 'Reserva de referência', valor: centsToBRL(ctx.reservaNecessaria) },
          { rotulo: 'Excedente', valor: centsToBRL(excedente) },
        ],
        impacto: { valor: excedente, texto: 'Aporte extra pode antecipar objetivos, sem garantia de rendimento.' },
        prazo: 'Próximos 30 dias', confianca: 0.6,
        acaoTab: 'metas', acao: 'Distribua parte do excedente entre objetivos de maior prioridade, mantendo a reserva intacta.',
      })
    }
  }

  if (!analise.proveniencia.ultimaMovimentacao || analise.proveniencia.ultimaMovimentacao < addMeses(mes, -1) + '-01') {
    add({
      chave: `dados-desatualizados-${mes}`, tipo: 'dados', severidade: 'info',
      titulo: 'Dados podem estar desatualizados',
      motivo: 'Não há movimentação registrada no mês atual ou no anterior. As análises usam apenas o que está no banco.',
      dados: [
        { rotulo: 'Última movimentação', valor: analise.proveniencia.ultimaMovimentacao || '—' },
        { rotulo: 'Última atualização', valor: analise.proveniencia.ultimaAtualizacao || '—' },
      ],
      impacto: { valor: 0, texto: 'Análises incompletas podem gerar recomendações imprecisas.' },
      prazo: 'Antes de decidir', confianca: 0.9,
      acaoTab: 'dinheiro', acao: 'Lance receitas/despesas recentes ou use a atualização manual após importações.',
    })
  }

  const ordem = { critico: 0, alerta: 1, oportunidade: 2, info: 3 }
  return lista
    .sort((a, b) => (ordem[a.severidade] - ordem[b.severidade]) || ((b.impacto?.valor || 0) - (a.impacto?.valor || 0)))
    .slice(0, 12)
}

// ---------------------------------------------------------------------------
// Orquestrador
// ---------------------------------------------------------------------------

export function construirAnalise({ transacoes, contas, dividas, metas, orcamentos, hoje }) {
  const dia = hoje || diaFortaleza()
  const mes = dia.slice(0, 7)
  const fluxo = projetarFluxo({ contas, transacoes, dividas, hojeMes: mes, meses: 6 })
  const futuras = contasFuturas(transacoes, dia)
  const orcamento = orcamentoVsRealizado(transacoes, orcamentos, mes)
  const variacao = variacaoDespesas(transacoes, mes)
  const mesExtra = realizadoMes(transacoes, mes).extra
  return {
    hoje: dia,
    mes,
    fluxo,
    futuras,
    orcamento,
    variacao,
    investimentos: resumoInvestimentos(contas, transacoes),
    cartoes: resumoCartoes(contas, transacoes),
    proveniencia: proveniencia({ transacoes, contas, dividas, metas }),
    mesExtra,
  }
}
