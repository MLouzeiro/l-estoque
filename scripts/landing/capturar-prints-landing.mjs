// Prints de marketing da landing com dados FICTÍCIOS de demonstração.
// Não grava nada no banco: intercepta as respostas do Supabase e bloqueia qualquer escrita.
// Uso: node scripts/landing/capturar-prints-landing.mjs public/landing/img   (com o Vite rodando em http://localhost:5181 e o .env.test do QA)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { chromium } from '@playwright/test'
import { chaveTour } from '../../src/data/tourPrimeiroAcesso.js'

const OUT = process.argv[2]
fs.mkdirSync(OUT, { recursive: true })
const env = Object.fromEntries(fs.readFileSync('.env.test', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]))
const BASE = 'http://localhost:5181'
const ORG = env.QA_ORG_ID
const agora = Date.now()
const min = (m) => new Date(agora - m * 60000).toISOString()
const uuid = () => crypto.randomUUID()

const EMPRESA = {
  nome: 'Lanchonete Sabor da Casa', cidade: 'São Luís', catalogo_ativo: true,
  chave_pix: 'pix@sabordacasa.com.br', pix_tipo: 'email', pix_titular: 'Sabor da Casa Lanches', pix_banco: 'Banco do Brasil',
  catalogo_pagamentos: ['pix', 'dinheiro', 'cartao'],
  food_config: { modalidades: ['pdv', 'consumo_local', 'retirada', 'mesa', 'comanda', 'delivery'], cozinha_tela: true, cozinha_painel: true, cozinha_impressao: false, senha_chamada: true },
}
const PERFIL = { nome: 'Carlos', email: 'carlos@sabordacasa.com.br' }
const PRODUTOS = [
  ['X-Burguer artesanal', 24.9, 40, 10, 'Lanches'], ['X-Salada', 22.9, 35, 10, 'Lanches'], ['Pastel de carne', 9, 60, 15, 'Pastéis'],
  ['Coxinha de frango', 7, 4, 12, 'Salgados'], ['Açaí 500 ml', 18, 25, 8, 'Açaí'], ['Pizza grande calabresa', 59.9, 18, 5, 'Pizzas'],
  ['Bolo de pote ninho com morango', 12, 30, 10, 'Doces'], ['Refrigerante 2 L', 14, 3, 6, 'Bebidas'], ['Suco de acerola 1 L', 15, 20, 6, 'Bebidas'],
  ['Batata frita média', 16, 50, 10, 'Porções'], ['Caldo de cana 500 ml', 7, 45, 10, 'Bebidas'], ['Chopp 300 ml', 12, 80, 20, 'Bebidas'],
]

const item = (nome, qtd, preco, observacoes = null) => ({
  id: uuid(), produto_id: null, nome_produto: nome, qtd, preco_unitario: preco, preco_original: preco,
  desconto: 0, subtotal: +(qtd * preco).toFixed(2), opcoes: null, observacoes, estoque_controlado: false,
})
const amanha15h = (() => { const d = new Date(agora + 86400000); d.setHours(15, 0, 0, 0); return d.toISOString() })()

function venda(base, v) {
  const total = +v.itens.reduce((s, i) => s + i.subtotal, 0).toFixed(2)
  const { itens, ...resto } = v
  return {
    ...base, id: uuid(), organizacao_id: ORG, total, created_at: min(v.min), cliente: null, observacoes: null,
    mesa_ref: null, comanda_ref: null, senha_chamada: null, agendado_para: null, forma_entrega: null,
    pagamento_detalhes: null, sinal_valor: null, sinal_informado_em: null, sinal_pago_em: null, sinal_forma: null,
    pagamento: resto.forma_pagamento || 'dinheiro', ...resto, venda_itens: itens,
  }
}

function vendasFicticias(base = {}) {
  return [
    venda(base, { min: 1, origem: 'online', modalidade: 'delivery', forma_entrega: 'entrega', cliente: 'Ana Paula', status: 'pendente_aprovacao', status_operacional: 'aguardando_confirmacao', pagamento_status: 'pendente', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix', pix_informado_em: min(0.5) }, itens: [item('X-Burguer artesanal', 2, 24.9), item('Refrigerante 2 L', 1, 14)] }),
    venda(base, { min: 4, origem: 'pdv', modalidade: 'consumo_local', cliente: 'Marcos', senha_chamada: 23, status: 'concluida', status_operacional: 'em_preparo', pagamento_status: 'pago', forma_pagamento: 'pix', itens: [item('Pastel de carne', 2, 9), item('Caldo de cana 500 ml', 1, 7, 'Sem gelo')] }),
    venda(base, { min: 7, origem: 'online', modalidade: 'mesa', mesa_ref: 'Mesa 4', cliente: 'Mesa 4', status: 'pendente_pagamento', status_operacional: 'em_preparo', pagamento_status: 'pendente', forma_pagamento: 'dinheiro', itens: [item('Pizza grande calabresa (borda de catupiry)', 1, 59.9), item('Suco de acerola 1 L', 1, 15)] }),
    venda(base, { min: 9, origem: 'pdv', modalidade: 'retirada', cliente: 'Júlia', senha_chamada: 22, status: 'concluida', status_operacional: 'pronto', pagamento_status: 'pago', forma_pagamento: 'cartao', itens: [item('Açaí 500 ml com granola', 1, 18)] }),
    venda(base, { min: 12, origem: 'pdv', modalidade: 'comanda', comanda_ref: '12', cliente: 'Comanda 12', status: 'pendente_pagamento', status_operacional: 'pronto', pagamento_status: 'pendente', forma_pagamento: 'dinheiro', itens: [item('Porção de batata frita', 1, 22), item('Chopp 300 ml', 3, 12)] }),
    venda(base, { min: 18, origem: 'online', modalidade: 'retirada', forma_entrega: 'retirada', cliente: 'Carla (encomenda)', agendado_para: amanha15h, status: 'pendente_pagamento', status_operacional: 'em_preparo', pagamento_status: 'pendente', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix' }, sinal_valor: 60, sinal_informado_em: min(30), sinal_pago_em: min(20), sinal_forma: 'pix', itens: [item('Bolo de pote ninho com morango', 10, 12)] }),
    venda(base, { min: 25, origem: 'online', modalidade: 'delivery', forma_entrega: 'entrega', cliente: 'Roberto', status: 'concluida', status_operacional: 'em_entrega', pagamento_status: 'pago', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix', pix_informado_em: min(26) }, itens: [item('X-Salada', 1, 22.9), item('Batata frita média', 1, 16)] }),
    venda(base, { min: 48, origem: 'pdv', modalidade: 'pdv', cliente: null, status: 'concluida', status_operacional: 'finalizado', pagamento_status: 'pago', forma_pagamento: 'dinheiro', itens: [item('Coxinha de frango', 3, 7), item('Café com leite', 2, 6)] }),
  ]
}

const MESAS = [
  ['Mesa 1', 'livre', 0], ['Mesa 2', 'ocupada', 2, 14], ['Mesa 3', 'livre', 0], ['Mesa 4', 'ocupada', 1, 7],
  ['Mesa 5', 'reservada', 0], ['Mesa 6', 'ocupada', 3, 32], ['Mesa 7', 'livre', 0], ['Varanda 1', 'ocupada', 1, 5],
].map(([nome, status, pedidos, desde]) => ({
  id: uuid(), organizacao_id: ORG, nome, token: uuid(), ativa: true, status, observacao: status === 'reservada' ? 'Aniversário 20h' : null,
  created_at: min(60 * 24 * 30), updated_at: min(10), pedidos_abertos: pedidos, ocupada_desde: desde ? min(desde) : null,
}))

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
await page.addInitScript((chave) => { try { localStorage.setItem(chave, '1') } catch { /* */ } }, chaveTour(env.QA_USER_ID))
await page.addInitScript(() => {
  const f = () => document.body?.classList.add('captura-sem-lia')
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f, { once: true }); else f()
})

let bloqueadas = 0
// Nome do usuário no topo vem do login (auth): troca só o que aparece na tela, sem mexer nos tokens.
await page.route(/\/auth\/v1\/(user|token)/, async (route) => {
  const resp = await route.fetch()
  let corpo = await resp.text()
  try {
    const j = JSON.parse(corpo)
    const u = j.user || j
    if (u && u.id) { u.email = PERFIL.email; u.user_metadata = { ...(u.user_metadata || {}), name: PERFIL.nome, nome: PERFIL.nome } }
    corpo = JSON.stringify(j)
  } catch { /* */ }
  return route.fulfill({ response: resp, body: corpo })
})
await page.route(/\/rest\/v1\//, async (route) => {
  const req = route.request()
  const u = new URL(req.url())
  const rota = u.pathname.replace(/^.*\/rest\/v1\//, '')
  // Nenhuma escrita sai do navegador (só a RPC de leitura das mesas).
  if (req.method() !== 'GET' && req.method() !== 'HEAD' && rota !== 'rpc/listar_mesas_salao') {
    bloqueadas++
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  }
  if (rota === 'rpc/listar_mesas_salao') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MESAS) })
  const resp = await route.fetch()
  let corpo = await resp.text()
  try {
    const j = JSON.parse(corpo)
    if (rota === 'organizacoes') {
      const patch = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).map((k) => [k, k in EMPRESA ? EMPRESA[k] : o[k]])) : o)
      corpo = JSON.stringify(Array.isArray(j) ? j.map(patch) : patch(j))
    } else if (rota === 'perfis') {
      const patch = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).map((k) => [k, k in PERFIL ? PERFIL[k] : o[k]])) : o)
      corpo = JSON.stringify(Array.isArray(j) ? j.map(patch) : patch(j))
    } else if (rota === 'produtos' && Array.isArray(j) && j.length) {
      corpo = JSON.stringify(PRODUTOS.map(([nome, preco, estoque, minimo, categoria], i) => {
        const base = j[i % j.length]
        const fake = { id: uuid(), nome, preco, preco_venda: preco, custo: +(preco * 0.42).toFixed(2), preco_custo: +(preco * 0.42).toFixed(2), estoque, estoque_minimo: minimo, categoria, img_url: null, imagem_url: null, codigo: String(7890000 + i), sku: 'SC-' + String(i + 1).padStart(3, '0'), codigo_barras: null, descricao: null, exibir_catalogo: true }
        return Object.fromEntries(Object.keys(base).map((k) => [k, k in fake ? fake[k] : base[k]]))
      }))
    } else if (rota === 'vendas' && Array.isArray(j)) {
      corpo = JSON.stringify(vendasFicticias(j[0] ? Object.fromEntries(Object.keys(j[0]).map((k) => [k, null])) : {}))
    }
  } catch { /* não é JSON */ }
  return route.fulfill({ response: resp, body: corpo })
})

async function salvar(nome) { await page.screenshot({ path: path.join(OUT, nome) }); console.log('✓', nome) }
async function ir(rota) { await page.goto(BASE + rota, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3500) }

try {
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('input[type=email]', { timeout: 60000 })
  await page.fill('input[type=email]', env.QA_EMAIL)
  await page.fill('input[type=password]', env.QA_PASSWORD)
  await page.click('button:has-text("Entrar")')
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 30000 })
  await page.waitForTimeout(2500)

  await ir('/pedidos'); await salvar('pedidos.png')
  await ir('/cozinha'); await salvar('cozinha.png')
  await ir('/mesas'); await salvar('mesas.png')
  await ir('/configuracoes/pagamentos'); await salvar('pagamentos-pix.png')
  await ir('/produtos'); await salvar('produtos.png')
  await ir('/pdv')
  await page.getByRole('button', { name: /^Caixa$/ }).first().click().catch(() => {})
  await page.waitForTimeout(1500)
  for (const n of ['X-Burguer artesanal', 'Refrigerante 2 L']) await page.getByText(n, { exact: true }).first().click().catch(() => {})
  await page.waitForTimeout(1200)
  await salvar('pdv.png')
  console.log('escritas bloqueadas:', bloqueadas)
} finally {
  await browser.close()
}
