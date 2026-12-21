import { describe, expect, it } from 'vitest'
import {
  imagemProduto,
  montarPayloadProduto,
  normalizarSiglaProduto,
  produtoParaForm,
} from '../../src/sistemas/estoque-pdv/produtoForm'

describe('produtoForm', () => {
  it('envia sigla e nunca envia a coluna unidade no payload', () => {
    const payload = montarPayloadProduto({
      nome: '  Pizza Calabresa  ',
      sigla: 'un',
      preco: '49.9',
      custo: '',
      estoque: '3',
      estoque_minimo: '',
      imagem_url: ' https://cdn.exemplo/pizza.jpg ',
      cardapio_config: { grupos: [{ nome: 'Tamanho' }] },
    })

    expect(payload).not.toHaveProperty('unidade')
    expect(payload.nome).toBe('Pizza Calabresa')
    expect(payload.sigla).toBe('UN')
    expect(payload.preco).toBe(49.9)
    expect(payload.custo).toBe(0)
    expect(payload.estoque).toBe(3)
    expect(payload.estoque_minimo).toBe(5)
    expect(payload.imagem_url).toBe('https://cdn.exemplo/pizza.jpg')
    expect(payload.cardapio_config.grupos).toHaveLength(1)
  })

  it('aceita unidade legada como fallback da sigla', () => {
    expect(montarPayloadProduto({ nome: 'Refrigerante', unidade: 'l' }).sigla).toBe('L')
    expect(normalizarSiglaProduto('')).toBe('UN')
  })

  it('normaliza produto do banco para o formulário', () => {
    const form = produtoParaForm({
      nome: 'Pizza',
      sigla: 'cx',
      img_url: 'https://cdn.exemplo/pizza.jpg',
      preco: 0,
      cardapio_config: { grupos: [] },
    })

    expect(form.sigla).toBe('CX')
    expect(form.imagem_url).toBe('https://cdn.exemplo/pizza.jpg')
    expect(form.cardapio_ativo).toBe(true)
    expect(form.cardapio_controlar_estoque).toBe(true)
  })

  it('resolve os campos legados de imagem', () => {
    expect(imagemProduto({ imagem_url: 'a' })).toBe('a')
    expect(imagemProduto({ img_url: 'b' })).toBe('b')
    expect(imagemProduto({ imagemurl: 'c' })).toBe('c')
    expect(imagemProduto({})).toBe('')
  })
})
