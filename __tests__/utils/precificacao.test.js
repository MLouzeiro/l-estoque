import { describe, expect, it } from 'vitest'
import { calcularMensalidade } from '../../src/sistemas/portal/precificacao'

const precos = [
  { modulo: 'pdv', preco_mensal: 29.9 },
  { modulo: 'catalogo', preco_mensal: 39.9 },
  { modulo: 'crm', preco_mensal: 24.9 },
]
const basico = { slug: 'basico', valor_mensal: 49.9, modulos: ['dashboard', 'estoque', 'financeiro', 'pdv'] }

describe('calcularMensalidade', () => {
  it('pacote sem extras cobra só o plano', () => {
    const r = calcularMensalidade({ plano: basico, modulos: basico.modulos, precos })
    expect(r.total).toBe(49.9)
    expect(r.avulsos).toEqual([])
  })

  it('pacote + módulos avulsos soma o preço de cada extra', () => {
    const r = calcularMensalidade({ plano: basico, modulos: [...basico.modulos, 'catalogo', 'crm'], precos })
    expect(r.somaAvulsos).toBe(64.8)
    expect(r.total).toBe(114.7)
  })

  it('personalizado soma só os módulos marcados', () => {
    const r = calcularMensalidade({ plano: { slug: 'personalizado', valor_mensal: 0 }, modulos: ['pdv', 'catalogo'], precos })
    expect(r.personalizado).toBe(true)
    expect(r.total).toBe(69.8)
  })

  it('valor fixo negociado substitui o cálculo', () => {
    const r = calcularMensalidade({ plano: basico, modulos: [...basico.modulos, 'crm'], precos, valorFixo: '60' })
    expect(r.calculado).toBe(74.8)
    expect(r.total).toBe(60)
  })

  it('avisa módulos do pacote que foram desmarcados', () => {
    const r = calcularMensalidade({ plano: basico, modulos: ['dashboard', 'pdv'], precos })
    expect(r.faltandoDoPacote).toEqual(['estoque', 'financeiro'])
  })
})
