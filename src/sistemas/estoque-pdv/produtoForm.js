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
  }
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
  }
}
