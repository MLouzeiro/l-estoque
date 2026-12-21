import { describe, expect, it } from 'vitest'
import {
  FOOD_CONFIG_PADRAO, MODALIDADES_FOOD, labelModalidade, normalizarFoodConfig,
} from '../../src/sistemas/lanchonete/foodConfig'

describe('foodConfig', () => {
  it('mapeia as 6 modalidades com regra de pagamento e cozinha', () => {
    const porId = Object.fromEntries(MODALIDADES_FOOD.map((m) => [m.id, m]))
    expect(Object.keys(porId)).toEqual(['pdv', 'consumo_local', 'retirada', 'mesa', 'comanda', 'delivery'])
    expect(porId.pdv).toMatchObject({ pagaNaHora: true, vaiParaCozinha: false })
    expect(porId.consumo_local).toMatchObject({ pagaNaHora: true, vaiParaCozinha: true })
    expect(porId.mesa).toMatchObject({ pagaNaHora: false, vaiParaCozinha: true })
    expect(porId.comanda).toMatchObject({ pagaNaHora: false, vaiParaCozinha: true })
  })

  it('devolve padrões completos para vazio, nulo ou inválido', () => {
    for (const raw of [null, undefined, '', '{', [], 42, {}]) {
      expect(normalizarFoodConfig(raw)).toEqual({ ...FOOD_CONFIG_PADRAO, modalidades: [...FOOD_CONFIG_PADRAO.modalidades] })
    }
    expect(FOOD_CONFIG_PADRAO).toMatchObject({
      cozinha_tela: true, cozinha_painel: true, cozinha_impressao: false, impressao_automatica: false, senha_chamada: true,
    })
  })

  it('mantém só modalidades válidas, na ordem canônica e sem duplicar', () => {
    expect(normalizarFoodConfig({ modalidades: ['mesa', 'hack', 'pdv', 'mesa'] }).modalidades).toEqual(['pdv', 'mesa'])
    expect(normalizarFoodConfig({ modalidades: ['xx'] }).modalidades).toEqual(['pdv'])
  })

  it('aceita só booleanos e lê JSON em string', () => {
    const cfg = normalizarFoodConfig('{"senha_chamada":false,"cozinha_tela":"nao","impressao_automatica":true}')
    expect(cfg.senha_chamada).toBe(false)
    expect(cfg.cozinha_tela).toBe(true)
    expect(cfg.impressao_automatica).toBe(true)
  })

  it('não muta o padrão', () => {
    const cfg = normalizarFoodConfig({})
    cfg.modalidades.push('x')
    expect(FOOD_CONFIG_PADRAO.modalidades).not.toContain('x')
  })

  it('labelModalidade', () => {
    expect(labelModalidade('consumo_local')).toBe('Balcão (comer aqui)')
    expect(labelModalidade('retirada')).toBe('Para viagem')
    expect(labelModalidade('outra')).toBe('outra')
    expect(labelModalidade(null)).toBe('')
  })
})
