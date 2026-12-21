// Camada de dados do módulo Saúde Financeira
// Ambientes pessoal/familiar: tabelas saude_* (migration 009, RLS por auth.uid()).
// Ambiente empresarial: NÃO cria dados — reutiliza financeiroResumo.resumoCompleto.

import { supabase } from '../../lib/supabaseClient'

const TABELA_AUSENTE = (e) => !e || ['42P01', '42703', 'PGRST204', 'PGRST205'].includes(e.code) ||
  /could not find|does not exist|schema cache|column .* does not exist/i.test(e.message || '')

const COLUNA_AUSENTE = (e) => !!e && (['42703', 'PGRST204'].includes(e.code) ||
  /comprovante_path|schema cache|column .* does not exist/i.test(e.message || ''))

export const BUCKET_COMPROVANTES = 'saude-comprovantes'

// Verifica se o banco tem o módulo (migration 009) e os recursos da 012.
// Consultas de recurso são tolerantes: a ausência não bloqueia o módulo base.
export async function statusModulo() {
  const { error } = await supabase.from('saude_espacos').select('id').limit(1)
  if (error) {
    const faltaTabela = TABELA_AUSENTE(error)
    return { pronto: false, motivo: faltaTabela ? 'MIGRATION_FALTA' : (error.message || String(error)) }
  }
  const [estendido, orcamentos, alertas, investimentos, aportes, marcos, uberIr] = await Promise.all([
    supabase.from('saude_metas').select('prioridade').limit(1),
    supabase.from('saude_orcamentos').select('id').limit(1),
    supabase.from('saude_alertas').select('id').limit(1),
    supabase.from('saude_contas').select('classe_investimento').limit(1),
    supabase.from('saude_meta_aportes').select('id').limit(1),
    supabase.from('saude_meta_marcos').select('id').limit(1),
    supabase.from('saude_corridas').select('id').limit(1),
  ])
  return {
    pronto: true,
    estendido: !estendido.error,
    orcamentos: !orcamentos.error,
    alertas: !alertas.error,
    investimentos: !investimentos.error,
    aportes: !aportes.error,
    marcos: !marcos.error,
    uberIr: !uberIr.error,
  }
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
  const payload = { espaco_id: espacoId, created_by: userId, ...patch }
  let { data, error } = await supabase.from('saude_transacoes').insert(payload).select().single()
  if (error && payload.comprovante_path && COLUNA_AUSENTE(error)) {
    const { comprovante_path: _ignorado, ...semFoto } = payload
    ;({ data, error } = await supabase.from('saude_transacoes').insert(semFoto).select().single())
  }
  if (error) throw error
  return data
}
export async function atualizarTransacao(id, patch) {
  let { data, error } = await supabase.from('saude_transacoes').update(patch).eq('id', id).select().single()
  if (error && patch.comprovante_path && COLUNA_AUSENTE(error)) {
    const { comprovante_path: _ignorado, ...semFoto } = patch
    ;({ data, error } = await supabase.from('saude_transacoes').update(semFoto).eq('id', id).select().single())
  }
  if (error) throw error
  return data
}

// ---- Comprovantes (foto da nota) -------------------------------------------
export async function enviarComprovante(userId, espacoId, file) {
  if (!userId || !espacoId) throw new Error('Sessão inválida para enviar o comprovante.')
  if (!file) throw new Error('Arquivo do comprovante ausente.')
  if (file.size > 10 * 1024 * 1024) throw new Error('O comprovante deve ter até 10 MB.')
  const tipo = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'image/jpeg')
  const ext = tipo === 'application/pdf' ? 'pdf' : tipo === 'image/png' ? 'png' : tipo === 'image/webp' ? 'webp' : 'jpg'
  const caminho = `${userId}/${espacoId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from(BUCKET_COMPROVANTES)
    .upload(caminho, file, { contentType: tipo, upsert: false })
  if (error) {
    if (/mime|not supported/i.test(error.message || '')) {
      throw new Error('PDF indisponível no armazenamento. Aplique a migration 017_financeiro_comprovantes.sql.')
    }
    if (/bucket|not found/i.test(error.message || '')) {
      throw new Error('Bucket de comprovantes indisponível. Aplique a migration 015_saude_comprovantes.sql.')
    }
    throw error
  }
  return caminho
}

export async function urlComprovante(caminho, segundos = 3600) {
  if (!caminho) return null
  const { data, error } = await supabase.storage.from(BUCKET_COMPROVANTES).createSignedUrl(caminho, segundos)
  if (error) throw error
  return data?.signedUrl || null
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

// ---------------------------------------------------------------------------
// 012 — Orçamentos, aportes, marcos e histórico de recomendações.
// Leituras retornam [] quando a migration ainda não foi aplicada; escritas
// lançam erro amigável para a tela orientar o usuário.
// ---------------------------------------------------------------------------
const ERRO_MIGRATION = new Error('Recurso disponível após aplicar a migration 012_saude_inteligencia.sql. Nenhum dado foi alterado.')

export async function listarOrcamentos(espacoId, mes) {
  let q = supabase.from('saude_orcamentos').select('*').eq('espaco_id', espacoId)
  if (mes) q = q.eq('mes', mes)
  const { data, error } = await q
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function salvarOrcamento(espacoId, mes, categoria, valorPlanejado) {
  const { data, error } = await supabase.from('saude_orcamentos')
    .upsert({
      espaco_id: espacoId, mes, categoria,
      valor_planejado: Number(valorPlanejado) || 0,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'espaco_id,mes,categoria' }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function excluirOrcamento(id) {
  const { error } = await supabase.from('saude_orcamentos').delete().eq('id', id)
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
}

export async function listarAportes(metaId) {
  const { data, error } = await supabase.from('saude_meta_aportes')
    .select('*').eq('meta_id', metaId).order('data', { ascending: false })
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function registrarAporte(meta, userId, { valor, data, observacao, origem = 'manual' }) {
  const v = Number(valor) || 0
  if (v <= 0) throw new Error('Informe um valor de aporte maior que zero.')
  const { data: aporte, error } = await supabase.from('saude_meta_aportes')
    .insert({
      meta_id: meta.id, valor: v, data: data || new Date().toISOString().slice(0, 10),
      observacao: observacao || null, origem, created_by: userId || null,
    }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error

  const novoValor = (Number(meta.valor_atual) || 0) + v
  const { data: metaAtualizada, error: eMeta } = await supabase.from('saude_metas')
    .update({ valor_atual: novoValor }).eq('id', meta.id).select().single()
  if (eMeta) {
    await supabase.from('saude_meta_aportes').delete().eq('id', aporte.id)
    throw eMeta
  }
  return { aporte, meta: metaAtualizada }
}

export async function atualizarAporte(aporte, meta, patch) {
  const valorNovo = Number(patch.valor ?? aporte.valor)
  if (valorNovo <= 0) throw new Error('O valor do aporte deve ser maior que zero.')
  const { data, error } = await supabase.from('saude_meta_aportes')
    .update({
      valor: valorNovo,
      data: patch.data ?? aporte.data,
      observacao: patch.observacao !== undefined ? (patch.observacao || null) : aporte.observacao,
      origem: patch.origem ?? aporte.origem,
    }).eq('id', aporte.id).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error

  const delta = valorNovo - (Number(aporte.valor) || 0)
  if (delta !== 0) {
    const { error: eMeta } = await supabase.from('saude_metas')
      .update({ valor_atual: (Number(meta.valor_atual) || 0) + delta }).eq('id', meta.id)
    if (eMeta) {
      await supabase.from('saude_meta_aportes').update({
        valor: aporte.valor, data: aporte.data, observacao: aporte.observacao, origem: aporte.origem,
      }).eq('id', aporte.id)
      throw eMeta
    }
  }
  return data
}

export async function excluirAporte(aporte, meta) {
  const valor = Number(aporte.valor) || 0
  const { error } = await supabase.from('saude_meta_aportes').delete().eq('id', aporte.id)
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  const { error: eMeta } = await supabase.from('saude_metas')
    .update({ valor_atual: Math.max(0, (Number(meta.valor_atual) || 0) - valor) }).eq('id', meta.id)
  if (eMeta) {
    await supabase.from('saude_meta_aportes').insert({
      meta_id: meta.id, valor, data: aporte.data, observacao: aporte.observacao,
      origem: aporte.origem, created_by: aporte.created_by || null,
    })
    throw eMeta
  }
}

export async function listarMarcos(metaId) {
  const { data, error } = await supabase.from('saude_meta_marcos')
    .select('*').eq('meta_id', metaId).order('ordem')
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function criarMarco(metaId, patch) {
  const { data, error } = await supabase.from('saude_meta_marcos')
    .insert({
      meta_id: metaId,
      nome: patch.nome,
      valor_alvo: patch.valor_alvo ?? null,
      ordem: patch.ordem ?? 0,
      concluido: !!patch.concluido,
      concluido_em: patch.concluido ? (patch.concluido_em || new Date().toISOString().slice(0, 10)) : null,
    }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function atualizarMarco(id, patch) {
  const { data, error } = await supabase.from('saude_meta_marcos').update(patch).eq('id', id).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function excluirMarco(id) {
  const { error } = await supabase.from('saude_meta_marcos').delete().eq('id', id)
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
}

export async function listarAlertas(espacoId) {
  const { data, error } = await supabase.from('saude_alertas')
    .select('*').eq('espaco_id', espacoId).order('gerado_em', { ascending: false }).limit(100)
  if (error) { if (TABELA_AUSENTE(error)) return []; throw error }
  return data || []
}

export async function salvarAlerta(espacoId, rec) {
  const { data, error } = await supabase.from('saude_alertas').upsert({
    espaco_id: espacoId,
    chave: rec.chave,
    tipo: rec.tipo,
    severidade: rec.severidade,
    titulo: rec.titulo,
    motivo: rec.motivo,
    dados: rec.dados || [],
    impacto_valor: rec.impacto?.valor != null ? rec.impacto.valor / 100 : null,
    impacto_texto: rec.impacto?.texto || null,
    prazo: rec.prazo || null,
    confianca: rec.confianca != null ? rec.confianca : null,
    acao: rec.acao || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'espaco_id,chave' }).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}

export async function atualizarAlerta(id, patch) {
  const { data, error } = await supabase.from('saude_alertas')
    .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select().single()
  if (error) throw TABELA_AUSENTE(error) ? ERRO_MIGRATION : error
  return data
}
