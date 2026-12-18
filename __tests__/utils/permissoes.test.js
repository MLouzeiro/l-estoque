import { describe, expect, it } from 'vitest'
import {
  PERMISSOES_PADRAO,
  PERMISSOES_SUPER_ADMIN,
  permissoesParaArray,
  permissoesParaMapa,
} from '../../src/utils/permissoes'

describe('permissoes', () => {
  it('normaliza array de módulos para mapa booleano', () => {
    expect(permissoesParaMapa(['dashboard', 'financeiro', ''])).toEqual({
      dashboard: true,
      financeiro: true,
    })
  })

  it('normaliza objeto híbrido com chaves numéricas e flags', () => {
    const raw = { 0: 'dashboard', 1: 'estoque', financeiro: true, pdv: false, editar: true }
    expect(permissoesParaMapa(raw)).toEqual({
      dashboard: true,
      estoque: true,
      financeiro: true,
      pdv: false,
      editar: true,
    })
  })

  it('converte para array apenas módulos ativos e ignora flags de ação', () => {
    const raw = { 0: 'dashboard', 1: 'estoque', financeiro: true, pdv: false, editar: true, excluir: false }
    expect(permissoesParaArray(raw)).toEqual(['dashboard', 'estoque', 'financeiro'])
  })

  it('trata valores nulos ou inválidos como vazios', () => {
    expect(permissoesParaMapa(null)).toEqual({})
    expect(permissoesParaArray(undefined)).toEqual([])
    expect(permissoesParaMapa({ 0: 123, 1: '  ', ativo: 'sim' })).toEqual({})
  })

  it('listas padrão e super_admin incluem catálogo', () => {
    expect(PERMISSOES_PADRAO).toContain('catalogo')
    expect(PERMISSOES_SUPER_ADMIN).toContain('admin')
    expect(PERMISSOES_SUPER_ADMIN).toContain('equipe')
  })
})
