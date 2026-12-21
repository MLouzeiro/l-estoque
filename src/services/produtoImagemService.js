import { supabase } from '../lib/supabaseClient'

const BUCKET = 'imagens-produtos'
const TAMANHO_MAXIMO = 5 * 1024 * 1024

export function normalizarImagemOpenverse(item = {}) {
  const url = item.url || item.thumbnail || ''
  const thumbnail = item.thumbnail || item.url || ''
  if (!url || !thumbnail) return null
  return {
    id: String(item.id || url),
    titulo: item.title || 'Imagem sem título',
    url,
    thumbnail,
    autor: item.creator || '',
    licenca: item.license || '',
    fonte: item.foreign_landing_url || url,
  }
}

export async function buscarImagensOpenverse(termo, pageSize = 8) {
  const consulta = String(termo || '').trim()
  if (!consulta) return []

  const url = new URL('https://api.openverse.org/v1/images/')
  url.searchParams.set('q', consulta)
  url.searchParams.set('page_size', String(Math.min(Math.max(Number(pageSize) || 8, 1), 20)))

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const resposta = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!resposta.ok) throw new Error('Busca de imagens indisponível.')
    const dados = await resposta.json()
    return (dados.results || []).map(normalizarImagemOpenverse).filter(Boolean)
  } finally {
    clearTimeout(timer)
  }
}

export async function uploadImagemProduto(organizacaoId, file) {
  if (!organizacaoId) throw new Error('Organização não identificada.')
  if (!file) throw new Error('Selecione uma imagem.')
  if (!String(file.type || '').startsWith('image/')) throw new Error('O arquivo precisa ser uma imagem.')
  if (file.size > TAMANHO_MAXIMO) throw new Error('Imagem maior que 5 MB.')

  const extensao = String(file.name || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const caminho = `${organizacaoId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extensao}`
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, file, {
    upsert: false,
    contentType: file.type,
  })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(caminho)
  if (!data?.publicUrl) throw new Error('Não foi possível gerar a URL da imagem.')
  return data.publicUrl
}
