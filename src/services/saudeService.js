// Camada de dados do módulo Saúde Financeira
// Ambientes pessoal/familiar: tabelas saude_* (migration 009, RLS por auth.uid()).
// Ambiente empresarial: NÃO cria dados — reutiliza financeiroResumo.resumoCompleto.

import { supabase } from '../lib/supabaseClient'

// Verifica se o banco tem o módulo (migration 009 aplicada)
export async function statusModulo() {
  const { error } = await supabase.from('saude_espacos').select('id').limit(1)
  if (!error) return { pronto: true }
  const faltaTabela = error.code === '42P01' || error.code === 'PGRST205' ||
    (error.message || '').includes('Could not find the table')
  return { pronto: false, motivo: faltaTabela ? 'MIGRATION_FALTA' : (error.message || String(error)) }
}

// ---- Espaços ------------------------------------------------------------
export async function listarEspacos() {
  const { data, error } = await supabase
    .from('saude_espacos').select('*, saude_membros(*)').order('created_at')
  if (error) throw error
  return data
}

export async function criarEspaco(user, { tipo, nome, renda_referencia = 0 }) {
  const { data, error } = await supabase
    .from('saude_espacos').insert({ dono_id: user.id, tipo, nome, renda_referencia }).select().single()
  if (error) throw error
  const { error: errM } = await supabase.from('saude_membros')
    .insert({ espaco_id: data.id, user_id: user.id, papel: 'dono', ver_tudo: true })
  if (errM) console.warn('membro dono não inserido:', errM.message)
  return data
}

export async function atualizarEspaco(id, patch) {
  const { data, error } = await supabase.from('saude_espacos').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function listarMembros(espacoId) {
  const { data: membros, error } = await supabase
    .from('saude_membros').select('*').eq('espaco_id', espacoId).order('papel')
  if (error) throw error
  const ids = (membros || []).map((m) => m.user_id).filter(Boolean)
  let nomes = new Map()
  if (ids.length) {
    const { data: perf } = await supabase.from('perfis').select('id, nome, email').in('id', ids)
    nomes = new Map((perf || []).map((p) => [p.id, p]))
  }
  return (membros || []).map((m) => ({ ...m, usuario: nomes.get(m.user_id) || null }))
}

// convite familiar: por e-mail — busca o usuário em perfis (tabela compartilhada)
export async function convidarMembro(espacoId, email) {
  const { data: perf, error } = await supabase.from('perfis').select('id, nome, email').ilike('email', email).limit(1)
  if (error) throw error
  if (!perf?.length) return { ok: false, motivo: 'USUARIO_NAO_ENCONTRADO' }
  const { error: err } = await supabase.from('saude_membros')
    .insert({ espaco_id: espacoId, user_id: perf[0].id, papel: 'membro', ver_tudo: false })
  if (err) return { ok: false, motivo: err.code === '23505' ? 'JA_MEMBRO' : err.message }
  return { ok: true, membro: perf[0] }
}

export async function removerMembro(espacoId, userId) {
  const { error } = await supabase.from('saude_membros').delete().eq('espaco_id', espacoId).eq('user_id', userId)
  if (error) throw error
}

// ---- Contas --------------------------------------------------------------
export async function listarContas(espacoId) {
  const { data, error } = await supabase.from('saude_contas').select('*').eq('espaco_id', espacoId).order('nome')
  if (error) throw error
  return data
}
export async function criarConta(espacoId, patch) {
  const { data, error } = await supabase.from('saude_contas').insert({ espaco_id: espacoId, ...patch }).select().single()
  if (error) throw error
  return data
}
export async function atualizarConta(id, patch) {
  const { data, error } = await supabase.from('saude_contas').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function excluirConta(id) {
  const { error } = await supabase.from('saude_contas').delete().eq('id', id)
  if (error) throw error
}

// ---- Transações ------------------------------------------------------------
export async function listarTransacoes(espacoId, { de, ate } = {}) {
  let q = supabase.from('saude_transacoes').select('*').eq('espaco_id', espacoId).order('data', { ascending: false })
  if (de) q = q.gte('data', de)
  if (ate) q = q.lte('data', ate)
  const { data, error } = await q
  if (error) throw error
  return data
}
export async function criarTransacao(espacoId, userId, patch) {
  const { data, error } = await supabase.from('saude_transacoes')
    .insert({ espaco_id: espacoId, created_by: userId, ...patch }).select().single()
  if (error) throw error
  return data
}
export async function atualizarTransacao(id, patch) {
  const { data, error } = await supabase.from('saude_transacoes').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function excluirTransacao(id) {
  const { error } = await supabase.from('saude_transacoes').delete().eq('id', id)
  if (error) throw error
}

// ---- Dívidas ------------------------------------------------------------
export async function listarDividas(espacoId) {
  const { data, error } = await supabase.from('saude_dividas').select('*').eq('espaco_id', espacoId).order('created_at')
  if (error) throw error
  return data
}
export async function criarDivida(espacoId, patch) {
  const { data, error } = await supabase.from('saude_dividas').insert({ espaco_id: espacoId, ...patch }).select().single()
  if (error) throw error
  return data
}
export async function atualizarDivida(id, patch) {
  const { data, error } = await supabase.from('saude_dividas').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function excluirDivida(id) {
  const { error } = await supabase.from('saude_dividas').delete().eq('id', id)
  if (error) throw error
}

// ---- Metas ------------------------------------------------------------
export async function listarMetas(espacoId) {
  const { data, error } = await supabase.from('saude_metas').select('*').eq('espaco_id', espacoId).order('created_at')
  if (error) throw error
  return data
}
export async function criarMeta(espacoId, patch) {
  const { data, error } = await supabase.from('saude_metas').insert({ espaco_id: espacoId, ...patch }).select().single()
  if (error) throw error
  return data
}
export async function atualizarMeta(id, patch) {
  const { data, error } = await supabase.from('saude_metas').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}
export async function excluirMeta(id) {
  const { error } = await supabase.from('saude_metas').delete().eq('id', id)
  if (error) throw error
}

// ---- Consultor (histórico) ------------------------------------------------------------
export async function listarConversas(espacoId) {
  const { data, error } = await supabase.from('saude_conversas').select('*').eq('espaco_id', espacoId).order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export async function criarConversa(espacoId, titulo = 'Consulta') {
  const { data, error } = await supabase.from('saude_conversas').insert({ espaco_id: espacoId, titulo }).select().single()
  if (error) throw error
  return data
}
export async function listarMensagens(conversaId) {
  const { data, error } = await supabase.from('saude_mensagens').select('*').eq('conversa_id', conversaId).order('created_at')
  if (error) throw error
  return data
}
export async function registrarMensagem(conversaId, papel, conteudo, contexto = null) {
  const { data, error } = await supabase.from('saude_mensagens').insert({ conversa_id: conversaId, papel, conteudo, contexto }).select().single()
  if (error) throw error
  return data
}
