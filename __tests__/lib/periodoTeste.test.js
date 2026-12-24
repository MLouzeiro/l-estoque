import { describe, expect, it } from 'vitest'
import { DIAS_TESTE, datasNovoTeste, hojeBrasilia, rotuloTeste, situacaoTeste, testeAtivo } from '../../src/core/periodoTeste'
import { temModulo } from '../../src/core/featureFlags'
import { analisarUsoEmpresa } from '../../src/sistemas/portal/usoEmpresas'
import { antesDeEnviarAnalytics, limparUrlAnalytics } from '../../src/utils/analyticsPrivacidade'

describe('periodoTeste', () => {
  it('usa a data de Brasília (meia-noite UTC ainda é o dia anterior)', () => {
    expect(hojeBrasilia(new Date('2026-12-24T02:00:00Z'))).toBe('2026-12-23')
    expect(hojeBrasilia(new Date('2026-12-24T12:00:00Z'))).toBe('2026-12-24')
  })

  it('novo teste de 7 dias inclui hoje e termina 6 dias depois', () => {
    expect(DIAS_TESTE).toBe(7)
    expect(datasNovoTeste('2026-12-24')).toEqual({ trial_inicio: '2026-12-24', trial_fim: '2026-12-30' })
    expect(datasNovoTeste('2026-12-30', 3)).toEqual({ trial_inicio: '2026-12-30', trial_fim: '2027-01-01' })
  })

  it('calcula ativo, último dia e vencido', () => {
    const e = { trial_inicio: '2026-12-24', trial_fim: '2026-12-30' }
    expect(situacaoTeste(e, '2026-12-24')).toMatchObject({ status: 'ativo', diasRestantes: 7 })
    expect(rotuloTeste(situacaoTeste(e, '2026-12-30'))).toBe('Teste: último dia')
    expect(situacaoTeste(e, '2027-01-02')).toMatchObject({ status: 'vencido', diasVencido: 3 })
    expect(rotuloTeste(situacaoTeste(e, '2027-01-02'))).toBe('Teste vencido')
    expect(situacaoTeste({}, '2026-12-24').status).toBe('sem_teste')
    expect(rotuloTeste(situacaoTeste(null))).toBe('')
  })

  it('teste ativo libera todos os módulos; vencido volta aos contratados', () => {
    const hoje = hojeBrasilia()
    const { trial_inicio, trial_fim } = datasNovoTeste(hoje)
    const emTeste = { modulos: ['dashboard'], trial_inicio, trial_fim }
    expect(testeAtivo(emTeste)).toBe(true)
    expect(temModulo(emTeste, 'financeiro')).toBe(true)
    expect(temModulo(emTeste, 'catalogo')).toBe(true)

    const vencido = { modulos: ['dashboard', 'pdv'], trial_inicio: '2020-01-01', trial_fim: '2020-01-07' }
    expect(temModulo(vencido, 'pdv')).toBe(true)
    expect(temModulo(vencido, 'financeiro')).toBe(false)
  })
})

describe('alertas de teste no painel de uso', () => {
  const HOJE = new Date('2026-12-24T15:00:00Z')
  const base = { id: 'x', nome: 'X', created_at: '2026-12-20T00:00:00Z', modulos: ['dashboard'], status_assinatura: 'ativo' }

  it('avisa quando faltam 2 dias ou menos', () => {
    const a = analisarUsoEmpresa({ ...base, trial_inicio: '2026-12-19', trial_fim: '2026-12-25' }, {}, HOJE)
    expect(a.teste.status).toBe('ativo')
    expect(a.alertas.find((x) => x.id === 'teste_acabando')?.titulo).toBe('Teste acaba em 2 dias')
  })

  it('avisa quando o teste terminou há até 7 dias', () => {
    const a = analisarUsoEmpresa({ ...base, trial_inicio: '2026-12-15', trial_fim: '2026-12-21' }, {}, HOJE)
    const al = a.alertas.find((x) => x.id === 'teste_vencido')
    expect(al?.detalhe).toContain('3 dias')
    expect(al?.estrategias.length).toBeGreaterThan(0)
  })

  it('sem teste não gera alerta de teste', () => {
    const a = analisarUsoEmpresa(base, {}, HOJE)
    expect(a.alertas.some((x) => x.id.startsWith('teste_'))).toBe(false)
  })
})

describe('analyticsPrivacidade', () => {
  it('tira ids, tokens e parâmetros, mantendo utm_', () => {
    expect(limparUrlAnalytics('https://l-sistema.vercel.app/pedido/1b2c-uuid?mesa=tok123')).toBe('https://l-sistema.vercel.app/pedido/[id]')
    expect(limparUrlAnalytics('https://l-sistema.vercel.app/assinar-os/abc.def')).toBe('https://l-sistema.vercel.app/assinar-os/[token]')
    expect(limparUrlAnalytics('https://l-sistema.vercel.app/catalogo/loja?mesa=segredo&utm_source=landing-food&utm_content=heroi'))
      .toBe('https://l-sistema.vercel.app/catalogo/loja?utm_source=landing-food&utm_content=heroi')
    expect(limparUrlAnalytics('https://l-sistema.vercel.app/reset-senha#access_token=x')).toBe('https://l-sistema.vercel.app/reset-senha')
  })

  it('descarta evento com URL inválida', () => {
    expect(antesDeEnviarAnalytics({ type: 'pageview', url: 'lixo' })).toBeNull()
    expect(antesDeEnviarAnalytics({ type: 'pageview', url: 'https://x.app/?a=1' })).toEqual({ type: 'pageview', url: 'https://x.app/' })
  })
})
