import { diaFortaleza } from './data'

// Regras do painel Catálogo & Pedidos (/pedidos): período, colunas e contadores.

export const PERIODOS_PEDIDOS = [
  { id: 'hoje', label: 'Hoje', dias: 0 },
  { id: '7d', label: '7 dias', dias: 6 },
  { id: '30d', label: '30 dias', dias: 29 },
  { id: 'todos', label: 'Tudo', dias: null },
]

/**
 * O pedido entra no período? Pedido ainda em aberto sempre aparece
 * (ex.: mesa aberta desde ontem), para não sumir do caixa.
 */
export function dentroDoPeriodo(pedido, periodo, { emAberto = false, agora = new Date() } = {}) {
  const def = PERIODOS_PEDIDOS.find((p) => p.id === periodo)
  if (!def || def.dias === null || emAberto) return true
  if (!pedido?.created_at) return false
  const criado = new Date(pedido.created_at)
  if (Number.isNaN(criado.getTime())) return false
  const inicio = diaFortaleza(new Date(agora.getTime() - def.dias * 86400000))
  return diaFortaleza(criado) >= inicio
}

export const COLUNAS_PEDIDOS = [
  { id: 'novos', titulo: 'Novos' },
  { id: 'preparo', titulo: 'Em preparo' },
  { id: 'prontos', titulo: 'Prontos e entrega' },
]

const STATUS_NOVOS = ['aguardando_confirmacao', 'pendente_aprovacao', 'pendente_pagamento']

/** Coluna do quadro para um status efetivo; null = fora do quadro (finalizado/cancelado). */
export function colunaDoStatus(status) {
  if (STATUS_NOVOS.includes(status)) return 'novos'
  if (status === 'em_preparo') return 'preparo'
  if (status === 'pronto' || status === 'em_entrega') return 'prontos'
  return null
}

/** Separa os pedidos nas colunas; devolve também os que ficam fora (finalizados/cancelados). */
export function agruparEmColunas(pedidos = [], statusDe = (p) => p?.status) {
  const colunas = Object.fromEntries(COLUNAS_PEDIDOS.map((c) => [c.id, []]))
  const fora = []
  pedidos.forEach((p) => {
    const col = colunaDoStatus(statusDe(p))
    if (col) colunas[col].push(p)
    else fora.push(p)
  })
  return { colunas, fora }
}

/** Quantos pedidos passam em cada filtro (para o contador dos botões de status). */
export function contarPorFiltro(pedidos = [], filtros = [], passa = () => true) {
  return Object.fromEntries(filtros.map((f) => [f.id, pedidos.filter((p) => passa(p, f.id)).length]))
}
