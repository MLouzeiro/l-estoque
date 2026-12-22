import { describe, expect, it } from 'vitest'
import {
  normalizarTexto,
  codigoDoProduto,
  filtrarProdutos,
  encontrarProdutoPorCodigo,
  parseValorMonetario,
  calcularTotais,
  calcularTroco,
  validarQuantidade,
  montarItensVenda,
} from '../../src/sistemas/estoque-pdv/pdvCalculos'

const produtos = [
  { id: '1', nome: 'Bolo de Pote', codigo: '7891001', preco: 10, estoque: 8 },
  { id: '2', nome: 'Café com Leite', codigo: '7891002', preco: 7.5, estoque: 3 },
  { id: '3', nome: 'Água Mineral', ean: '7891003', preco: 3, estoque: 0 },
]

describe('busca do PDV', () => {
  it('normaliza acentos e caixa', () => {
    expect(normalizarTexto('  ÁGUA  ')).toBe('agua')
  })

  it('encontra por nome, código e código de barras', () => {
    expect(filtrarProdutos(produtos, 'cafe')).toHaveLength(1)
    expect(filtrarProdutos(produtos, '7891001')).toHaveLength(1)
    expect(filtrarProdutos(produtos, '7891003')).toHaveLength(1)
  })

  it('retorna todos quando a busca está vazia', () => {
    expect(filtrarProdutos(produtos, '')).toHaveLength(3)
  })

  it('usa campo alternativo de código de barras', () => {
    expect(codigoDoProduto(produtos[2])).toBe('7891003')
  })

  it('localiza produto por código exato', () => {
    expect(encontrarProdutoPorCodigo(produtos, '7891002')?.id).toBe('2')
    expect(encontrarProdutoPorCodigo(produtos, '999')).toBeNull()
  })
})

describe('valores do PDV', () => {
  it('interpreta valores com vírgula e ponto', () => {
    expect(parseValorMonetario('1.234,56')).toBe(1234.56)
    expect(parseValorMonetario('12,5')).toBe(12.5)
    expect(parseValorMonetario('')).toBe(0)
  })

  it('calcula subtotal, desconto e total', () => {
    const carrinho = [
      { id: '1', preco: 10, qtd: 2 },
      { id: '2', preco: 7.5, qtd: 1 },
    ]
    expect(calcularTotais(carrinho)).toEqual({
      subtotal: 27.5,
      desconto: 0,
      total: 27.5,
    })
    expect(calcularTotais(carrinho, '2,50')).toEqual({
      subtotal: 27.5,
      desconto: 2.5,
      total: 25,
    })
  })

  it('não permite desconto maior que o subtotal', () => {
    expect(calcularTotais([{ preco: 10, qtd: 1 }], 50).total).toBe(0)
  })

  it('calcula troco sem valores negativos', () => {
    expect(calcularTroco(25, '30,00')).toBe(5)
    expect(calcularTroco(25, '20')).toBe(0)
  })
})

describe('estoque do PDV', () => {
  it('valida quantidade contra o estoque', () => {
    expect(validarQuantidade(produtos[0], 2).ok).toBe(true)
    expect(validarQuantidade(produtos[0], 0).ok).toBe(false)
    expect(validarQuantidade(produtos[0], 7, 2)).toEqual({
      ok: false,
      mensagem: 'Estoque insuficiente. Disponível: 8 un.',
    })
    expect(validarQuantidade(produtos[2], 1).ok).toBe(false)
  })

  it('libera produtos sem controle de estoque mesmo com saldo zero', () => {
    const produto = { ...produtos[2], cardapio_controlar_estoque: false }
    expect(validarQuantidade(produto, 3)).toEqual({ ok: true, quantidade: 3 })
    expect(validarQuantidade(produto, 3, 4).ok).toBe(true)
    expect(validarQuantidade(produto, 0).ok).toBe(false)
  })
})

describe('payload da venda', () => {
  it('envia preços originais quando não há desconto', () => {
    const carrinho = [
      { id: '1', preco: 10, qtd: 2 },
      { id: '2', preco: 7.5, qtd: 1 },
    ]
    expect(montarItensVenda(carrinho, 0)).toEqual([
      { produto_id: '1', qtd: 2, preco_unitario: 10 },
      { produto_id: '2', qtd: 1, preco_unitario: 7.5 },
    ])
  })

  it('distribui o desconto mantendo o total exato', () => {
    const carrinho = [
      { id: '1', preco: 10, qtd: 3 },
      { id: '2', preco: 7.5, qtd: 1 },
    ]
    const itens = montarItensVenda(carrinho, '2,50')
    const total = itens.reduce(
      (acc, item) => acc + item.preco_unitario * item.qtd,
      0,
    )
    expect(total).toBeCloseTo(35, 2)
    expect(itens.every((item) => item.preco_unitario >= 0)).toBe(true)
  })

  it('devolve lista vazia para carrinho vazio', () => {
    expect(montarItensVenda([], 10)).toEqual([])
  })

  it('inclui opções, nome e observações quando existirem', () => {
    const opcoes = [{ grupo_id: 'g1', grupo: 'Tamanho', opcoes: [{ id: 'o1', nome: 'Grande', preco: 0 }] }]
    const carrinho = [
      { id: '1', nome: 'Pizza', preco: 39.9, qtd: 1, opcoes, observacoes: 'Sem cebola' },
      { id: '2', nome: 'Refrigerante', preco: 5, qtd: 2 },
    ]
    const itens = montarItensVenda(carrinho, 0)
    expect(itens[0]).toMatchObject({
      produto_id: '1', nome_produto: 'Pizza', qtd: 1, preco_unitario: 39.9, opcoes, observacoes: 'Sem cebola',
    })
    expect(itens[1]).not.toHaveProperty('opcoes')
    expect(itens[1]).not.toHaveProperty('observacoes')
  })
})

describe('status e faturamento das vendas', async () => {
  const { rotuloStatusVenda, somarFaturamento, vendaFaturada } = await import('../../src/sistemas/estoque-pdv/pdvCalculos')

  it('cancelada nunca aparece como pendente', () => {
    expect(rotuloStatusVenda({ status: 'cancelada', pagamento_status: 'estornado' })).toEqual({ label: 'Cancelada', tom: 'erro' })
    expect(rotuloStatusVenda({ status: 'pendente_aprovacao', status_operacional: 'cancelado' }).label).toBe('Cancelada')
  })

  it('descreve pagas, aguardando aceite e contas abertas', () => {
    expect(rotuloStatusVenda({ status: 'concluida', pagamento_status: 'pago', status_operacional: 'finalizado' }).label).toBe('Concluída')
    expect(rotuloStatusVenda({ status: 'concluida', pagamento_status: 'pago', status_operacional: 'em_preparo' }).label).toBe('Paga · Em preparo')
    expect(rotuloStatusVenda({ status: 'pendente_aprovacao', pagamento_status: 'pendente', status_operacional: 'aguardando_confirmacao' }).label).toBe('Aguardando aceite')
    expect(rotuloStatusVenda({ status: 'pendente', pagamento_status: 'pendente', status_operacional: 'em_preparo', modalidade: 'mesa' }).label).toBe('Conta aberta')
    expect(rotuloStatusVenda({ status: 'concluida' }).label).toBe('Concluída')
  })

  it('faturamento soma só vendas pagas e não canceladas', () => {
    const vendas = [
      { total: 199.9, status: 'cancelada', pagamento_status: 'estornado' },
      { total: 59.9, status: 'concluida', pagamento_status: 'pago' },
      { total: 30, status: 'pendente_aprovacao', pagamento_status: 'pendente' },
      { total: 10.1, status: 'concluida' },
    ]
    expect(somarFaturamento(vendas)).toBe(70)
    expect(vendaFaturada({ status: 'concluida', pagamento_status: 'estornado' })).toBe(false)
  })
})

describe('grade do caixa: categorias e mais vendidos', async () => {
  const m = await import('../../src/sistemas/estoque-pdv/pdvCalculos')
  const lista = [
    { id: 'a', nome: 'X-Burger', categoria: 'Lanches' },
    { id: 'b', nome: 'Coca Lata', categoria: 'Bebidas' },
    { id: 'c', nome: 'Água', categoria: 'bebidas' },
    { id: 'd', nome: 'Brinde' },
  ]

  it('lista categorias sem repetir e filtra (inclusive sem categoria)', () => {
    expect(m.categoriasDosProdutos(lista)).toEqual(['Bebidas', 'Lanches'])
    expect(m.filtrarPorCategoria(lista, 'Bebidas').map((p) => p.id)).toEqual(['b', 'c'])
    expect(m.filtrarPorCategoria(lista, m.SEM_CATEGORIA).map((p) => p.id)).toEqual(['d'])
    expect(m.filtrarPorCategoria(lista, '')).toHaveLength(4)
  })

  it('ranking ignora vendas canceladas e ordena por mais vendidos', () => {
    const ranking = m.rankingMaisVendidos([
      { status: 'concluida', venda_itens: [{ produto_id: 'b', qtd: 3 }, { produto_id: 'a', quantidade: 1 }] },
      { status: 'cancelada', venda_itens: [{ produto_id: 'a', qtd: 10 }] },
      { status: 'concluida', venda_itens: [{ produto_id: 'c', qtd: 3 }] },
    ])
    expect(ranking).toEqual({ b: 3, a: 1, c: 3 })
    expect(m.ordenarProdutosPdv(lista, 'mais_vendidos', ranking).map((p) => p.id)).toEqual(['c', 'b', 'a', 'd'])
    expect(m.ordenarProdutosPdv(lista, 'nome').map((p) => p.id)).toEqual(['c', 'd', 'b', 'a'])
  })

  it('iniciais e cor estável para cartão sem foto', () => {
    expect(m.iniciaisProduto('Coca Lata 350ml')).toBe('CL')
    expect(m.iniciaisProduto('pastel')).toBe('PA')
    expect(m.iniciaisProduto('')).toBe('?')
    expect(m.corCategoria('Bebidas')).toBe(m.corCategoria('bebidas'))
    expect(m.corCategoria('')).toBe('slate')
  })
})

describe('calculadora de troco', () => {
  it('sugere valor exato e notas prováveis', async () => {
    const m = await import('../../src/sistemas/estoque-pdv/pdvCalculos')
    expect(m.sugestoesRecebido(37.5)).toEqual([37.5, 40, 50, 100, 200])
    expect(m.sugestoesRecebido(52)).toEqual([52, 55, 60, 100, 150])
    expect(m.sugestoesRecebido(199.9)).toEqual([199.9, 200, 250, 300])
    expect(m.sugestoesRecebido(100)).toEqual([100, 150, 200])
    expect(m.sugestoesRecebido(0)).toEqual([])
  })

  it('calcula quanto falta receber', async () => {
    const m = await import('../../src/sistemas/estoque-pdv/pdvCalculos')
    expect(m.faltaReceber(30, '20')).toBe(10)
    expect(m.faltaReceber(30, '50')).toBe(0)
    expect(m.faltaReceber(30, '')).toBe(0)
    expect(m.calcularTroco(37.5, '50,00')).toBe(12.5)
  })
})
