import { normalizarConfigCardapio } from '../../utils/cardapioConfig'

export const UNIDADES_PRODUTO = ['UN', 'CX', 'KG', 'G', 'L', 'ML', 'M', 'PÇ']

export function normalizarSiglaProduto(valor) {
  const sigla = String(valor || '').trim().toUpperCase()
  return sigla || 'UN'
}

export function imagemProduto(produto) {
  return produto?.imagem_url || produto?.img_url || produto?.imagemurl || ''
}

function numeroOu(valor, padrao) {
  if (valor === '' || valor === null || valor === undefined) return padrao
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : padrao
}

export function produtoParaForm(produto = {}) {
  return {
    nome: produto.nome || '',
    codigo: produto.codigo || '',
    categoria: produto.categoria || 'Geral',
    marca: produto.marca || '',
    descricao: produto.descricao || '',
    preco: produto.preco ?? '',
    custo: produto.custo ?? '',
    estoque: produto.estoque ?? 0,
    estoque_minimo: produto.estoque_minimo ?? 5,
    sigla: normalizarSiglaProduto(produto.sigla),
    imagem_url: imagemProduto(produto),
    cardapio_ativo: produto.cardapio_ativo !== false,
    cardapio_controlar_estoque: produto.cardapio_controlar_estoque !== false,
    cardapio_config: normalizarConfigCardapio(produto.cardapio_config),
    ncm: produto.ncm || '',
    cfop: produto.cfop || '',
    csosn: produto.csosn || '',
    // Só manda os campos fiscais se a coluna existe (migration 041) ou se foram preenchidos.
    fiscal_existe: Object.prototype.hasOwnProperty.call(produto, 'ncm'),
  }
}

/** Campos fiscais da NFC-e (opcionais; vazios = padrão da configuração da NFC-e). */
export function camposFiscaisProduto(form = {}) {
  const dig = (v) => String(v ?? '').replace(/\D/g, '')
  const ncm = dig(form.ncm)
  const cfop = dig(form.cfop)
  const csosn = dig(form.csosn)
  if (ncm && ncm.length !== 8) throw new Error('NCM deve ter 8 dígitos.')
  if (cfop && !/^5\d{3}$/.test(cfop)) throw new Error('CFOP da NFC-e deve começar com 5 (ex.: 5102).')
  if (csosn && !['102', '103', '300', '400', '500'].includes(csosn)) throw new Error('CSOSN deve ser 102, 103, 300, 400 ou 500.')
  if (!form.fiscal_existe && !ncm && !cfop && !csosn) return {}
  return { ncm: ncm || null, cfop: cfop || null, csosn: csosn || null }
}

export function montarPayloadProduto(form = {}) {
  return {
    nome: String(form.nome || '').trim(),
    codigo: String(form.codigo || '').trim() || null,
    categoria: String(form.categoria || '').trim() || 'Geral',
    marca: String(form.marca || '').trim() || null,
    preco: numeroOu(form.preco, 0),
    custo: numeroOu(form.custo, 0),
    estoque: numeroOu(form.estoque, 0),
    estoque_minimo: numeroOu(form.estoque_minimo, 5),
    sigla: normalizarSiglaProduto(form.sigla ?? form.unidade),
    descricao: String(form.descricao || '').trim() || null,
    imagem_url: String(form.imagem_url || '').trim() || null,
    cardapio_ativo: form.cardapio_ativo !== false,
    cardapio_controlar_estoque: form.cardapio_controlar_estoque !== false,
    cardapio_config: normalizarConfigCardapio(form.cardapio_config),
    ...camposFiscaisProduto(form),
  }
}
