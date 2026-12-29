// Regras puras do estoque (sem Supabase): prévia de movimentação, situação do produto,
// resumo para os cartões, lista de compra, produtos parados, curva ABC e inventário.
// O servidor (migration 043, RPC estoque_movimentar) refaz as contas; aqui é só a prévia na tela.

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000
const num = (v) => {
  if (v === '' || v === null || v === undefined) return NaN
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export const TIPOS_MOVIMENTO = [
  { id: 'entrada', label: 'Entrada', dica: 'compra / produção' },
  { id: 'saida', label: 'Saída', dica: 'uso interno / venda fora' },
  { id: 'perda', label: 'Perda', dica: 'venceu / quebrou' },
  { id: 'ajuste', label: 'Ajuste', dica: 'corrigir o saldo' },
]

export const NATUREZAS = {
  entrada: [['compra', 'Compra'], ['producao', 'Produção própria'], ['devolucao', 'Devolução de cliente'], ['outra_entrada', 'Outra entrada']],
  saida: [['uso_interno', 'Uso interno'], ['venda_externa', 'Venda fora do caixa'], ['brinde', 'Brinde / amostra'], ['outra_saida', 'Outra saída']],
  perda: [['perda', 'Venceu, quebrou ou estragou']],
  ajuste: [['ajuste', 'Correção de saldo']],
}

const ROTULOS_NATUREZA = {
  compra: 'Entrada · compra', producao: 'Entrada · produção', devolucao: 'Entrada · devolução',
  outra_entrada: 'Entrada', entrada: 'Entrada', saldo_inicial: 'Saldo inicial',
  uso_interno: 'Saída · uso interno', venda_externa: 'Saída · venda fora do caixa', brinde: 'Saída · brinde',
  outra_saida: 'Saída', saida: 'Saída', perda: 'Perda', ajuste: 'Ajuste de saldo', inventario: 'Ajuste de inventário',
}

/** Texto curto de uma linha do histórico (vendas antigas não têm natureza). */
export function rotuloMovimento(h = {}) {
  if (h.natureza && ROTULOS_NATUREZA[h.natureza]) return ROTULOS_NATUREZA[h.natureza]
  const motivo = String(h.motivo || '')
  if (/^venda/i.test(motivo)) return 'Venda'
  if (/cancel|estorno|devol/i.test(motivo + ' ' + (h.observacao || ''))) return 'Devolvido ao estoque'
  if (h.tipo === 'transferencia') return 'Transferência entre unidades'
  return h.tipo === 'entrada' ? 'Entrada' : 'Saída'
}

/** Quantidade com sinal: + entrada, − saída. */
export function sinalMovimento(h = {}) {
  const q = Number(h.quantidade) || 0
  return h.tipo === 'entrada' ? q : -q
}

/**
 * Prévia do que acontece ao registrar a movimentação.
 * tipo ajuste: quantidade é o saldo correto (novo saldo).
 */
export function previaMovimento({ tipo, saldo = 0, quantidade, custoAtual = 0, custoUnitario } = {}) {
  const ant = r3(saldo)
  const q = num(quantidade)
  if (!TIPOS_MOVIMENTO.some((t) => t.id === tipo)) return { ok: false, erro: 'Escolha o tipo de movimentação.' }
  if (tipo === 'ajuste') {
    if (!(q >= 0)) return { ok: false, erro: 'Informe o saldo correto (0 ou mais).' }
    if (r3(q) === ant) return { ok: false, erro: 'O saldo já é esse.' }
    return { ok: true, saldoAnterior: ant, saldoNovo: r3(q), delta: r3(q - ant), custoNovo: r2(custoAtual), total: 0 }
  }
  if (!(q > 0)) return { ok: false, erro: 'Informe uma quantidade maior que zero.' }
  if (tipo === 'entrada') {
    const cu = num(custoUnitario)
    const temCusto = cu >= 0
    const base = Math.max(ant, 0)
    const custoNovo = temCusto ? r2((base * (Number(custoAtual) || 0) + q * cu) / (base + q)) : r2(custoAtual)
    return { ok: true, saldoAnterior: ant, saldoNovo: r3(ant + q), delta: r3(q), custoNovo, total: temCusto ? r2(q * cu) : 0 }
  }
  if (q > ant) return { ok: false, erro: `Estoque insuficiente: há ${ant} no sistema.` }
  return { ok: true, saldoAnterior: ant, saldoNovo: r3(ant - q), delta: r3(-q), custoNovo: r2(custoAtual), total: r2(q * (Number(custoAtual) || 0)) }
}

/** Monta o payload da RPC estoque_movimentar a partir do formulário. */
export function montarPayloadMovimento(organizacaoId, form = {}) {
  const q = num(form.quantidade)
  const cu = num(form.custo_unitario)
  return {
    organizacao_id: organizacaoId,
    produto_id: form.produto_id,
    tipo: form.tipo,
    quantidade: Number.isFinite(q) ? r3(q) : null,
    natureza: form.natureza || form.tipo,
    custo_unitario: form.tipo === 'entrada' && cu >= 0 ? r2(cu) : null,
    fornecedor_id: form.tipo === 'entrada' ? form.fornecedor_id || null : null,
    documento: String(form.documento || '').trim() || null,
    lote: form.tipo === 'entrada' ? String(form.lote || '').trim() || null : null,
    validade: form.tipo === 'entrada' ? form.validade || null : null,
    observacao: String(form.observacao || '').trim() || null,
  }
}

const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000)
const dataIso = (v) => (v ? String(v).slice(0, 10) : '')

/** Situação para o selo da tabela. */
export function situacaoProduto(p = {}, { hoje, validadeMaisProxima } = {}) {
  const q = Number(p.estoque) || 0
  const min = Number(p.estoque_minimo) || 0
  if (q <= 0) return { id: 'zerado', label: 'Sem estoque', color: 'red' }
  if (hoje && validadeMaisProxima) {
    const d = diasEntre(hoje, dataIso(validadeMaisProxima))
    if (d < 0) return { id: 'vencido', label: 'Lote vencido', color: 'red' }
    if (d <= 30) return { id: 'vencendo', label: `Vence ${dataIso(validadeMaisProxima).split('-').reverse().slice(0, 2).join('/')}`, color: 'red' }
  }
  if (q <= min) return { id: 'comprar', label: 'Comprar', color: 'amber' }
  return { id: 'ok', label: 'Ok', color: 'green' }
}

/** Lotes com saldo e validade dentro de `dias` (inclui vencidos). */
export function lotesVencendo(lotes = [], hoje, dias = 30) {
  return (lotes || [])
    .filter((l) => l?.validade && Number(l.quantidade) > 0)
    .map((l) => ({ ...l, dias: diasEntre(hoje, dataIso(l.validade)) }))
    .filter((l) => l.dias <= dias)
    .sort((a, b) => a.dias - b.dias)
}

/** Validade mais próxima por produto (só lotes com saldo). */
export function validadePorProduto(lotes = []) {
  const m = new Map()
  for (const l of lotes || []) {
    if (!l?.validade || !(Number(l.quantidade) > 0)) continue
    const v = dataIso(l.validade)
    if (!m.has(l.produto_id) || v < m.get(l.produto_id)) m.set(l.produto_id, v)
  }
  return m
}

/** Sugestão de compra: produtos no mínimo ou abaixo, para voltar ao dobro do mínimo. */
export function listaDeCompra(produtos = []) {
  return (produtos || [])
    .filter((p) => (Number(p.estoque_minimo) || 0) > 0 && (Number(p.estoque) || 0) <= Number(p.estoque_minimo))
    .map((p) => {
      const min = Number(p.estoque_minimo) || 0
      const sugestao = Math.max(Math.ceil(min * 2 - (Number(p.estoque) || 0)), 1)
      return { ...p, sugestao, custoPrevisto: r2(sugestao * (Number(p.custo) || 0)) }
    })
    .sort((a, b) => (Number(a.estoque) || 0) - (Number(b.estoque) || 0) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'))
}

/** Produtos com saldo e sem saída no período (resumo = linhas de estoque_resumo_movimentos). */
export function produtosParados(produtos = [], resumo = [], { hoje, dias = 60 } = {}) {
  const ult = new Map((resumo || []).map((r) => [r.produto_id, r.ultima_saida ? dataIso(r.ultima_saida) : null]))
  return (produtos || [])
    .filter((p) => (Number(p.estoque) || 0) > 0)
    .filter((p) => {
      const u = ult.get(p.id)
      return !u || (hoje && diasEntre(u, hoje) >= dias)
    })
    .map((p) => ({ ...p, ultimaSaida: ult.get(p.id) || null, valorParado: r2((Number(p.estoque) || 0) * (Number(p.custo) || 0)) }))
    .sort((a, b) => b.valorParado - a.valorParado)
}

/** Números dos cartões do topo. */
export function resumoEstoque(produtos = [], { lotes = [], resumo = [], hoje, diasParado = 60, diasVencer = 30 } = {}) {
  const lista = produtos || []
  const valorCusto = r2(lista.reduce((s, p) => s + Math.max(Number(p.estoque) || 0, 0) * (Number(p.custo) || 0), 0))
  const valorVenda = r2(lista.reduce((s, p) => s + Math.max(Number(p.estoque) || 0, 0) * (Number(p.preco) || 0), 0))
  const parados = resumo && resumo.length ? produtosParados(lista, resumo, { hoje, dias: diasParado }) : []
  return {
    totalProdutos: lista.length,
    valorCusto,
    valorVenda,
    abaixoMinimo: listaDeCompra(lista).length,
    semEstoque: lista.filter((p) => (Number(p.estoque) || 0) <= 0).length,
    lotesVencendo: hoje ? lotesVencendo(lotes, hoje, diasVencer).length : 0,
    parados: parados.length,
    valorParado: r2(parados.reduce((s, p) => s + p.valorParado, 0)),
  }
}

/** Curva ABC pelo valor que saiu no período (saídas × preço). */
export function curvaAbcPorSaida(produtos = [], resumo = []) {
  const saidas = new Map((resumo || []).map((r) => [r.produto_id, Number(r.saidas) || 0]))
  const itens = (produtos || [])
    .map((p) => ({ ...p, qtdSaida: saidas.get(p.id) || 0, valorSaida: r2((saidas.get(p.id) || 0) * (Number(p.preco) || 0)) }))
    .filter((p) => p.valorSaida > 0)
    .sort((a, b) => b.valorSaida - a.valorSaida)
  const total = itens.reduce((s, p) => s + p.valorSaida, 0)
  let acc = 0
  return itens.map((p) => {
    const antes = total ? (acc / total) * 100 : 0
    acc += p.valorSaida
    const classe = antes < 80 ? 'A' : antes < 95 ? 'B' : 'C'
    return { ...p, percentual: total ? r2((p.valorSaida / total) * 100) : 0, classe }
  })
}

/** Valor em estoque por categoria. */
export function valorPorCategoria(produtos = []) {
  const m = new Map()
  for (const p of produtos || []) {
    const c = String(p.categoria || 'Geral')
    const v = Math.max(Number(p.estoque) || 0, 0) * (Number(p.custo) || 0)
    m.set(c, (m.get(c) || 0) + v)
  }
  return [...m.entries()].map(([categoria, valor]) => ({ categoria, valor: r2(valor) })).sort((a, b) => b.valor - a.valor)
}

/** Resumo do inventário em andamento (itens com saldo_sistema, contado e custo). */
export function resumoInventario(itens = []) {
  let contados = 0, comDiferenca = 0, faltando = 0, sobrando = 0
  for (const it of itens || []) {
    const c = num(it.contado)
    if (!Number.isFinite(c)) continue
    contados++
    const dif = r3(c - (Number(it.saldo_sistema) || 0))
    if (dif !== 0) {
      comDiferenca++
      const v = dif * (Number(it.custo) || 0)
      if (v < 0) faltando += v
      else sobrando += v
    }
  }
  return {
    total: (itens || []).length, contados, naoContados: (itens || []).length - contados,
    comDiferenca, faltando: r2(faltando), sobrando: r2(sobrando),
  }
}

/** CSV simples (separador ;) para abrir no Excel em português. */
export function gerarCsvEstoque(linhas = [], colunas = []) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const cab = colunas.map((c) => esc(c.titulo)).join(';')
  const corpo = (linhas || []).map((l) => colunas.map((c) => esc(typeof c.valor === 'function' ? c.valor(l) : l[c.valor])).join(';'))
  return '\uFEFF' + [cab, ...corpo].join('\n')
}

// ---------------------------- Importar planilha ----------------------------

function dividirLinhaCsv(linha, sep) {
  const out = []
  let atual = ''
  let aspas = false
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') { atual += '"'; i++ }
      else if (c === '"') aspas = false
      else atual += c
    } else if (c === '"') aspas = true
    else if (c === sep) { out.push(atual); atual = '' }
    else atual += c
  }
  out.push(atual)
  return out.map((v) => v.trim())
}

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const COLUNAS_PLANILHA = {
  nome: ['nome', 'produto', 'descricao', 'name'],
  codigo: ['codigo', 'cod', 'ean', 'codigo de barras', 'barras', 'sku', 'code'],
  categoria: ['categoria', 'grupo', 'category'],
  marca: ['marca', 'brand'],
  sigla: ['unidade', 'un', 'sigla', 'unit'],
  preco: ['preco', 'preco de venda', 'venda', 'price', 'valor'],
  custo: ['custo', 'preco de custo', 'cost'],
  estoque: ['estoque', 'quantidade', 'qtd', 'saldo', 'stock'],
  estoque_minimo: ['minimo', 'estoque minimo', 'min'],
}

/** Número em formato brasileiro ou americano ("1.234,56", "1234.56", "R$ 9,90"). */
export function numeroPlanilha(v) {
  let s = String(v ?? '').replace(/[R$\s]/g, '')
  if (!s) return 0
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? n : NaN
}

/** Lê CSV (; ou ,) com cabeçalho. Devolve produtos válidos e erros por linha. */
export function parsearPlanilhaProdutos(texto) {
  const linhas = String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  if (linhas.length < 2) throw new Error('A planilha precisa de um cabeçalho e pelo menos uma linha.')
  const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ','
  const cab = dividirLinhaCsv(linhas[0], sep).map(semAcento)
  const idx = {}
  for (const [campo, nomes] of Object.entries(COLUNAS_PLANILHA)) {
    const i = cab.findIndex((c) => nomes.includes(c))
    if (i >= 0) idx[campo] = i
  }
  if (idx.nome === undefined) throw new Error('Não achei a coluna "nome" (ou "produto") no cabeçalho.')
  const produtos = []
  const erros = []
  linhas.slice(1).forEach((linha, n) => {
    const v = dividirLinhaCsv(linha, sep)
    const pega = (campo) => (idx[campo] === undefined ? '' : v[idx[campo]] ?? '')
    const nome = pega('nome').slice(0, 150)
    if (!nome) { erros.push({ linha: n + 2, erro: 'sem nome' }); return }
    const nums = {}
    for (const campo of ['preco', 'custo', 'estoque', 'estoque_minimo']) {
      const x = numeroPlanilha(pega(campo))
      if (!Number.isFinite(x) || x < 0) { erros.push({ linha: n + 2, erro: `${campo} inválido` }); return }
      nums[campo] = campo === 'preco' || campo === 'custo' ? r2(x) : r3(x)
    }
    if (Object.keys(nums).length < 4) return
    produtos.push({
      nome,
      codigo: pega('codigo').slice(0, 60) || null,
      categoria: pega('categoria').slice(0, 60) || 'Geral',
      marca: pega('marca').slice(0, 60) || null,
      sigla: (pega('sigla') || 'UN').toUpperCase().slice(0, 6),
      preco: nums.preco, custo: nums.custo, estoque: nums.estoque,
      estoque_minimo: idx.estoque_minimo === undefined ? 5 : nums.estoque_minimo,
    })
  })
  return { produtos, erros, separador: sep }
}

/** Separa as linhas que já existem (mesmo código ou mesmo nome) das novas. */
export function separarExistentes(lidos = [], existentes = []) {
  const codigos = new Set(existentes.map((p) => String(p.codigo || '').trim()).filter(Boolean))
  const nomes = new Set(existentes.map((p) => semAcento(p.nome)))
  const novos = []
  const repetidos = []
  for (const p of lidos) {
    if ((p.codigo && codigos.has(String(p.codigo).trim())) || nomes.has(semAcento(p.nome))) repetidos.push(p)
    else novos.push(p)
  }
  return { novos, repetidos }
}
