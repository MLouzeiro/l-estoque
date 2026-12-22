import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  GUIAS_AUTOAJUDA,
  buscarGuias,
  resolverGuiaDaRota,
} from '../../src/data/autoajudaGuias'

const PUBLIC_DIR = path.resolve(import.meta.dirname, '../../public')

describe('autoajudaGuias', () => {
  it('todos os guias têm conteúdo completo e prints existentes em public/', () => {
    expect(GUIAS_AUTOAJUDA.length).toBeGreaterThanOrEqual(10)

    for (const guia of GUIAS_AUTOAJUDA) {
      expect(guia.id).toBeTruthy()
      expect(guia.titulo).toBeTruthy()
      expect(guia.resumo).toBeTruthy()
      expect(Array.isArray(guia.passos) && guia.passos.length).toBeGreaterThan(0)
      expect(Array.isArray(guia.prints) && guia.prints.length).toBeGreaterThan(0)

      for (const print of guia.prints) {
        expect(print.src.startsWith('/ajuda/prints/')).toBe(true)
        const arquivo = path.join(PUBLIC_DIR, print.src.replace(/^\//, ''))
        expect(fs.existsSync(arquivo), `Print ausente: ${print.src}`).toBe(true)
      }
    }
  })

  it('resolve corretamente o guia contextual por rota e query string', () => {
    expect(resolverGuiaDaRota('/')?.id).toBe('dashboard')
    expect(resolverGuiaDaRota('/pdv')?.id).toBe('pdv')
    expect(resolverGuiaDaRota('/configuracoes/pagamentos')?.id).toBe('pagamentos-pix')
    expect(resolverGuiaDaRota('/produtos')?.id).toBe('produtos')
    expect(resolverGuiaDaRota('/ordens-servico')?.id).toBe('ordens-servico')
    expect(resolverGuiaDaRota('/financeiro')?.id).toBe('financeiro')
    expect(resolverGuiaDaRota('/contratos')?.id).toBe('contratos')
    expect(resolverGuiaDaRota('/contratos/abc-123')?.id).toBe('contratos')
    expect(resolverGuiaDaRota('/notas-fiscais')?.id).toBe('notas-fiscais')
    expect(resolverGuiaDaRota('/saude', '?ambiente=empresarial&aba=dashboard')?.id).toBe('saude')
    expect(resolverGuiaDaRota('/saude', '?ambiente=pessoal&aba=uberir')?.id).toBe('uber-ir')
    expect(resolverGuiaDaRota('/saude', '?ambiente=pessoal&aba=contador')?.id).toBe('contador')
    expect(resolverGuiaDaRota('/crm/clientes')?.id).toBe('crm')
    expect(resolverGuiaDaRota('/equipe')?.id).toBe('equipe')
    expect(resolverGuiaDaRota('/pedidos')?.id).toBe('pedidos-relatorios')
    expect(resolverGuiaDaRota('/catalogo/minha-loja')?.id).toBe('pedidos-relatorios')
    expect(resolverGuiaDaRota('/perfil')?.id).toBe('perfil-assinatura')
    expect(resolverGuiaDaRota('/ajuda')?.id).toBe('assistente')
  })

  it('filtra guias por palavra-chave e categoria', () => {
    expect(buscarGuias('uber', 'todas').some((g) => g.id === 'uber-ir')).toBe(true)
    expect(buscarGuias('nfse', 'financeiro').some((g) => g.id === 'notas-fiscais')).toBe(true)
    expect(buscarGuias('pizzaria', 'todas').some((g) => g.id === 'produtos')).toBe(true)
    expect(buscarGuias('termo-inexistente-xyz', 'todas')).toHaveLength(0)
  })
})
