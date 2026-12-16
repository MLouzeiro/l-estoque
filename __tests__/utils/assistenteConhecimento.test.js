import { describe, expect, it } from 'vitest'
import {
  normalizarTexto,
  responderPergunta,
  SUGESTOES_ASSISTENTE,
} from '../../src/utils/assistenteConhecimento'

describe('assistenteConhecimento', () => {
  it('conhece as telas principais documentadas na autoajuda', () => {
    expect(responderPergunta('Como emitir NFS-e de um contrato?').guia?.id).toBe('contratos')
    expect(responderPergunta('Como vender no PDV?').guia?.id).toBe('pdv')
    expect(responderPergunta('Como cadastrar um produto no estoque?').guia?.id).toBe('produtos')
    expect(responderPergunta('Como funciona o Uber e o IR?').guia?.id).toBe('uber-ir')
    expect(responderPergunta('Como criar uma ordem de servico?').guia?.id).toBe('ordens-servico')
    expect(responderPergunta('Como montar um cardápio de pizzaria com sabores e bordas?').guia?.id).toBe('produtos')
  })

  it('encontra respostas mesmo sem acentos e com NFS-e escrito de formas diferentes', () => {
    expect(normalizarTexto('NFS-e')).toBe('nfse')
    expect(responderPergunta('como emitir nfse').encontrado).toBe(true)
    expect(responderPergunta('como emitir nfs e').encontrado).toBe(true)
    expect(responderPergunta('onde ficam as despesas do financeiro').guia?.id).toBe('financeiro')
  })

  it("explica emissão gratuita de NFS-e para pessoa física pelo gov.br", () => {
    const resposta = responderPergunta(
      'Sou pessoa física e quero emitir NFS-e de graça pelo gov.br'
    )
    expect(resposta.encontrado).toBe(true)
    expect(resposta.guia?.id).toBe('notas-fiscais')
    expect(resposta.resposta).toMatch(/Emissor Nacional/i)
  })

  it('devolve o guia completo, passo e resposta pronta', () => {
    const resposta = responderPergunta('Como registrar o pagamento de uma parcela?')
    expect(resposta.encontrado).toBe(true)
    expect(resposta.guia?.titulo).toBeTruthy()
    expect(resposta.resposta.length).toBeGreaterThan(20)
    expect(resposta.guia?.passos?.length).toBeGreaterThan(0)
  })

  it('usa fallback quando não encontra nada', () => {
    const resposta = responderPergunta('qual a capital da França?')
    expect(resposta.encontrado).toBe(false)
    expect(resposta.guia).toBeNull()
    expect(resposta.resposta).toMatch(/não encontrei/i)
  })

  it('responde sobre a autoria e a marca do desenvolvedor', () => {
    const resposta = responderPergunta('Quem desenvolveu o sistema e o Léo?')
    expect(resposta.guia?.id).toBe('assistente')
    expect(resposta.resposta).toMatch(/M\.Louzeiro/)
  })

  it('tem sugestões iniciais que a assistente consegue responder', () => {
    expect(SUGESTOES_ASSISTENTE.length).toBeGreaterThanOrEqual(6)
    for (const sugestao of SUGESTOES_ASSISTENTE) {
      expect(responderPergunta(sugestao).encontrado, sugestao).toBe(true)
    }
  })
})
