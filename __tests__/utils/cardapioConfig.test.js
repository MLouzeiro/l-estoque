import { describe, expect, it } from 'vitest'
import {
  calcularPrecoSelecao,
  chaveItemCarrinho,
  gruposAtivosCardapio,
  montarOpcoesSnapshot,
  normalizarConfigCardapio,
  precoMinimoProduto,
  produtoTemOpcoes,
  resumirOpcoesSalvas,
  resumirSelecao,
  selecaoInicial,
  validarSelecao,
} from '../../src/utils/cardapioConfig'

const pizza = {
  id: 'pizza-1',
  nome: 'Pizza',
  preco: 0,
  cardapio_config: {
    grupos: [
      {
        id: 'tamanho',
        nome: 'Tamanho',
        tipo: 'unico',
        min: 1,
        max: 1,
        regra_preco: 'maior',
        opcoes: [
          { id: 'pequena', nome: 'Pequena', preco: 35, ativo: true },
          { id: 'grande', nome: 'Grande', preco: 55, ativo: true },
        ],
      },
      {
        id: 'sabores',
        nome: 'Sabores',
        tipo: 'multiplo',
        min: 1,
        max: 2,
        regra_preco: 'somar',
        opcoes: [
          { id: 'calabresa', nome: 'Calabresa', preco: 8 },
          { id: 'marguerita', nome: 'Marguerita', preco: 10 },
          { id: 'bacon', nome: 'Bacon', preco: 12 },
        ],
      },
      {
        id: 'borda',
        nome: 'Borda',
        tipo: 'unico',
        min: 0,
        max: 1,
        regra_preco: 'somar',
        opcoes: [
          { id: 'catupiry', nome: 'Catupiry', preco: 6 },
          { id: 'sem', nome: 'Sem borda', preco: 0 },
        ],
      },
    ],
  },
}

const bolo = { id: 'bolo-1', nome: 'Bolo de pote', preco: 12, cardapio_config: {} }

describe('configuração do cardápio', () => {
  it('normaliza JSON inválido e mantém produto simples sem opções', () => {
    expect(normalizarConfigCardapio('{invalido')).toEqual({ grupos: [] })
    expect(produtoTemOpcoes(bolo)).toBe(false)
    expect(precoMinimoProduto(bolo)).toBe(12)
  })

  it('ignora grupos e opções inativos', () => {
    const grupos = gruposAtivosCardapio({
      cardapio_config: {
        grupos: [
          { id: 'g1', nome: 'Ativo', ativo: true, opcoes: [{ id: 'o1', nome: 'Ok' }] },
          { id: 'g2', nome: 'Inativo', ativo: false, opcoes: [{ id: 'o2', nome: 'Não' }] },
          { id: 'g3', nome: 'Sem opção ativa', opcoes: [{ id: 'o3', nome: 'Não', ativo: false }] },
        ],
      },
    })
    expect(grupos.map((grupo) => grupo.id)).toEqual(['g1'])
  })

  it('calcula o preço mínimo com opções obrigatórias', () => {
    expect(precoMinimoProduto(pizza)).toBe(35 + 8)
  })

  it('calcula opção única por maior valor e múltiplas por soma', () => {
    const selecao = { tamanho: ['grande'], sabores: ['calabresa', 'marguerita'], borda: ['catupiry'] }
    expect(calcularPrecoSelecao(pizza, selecao)).toBe(55 + 8 + 10 + 6)
  })

  it('valida obrigatoriedade e limite máximo', () => {
    expect(validarSelecao(pizza, { sabores: ['calabresa'] }).ok).toBe(false)
    expect(validarSelecao(pizza, { tamanho: ['grande'], sabores: ['calabresa', 'marguerita', 'bacon'] })).toEqual({
      ok: false,
      mensagem: 'Escolha no máximo 2 opção(ões) em "Sabores".',
      grupoId: 'sabores',
    })
    expect(validarSelecao(pizza, { tamanho: ['grande'], sabores: ['calabresa'] }).ok).toBe(true)
  })

  it('seleciona automaticamente opções únicas obrigatórias', () => {
    expect(selecaoInicial(pizza)).toEqual({ tamanho: ['pequena'], sabores: [], borda: [] })
  })

  it('resume e gera snapshot das opções escolhidas', () => {
    const selecao = { tamanho: ['grande'], sabores: ['calabresa', 'marguerita'], borda: ['catupiry'] }
    expect(resumirSelecao(pizza, selecao)).toBe('Tamanho: Grande · Sabores: Calabresa, Marguerita · Borda: Catupiry')
    const snapshot = montarOpcoesSnapshot(pizza, selecao)
    expect(snapshot[0]).toMatchObject({ grupo: 'Tamanho', adicional: 55 })
    expect(snapshot[1].opcoes).toHaveLength(2)
    expect(resumirOpcoesSalvas(snapshot)).toBe('Tamanho: Grande · Sabores: Calabresa, Marguerita · Borda: Catupiry')
  })

  it('gera chave estável para variações e observação', () => {
    const a = chaveItemCarrinho('pizza-1', { tamanho: ['grande'], sabores: ['marguerita', 'calabresa'] }, 'Sem cebola')
    const b = chaveItemCarrinho('pizza-1', { sabores: ['calabresa', 'marguerita'], tamanho: ['grande'] }, ' sem cebola ')
    expect(a).toBe(b)
    expect(chaveItemCarrinho('bolo-1')).toBe('bolo-1')
    expect(a).not.toBe(chaveItemCarrinho('pizza-1', { tamanho: ['pequena'], sabores: ['calabresa'] }, 'Sem cebola'))
  })
})
