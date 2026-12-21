const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const normalizar = (s) => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function parseValor(v) {
  if (v === null || v === undefined || v === '') return null
  let s = String(v).trim().replace(/R\$\s*/i, '').replace(/\s/g, '')
  if (!s) return null
  const negativo = s.startsWith('-') || /^\(.*\)$/.test(s)
  s = s.replace(/[()]/g, '').replace(/^-/, '')
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (s.includes(',')) {
    s = s.replace(',', '.')
  } else if (s.includes('.') && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '')
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  const cents = Math.round(n * 100)
  return negativo ? -cents : cents
}

function parseData(v) {
  const s = String(v || '').trim()
  let m = s.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{4})(\d{2})(\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/)
  if (m) {
    const ano = m[3].length === 2 ? `20${m[3]}` : m[3]
    return `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  return null
}

export function plataformaDe(descricao) {
  if (/uber/i.test(descricao)) return 'uber'
  if (/99\s*(app|pop|pay|trip)|99app|99\./i.test(descricao)) return '99'
  if (/cabify/i.test(descricao)) return 'cabify'
  if (/indrive/i.test(descricao)) return 'indrive'
  return 'outra'
}

export function ehCorridaUber(descricao) {
  return /uber|99\s*(app|pop|pay|trip)|99app|cabify|indrive/i.test(String(descricao || ''))
}

export function categoriaSugerida(descricao, tipo) {
  const d = normalizar(descricao)
  if (tipo === 'receita') {
    if (/uber|99app|cabify|indrive/.test(d)) return 'Renda extra'
    if (/salario|pagamento|provento/.test(d)) return 'Salário'
    if (/rendimento|juros|dividendo/.test(d)) return 'Dividendos'
    return 'Outros'
  }
  if (/posto|combustivel|gasolina|etanol|shell|ipiranga|petrobras/.test(d)) return 'Transporte'
  if (/mercado|supermercado|padaria|restaurante|ifood|lanche/.test(d)) return 'Alimentação'
  if (/aluguel|condominio|luz|energia|agua|internet|telefone/.test(d)) return 'Moradia'
  if (/farmacia|drogaria|hospital|clinica|lab/.test(d)) return 'Saúde'
  if (/escola|faculdade|curso|livraria/.test(d)) return 'Educação'
  if (/netflix|spotify|assinatura|prime|youtube/.test(d)) return 'Assinaturas'
  return 'Outros'
}

function transacao(data, valorCents, descricao) {
  if (!data || !Number.isInteger(valorCents) || valorCents === 0) return null
  return {
    data,
    valorCents: Math.abs(valorCents),
    tipo: valorCents > 0 ? 'receita' : 'despesa',
    descricao: String(descricao || '').trim() || (valorCents > 0 ? 'Crédito importado' : 'Débito importado'),
  }
}

export function parseOFX(texto) {
  const partes = String(texto || '').split(/<STMTTRN>/i).slice(1)
  const transacoes = []
  for (const parte of partes) {
    const bloco = parte.split(/<\/STMTTRN>/i)[0]
    const tag = (nome) => {
      const m = bloco.match(new RegExp(`<${nome}>\\s*([^<\\r\\n]+)`, 'i'))
      return m ? m[1].trim() : ''
    }
    const data = parseData(tag('DTPOSTED'))
    const valor = parseValor(tag('TRNAMT'))
    const descricao = tag('MEMO') || tag('NAME') || tag('PAYEE')
    const t = transacao(data, valor, descricao)
    if (t) transacoes.push(t)
  }
  return { formato: 'ofx', transacoes }
}

export function parseCSV(texto) {
  const linhas = String(texto || '').split(/\r?\n/).filter((l) => l.trim())
  if (linhas.length === 0) return { formato: 'csv', transacoes: [] }
  const delimitador = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ','
  const colunas = (linha) => {
    const out = []
    let atual = ''
    let aspas = false
    for (const ch of linha) {
      if (ch === '"') { aspas = !aspas; continue }
      if (ch === delimitador && !aspas) { out.push(atual); atual = ''; continue }
      atual += ch
    }
    out.push(atual)
    return out.map((c) => c.trim())
  }

  const cabecalho = colunas(linhas[0]).map(normalizar)
  const achar = (nomes) => cabecalho.findIndex((c) => nomes.some((n) => c === n || c.startsWith(n)))
  const iData = achar(['data', 'date'])
  const iDesc = achar(['descricao', 'historico', 'lancamento', 'detalhe', 'memo'])
  const iValor = achar(['valor', 'amount'])
  const iTipo = achar(['tipo', 'd c'])
  const iDebito = achar(['debito'])
  const iCredito = achar(['credito'])
  const temCabecalho = iData >= 0 && (iValor >= 0 || iDebito >= 0 || iCredito >= 0)

  const transacoes = []
  for (const linha of linhas.slice(temCabecalho ? 1 : 0)) {
    const c = colunas(linha)
    if (c.length < 2) continue
    const data = parseData(c[temCabecalho ? iData : 0])
    let valor = null
    if (temCabecalho && (iDebito >= 0 || iCredito >= 0)) {
      const debito = iDebito >= 0 ? parseValor(c[iDebito]) : null
      const credito = iCredito >= 0 ? parseValor(c[iCredito]) : null
      if (credito) valor = Math.abs(credito)
      else if (debito) valor = -Math.abs(debito)
    } else {
      valor = parseValor(c[temCabecalho ? iValor : 2])
      if (valor != null && temCabecalho && iTipo >= 0) {
        const tipo = normalizar(c[iTipo])
        if (/^d|debito|saida/.test(tipo)) valor = -Math.abs(valor)
        else if (/^c|credito|entrada/.test(tipo)) valor = Math.abs(valor)
      }
    }
    const descricao = c[temCabecalho ? iDesc : 1] || ''
    const t = transacao(data, valor, descricao)
    if (t) transacoes.push(t)
  }
  return { formato: 'csv', transacoes }
}

export function parseExtrato(texto) {
  const txt = String(texto || '')
  if (/<OFX>|<STMTTRN>/i.test(txt)) return parseOFX(txt)
  return parseCSV(txt)
}
