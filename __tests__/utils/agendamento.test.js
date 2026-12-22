import { describe, expect, it } from 'vitest'
import {
  formatarAgendamento,
  inputLocalParaIso,
  minimoAgendamento,
  normalizarOpcoesAgendamento,
  paraInputLocal,
  rotuloAgendamento,
  situacaoAgendamento,
  validarAgendamento,
} from '../../src/utils/agendamento'

// Datas locais (sem "Z") para não depender do fuso da máquina.
const agora = new Date(2026, 11, 22, 10, 7) // 22/12/2026 10:07 (terça)

describe('agendamento (data de retirada)', () => {
  it('normaliza a configuração', () => {
    expect(normalizarOpcoesAgendamento(null)).toEqual({ modo: 'desligado', antecedencia_horas: 0 })
    expect(normalizarOpcoesAgendamento({ modo: 'obrigatorio', antecedencia_horas: '24' })).toEqual({ modo: 'obrigatorio', antecedencia_horas: 24 })
    expect(normalizarOpcoesAgendamento({ modo: 'xyz', antecedencia_horas: 9999 })).toEqual({ modo: 'desligado', antecedencia_horas: 720 })
  })

  it('converte entre o campo datetime-local e ISO', () => {
    expect(paraInputLocal(new Date(2026, 11, 25, 15, 0))).toBe('2026-12-25T15:00')
    const iso = inputLocalParaIso('2026-12-25T15:00')
    expect(new Date(iso).getTime()).toBe(new Date(2026, 11, 25, 15, 0).getTime())
    expect(inputLocalParaIso('')).toBeNull()
    expect(inputLocalParaIso('25/12/2026')).toBeNull()
  })

  it('calcula o primeiro horário aceito, arredondado a 15 min', () => {
    expect(paraInputLocal(minimoAgendamento(0, agora))).toBe('2026-12-22T10:15')
    expect(paraInputLocal(minimoAgendamento(24, agora))).toBe('2026-12-23T10:15')
  })

  it('valida conforme o modo e a antecedência', () => {
    expect(validarAgendamento('', { modo: 'desligado' }, agora)).toEqual({ ok: true, iso: null })
    expect(validarAgendamento('', { modo: 'opcional' }, agora)).toEqual({ ok: true, iso: null })
    expect(validarAgendamento('', { modo: 'obrigatorio' }, agora).ok).toBe(false)
    const cedo = validarAgendamento('2026-12-22T15:00', { modo: 'obrigatorio', antecedencia_horas: 24 }, agora)
    expect(cedo.ok).toBe(false)
    expect(cedo.erro).toMatch(/a partir de/)
    expect(validarAgendamento('2026-12-24T15:00', { modo: 'obrigatorio', antecedencia_horas: 24 }, agora).ok).toBe(true)
    expect(validarAgendamento('2027-06-01T15:00', { modo: 'opcional' }, agora).ok).toBe(false)
  })

  it('formata e classifica a data', () => {
    expect(formatarAgendamento(new Date(2026, 11, 25, 15, 0))).toMatch(/25\/12 às 15:00$/)
    expect(formatarAgendamento(null)).toBe('')
    expect(rotuloAgendamento({ forma_entrega: 'entrega' })).toBe('Entrega')
    expect(rotuloAgendamento({ forma_entrega: 'retirada' })).toBe('Retirada')
    expect(situacaoAgendamento(new Date(2026, 11, 22, 9, 0), agora)).toBe('atrasado')
    expect(situacaoAgendamento(new Date(2026, 11, 22, 18, 0), agora)).toBe('hoje')
    expect(situacaoAgendamento(new Date(2026, 11, 23, 9, 0), agora)).toBe('amanha')
    expect(situacaoAgendamento(new Date(2026, 11, 28, 9, 0), agora)).toBe('futuro')
  })
})
