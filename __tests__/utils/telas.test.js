import { describe, it, expect } from 'vitest'
import {
  TELAS, expandirPermissoes, moduloDaTela, temPermissoesDefinidas, permiteTela, telaInicial, mapaDaFuncao, telasMarcadas, funcaoDoUsuario,
} from '../../src/utils/telas'

const podeSo = (raw) => (chave) => permiteTela(telasMarcadas(raw), chave)

describe('telas por função', () => {
  it('garçom vê só mesas e pedidos', () => {
    const marcadas = telasMarcadas(mapaDaFuncao('garcom'))
    expect([...marcadas].sort()).toEqual(['mesas', 'pedidos'])
  })

  it('caixa entra direto no caixa', () => {
    expect(telaInicial(podeSo(mapaDaFuncao('caixa')))).toBe('/caixa')
  })

  it('cozinha entra direto na cozinha', () => {
    expect(telaInicial(podeSo(mapaDaFuncao('cozinha')))).toBe('/cozinha')
  })

  it('caixa vale para quem tem PDV ou atendimento', () => {
    expect(moduloDaTela('caixa', (m) => m === 'catalogo')).toBe('catalogo')
    expect(moduloDaTela('caixa', (m) => m === 'pdv')).toBe('pdv')
    expect(permiteTela(['pdv'], 'caixa')).toBe(true)
  })

  it('gerente recebe todas as telas e mantém editar/excluir', () => {
    const mapa = mapaDaFuncao('gerente', { excluir: false })
    expect(TELAS.every((t) => mapa[t.key] === true)).toBe(true)
    expect(mapa.excluir).toBe(false)
  })

  it('reconhece a função pelo mapa salvo', () => {
    expect(funcaoDoUsuario({ permissoes: mapaDaFuncao('garcom') })).toBe('garcom')
    expect(funcaoDoUsuario({ cargo: 'dono' })).not.toBe('personalizado')
  })

  it('permissões antigas continuam liberando o que liberavam', () => {
    expect(expandirPermissoes(['vendas'])).toContain('pdv')
    expect(expandirPermissoes(['catalogo'])).toEqual(expect.arrayContaining(['mesas', 'pedidos', 'cozinha']))
  })

  it('só editar/excluir não conta como telas definidas', () => {
    expect(temPermissoesDefinidas({ editar: true })).toBe(false)
    expect(temPermissoesDefinidas(['pdv'])).toBe(true)
  })
})
