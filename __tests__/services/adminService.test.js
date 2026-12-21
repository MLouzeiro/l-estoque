import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ resposta: { data: null, error: null }, rpc: [], updates: [] }))

vi.mock('../../src/lib/supabaseClient', () => {
  const builder = () => {
    const b = {
      select: () => b, insert: () => b, delete: () => b, eq: () => b, order: () => b, single: () => b, limit: () => b,
      update: (p) => { state.updates.push(p); return b },
      then: (ok, fail) => Promise.resolve(state.resposta).then(ok, fail),
    }
    return b
  }
  return {
    supabase: {
      from: () => builder(),
      rpc: async (nome, params) => { state.rpc.push({ nome, params }); return state.resposta },
    },
  }
})

import {
  atualizarEmpresaAdmin,
  atualizarUsuarioAdmin,
  normalizarModulos,
  solicitarAdesao,
  validarEmail,
} from '../../src/sistemas/portal/adminService'

const ORG = '11111111-1111-4111-8111-111111111111'

beforeEach(() => {
  state.resposta = { data: null, error: null }
  state.rpc = []
  state.updates = []
})

describe('adminService', () => {
  it('valida e normaliza e-mail', () => {
    expect(validarEmail('  Cliente@Exemplo.com ')).toBe('cliente@exemplo.com')
    expect(() => validarEmail('sem-arroba')).toThrow('e-mail válido')
  })

  it('descarta módulos desconhecidos e repetidos', () => {
    expect(normalizarModulos(['pdv', 'pdv', 'hack', 'catalogo'])).toEqual(['pdv', 'catalogo'])
  })

  it('solicitarAdesao chama a RPC com dados limpos', async () => {
    state.resposta = { data: 'id-1', error: null }
    await solicitarAdesao({ nome: ' Ana ', email: 'ANA@X.COM', modulos: ['pdv', 'xx'], mensagem: '  oi ' })
    expect(state.rpc[0].nome).toBe('solicitar_adesao')
    expect(state.rpc[0].params).toMatchObject({ p_nome: 'Ana', p_email: 'ana@x.com', p_modulos: ['pdv'], p_mensagem: 'oi', p_telefone: null })
  })

  it('solicitarAdesao recusa nome vazio sem chamar o banco', async () => {
    await expect(solicitarAdesao({ nome: ' ', email: 'a@b.com' })).rejects.toThrow('Informe seu nome')
    expect(state.rpc).toHaveLength(0)
  })

  it('não repassa erro cru do Postgres', async () => {
    state.resposta = { data: null, error: { code: '42501', message: 'permission denied for table solicitacoes_adesao' } }
    await expect(solicitarAdesao({ nome: 'Ana', email: 'a@b.com' })).rejects.toThrow('Sem permissão')
  })

  it('atualizarEmpresaAdmin valida status e salva só módulos válidos', async () => {
    await expect(atualizarEmpresaAdmin(ORG, { nome: 'X Ltda', status: 'pago' })).rejects.toThrow('Status inválido')
    state.resposta = { data: [{ id: ORG }], error: null }
    await atualizarEmpresaAdmin(ORG, { nome: 'X Ltda', status: 'ativo', modulos: ['pdv', 'admin'] })
    expect(state.updates[0]).toMatchObject({ nome: 'X Ltda', status_assinatura: 'ativo', modulos: ['pdv'], plano_id: null })
  })

  it('atualizarUsuarioAdmin não permite conceder super_admin', async () => {
    await expect(atualizarUsuarioAdmin(ORG, { cargo: 'super_admin' })).rejects.toThrow('Cargo inválido')
    state.resposta = { data: [{ id: ORG }], error: null }
    await atualizarUsuarioAdmin(ORG, { permissoes: { pdv: true, admin: true, crm: false } })
    expect(state.updates[0].permissoes).toEqual({ pdv: true, editar: true, excluir: false })
  })
})
