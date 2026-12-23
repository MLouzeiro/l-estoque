// FUNÇÕES PURAS de cálculo financeiro — tudo em CENTAVOS (inteiro).
// Fonte única: titulos + titulo_baixas. Sem `|| 0` que esconda erro:
// valores inválidos lançam erro com contexto.

import { toCents, sumCents, centsToBRL, fromCents } from '../../utils/money'

const GRUPOS_DRE = [
  'receita_bruta', 'deducao', 'cmv', 'despesa_fixa',
  'despesa_variavel', 'despesa_financeira', 'imposto',
]

export { toCents, sumCents, centsToBRL, fromCents, GRUPOS_DRE }

function num(valor, contexto) {
  try {
    return toCents(valor)
  } catch {
    throw new Error(`financeiro: valor inválido em ${contexto}: ${String(valor)}`)
  }
}

// ---------------------------------------------------------------------------
// MAPEADORES (banco → estrutura em centavos)
// ---------------------------------------------------------------------------

export function mapearTitulo(t) {
  if (!t) throw new Error('financeiro: título vazio')
  if (!t.id) throw new Error('financeiro: título sem id')
  return {
    id: t.id,
    organizacaoId: t.organizacao_id,
    tipo: t.tipo,
    valor: num(t.valor, `título ${t.id}.valor`),
    taxa: t.taxa == null || t.taxa === '' ? 0 : num(t.taxa, `título ${t.id}.taxa`),
    descricao: t.descricao || '',
    vencimento: t.vencimento || null,
    competencia: t.competencia || null,
    categoriaId: t.categoria_id || null,
    categoriaNome: t.financeiro_categorias?.nome || null,
    grupoDre: t.financeiro_categorias?.grupo_dre || null,
    centroCusto: t.centro_custo || null,
    status: t.status || 'aberto',
    origem: t.origem,
    origemId: t.origem_id,
    contaId: t.conta_id || null,
    contraparte: t.contraparte || null,
    parcelaNumero: t.parcela_numero || null,
    parcelaTotal: t.parcela_total || null,
    vendaId: t.venda_id || null,
    contratoId: t.contrato_id || null,
  }
}

export function mapearBaixa(b) {
  if (!b) throw new Error('financeiro: baixa vazia')
  if (!b.id || !b.titulo_id) throw new Error('financeiro: baixa sem id/titulo_id')
  return {
    id: b.id,
    tituloId: b.titulo_id,
    organizacaoId: b.organizacao_id,
    valor: num(b.valor, `baixa ${b.id}.valor`),
    data: b.data || null,
    formaPagamento: b.forma_pagamento || null,
    contaId: b.conta_id || null,
    taxa: b.taxa == null || b.taxa === '' ? 0 : num(b.taxa, `baixa ${b.id}.taxa`),
    estornada: !!b.estornada_em,
    conciliacaoId: b.conciliacao_id || null,
  }
}

// Indexa baixas não estornadas por título e soma pago/taxa
export function indexarBaixas(baixas) {
  const mapa = new Map()
  for (const b of baixas) {
    if (b.estornada) continue
    const arr = mapa.get(b.tituloId) || []
    arr.push(b)
    mapa.set(b.tituloId, arr)
  }
  const resumo = new Map()
  for (const [tituloId, arr] of mapa) {
    resumo.set(tituloId, {
      pago: arr.reduce((acc, b) => acc + b.valor, 0), // b.valor já está em centavos
      taxa: arr.reduce((acc, b) => acc + b.taxa, 0),
      baixas: arr,
    })
  }
  return { porTitulo: mapa, resumo }
}

// ---------------------------------------------------------------------------
// RESUMO GERAL (saldo por conta, a pagar/receber, atrasados, aging, mês)
// ---------------------------------------------------------------------------

export function calcularResumoTitulos({ titulos, baixas, contas = [], hoje, mesAtual, de, ate }) {
  if (!(hoje instanceof Date) || !(mesAtual instanceof Date)) {
    throw new Error('financeiro: calcularResumoTitulos exige hoje e mesAtual como Date')
  }
  const idx = indexarBaixas(baixas)
  const hojeStr = diaDe(hoje)
  const mesStr = mesDe(mesAtual)

  // saldoTotal = efeito líquido das baixas (sem saldos iniciais): caixa realizado.
  // saldoContasTotal = posição consolidada (saldo inicial + baixas): saldo em contas.
  let saldoTotal = 0
  const saldoPorConta = new Map()
  for (const c of contas) {
    saldoPorConta.set(c.id, {
      contaId: c.id,
      nome: c.nome,
      saldoInicial: num(c.saldo_inicial == null ? 0 : c.saldo_inicial, `conta ${c.id}.saldo_inicial`),
      entradas: 0,
      saidas: 0,
    })
  }
  // baixas podem referenciar contas não listadas — registra
  for (const b of baixas) {
    if (b.estornada) continue
    if (!saldoPorConta.has(b.contaId)) {
      saldoPorConta.set(b.contaId, { contaId: b.contaId, nome: b.contaId, saldoInicial: 0, entradas: 0, saidas: 0 })
    }
  }

  let aReceberTotal = 0, aReceberMes = 0, aReceberAtrasado = 0
  let aPagarTotal = 0, aPagarMes = 0, aPagarAtrasado = 0
  let previstoReceitaMes = 0, previstoDespesaMes = 0
  const atrasadosReceber = [], atrasadosPagar = []

  for (const t of titulos) {
    const r = idx.resumo.get(t.id) || { pago: 0, taxa: 0, baixas: [] }

    // caixa: todas as baixas não estornadas movem caixa (título cancelado mantém baixas)
    for (const b of r.baixas) {
      const conta = saldoPorConta.get(b.contaId)
      if (t.tipo === 'receita') {
        conta.entradas += b.valor
        saldoTotal += b.valor
      } else {
        conta.saidas += b.valor
        saldoTotal -= b.valor
      }
    }

    if (t.status === 'cancelado') continue // fora de a receber/pagar/atrasado

    const restante = t.valor - r.pago
    if (t.competencia && mesDeStr(t.competencia) === mesStr) {
      if (t.tipo === 'receita') previstoReceitaMes += t.valor
      else previstoDespesaMes += t.valor
    }

    if (restante > 0) {
      const venc = t.vencimento || null
      const atrasado = venc && venc < hojeStr
      if (t.tipo === 'receita') {
        aReceberTotal += restante
        if (mesDeStr(venc) === mesStr) aReceberMes += restante
        if (atrasado) {
          aReceberAtrasado += restante
          atrasadosReceber.push({ titulo: t, restante, diasAtraso: diasEntre(venc, hojeStr) })
        }
      } else {
        aPagarTotal += restante
        if (mesDeStr(venc) === mesStr) aPagarMes += restante
        if (atrasado) {
          aPagarAtrasado += restante
          atrasadosPagar.push({ titulo: t, restante, diasAtraso: diasEntre(venc, hojeStr) })
        }
      }
    }
  }

  const realizado = calcularCaixaPeriodo({
    titulos,
    baixas,
    de: de || `${mesStr}-01`,
    ate: ate || hojeStr,
  })

  let saldoContasTotal = 0
  for (const c of saldoPorConta.values()) {
    c.saldo = c.saldoInicial + c.entradas - c.saidas
    saldoContasTotal += c.saldo
  }

  return {
    saldoTotal,
    saldoContasTotal,
    saldoPorConta: [...saldoPorConta.values()],
    aReceberTotal, aReceberMes, aReceberAtrasado,
    aPagarTotal, aPagarMes, aPagarAtrasado,
    previstoMes: { receita: previstoReceitaMes, despesa: previstoDespesaMes },
    realizadoMes: { receita: realizado.receita, despesa: realizado.despesa, count: realizado.count },
    atrasadosReceber: atrasadosReceber.sort((a, b) => b.diasAtraso - a.diasAtraso),
    atrasadosPagar: atrasadosPagar.sort((a, b) => b.diasAtraso - a.diasAtraso),
  }
}

// Aging: 1-30, 31-60, 61-90, 90+ (em centavos)
export function calcularAging(atrasados) {
  const buckets = { '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }
  for (const a of atrasados) {
    const d = a.diasAtraso
    if (d <= 30) buckets['1-30'] += a.restante
    else if (d <= 60) buckets['31-60'] += a.restante
    else if (d <= 90) buckets['61-90'] += a.restante
    else buckets['90+'] += a.restante
  }
  return buckets
}

// Realizado por intervalo de datas (inclusive), com base na data da baixa.
export function calcularCaixaPeriodo({ titulos = [], baixas = [], de, ate }) {
  const tituloPorId = new Map(titulos.map((t) => [t.id, t]))
  let receita = 0
  let despesa = 0
  let count = 0
  for (const b of baixas) {
    if (b.estornada || !b.data) continue
    if (de && b.data < de) continue
    if (ate && b.data > ate) continue
    const t = tituloPorId.get(b.tituloId)
    if (!t) throw new Error(`financeiro: baixa ${b.id} sem título correspondente`)
    if (t.tipo === 'receita') receita += b.valor
    else despesa += b.valor
    count += 1
  }
  return { de: de || null, ate: ate || null, receita, despesa, resultado: receita - despesa, count }
}

// ---------------------------------------------------------------------------
// FLUXO DE CAIXA por data de baixa (últimos N meses + saldo por conta)
// ---------------------------------------------------------------------------

export function montarFluxoCaixa({ baixas, titulos, hoje, meses = 6 }) {
  if (!(hoje instanceof Date)) throw new Error('financeiro: montarFluxoCaixa exige hoje como Date')
  const tituloPorId = new Map(titulos.map((t) => [t.id, t]))

  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1), 1)
  const chaves = []
  for (let i = 0; i < meses; i++) {
    const m = new Date(inicio.getFullYear(), inicio.getMonth() + i, 1)
    chaves.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)
  }
  const mapa = new Map(chaves.map((m) => [m, { mes: m, entradas: 0, saidas: 0 }]))

  for (const b of baixas) {
    if (b.estornada || !b.data) continue
    const t = tituloPorId.get(b.tituloId)
    const mes = mesDeStr(b.data)
    const linha = mapa.get(mes)
    if (!linha) continue // fora da janela
    if (!t) throw new Error(`financeiro: baixa ${b.id} sem título correspondente`)
    if (t.tipo === 'receita') linha.entradas += b.valor
    else linha.saidas += b.valor
  }
  return chaves.map((m) => mapa.get(m))
}

// Saldo acumulado de UMA conta até o fim de cada mês (saldo inicial + movimentos)
export function saldoPorContaMes({ titulos, baixas, conta, hoje, meses = 6 }) {
  if (!conta) throw new Error('financeiro: saldoPorContaMes exige conta')
  if (!(hoje instanceof Date)) throw new Error('financeiro: saldoPorContaMes exige hoje como Date')
  const tituloPorId = new Map(titulos.map((t) => [t.id, t]))

  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1), 1)
  const chaves = []
  for (let i = 0; i < meses; i++) {
    const m = new Date(inicio.getFullYear(), inicio.getMonth() + i, 1)
    chaves.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)
  }
  let saldo = num(conta.saldo_inicial == null ? 0 : conta.saldo_inicial, `conta ${conta.id}.saldo_inicial`)
  const linhas = chaves.map((m) => ({ mes: m, saldo: null, entradas: 0, saidas: 0 }))

  for (const b of baixas) {
    if (b.estornada || b.contaId !== conta.id || !b.data) continue
    const t = tituloPorId.get(b.tituloId)
    if (!t) throw new Error(`financeiro: baixa ${b.id} sem título correspondente`)
    const mes = mesDeStr(b.data)
    const linha = linhas.find((l) => l.mes === mes)
    if (!linha) continue
    if (t.tipo === 'receita') { saldo += b.valor; linha.entradas += b.valor }
    else { saldo -= b.valor; linha.saidas += b.valor }
    linha.saldo = saldo // saldo ao fim do mês (exige baixas ordenadas por data)
  }
  // preenche saldo final do último mês mesmo sem movimentos
  const ultima = linhas[linhas.length - 1]
  if (ultima.saldo === null) ultima.saldo = saldo
  for (let i = linhas.length - 2; i >= 0; i--) {
    if (linhas[i].saldo === null) linhas[i].saldo = linhas[i + 1].saldo
  }
  return linhas
}

// ---------------------------------------------------------------------------
// DRE por competência (regime de competência dos títulos)
// ---------------------------------------------------------------------------

export function calcularDre({ titulos, baixas, competencia, cmvCompetencia = 0 }) {
  const mesComp = mesDeStr(competencia)
  if (!mesComp) throw new Error(`financeiro: competência inválida (${competencia})`)
  const idx = indexarBaixas(baixas)

  const dre = {
    competencia: mesComp,
    receitaBruta: 0,
    deducoes: 0,
    cmv: num(cmvCompetencia, 'dre.cmv'),
    despesasFixas: 0,
    despesasVariaveis: 0,
    despesasFinanceiras: 0,
    impostos: 0,
    despesasPorCategoria: [],
  }
  const porCategoria = new Map()

  for (const t of titulos) {
    if (t.status === 'cancelado') continue
    if (!t.competencia || mesDeStr(t.competencia) !== mesComp) continue
    const r = idx.resumo.get(t.id) || { pago: 0, taxa: 0 }

    if (t.tipo === 'receita') {
      dre.receitaBruta += t.valor
      // taxa de cartão: despesa financeira/dedução, receita bruta intacta
      const taxa = Math.max(r.taxa, t.taxa)
      if (taxa > 0) {
        dre.despesasFinanceiras += taxa
        acrescentaCategoria(porCategoria, t, taxa, 'Taxas de cartão')
      }
      continue
    }

    const grupo = t.grupoDre || null
    if (grupo === 'despesa_fixa') { dre.despesasFixas += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else if (grupo === 'despesa_variavel') { dre.despesasVariaveis += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else if (grupo === 'despesa_financeira') { dre.despesasFinanceiras += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else if (grupo === 'imposto') { dre.impostos += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else if (grupo === 'deducao') { dre.deducoes += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else if (grupo === 'cmv') { dre.cmv += t.valor; acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome) }
    else {
      // sem categoria/grupo → Não classificado em despesas variáveis (visível ao usuário)
      dre.despesasVariaveis += t.valor
      acrescentaCategoria(porCategoria, t, t.valor, t.categoriaNome || 'Não classificado')
    }
  }

  dre.despesasPorCategoria = [...porCategoria.entries()]
    .map(([nome, valor]) => ({ nome, valor }))
    .sort((a, b) => b.valor - a.valor)
  dre.lucroBruto = dre.receitaBruta - dre.deducoes - dre.cmv
  dre.resultado = dre.lucroBruto - dre.despesasFixas - dre.despesasVariaveis
    - dre.despesasFinanceiras - dre.impostos
  dre.despesasTotal = dre.despesasFixas + dre.despesasVariaveis
    + dre.despesasFinanceiras + dre.impostos + dre.deducoes
  return dre
}

function acrescentaCategoria(mapa, titulo, valor, nome) {
  const chave = nome || 'Não classificado'
  mapa.set(chave, (mapa.get(chave) || 0) + valor)
}

// CMV: Σ custo×qtd de venda_itens de vendas concluídas, por mês de created_at (Fortaleza)
export function calcularCmvPorMes(vendaItens) {
  const mapa = new Map()
  for (const vi of vendaItens) {
    if (vi.status !== 'concluida') continue
    const mes = mesDeStr(vi.mesVenda)
    if (!mes) throw new Error(`financeiro: venda_itens ${vi.id} sem mês da venda`)
    mapa.set(mes, (mapa.get(mes) || 0) + vi.custo * vi.qtd)
  }
  return mapa
}

// ---------------------------------------------------------------------------
// PROJEÇÃO 3 MESES (títulos em aberto + recorrências)
// ---------------------------------------------------------------------------

export function calcularProjecao({ titulos, baixas, recorrencias = [], hoje, meses = 3 }) {
  if (!(hoje instanceof Date)) throw new Error('financeiro: calcularProjecao exige hoje como Date')
  const idx = indexarBaixas(baixas)
  const chaves = []
  for (let i = 0; i < meses; i++) {
    const m = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1)
    chaves.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)
  }
  const mapa = new Map(chaves.map((m) => [m, { mes: m, receita: 0, despesa: 0 }]))

  for (const t of titulos) {
    if (t.status === 'cancelado' || t.status === 'quitado') continue
    const r = idx.resumo.get(t.id) || { pago: 0 }
    const restante = t.valor - r.pago
    if (restante <= 0) continue
    const mes = t.vencimento ? mesDeStr(t.vencimento) : (t.competencia ? mesDeStr(t.competencia) : null)
    const linha = mes && mapa.get(mes)
    if (linha) {
      if (t.tipo === 'receita') linha.receita += restante
      else linha.despesa += restante
    }
  }

  // recorrências: gera projeção a partir do último mês já gerado no banco
  for (const rec of recorrencias) {
    if (rec.ativa === false) continue
    const valor = num(rec.valor, `recorrência ${rec.id}.valor`)
    // último origem_id gerado: '<uuid>:YYYY-MM'
    const ultimo = (rec.ultimoMesGerado || null)
    for (const chave of chaves) {
      if (ultimo && chave <= ultimo) continue
      const linha = mapa.get(chave)
      if (rec.tipo === 'receita') linha.receita += valor
      else linha.despesa += valor
    }
  }
  return chaves.map((m) => mapa.get(m))
}

// ---------------------------------------------------------------------------
// HELPERS DE DATA (strings 'YYYY-MM-DD' / 'YYYY-MM') — mesmos fuso do front
// ---------------------------------------------------------------------------

export function diaDe(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function mesDe(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export function mesDeStr(s) {
  if (!s) return null
  return String(s).substring(0, 7)
}
export function diasEntre(vencStr, hojeStr) {
  const v = new Date(`${vencStr}T12:00:00`)
  const h = new Date(`${hojeStr}T12:00:00`)
  return Math.floor((h - v) / 86400000)
}
