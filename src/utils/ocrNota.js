// Leitura de notas/cupons por foto: compressao, OCR (Tesseract) e extracao
// de loja, CNPJ, data, itens e total. Funcoes puras (parseNotaFiscal) testaveis.

const MOEDA_FIM = /((?:\d{1,3}(?:\.\d{3})*|\d+),\d{2})\s*$/
const IGNORAR_ITEM = /TOTAL|SUBTOTAL|VALOR|PAGAR|TROCO|DINHEIRO|CARTAO|CART[AÃ]O|CR[EÉ]DITO|D[EÉ]BITO|PIX|VISA|MASTER|ELO|CNPJ|CPF|NOTA|FISCAL|IMPOSTO|TRIBUTO|OPERADOR|AUTORIZ|CHAVE|CONSULTA|DESCONTO|ACRESCIMO|ACR[EÉ]SCIMO/i
const LINHA_TOTAL = /TOTAL|VALOR\s*A\s*PAGAR|VLR\s*LIQ|RECEBIDO|PAGO/i

const CATEGORIAS = [
  { categoria: 'Alimentação', termos: /mercado|supermercado|atacad|padaria|panificadora|a[cç]ougue|hortifruti|restaurante|lanchonete|pizza|ifood|ra[ií]zes|assai|carrefour|extra|pao de acucar|p[aã]o de a[cç][uú]car/i },
  { categoria: 'Saúde', termos: /farm[aá]cia|drogaria|hospital|cl[ií]nica|laborat[oó]rio|odont|dental|fisioterapia/i },
  { categoria: 'Transporte', termos: /posto|combust[ií]vel|gasolina|etanol|diesel|uber|99\s|estacionamento|ped[aá]gio|oficina|pneu|auto\s*pe[cç]as/i },
  { categoria: 'Educação', termos: /escola|col[eé]gio|faculdade|universidade|curso|livraria|treinamento/i },
  { categoria: 'Moradia', termos: /aluguel|condom[ií]nio|energia|cemig|enel|equatorial|luz|saneamento|sabesp|[aá]gua|internet|telefone|vivo|claro|tim\b|oi\b/i },
  { categoria: 'Assinaturas', termos: /netflix|spotify|disney|prime video|streaming|assinatura|youtube premium/i },
  { categoria: 'Lazer', termos: /cinema|teatro|academia|shopping|viagem|hotel|pousada|parque/i },
  { categoria: 'Vestuário', termos: /roupa|cal[cç]ado|t[eê]nis|camisa|loja de vestu/i },
]

export function categoriaDaNota(texto = '') {
  const alvo = String(texto || '')
  for (const item of CATEGORIAS) {
    if (item.termos.test(alvo)) return item.categoria
  }
  return 'Outros'
}

export function formatarCnpj(digitos) {
  const d = String(digitos || '').replace(/\D/g, '')
  if (d.length !== 14) return ''
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}

export function parseNotaFiscal(texto = '') {
  const bruto = String(texto || '')
  const linhas = bruto
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 2)

  let loja = ''
  for (let i = 0; i < Math.min(8, linhas.length); i++) {
    const l = linhas[i]
    if (IGNORAR_ITEM.test(l) || MOEDA_FIM.test(l) || l.length < 4) continue
    loja = l.replace(/[^\p{L}\p{N}\s.&'-]/gu, '').substring(0, 48).trim().toUpperCase()
    if (loja) break
  }

  const cnpj = formatarCnpj((bruto.match(/\d{2}[.\s]?\d{3}[.\s]?\d{3}[/\s]?\d{4}[-\s]?\d{2}/) || [''])[0])

  let data = ''
  const mData = bruto.match(/(\d{2})[/.-](\d{2})[/.-](\d{4})/)
  if (mData) data = `${mData[3]}-${mData[2]}-${mData[1]}`

  const itens = []
  let maiorValor = 0
  let totalInformado = 0
  for (const linha of linhas) {
    const mValor = linha.match(MOEDA_FIM)
    if (!mValor) continue
    const valor = Number(mValor[1].replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(valor) || valor <= 0 || valor > 500000) continue
    if (valor > maiorValor) maiorValor = valor
    if (IGNORAR_ITEM.test(linha)) {
      if (LINHA_TOTAL.test(linha)) totalInformado = valor
      continue
    }
    const qtdMatch = linha.match(/^(\d+)\s*(?:x|X|UN|Un)\s+/)
    const qtd = qtdMatch ? Number(qtdMatch[1]) || 1 : 1
    let descricao = linha.replace(MOEDA_FIM, '').replace(/^(\d+)\s*(?:x|X|UN|Un)\s+/, '').replace(/^\d+\s+/, '').trim()
    if (descricao.length < 3) continue
    itens.push({ descricao, qtd, valor })
  }

  const somaItens = itens.reduce((acc, item) => acc + item.valor * item.qtd, 0)
  const total = totalInformado || (somaItens > 0 && Math.abs(somaItens - maiorValor) < 5 ? somaItens : maiorValor)

  const descricao = loja
    ? `Compra ${loja}`
    : (itens[0]?.descricao ? `Compra ${itens[0].descricao}` : '')

  return {
    loja,
    cnpj,
    data,
    total: Math.round(total * 100) / 100,
    itens,
    descricao,
    categoria: categoriaDaNota(`${loja} ${bruto}`),
  }
}

function carregarImagem(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem.'))
    img.src = dataUrl
  })
}

export async function comprimirImagem(file, { largura = 1200, qualidade = 0.72 } = {}) {
  const dataUrlOriginal = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })

  const img = await carregarImagem(dataUrlOriginal)
  const escala = Math.min(1, largura / (img.width || largura))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round((img.width || largura) * escala))
  canvas.height = Math.max(1, Math.round((img.height || largura) * escala))
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const preview = canvas.toDataURL('image/jpeg', qualidade)
  const blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', qualidade))
  return { blob: blob || file, preview }
}

export async function lerNotaFiscal(file) {
  if (!file) throw new Error('Selecione ou tire uma foto da nota.')
  if (!/^image\//i.test(file.type || '')) throw new Error('Envie uma imagem da nota (JPG, PNG ou WEBP).')

  const { blob, preview } = await comprimirImagem(file)
  let nota = parseNotaFiscal('')
  let erro = ''
  try {
    const Tesseract = (await import('tesseract.js')).default
    const { data } = await Tesseract.recognize(blob, 'por')
    nota = parseNotaFiscal(data?.text || '')
  } catch {
    erro = 'Não foi possível ler o texto da nota. Preencha os dados manualmente.'
  }
  return { ...nota, preview, erro, arquivo: new File([blob], `nota-${Date.now()}.jpg`, { type: 'image/jpeg' }) }
}
