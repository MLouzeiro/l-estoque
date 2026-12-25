import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ respostas: [], chamadas: [], rpc: [], canais: [] }))
const proxima = () => (state.respostas.length > 1 ? state.respostas.shift() : state.respostas[0]) || { data: null, error: null }

vi.mock('../../src/lib/supabaseClient', () => {
  const builder = (tabela) => {
    const reg = { tabela, ops: [] }
    state.chamadas.push(reg)
    const b = {}
    for (const op of ['select', 'insert', 'update', 'eq', 'in', 'gte', 'or', 'order', 'limit']) {
      b[op] = (...args) => { reg.ops.push([op, ...args]); return b }
    }
    b.maybeSingle = () => Promise.resolve(proxima())
    b.then = (ok, fail) => Promise.resolve(proxima()).then(ok, fail)
    return b
  }
  return {
    supabase: {
      from: (t) => builder(t),
      rpc: async (nome, params) => { state.rpc.push({ nome, params }); return proxima() },
      channel: (nome) => {
        const canal = { nome, on: (...a) => { canal.args = a; return canal }, subscribe: (cb) => { canal.cb = cb; return canal } }
        state.canais.push(canal)
        return canal
      },
      removeChannel: (c) => { c.removido = true },
    },
  }
})

import { obterFoodConfig, salvarFoodConfig } from '../../src/services/empresaService'
import {
  assinarPedidosCozinha, criarPedidoCatalogo, fecharConta, listarContasAbertas, listarPedidosCozinha, montarPayloadVendaPdv, opcoesAgendamentoCatalogo,
} from '../../src/services/pedidoService'
import { FOOD_CONFIG_PADRAO } from '../../src/sistemas/lanchonete/foodConfig'

const ORG = '11111111-1111-4111-8111-111111111111'
const PROD = '22222222-2222-4222-8222-222222222222'
const ok = (data) => ({ data, error: null })
const falha = (code, message = 'erro interno do postgres') => ({ data: null, error: { code, message } })

beforeEach(() => { state.respostas = []; state.chamadas = []; state.rpc = []; state.canais = [] })

describe('empresaService food config', () => {
  it('obterFoodConfig normaliza o que vem do banco', async () => {
    state.respostas = [ok({ food_config: { senha_chamada: false, modalidades: ['pdv', 'mesa'] } })]
    const cfg = await obterFoodConfig(ORG)
    expect(cfg.senha_chamada).toBe(false)
    expect(cfg.modalidades).toEqual(['pdv', 'mesa'])
    expect(cfg.cozinha_tela).toBe(true)
  })

  it.each(['42703', 'PGRST204', 'PGRST205'])('obterFoodConfig usa padrões se coluna ausente (%s)', async (code) => {
    state.respostas = [falha(code)]
    expect((await obterFoodConfig(ORG)).modalidades).toEqual([...FOOD_CONFIG_PADRAO.modalidades])
  })

  it('obterFoodConfig não vaza erro cru', async () => {
    state.respostas = [falha('XX000', 'relation secret')]
    await expect(obterFoodConfig(ORG)).rejects.toThrow('Não foi possível carregar a configuração de atendimento.')
  })

  it('salvarFoodConfig envia só chaves conhecidas', async () => {
    state.respostas = [ok([{ food_config: { senha_chamada: false } }])]
    const cfg = await salvarFoodConfig(ORG, { senha_chamada: false, hack: 1 })
    const update = state.chamadas[0].ops.find((o) => o[0] === 'update')[1]
    expect(Object.keys(update.food_config).sort()).toEqual(Object.keys(FOOD_CONFIG_PADRAO).sort())
    expect(update.food_config.hack).toBeUndefined()
    expect(cfg.senha_chamada).toBe(false)
  })

  it('salvarFoodConfig sem linhas afetadas = sem permissão', async () => {
    state.respostas = [ok([])]
    await expect(salvarFoodConfig(ORG, {})).rejects.toThrow('administrador')
  })

  it('salvarFoodConfig com coluna ausente explica a migration', async () => {
    state.respostas = [falha('42703')]
    await expect(salvarFoodConfig(ORG, {})).rejects.toThrow('migration 026')
  })
})

describe('pedidoService contas abertas', () => {
  it('listarContasAbertas mapeia o retorno', async () => {
    state.respostas = [ok([{ tipo: 'comanda', ref: '15', pedidos: '2', total: '40.005', aberta_desde: '2026-12-21T12:00:00Z', venda_ids: ['a', 'b'] }])]
    const [c] = await listarContasAbertas(ORG)
    expect(state.rpc[0]).toEqual({ nome: 'listar_contas_abertas', params: { p_organizacao_id: ORG } })
    expect(c).toEqual({ tipo: 'comanda', ref: '15', modalidade: null, senhas: [], pedidos: 2, total: 40.01, aberta_desde: '2026-12-21T12:00:00Z', venda_ids: ['a', 'b'] })
  })

  it('listarContasAbertas mantém a conta de retirada com senha (040)', async () => {
    state.respostas = [ok([{ tipo: 'retirada', ref: 'Ana', modalidade: 'consumo_local', senhas: [4, null], pedidos: 1, total: 20, venda_ids: ['a'] }, { tipo: 'outro', ref: '1' }])]
    const [r, x] = await listarContasAbertas(ORG)
    expect(r).toMatchObject({ tipo: 'retirada', ref: 'Ana', modalidade: 'consumo_local', senhas: [4] })
    expect(x.tipo).toBe('mesa')
  })

  it.each(['PGRST202', '42883'])('listarContasAbertas devolve [] se RPC ausente (%s)', async (code) => {
    state.respostas = [falha(code)]
    expect(await listarContasAbertas(ORG)).toEqual([])
  })

  it('listarContasAbertas sem org devolve []', async () => {
    expect(await listarContasAbertas(null)).toEqual([])
    expect(state.rpc).toHaveLength(0)
  })

  it('fecharConta envia parâmetros e normaliza valor', async () => {
    state.respostas = [ok({ vendas_pagas: 2, total: 40, troco: 10 })]
    const r = await fecharConta({ organizacaoId: ORG, tipo: 'comanda', ref: ' 15 ', formaPagamento: 'dinheiro', valorRecebido: '50,00' })
    expect(state.rpc[0].params).toEqual({ p_organizacao_id: ORG, p_tipo: 'comanda', p_ref: '15', p_forma_pagamento: 'dinheiro', p_valor_recebido: 50 })
    expect(r).toEqual({ vendas_pagas: 2, total: 40, troco: 10 })
  })

  it('fecharConta valida entrada antes de chamar o banco', async () => {
    await expect(fecharConta({ organizacaoId: 'x', tipo: 'mesa', ref: '1', formaPagamento: 'pix' })).rejects.toThrow('Empresa inválida')
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'balcao', ref: '1', formaPagamento: 'pix' })).rejects.toThrow('Tipo de conta')
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'mesa', ref: '', formaPagamento: 'pix' })).rejects.toThrow('mesa ou a comanda')
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'mesa', ref: '1', formaPagamento: '' })).rejects.toThrow('forma de pagamento')
    expect(state.rpc).toHaveLength(0)
  })

  it('fecharConta repassa só P0001 e esconde o resto', async () => {
    state.respostas = [falha('P0001', 'Valor recebido menor que o total da conta')]
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'mesa', ref: '1', formaPagamento: 'pix' })).rejects.toThrow('Valor recebido menor')
    state.respostas = [falha('23505', 'duplicate key secret_idx')]
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'mesa', ref: '1', formaPagamento: 'pix' })).rejects.toThrow('Não foi possível fechar a conta')
    state.respostas = [falha('PGRST202')]
    await expect(fecharConta({ organizacaoId: ORG, tipo: 'mesa', ref: '1', formaPagamento: 'pix' })).rejects.toThrow('migration 026')
  })
})

describe('pedidoService cozinha', () => {
  const linha = { id: 'v1', status: 'concluida', status_operacional: 'em_preparo', modalidade: 'consumo_local', senha_chamada: 7, created_at: '2026-12-21T12:00:00Z', venda_itens: [{ id: 1, nome_produto: 'X-Burguer', qtd: 2, opcoes: { ponto: 'mal' }, observacoes: 'sem cebola' }] }

  it('listarPedidosCozinha filtra org, status e 24h e mapeia itens', async () => {
    state.respostas = [ok([linha, { ...linha, id: 'v2', status: 'cancelada' }])]
    const [p, ...resto] = await listarPedidosCozinha(ORG)
    expect(resto).toHaveLength(0)
    expect(p).toMatchObject({ id: 'v1', senha_chamada: 7, modalidade: 'consumo_local', itens: [{ nome: 'X-Burguer', quantidade: 2, opcoes: { ponto: 'mal' }, observacoes: 'sem cebola' }] })
    const ops = state.chamadas[0].ops
    expect(ops).toContainEqual(['eq', 'organizacao_id', ORG])
    expect(ops).toContainEqual(['in', 'status_operacional', ['aguardando_confirmacao', 'em_preparo', 'pronto']])
    // com a 035: últimas 24 h ou encomenda com data
    const ou = ops.find((o) => o[0] === 'or')[1]
    const desde = ou.match(/created_at\.gte\.([^,]+)/)[1]
    expect(Date.now() - new Date(desde).getTime()).toBeGreaterThan(23.9 * 3600 * 1000)
    expect(ou).toContain('agendado_para.not.is.null')
    expect(ops.find((o) => o[0] === 'select')[1]).toContain('senha_chamada')
    expect(ops.find((o) => o[0] === 'select')[1]).toContain('agendado_para')
  })

  it('listarPedidosCozinha sem a 035 volta ao filtro de 24h', async () => {
    state.respostas = [falha('42703'), ok([linha])]
    const [p] = await listarPedidosCozinha(ORG)
    expect(state.chamadas).toHaveLength(2)
    const ops = state.chamadas[1].ops
    expect(ops.find((o) => o[0] === 'or')).toBeUndefined()
    expect(ops.find((o) => o[0] === 'gte')[1]).toBe('created_at')
    expect(p.agendado_para).toBeNull()
  })

  it('listarPedidosCozinha refaz sem senha_chamada se coluna ausente (42703)', async () => {
    const { senha_chamada, ...semSenha } = linha
    state.respostas = [falha('42703'), falha('42703'), ok([semSenha])]
    const [p] = await listarPedidosCozinha(ORG)
    expect(state.chamadas).toHaveLength(3)
    expect(state.chamadas[2].ops.find((o) => o[0] === 'select')[1]).not.toContain('senha_chamada')
    expect(p.senha_chamada).toBeNull()
  })

  it('assinarPedidosCozinha filtra por org, avisa status e desinscreve', () => {
    const onStatus = vi.fn()
    const parar = assinarPedidosCozinha(ORG, () => {}, onStatus)
    const canal = state.canais[0]
    expect(canal.args[1]).toMatchObject({ table: 'vendas', filter: `organizacao_id=eq.${ORG}` })
    canal.cb('CHANNEL_ERROR')
    expect(onStatus).toHaveBeenCalledWith('CHANNEL_ERROR')
    parar()
    expect(canal.removido).toBe(true)
    expect(assinarPedidosCozinha(null, () => {})).toBeTypeOf('function')
  })
})

describe('montarPayloadVendaPdv por modalidade', () => {
  const base = { organizacaoId: ORG, carrinho: [{ id: PROD, qtd: 1 }], formaPagamento: 'pix' }

  it('venda direta continua igual', () => {
    const p = montarPayloadVendaPdv(base)
    expect(p).toMatchObject({ modalidade: 'pdv', confirmar_pagamento: true })
  })

  it('balcão e viagem pagam na hora', () => {
    expect(montarPayloadVendaPdv({ ...base, modalidade: 'consumo_local' })).toMatchObject({ modalidade: 'consumo_local', confirmar_pagamento: true })
    expect(montarPayloadVendaPdv({ ...base, modalidade: 'retirada' })).toMatchObject({ modalidade: 'retirada', confirmar_pagamento: true })
  })

  it('mesa e comanda lançam na conta sem pagamento', () => {
    const m = montarPayloadVendaPdv({ ...base, formaPagamento: '', modalidade: 'mesa', mesaRef: 'Mesa 1', valorRecebido: 100 })
    expect(m).toMatchObject({ modalidade: 'mesa', mesa_ref: 'Mesa 1', confirmar_pagamento: false })
    expect(m.valor_recebido).toBeUndefined()
    expect(montarPayloadVendaPdv({ ...base, modalidade: 'comanda', comandaRef: '15' })).toMatchObject({ comanda_ref: '15', confirmar_pagamento: false })
    expect(() => montarPayloadVendaPdv({ ...base, modalidade: 'comanda', comandaRef: '' })).toThrow('comanda')
    expect(() => montarPayloadVendaPdv({ ...base, modalidade: 'mesa' })).toThrow('mesa')
  })

  it('modalidade desconhecida cai para venda direta', () => {
    expect(montarPayloadVendaPdv({ ...base, modalidade: 'delivery' }).modalidade).toBe('pdv')
  })
})

describe('pedido do catálogo com data de retirada (035)', () => {
  const base = { organizacaoId: ORG, cliente: 'Ana', telefone: '85999990000', itens: [{ produto_id: PROD, qtd: 1 }] }

  it('sem encomendas ligadas usa a v2', async () => {
    state.respostas = [ok({ venda_id: 'v1', total: 10 })]
    await criarPedidoCatalogo(base)
    expect(state.rpc[0].nome).toBe('criar_pedido_catalogo_v2')
    expect(state.rpc[0].params.p_agendado_para).toBeUndefined()
  })

  it('com encomendas ligadas usa a v3 e repassa a data', async () => {
    state.respostas = [ok({ venda_id: 'v1', total: 10 })]
    await criarPedidoCatalogo({ ...base, usarAgendamento: true, agendadoPara: '2026-12-25T18:00:00.000Z' })
    expect(state.rpc[0].nome).toBe('criar_pedido_catalogo_v3')
    expect(state.rpc[0].params.p_agendado_para).toBe('2026-12-25T18:00:00.000Z')
  })

  it('mostra a mensagem da regra de data vinda do servidor', async () => {
    state.respostas = [falha('P0001', 'Escolha um horário a partir de 23/12 às 10:00.')]
    await expect(criarPedidoCatalogo({ ...base, usarAgendamento: true, agendadoPara: null })).rejects.toThrow('Escolha um horário a partir de 23/12 às 10:00.')
  })

  it('opcoesAgendamentoCatalogo cai para desligado sem a migration', async () => {
    state.respostas = [falha('PGRST202')]
    expect(await opcoesAgendamentoCatalogo(ORG)).toEqual({ modo: 'desligado', antecedencia_horas: 0, sinal_percentual: 0 })
  })
})
