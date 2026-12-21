import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  notas: [],
  inserts: [],
  updates: [],
}))

function createQueryBuilder(table) {
  const filters = { eq: {}, in: {}, or: null, like: {} }
  let isSingle = false
  let isMaybeSingle = false
  let op = 'select'
  let payload = null

  const execute = async () => {
    if (table !== 'notas_fiscais') return { data: [], error: null }

    if (op === 'insert') {
      const row = { id: `nota-${state.notas.length + 1}`, created_at: '2026-12-11T12:00:00Z', ...payload }
      state.notas.push(row)
      state.inserts.push(row)
      return { data: row, error: null }
    }

    if (op === 'update') {
      const target = state.notas.find((n) => n.id === filters.eq.id)
      if (!target) return { data: null, error: new Error('Not found') }
      Object.assign(target, payload)
      state.updates.push({ id: target.id, payload })
      return { data: { ...target }, error: null }
    }

    let rows = state.notas.filter((row) => {
      for (const [k, v] of Object.entries(filters.eq)) {
        if (k === 'payload_json->>contrato_id') {
          if (String(row.payload_json?.contrato_id ?? '') !== String(v)) return false
        } else if (String(row[k] ?? '') !== String(v)) {
          return false
        }
      }
      for (const [k, arr] of Object.entries(filters.in)) {
        if (!arr.includes(row[k])) return false
      }
      if (filters.or) {
        const parts = filters.or.split(',')
        const matched = parts.some((expr) => {
          if (expr.startsWith('origem_id.eq.')) {
            return String(row.origem_id ?? '') === expr.slice('origem_id.eq.'.length)
          }
          if (expr.startsWith('origem_id.like.')) {
            const pattern = expr.slice('origem_id.like.'.length).replace(/%$/, '')
            return String(row.origem_id ?? '').startsWith(pattern)
          }
          return false
        })
        if (!matched) return false
      }
      return true
    })

    if (isSingle) {
      return { data: rows[0] || null, error: rows[0] ? null : new Error('Not found') }
    }
    if (isMaybeSingle) {
      return { data: rows[0] || null, error: null }
    }
    return { data: rows, error: null }
  }

  const builder = {
    select: () => builder,
    insert: (p) => { op = 'insert'; payload = p; return builder },
    update: (p) => { op = 'update'; payload = p; return builder },
    eq: (k, v) => { filters.eq[k] = v; return builder },
    in: (k, v) => { filters.in[k] = v; return builder },
    or: (expr) => { filters.or = expr; return builder },
    order: () => builder,
    limit: () => builder,
    single: () => { isSingle = true; return execute() },
    maybeSingle: () => { isMaybeSingle = true; return execute() },
    then: (resolve, reject) => execute().then(resolve, reject),
  }

  return builder
}

vi.mock('../../src/lib/supabaseClient', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok-teste', user: { id: 'user-1' } } } }) },
    from: (table) => createQueryBuilder(table),
  },
}))

import {
  atualizarNota,
  buscarNotasContratoMes,
  emitirNota,
} from '../../src/sistemas/financeiro/notaService'

const emitenteBase = {
  id: 'emit-1',
  tipo_pessoa: 'MEI',
  cnpj: '12345678000199',
  razao_social: 'Empresa Teste',
  aliquota_iss: 5,
  codigo_servico: '01.07',
}

const tomadorBase = {
  nome: 'Cliente Teste',
  documento: '98765432000100',
  tipoPessoa: 'juridica',
}

describe('notaService', () => {
  beforeEach(() => {
    state.notas = []
    state.inserts = []
    state.updates = []
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        simulada: true,
        numero: '900001',
        serie: '1',
        codigo_verificacao: 'ABC123',
        data_autorizacao: '2026-12-11T12:00:00Z',
      }),
    })
  })

  it('envia emitente_id e token da sessão para a API de NFS-e', async () => {
    globalThis.fetch.mockClear()
    await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Serviço avulso', valor: 200 },
      origem: 'manual',
      origemId: 'avulsa-1',
      competencia: '2026-12-01',
    })
    const [url, opcoes] = globalThis.fetch.mock.calls.at(-1)
    expect(url).toBe('/api/nfse')
    expect(opcoes.headers.Authorization).toBe('Bearer tok-teste')
    const corpo = JSON.parse(opcoes.body)
    expect(corpo.acao).toBe('emitir')
    expect(corpo.dados.emitente_id).toBe('emit-1')
  })

  it('permite emitir nota mensal de contrato mesmo se existir nota antiga do contrato inteiro', async () => {
    state.notas.push({
      id: 'nota-antiga',
      organizacao_id: 'org-1',
      origem: 'contrato',
      origem_id: 'c-1',
      status: 'simulada',
      numero: '100',
    })

    const nota = await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Serviço dez/2026', valor: 1000 },
      origem: 'contrato',
      origemId: 'c-1:2026-12',
      competencia: '2026-12-01',
      contratoVinculado: 'c-1',
    })

    expect(nota.origem_id).toBe('c-1:2026-12')
    expect(nota.valor_servicos).toBe(1000)
    expect(nota.valor_iss).toBe(50)
    expect(nota.valor_liquido).toBe(950)
  })

  it('continua bloqueando parcela do financeiro se houver nota do contrato inteiro', async () => {
    state.notas.push({
      id: 'nota-antiga',
      organizacao_id: 'org-1',
      origem: 'contrato',
      origem_id: 'c-1',
      status: 'emitida',
      numero: '100',
    })

    await expect(
      emitirNota({
        organizacaoId: 'org-1',
        emitente: emitenteBase,
        tomador: tomadorBase,
        servico: { descricao: 'Parcela 1', valor: 500 },
        origem: 'financeiro',
        origemId: 'lanc-1',
        competencia: '2026-12-01',
        contratoVinculado: 'c-1',
      })
    ).rejects.toThrow(/Já existe NFS-e do total deste contrato/)
  })

  it('não bloqueia a competência atual por nota de contrato de outro mês', async () => {
    state.notas.push({
      id: 'nota-mes-anterior',
      organizacao_id: 'org-1',
      origem: 'contrato',
      origem_id: 'c-1:2026-11',
      status: 'simulada',
      numero: '102',
      competencia: '2026-11-01',
      valor_servicos: 1000,
    })

    const nota = await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Serviço dez/2026', valor: 1000 },
      origem: 'contrato',
      origemId: 'c-1:2026-12',
      competencia: '2026-12-01',
      contratoVinculado: 'c-1',
    })

    expect(nota.origem_id).toBe('c-1:2026-12')
  })

  it('não bloqueia a competência atual por nota do financeiro de outro mês', async () => {
    state.notas.push({
      id: 'nota-financeiro-outro-mes',
      organizacao_id: 'org-1',
      origem: 'financeiro',
      origem_id: 'lanc-1',
      status: 'emitida',
      numero: '103',
      competencia: '2026-11-01',
      valor_servicos: 500,
      payload_json: { contrato_id: 'c-1' },
    })

    const nota = await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Serviço dez/2026', valor: 1000 },
      origem: 'contrato',
      origemId: 'c-1:2026-12',
      competencia: '2026-12-01',
      contratoVinculado: 'c-1',
    })

    expect(nota.origem_id).toBe('c-1:2026-12')
  })

  it('não bloqueia por nota do financeiro de outro contrato no mesmo mês', async () => {
    state.notas.push({
      id: 'nota-financeiro-outro-contrato',
      organizacao_id: 'org-1',
      origem: 'financeiro',
      origem_id: 'lanc-3',
      status: 'emitida',
      numero: '105',
      competencia: '2026-12-01',
      valor_servicos: 500,
      payload_json: { contrato_id: 'c-2' },
    })

    const nota = await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Serviço dez/2026', valor: 1000 },
      origem: 'contrato',
      origemId: 'c-1:2026-12',
      competencia: '2026-12-01',
      contratoVinculado: 'c-1',
    })

    expect(nota.origem_id).toBe('c-1:2026-12')
  })

  it('bloqueia a competência atual se houver nota do financeiro do mesmo mês', async () => {
    state.notas.push({
      id: 'nota-financeiro-mesmo-mes',
      organizacao_id: 'org-1',
      origem: 'financeiro',
      origem_id: 'lanc-2',
      status: 'emitida',
      numero: '104',
      competencia: '2026-12-01',
      valor_servicos: 500,
      payload_json: { contrato_id: 'c-1' },
    })

    await expect(
      emitirNota({
        organizacaoId: 'org-1',
        emitente: emitenteBase,
        tomador: tomadorBase,
        servico: { descricao: 'Serviço dez/2026', valor: 1000 },
        origem: 'contrato',
        origemId: 'c-1:2026-12',
        competencia: '2026-12-01',
        contratoVinculado: 'c-1',
      })
    ).rejects.toThrow(/mesmo mês/)
  })

  it('permite emitir nota complementar no mesmo mês com permitirAdicional=true', async () => {
    state.notas.push({
      id: 'nota-1',
      organizacao_id: 'org-1',
      origem: 'contrato',
      origem_id: 'c-1:2026-12',
      status: 'simulada',
      numero: '101',
      valor_servicos: 1000,
    })

    const extra = await emitirNota({
      organizacaoId: 'org-1',
      emitente: emitenteBase,
      tomador: tomadorBase,
      servico: { descricao: 'Complemento dez/2026', valor: 250 },
      origem: 'contrato',
      origemId: 'c-1:2026-12',
      competencia: '2026-12-01',
      contratoVinculado: 'c-1',
      permitirAdicional: true,
    })

    expect(extra.origem_id).toMatch(/^c-1:2026-12:extra-/)
    expect(extra.valor_servicos).toBe(250)

    const busca = await buscarNotasContratoMes('org-1', 'c-1', '2026-12')
    expect(busca.notasMes).toHaveLength(2)
    expect(busca.notaContratoInteiro).toBeNull()
  })

  it('atualiza valor e recalcula ISS em nota simulada, mas bloqueia nota real emitida', async () => {
    const simulada = {
      id: 'n-sim',
      simulada: true,
      status: 'simulada',
      aliquota_iss: 5,
      valor_deducoes: 0,
      valor_servicos: 1000,
      tomador_nome: 'Cliente A',
      tomador_documento: '111',
      tipo_tomador: 'juridica',
      descricao_servico: 'Serviço A',
      competencia: '2026-12-01',
      payload_json: {},
    }
    state.notas.push(simulada)

    const atualizada = await atualizarNota(simulada, {
      servico: { valor: 1200, descricao: 'Serviço ajustado' },
    })

    expect(atualizada.valor_servicos).toBe(1200)
    expect(atualizada.valor_iss).toBe(60)
    expect(atualizada.valor_liquido).toBe(1140)
    expect(atualizada.descricao_servico).toBe('Serviço ajustado')

    const real = { id: 'n-real', simulada: false, status: 'emitida' }
    await expect(atualizarNota(real, { servico: { valor: 500 } })).rejects.toThrow(
      /Notas fiscais reais já autorizadas não podem ser editadas/
    )
  })
})
