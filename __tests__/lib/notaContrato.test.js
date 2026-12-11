import { describe, expect, it } from 'vitest'
import {
  agruparParcelasPorCompetencia,
  competenciaParaData,
  labelCompetencia,
  normalizarCompetencia,
} from '../../src/utils/notaContrato'

describe('notaContrato', () => {
  it('normaliza competências em YYYY-MM', () => {
    expect(normalizarCompetencia('2026-01-10')).toBe('2026-01')
    expect(normalizarCompetencia('2026-02')).toBe('2026-02')
    expect(normalizarCompetencia('')).toBeNull()
    expect(normalizarCompetencia('sem data')).toBeNull()
  })

  it('agrupa parcelas do mesmo mês e soma os valores', () => {
    const grupos = agruparParcelasPorCompetencia([
      { descricao: 'Parcela 1', valor: '1000', data_execucao: '2026-01-10' },
      { descricao: 'Parcela 2', valor: 500, data_execucao: '2026-01-20' },
      { descricao: 'Parcela 3', valor: 750, data_execucao: '2026-02-10' },
    ])

    expect(grupos).toHaveLength(2)
    expect(grupos[0]).toMatchObject({ competencia: '2026-01', valor: 1500 })
    expect(grupos[1]).toMatchObject({ competencia: '2026-02', valor: 750 })
    expect(grupos[0].descricao).toBe('Parcela 1, Parcela 2')
  })

  it('ordena por competência e ignora itens sem data', () => {
    const grupos = agruparParcelasPorCompetencia([
      { valor: 100, data_execucao: '2026-03-01' },
      { valor: 200, data_execucao: null },
      { valor: 300, data_competencia: '2026-01-01' },
    ])

    expect(grupos.map((g) => g.competencia)).toEqual(['2026-01', '2026-03'])
  })

  it('converte competência para data e exibe rótulo amigável', () => {
    expect(competenciaParaData('2026-01')).toBe('2026-01-01')
    expect(competenciaParaData('')).toBeNull()
    expect(labelCompetencia('2026-01')).toBe('janeiro/2026')
    expect(labelCompetencia('2026-12')).toBe('dezembro/2026')
  })
})
