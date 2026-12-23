import { describe, expect, it } from 'vitest'
import { analisarUsoEmpresa, painelUso, textoDias } from '../../src/sistemas/portal/usoEmpresas'

const HOJE = new Date('2026-12-23T12:00:00Z')
const dias = (n) => new Date(HOJE.getTime() - n * 86400000).toISOString()
const emp = (id, extra = {}) => ({ id, nome: 'Empresa ' + id, created_at: dias(120), modulos: ['dashboard', 'pdv', 'estoque', 'financeiro'], status_assinatura: 'ativo', ...extra })

const dados = {
  uso: {
    vendas_pdv: {
      a: { q30: 80, q60: 70, total: 300, ultimo: dias(1) },
      b: { q30: 0, q60: 20, total: 90, ultimo: dias(45) },
      c: { q30: 4, q60: 40, total: 100, ultimo: dias(10) },
    },
    estoque: { a: { q30: 10, q60: 5, total: 50, ultimo: dias(2) } },
    financeiro: { a: { q30: 30, q60: 25, total: 100, ultimo: dias(0) } },
  },
  usuarios: { a: { total: 3, login30: 3, login7: 2, ultimo_login: dias(0) }, b: { total: 1, login30: 0, login7: 0 } },
  ausentes: ['notas'],
  gerado_em: HOJE.toISOString(),
}

describe('usoEmpresas', () => {
  it('empresa ativa e engajada ganha nota alta e oportunidade', () => {
    const a = analisarUsoEmpresa(emp('a'), dados, HOJE)
    expect(a.situacao).toBe('ativa')
    expect(a.diasSemUso).toBe(0)
    expect(a.nota).toBeGreaterThanOrEqual(90)
    expect(a.usados30.sort()).toEqual(['estoque', 'financeiro', 'pdv'])
    expect(a.semUso).toEqual([])
    expect(a.alertas.map((x) => x.id)).toContain('upsell')
  })

  it('empresa parada gera alerta crítico com estratégias', () => {
    const b = analisarUsoEmpresa(emp('b', { status_assinatura: 'atrasado' }), dados, HOJE)
    expect(b.situacao).toBe('parada')
    expect(b.alertas[0]).toMatchObject({ id: 'parada', nivel: 'critico' })
    expect(b.alertas[0].estrategias.length).toBeGreaterThan(2)
    expect(b.alertas.map((x) => x.id)).toContain('inadimplente')
  })

  it('queda forte de uso e módulo contratado sem uso', () => {
    const c = analisarUsoEmpresa(emp('c'), dados, HOJE)
    expect(c.situacao).toBe('esfriando')
    expect(c.tendencia).toBe(-90)
    const ids = c.alertas.map((x) => x.id)
    expect(ids).toEqual(expect.arrayContaining(['esfriando', 'queda', 'modulo_sem_uso']))
    expect(c.alertas.find((x) => x.id === 'modulo_sem_uso').detalhe).toMatch(/Produtos & Estoque/)
  })

  it('sem registros: nova até 14 dias, depois nunca usou', () => {
    expect(analisarUsoEmpresa(emp('n', { created_at: dias(5) }), dados, HOJE).situacao).toBe('nova')
    const v = analisarUsoEmpresa(emp('v', { created_at: dias(40) }), dados, HOJE)
    expect(v.situacao).toBe('nunca_usou')
    expect(v.nota).toBe(0)
    expect(v.alertas[0].id).toBe('nunca_usou')
  })

  it('painel ordena pior primeiro e conta adoção por módulo', () => {
    const p = painelUso([emp('a'), emp('b'), emp('c'), emp('v', { created_at: dias(40) })], dados, HOJE)
    expect(p.empresas.map((e) => e.id)).toEqual(['v', 'b', 'c', 'a'])
    expect(p.porSituacao).toMatchObject({ ativa: 1, esfriando: 1, parada: 1, nunca_usou: 1 })
    const pdv = p.modulos.find((m) => m.modulo === 'pdv')
    expect(pdv).toMatchObject({ contratam: 4, usam: 2 })
    expect(p.alertas[0].nivel).toBe('critico')
    expect(p.ausentes).toEqual(['notas'])
    expect(analisarUsoEmpresa(emp('x'), {}, HOJE).situacao).toBe('nunca_usou')
  })

  it('textoDias', () => {
    expect(textoDias(null)).toBe('nunca')
    expect(textoDias(0)).toBe('hoje')
    expect(textoDias(1)).toBe('ontem')
    expect(textoDias(9)).toBe('há 9 dias')
  })
})
