import { supabase } from '../lib/supabaseClient'
import { ehCorridaUber, plataformaDe, categoriaSugerida } from '../utils/extratoImport'

const TABELA_AUSENTE = (e) => !e || ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(e.code) ||
  /could not find|does not exist|schema cache|column .* does not exist/i.test(e.message || '')

const ERRO_MIGRATION = new Error(
  'Recurso disponível após aplicar a migration 014_saude_uber_ir.sql. Nenhum dado foi alterado.',
)

const numero = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

const texto = (v) => (v == null ? null : String(v))

function normalizarCorrida(patch) {
  const valor_bruto = numero(patch.valor_bruto)
  const gorjeta = numero(patch.gorjeta)
  const taxa_plataforma = numero(patch.taxa_plataforma)
  if (taxa_plataforma > valor_bruto + gorjeta) {
    throw new Error('A taxa da plataforma não pode ser maior que o valor bruto + gorjeta.')
  }
  return {
    conta_id: patch.conta_id || null,
    data: patch.data,
    plataforma: patch.plataforma || 'uber',
    valor_bruto, gorjeta, taxa_plataforma,
    combustivel: numero(patch.combustivel),
    manutencao: numero(patch.manutencao),
    outros_custos: numero(patch.outros_custos),
    km: patch.km === '' || patch.km == null ? null : numero(patch.km),
    horas: patch.horas === '' || patch.horas == null ? null : numero(patch.horas),
    observacao: texto(patch.observacao),
  }
}

function liquidoDaCorrida(c) {
  return numero(c.valor_bruto) + numero(c.gorjeta) - numero(c.taxa_plataforma)
}

async function sincronizarLancamento(espacoId, userId, corrida) {
  const liquido = liquidoDaCorrida(corrida)
  const { data: existente, error: eBusca } = await supabase.from('saude_transacoes')
    .select('id').eq('corrida_id', corrida.id).maybeSingle()
  if (eBusca && !TABELA_AUSENTE(eBusca)) throw eBusca

  if (liquido <= 0) {
    if (existente?.id) await supabase.from('saude_transacoes').delete().eq('id', existente.id)
    return null
  }

  const descricao = `Corrida ${corrida.plataforma} ${String(corrida.data).slice(0, 10)}`
  if (existente?.id) {
    const { error } = await supabase.from('saude_transacoes').update({
      valor: liquido,
      data: corrida.data,
      conta_id: corrida.conta_id || null,
      descricao,
      tipo: 'receita',
    }).eq('id', existente.id)
    if (error) throw error
    return existente.id
  }

  const { data, error } = await supabase.from('saude_transacoes').insert({
    espaco_id: espacoId,
    created_by: userId || null,
    conta_id: corrida.conta_id || null,
    tipo: 'receita',
    valor: liquido,
    categoria: 'Renda extra',
    classificacao: 'variavel',
    fonte: 'extra',
    descricao,
    data: corrida.data,
    efetivada: true,
    origem: 'uber',
    corrida_id: corrida.id,
  }).select('id').single()
  if (error) throw error
  return data.id
}

export async function listarCorridas(espacoId, { de, ate } = {}) {
  let q = supabase.from('saude_corridas').select('*').eq('espaco_id', espacoId).order('data', { ascending: false })
  if (de) q = q.gte('data', de)
  if (ate) q = q.lte('data', ate)
  const { data, error } = await q
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function criarCorrida(espacoId, userId, patch) {
  const corrida = normalizarCorrida(patch)
  if (!corrida.data) throw new Error('Informe a data da corrida.')
  const { data, error } = await supabase.from('saude_corridas')
    .insert({ espaco_id: espacoId, created_by: userId || null, ...corrida })
    .select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  try {
    await sincronizarLancamento(espacoId, userId, data)
  } catch (e) {
    await supabase.from('saude_corridas').delete().eq('id', data.id)
    throw TABELA_AUSENTE(e) ? ERRO_MIGRATION : e
  }
  return data
}

export async function atualizarCorrida(corrida, patch) {
  const merged = normalizarCorrida({ ...corrida, ...patch })
  const { data, error } = await supabase.from('saude_corridas')
    .update({ ...merged, updated_at: new Date().toISOString() })
    .eq('id', corrida.id).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  try {
    await sincronizarLancamento(corrida.espaco_id, corrida.created_by, data)
  } catch (e) { throw TABELA_AUSENTE(e) ? ERRO_MIGRATION : e }
  return data
}

export async function excluirCorrida(id) {
  const { error: eTrans } = await supabase.from('saude_transacoes').delete().eq('corrida_id', id)
  if (eTrans && !TABELA_AUSENTE(eTrans)) throw eTrans
  const { error } = await supabase.from('saude_corridas').delete().eq('id', id)
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
}

export async function listarConfigIr(espacoId, ano) {
  const { data, error } = await supabase.from('saude_ir_config')
    .select('*').eq('espaco_id', espacoId).eq('ano', ano).maybeSingle()
  if (error) { if (TABELA_AUSENTE(error)) return null; throw error }
  return data || null
}

export async function salvarConfigIr(espacoId, ano, patch) {
  const numeroCampos = [
    'renda_clt_anual', 'irrf_clt_anual', 'previdencia_anual', 'instrucao_anual',
    'saude_anual', 'pensao_anual', 'outras_deducoes_anual', 'outras_deducoes_mensais',
    'das_mensal',
  ]
  const payload = { espaco_id: espacoId, ano, ...patch }
  for (const campo of numeroCampos) {
    if (payload[campo] !== undefined) payload[campo] = numero(payload[campo])
  }
  if (payload.dependentes !== undefined) payload.dependentes = Math.max(0, Math.floor(numero(payload.dependentes)))
  payload.updated_at = new Date().toISOString()
  const { data, error } = await supabase.from('saude_ir_config')
    .upsert(payload, { onConflict: 'espaco_id,ano' }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function listarGuias(espacoId, ano) {
  const { data, error } = await supabase.from('saude_ir_guias')
    .select('*').eq('espaco_id', espacoId).eq('ano', ano).order('mes')
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function salvarGuia(espacoId, ano, mes, patch) {
  const pago = patch.pago !== undefined ? !!patch.pago : !!patch.pago_em
  const payload = {
    espaco_id: espacoId, ano, mes,
    valor_pago: numero(patch.valor_pago),
    pago_em: pago ? (patch.pago_em || new Date().toISOString().slice(0, 10)) : null,
    observacao: texto(patch.observacao),
  }
  const { data, error } = await supabase.from('saude_ir_guias')
    .upsert(payload, { onConflict: 'espaco_id,ano,mes' }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function importarLinhas(espacoId, userId, linhas) {
  const lista = (linhas || []).filter((l) => l && l.data && Number(l.valorCents) > 0)
  if (!lista.length) return { importados: 0, ignorados: 0, corridas: 0 }
  const datas = lista.map((l) => l.data).sort()
  const de = datas[0]
  const ate = datas[datas.length - 1]

  const [rTrans, rCorridas] = await Promise.all([
    supabase.from('saude_transacoes').select('data, tipo, valor, descricao')
      .eq('espaco_id', espacoId).gte('data', de).lte('data', ate),
    supabase.from('saude_corridas').select('data, valor_bruto, observacao')
      .eq('espaco_id', espacoId).gte('data', de).lte('data', ate),
  ])
  if (rTrans.error && !TABELA_AUSENTE(rTrans.error)) throw rTrans.error
  if (rCorridas.error && !TABELA_AUSENTE(rCorridas.error)) throw rCorridas.error

  const chave = (data, valorCents, descricao) => `${data}|${valorCents}|${String(descricao || '').trim().toLowerCase()}`
  const existentes = new Set()
  for (const t of rTrans.data || []) {
    const v = Math.abs(Math.round(Number(t.valor) * 100))
    existentes.add(chave(t.data, v, t.descricao))
  }
  for (const c of rCorridas.data || []) {
    existentes.add(chave(c.data, Math.abs(Math.round(Number(c.valor_bruto) * 100)), c.observacao))
  }

  let importados = 0
  let ignorados = 0
  let corridas = 0
  for (const l of lista) {
    const k = chave(l.data, l.valorCents, l.descricao)
    if (existentes.has(k)) { ignorados += 1; continue }
    if (l.tipo === 'receita' && ehCorridaUber(l.descricao)) {
      await criarCorrida(espacoId, userId, {
        data: l.data,
        plataforma: plataformaDe(l.descricao),
        valor_bruto: l.valorCents / 100,
        observacao: l.descricao,
      })
      corridas += 1
    } else {
      const { error } = await supabase.from('saude_transacoes').insert({
        espaco_id: espacoId,
        created_by: userId || null,
        tipo: l.tipo,
        valor: l.valorCents / 100,
        categoria: categoriaSugerida(l.descricao, l.tipo),
        classificacao: 'variavel',
        fonte: 'extra',
        descricao: l.descricao,
        data: l.data,
        efetivada: true,
        origem: 'importacao',
      })
      if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
    }
    existentes.add(k)
    importados += 1
  }
  return { importados, ignorados, corridas }
}
