// Importação de débitos a partir do texto dos relatórios oficiais (e-CAC/PGFN,
// Registrato, Serasa, Detran/Sefaz). Tudo roda no navegador; só os títulos
// confirmados pelo usuário viram contas a pagar. Funções puras e testáveis.

export const ORIGENS_DEBITO = Object.freeze({
  receita: { rotulo: 'Receita Federal / PGFN', categoria: 'impostos' },
  registrato: { rotulo: 'Bancos (Registrato)', categoria: 'emprestimos' },
  serasa: { rotulo: 'Serasa / SPC', categoria: 'dividas' },
  detran: { rotulo: 'IPVA / Multas', categoria: 'veiculo' },
  outro: { rotulo: 'Outro', categoria: 'dividas' },
})

export const FONTES_DEBITO = Object.freeze([
  { origem: 'receita', nome: 'Impostos federais e dívida ativa', onde: 'e-CAC → Certidões e Situação Fiscal → Relatório de Situação Fiscal (PDF). Dívida ativa: Regularize (PGFN).', url: 'https://cav.receita.fazenda.gov.br' },
  { origem: 'registrato', nome: 'Empréstimos, financiamentos e cartões', onde: 'Registrato do Banco Central → Relatório de Empréstimos e Financiamentos (SCR), grátis com login gov.br.', url: 'https://registrato.bcb.gov.br' },
  { origem: 'serasa', nome: 'Nome negativado', onde: 'App ou site do Serasa → Minhas dívidas / Consultar CPF → salvar como PDF.', url: 'https://www.serasa.com.br' },
  { origem: 'detran', nome: 'IPVA, licenciamento e multas', onde: 'Site do Detran ou da Sefaz do seu estado → consulta pelo RENAVAM → salvar como PDF.', url: '' },
])

const VALOR = /(?:R\$\s*)?(-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?![\d,])/g
const DATA = /\b(\d{2})\/(\d{2})\/(\d{4})\b/g
const CPF_CNPJ = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g
const LINHA_TOTAL = /^\s*(total|subtotal|saldo\s+total|valor\s+total|total\s+geral|soma)\b/i
const RUIDO = /p[aá]gina\s+\d+|emitido\s+em|data\s+(da\s+)?(emiss[aã]o|consulta)|gerado\s+em/i

/** Descobre de qual relatório veio o texto. */
export function detectarOrigem(texto = '') {
  const t = String(texto || '')
  if (/registrato|sistema\s+de\s+informa[cç][oõ]es\s+de\s+cr[eé]dito|\bSCR\b|banco\s+central/i.test(t)) return 'registrato'
  if (/serasa|\bSPC\b|boa\s+vista|negativa[cç][aã]o/i.test(t)) return 'serasa'
  if (/detran|\bIPVA\b|renavam|licenciamento|auto\s+de\s+infra[cç][aã]o/i.test(t)) return 'detran'
  if (/receita\s+federal|\bPGFN\b|e-?CAC|situa[cç][aã]o\s+fiscal|d[ií]vida\s+ativa|\bDARF\b|carn[eê]-?le[aã]o/i.test(t)) return 'receita'
  return 'outro'
}

export function valorDeTexto(txt) {
  const s = String(txt || '').replace(/R\$|\s/g, '')
  if (!s) return null
  const n = Number(s.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

function dataIso(d, m, a) {
  const dt = new Date(Number(a), Number(m) - 1, Number(d))
  if (dt.getFullYear() !== Number(a) || dt.getMonth() !== Number(m) - 1 || dt.getDate() !== Number(d)) return null
  return `${a}-${m}-${d}`
}

function categoriaDaLinha(origem, texto) {
  if (/\bmulta|infra[cç][aã]o|\bAIT\b/i.test(texto)) return 'multas'
  if (/\bIPVA\b|\bDARF\b|\bIRPF\b|imposto|tributo|simples\s+nacional|\bDAS\b|\bMEI\b/i.test(texto)) return 'impostos'
  return ORIGENS_DEBITO[origem]?.categoria || 'dividas'
}

function limparDescricao(texto) {
  return String(texto || '')
    .replace(CPF_CNPJ, '')
    .replace(VALOR, ' ')
    .replace(DATA, ' ')
    .replace(/R\$/g, ' ')
    .replace(/\b(vencid[oa]\s+em|vencimento|venc\.?|valor|saldo(\s+devedor)?)\b:?/gi, ' ')
    .replace(/[|;•·]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–:,.]+|[\s\-–:,.]+$/g, '')
    .trim()
}

/**
 * Lê o texto do relatório e devolve os débitos encontrados:
 * [{ chave, origem, descricao, valor, vencimento, categoria }]
 * Cada linha com valor em reais vira um débito; vale o último valor (saldo) e a última data (vencimento).
 */
export function extrairDebitos(texto = '', { origem: origemForcada } = {}) {
  const origem = origemForcada || detectarOrigem(texto)
  const rotulo = ORIGENS_DEBITO[origem]?.rotulo || 'Débito'
  const linhas = String(texto || '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const vistos = new Set()
  const debitos = []
  let contexto = ''

  for (const linha of linhas) {
    const valores = [...linha.matchAll(VALOR)].map((m) => valorDeTexto(m[1])).filter((v) => v != null && v > 0)
    if (!valores.length) {
      if (!RUIDO.test(linha) && /[a-zà-ú]{3}/i.test(linha)) contexto = limparDescricao(linha).slice(0, 60)
      continue
    }
    if (LINHA_TOTAL.test(linha) || RUIDO.test(linha)) continue

    const datas = [...linha.matchAll(DATA)].map((m) => dataIso(m[1], m[2], m[3])).filter(Boolean)
    let desc = limparDescricao(linha)
    if (!/[a-zà-ú]{3}/i.test(desc)) desc = [contexto, desc].filter(Boolean).join(' ')
    else if (contexto && desc.length < 12) desc = `${contexto} ${desc}`
    desc = desc.trim() || 'Débito'

    const valor = valores[valores.length - 1]
    const vencimento = datas.length ? datas[datas.length - 1] : null
    const descricao = `${rotulo} · ${desc}`.slice(0, 120)
    const chave = `${descricao.toLowerCase()}|${valor.toFixed(2)}|${vencimento || ''}`
    if (vistos.has(chave)) continue
    vistos.add(chave)
    debitos.push({ chave, origem, descricao, valor, vencimento, categoria: categoriaDaLinha(origem, linha) })
  }
  return debitos
}

/** Marca o que já existe no Financeiro (mesma descrição e valor, saída). */
export function marcarJaLancados(debitos = [], despesas = []) {
  const existentes = new Set(
    (despesas || [])
      .filter((d) => (d?.tipo || 'saida') === 'saida')
      .map((d) => `${String(d.descricao || '').trim().toLowerCase()}|${Number(d.valor || 0).toFixed(2)}`),
  )
  return debitos.map((d) => ({ ...d, jaLancado: existentes.has(`${d.descricao.trim().toLowerCase()}|${Number(d.valor).toFixed(2)}`) }))
}

/** Payload de criarDespesa para um débito confirmado (conta a pagar em aberto). */
export function despesaDoDebito(debito, hoje) {
  const valor = Math.round((Number(debito?.valor) || 0) * 100) / 100
  if (!(valor > 0)) throw new Error('Valor do débito inválido.')
  const descricao = String(debito?.descricao || '').trim().slice(0, 120)
  if (!descricao) throw new Error('Informe a descrição do débito.')
  return {
    descricao,
    valor,
    tipo: 'saida',
    categoria: debito?.categoria || 'dividas',
    data_vencimento: debito?.vencimento || hoje,
    forma_pagamento: 'boleto',
    pago: false,
    valor_pago: 0,
    data_pagamento: null,
  }
}

/** Junta os pedaços de texto do PDF em linhas (mesma altura = mesma linha, da esquerda para a direita). */
export function linhasDosItensPdf(itens = []) {
  const grupos = []
  for (const it of itens) {
    const texto = String(it?.str ?? '')
    if (!texto.trim()) continue
    const x = Number(it?.transform?.[4]) || 0
    const y = Number(it?.transform?.[5]) || 0
    let g = grupos.find((gr) => Math.abs(gr.y - y) <= 2)
    if (!g) { g = { y, partes: [] }; grupos.push(g) }
    g.partes.push({ x, texto })
  }
  return grupos
    .sort((a, b) => b.y - a.y)
    .map((g) => g.partes.sort((a, b) => a.x - b.x).map((p) => p.texto.trim()).join('  '))
}
