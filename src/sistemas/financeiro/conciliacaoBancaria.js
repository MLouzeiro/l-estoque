// Conciliação bancária: compara o extrato do banco (OFX/CSV já lido por
// extratoImport.parseExtrato) com as baixas registradas numa conta financeira.
// Funções puras, valores em CENTAVOS. Nada é gravado: o resultado orienta o
// usuário e pode ser exportado em CSV para o contador.

import { centsToBRL, diasEntre } from './financeiroCalculos'

export const TOLERANCIA_DIAS = 3
export const JANELA_SUGESTAO_DIAS = 10

const abs = (n) => Math.abs(n)
const distancia = (a, b) => abs(diasEntre(a, b))

// Movimentos do sistema numa conta: cada baixa vira { id, data, valorCents, tipo, descricao }
export function movimentosDaConta({ titulos = [], baixas = [], contaId }) {
  if (!contaId) throw new Error('conciliação: escolha a conta financeira')
  const tituloPorId = new Map(titulos.map((t) => [t.id, t]))
  const out = []
  for (const b of baixas) {
    if (b.estornada || b.contaId !== contaId || !b.data) continue
    const t = tituloPorId.get(b.tituloId)
    if (!t) continue
    out.push({
      id: b.id,
      tituloId: t.id,
      data: String(b.data).slice(0, 10),
      valorCents: b.valor,
      taxaCents: b.taxa || 0,
      tipo: t.tipo,
      descricao: t.descricao || (t.tipo === 'receita' ? 'Recebimento' : 'Pagamento'),
      forma: b.formaPagamento || '',
      conciliacaoId: b.conciliacaoId || null,
    })
  }
  return out.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
}

export function saldoSistemaAte({ conta, movimentos, ate }) {
  let saldo = Math.round(Number(conta?.saldo_inicial || 0) * 100)
  for (const m of movimentos) {
    if (ate && m.data > ate) continue
    saldo += m.tipo === 'receita' ? m.valorCents : -m.valorCents
  }
  return saldo
}

function periodoDoExtrato(transacoes) {
  if (!transacoes.length) return { de: null, ate: null }
  const datas = transacoes.map((t) => t.data).sort()
  return { de: datas[0], ate: datas[datas.length - 1] }
}

// Procura o melhor par ainda livre: mesmo tipo, valor igual (ou líquido de taxa) e data próxima
function melhorPar(linha, candidatos, usados, { janela, aceitarLiquido }) {
  let melhor = null
  for (const m of candidatos) {
    if (usados.has(m.id) || m.tipo !== linha.tipo) continue
    const exato = m.valorCents === linha.valorCents
    const liquido = aceitarLiquido && m.taxaCents > 0 && m.valorCents - m.taxaCents === linha.valorCents
    if (!exato && !liquido) continue
    const dias = distancia(m.data, linha.data)
    if (dias > janela) continue
    const custo = dias + (exato ? 0 : 0.5)
    if (!melhor || custo < melhor.custo) melhor = { mov: m, dias, custo, motivo: exato ? null : 'valor líquido da taxa' }
  }
  return melhor
}

export function conciliar({ extrato = [], movimentos = [], de, ate, tolerancia = TOLERANCIA_DIAS }) {
  const periodo = periodoDoExtrato(extrato)
  const ini = de || periodo.de
  const fim = ate || periodo.ate
  const dentro = (d) => (!ini || d >= ini) && (!fim || d <= fim)

  const linhas = extrato
    .filter((t) => t && t.data && dentro(t.data))
    .map((t, i) => ({ ...t, idx: i }))
  // Baixas um pouco fora do período ainda podem casar com linhas da borda
  const folga = (d, n) => {
    const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n)
    return x.toISOString().slice(0, 10)
  }
  const candidatos = movimentos.filter((m) => (!ini || m.data >= folga(ini, -JANELA_SUGESTAO_DIAS)) && (!fim || m.data <= folga(fim, JANELA_SUGESTAO_DIAS)))

  const usados = new Set()
  const conciliados = [], sugeridos = [], soNoExtrato = []

  // Passo 1: valor exato e data dentro da tolerância
  const pendentes = []
  for (const l of linhas) {
    const par = melhorPar(l, candidatos, usados, { janela: tolerancia, aceitarLiquido: false })
    if (par) { usados.add(par.mov.id); conciliados.push({ extrato: l, sistema: par.mov, dias: par.dias }) }
    else pendentes.push(l)
  }
  // Passo 2: sugestões (janela maior ou valor líquido de taxa de cartão)
  for (const l of pendentes) {
    const par = melhorPar(l, candidatos, usados, { janela: JANELA_SUGESTAO_DIAS, aceitarLiquido: true })
    if (par) {
      usados.add(par.mov.id)
      sugeridos.push({ extrato: l, sistema: par.mov, dias: par.dias, motivo: par.motivo || `${par.dias} dia(s) de diferença` })
    } else soNoExtrato.push(l)
  }
  // Baixa já conciliada em conciliação salva antes não é pendência
  const soNoSistema = candidatos.filter((m) => !usados.has(m.id) && dentro(m.data) && !m.conciliacaoId)
  const jaConciliados = conciliados.filter((c) => c.sistema.conciliacaoId).length

  const soma = (arr, sel) => arr.reduce((a, x) => a + (sel(x).tipo === 'receita' ? sel(x).valorCents : -sel(x).valorCents), 0)
  const totais = {
    linhasExtrato: linhas.length,
    conciliados: conciliados.length,
    sugeridos: sugeridos.length,
    soNoExtrato: soNoExtrato.length,
    soNoSistema: soNoSistema.length,
    jaConciliados,
    liquidoExtrato: soma(linhas, (x) => x),
    liquidoSistema: soma(movimentos.filter((m) => dentro(m.data)), (x) => x),
    valorSoNoExtrato: soma(soNoExtrato, (x) => x),
    valorSoNoSistema: soma(soNoSistema, (x) => x),
  }
  totais.percentual = linhas.length ? Math.round((conciliados.length / linhas.length) * 100) : 0

  return { de: ini, ate: fim, conciliados, sugeridos, soNoExtrato, soNoSistema, totais }
}

// Baixas a marcar ao salvar: conciliadas + sugestões confirmadas, ainda sem marcação
export function baixasParaSalvar(resultado, confirmadas = new Set()) {
  const ids = resultado.conciliados.map((c) => c.sistema)
    .concat(resultado.sugeridos.filter((s) => confirmadas.has(s.sistema.id)).map((s) => s.sistema))
    .filter((m) => !m.conciliacaoId)
    .map((m) => m.id)
  return [...new Set(ids)]
}

// Resumo gravado junto da conciliação (sugestão confirmada deixa de ser pendência)
export function resumoParaSalvar(resultado, confirmadas = new Set()) {
  const t = resultado.totais
  const confirmadasNoResultado = resultado.sugeridos.filter((s) => confirmadas.has(s.sistema.id)).length
  return {
    linhasExtrato: t.linhasExtrato,
    conciliados: t.conciliados + confirmadasNoResultado,
    sugeridos: t.sugeridos - confirmadasNoResultado,
    soNoExtrato: t.soNoExtrato,
    soNoSistema: t.soNoSistema,
    pendenciasExtrato: resultado.soNoExtrato.slice(0, 200).map((l) => ({ data: l.data, descricao: l.descricao, valor: l.tipo === 'receita' ? l.valorCents : -l.valorCents })),
    pendenciasSistema: resultado.soNoSistema.slice(0, 200).map((m) => ({ id: m.id, data: m.data, descricao: m.descricao, valor: m.tipo === 'receita' ? m.valorCents : -m.valorCents })),
  }
}

// Diferença de saldo e diagnóstico em texto
export function diagnosticoConciliacao({ resultado, saldoSistema, saldoExtrato }) {
  const avisos = []
  const t = resultado.totais
  const temSaldo = saldoExtrato != null && Number.isFinite(saldoExtrato)
  const diferenca = temSaldo ? saldoExtrato - saldoSistema : null
  if (!t.linhasExtrato) avisos.push({ nivel: 'atencao', texto: 'Nenhuma linha do extrato no período escolhido.' })
  if (t.soNoExtrato) avisos.push({ nivel: 'atencao', texto: `${t.soNoExtrato} lançamento(s) estão no banco e não no sistema (${centsToBRL(t.valorSoNoExtrato)} líquido). Lance tarifas, rendimentos e recebimentos que faltam.` })
  if (t.soNoSistema) avisos.push({ nivel: 'atencao', texto: `${t.soNoSistema} baixa(s) estão no sistema e não no extrato (${centsToBRL(t.valorSoNoSistema)} líquido). Verifique conta, data ou se o pagamento foi em dinheiro.` })
  if (t.sugeridos) avisos.push({ nivel: 'info', texto: `${t.sugeridos} par(es) sugerido(s) com data distante ou valor líquido de taxa: confira um a um.` })
  if (temSaldo) {
    if (diferenca === 0) avisos.push({ nivel: 'ok', texto: 'Saldo do sistema bate com o saldo do extrato.' })
    else avisos.push({ nivel: 'critico', texto: `Diferença de saldo: ${centsToBRL(diferenca)} (extrato ${centsToBRL(saldoExtrato)} × sistema ${centsToBRL(saldoSistema)}). Confira o saldo inicial da conta e as pendências acima.` })
  }
  if (!avisos.some((a) => a.nivel !== 'ok' && a.nivel !== 'info') && t.linhasExtrato) {
    avisos.push({ nivel: 'ok', texto: 'Todas as linhas do extrato foram conciliadas.' })
  }
  const status = diferenca === 0 && !t.soNoExtrato && !t.soNoSistema && !t.sugeridos ? 'conciliado' : 'pendente'
  return { diferenca, status, avisos }
}

const csvCel = (v) => {
  const s = String(v ?? '')
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const br = (c) => (c / 100).toFixed(2).replace('.', ',')
const sinal = (x) => (x.tipo === 'receita' ? x.valorCents : -x.valorCents)

export function exportarConciliacaoCsv({ resultado, conta, saldoSistema, saldoExtrato }) {
  const linhas = [['Situação', 'Data extrato', 'Descrição extrato', 'Valor extrato', 'Data sistema', 'Descrição sistema', 'Valor sistema', 'Observação']]
  for (const c of resultado.conciliados) linhas.push(['Conciliado', c.extrato.data, c.extrato.descricao, br(sinal(c.extrato)), c.sistema.data, c.sistema.descricao, br(sinal(c.sistema)), c.dias ? `${c.dias} dia(s)` : ''])
  for (const c of resultado.sugeridos) linhas.push(['Sugerido (conferir)', c.extrato.data, c.extrato.descricao, br(sinal(c.extrato)), c.sistema.data, c.sistema.descricao, br(sinal(c.sistema)), c.motivo])
  for (const l of resultado.soNoExtrato) linhas.push(['Só no extrato', l.data, l.descricao, br(sinal(l)), '', '', '', 'Lançar no sistema'])
  for (const m of resultado.soNoSistema) linhas.push(['Só no sistema', '', '', '', m.data, m.descricao, br(sinal(m)), 'Conferir conta/data'])
  linhas.push([])
  linhas.push(['Conta', conta?.nome || ''])
  linhas.push(['Período', `${resultado.de || ''} a ${resultado.ate || ''}`])
  linhas.push(['Saldo no sistema', br(saldoSistema ?? 0)])
  if (saldoExtrato != null) {
    linhas.push(['Saldo no extrato', br(saldoExtrato)])
    linhas.push(['Diferença', br(saldoExtrato - (saldoSistema ?? 0))])
  }
  return '\uFEFF' + linhas.map((l) => l.map(csvCel).join(';')).join('\r\n')
}

// Saldo final informado no OFX (<LEDGERBAL><BALAMT>), em centavos; null se não houver
export function saldoFinalOfx(texto) {
  const m = String(texto || '').match(/<LEDGERBAL>[\s\S]*?<BALAMT>\s*([-+]?[\d.,]+)/i)
  if (!m) return null
  const n = Number(m[1].replace(/,(?=\d{2}$)/, '.').replace(/,/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) : null
}
