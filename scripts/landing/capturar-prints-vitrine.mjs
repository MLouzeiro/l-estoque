// Prints da vitrine da página inicial ("/"): uma galeria por sistema, com dados FICTÍCIOS.
// Não grava nada no banco: escritas e RPCs que não são de leitura são respondidas aqui mesmo,
// e nomes reais (empresa QA, usuário) são trocados antes de chegar à tela.
// Uso: node scripts/landing/capturar-prints-vitrine.mjs public/vitrine   (Vite em http://localhost:5181 + .env.test do QA)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { chromium } from '@playwright/test'
import { chaveTour } from '../../src/data/tourPrimeiroAcesso.js'

const OUT = process.argv[2] || 'public/vitrine'
const SO = process.argv[3] ? process.argv[3].split(',') : null // opcional: só alguns prints
fs.mkdirSync(OUT, { recursive: true })
const env = Object.fromEntries(fs.readFileSync('.env.test', 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const BASE = 'http://localhost:5181'
const ORG = env.QA_ORG_ID
const agora = Date.now()
const min = (m) => new Date(agora - m * 60000).toISOString()
const uuid = () => crypto.randomUUID()
const op = (lista) => lista.map(([id, nome, preco]) => ({ id, nome, preco, ativo: true }))

const NOME = 'Sabor da Casa'
const EMPRESA = {
  nome: NOME, cidade: 'São Luís', catalogo_ativo: true,
  chave_pix: 'pix@sabordacasa.com.br', pix_tipo: 'email', pix_titular: 'Sabor da Casa Lanches', pix_banco: 'Banco do Brasil',
  catalogo_pagamentos: ['pix', 'dinheiro', 'cartao'],
}
const PERFIL = { nome: 'Carlos', email: 'carlos@sabordacasa.com.br' }
// Troca de textos reais em qualquer resposta JSON.
const TROCAS = [[/Empresa Teste QA/gi, NOME], [/Louzeiro TI/gi, NOME], [/"QA-\s*/g, '"'], [/QA Autocadastro|QA Tester/g, 'Carlos'], [/Contrato QA A/g, 'Manutenção mensal'], [/Contrato QA B/g, 'Suporte de rede'], [/Cliente QA Um/g, 'Clínica Bem Viver'], [/Cliente QA Dois/g, 'Academia Força Total'], [/Cliente QA/g, 'Cliente Exemplo'], [/qa\.[a-z0-9.]+@lsistema-qa\.com\.br/gi, PERFIL.email]]
if (env.QA_EMAIL) TROCAS.push([new RegExp(env.QA_EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), PERFIL.email])

const FOOD = {
  lanchonete: { modalidades: ['pdv', 'consumo_local', 'retirada', 'mesa', 'comanda', 'delivery'], tipo_loja: 'lanchonete', cozinha_tela: true, cozinha_painel: true, senha_chamada: true, taxa_entrega: 5 },
  pizzaria: { modalidades: ['pdv', 'consumo_local', 'retirada', 'mesa', 'delivery'], tipo_loja: 'pizzaria', cozinha_tela: true, senha_chamada: true, taxa_entrega: 5 },
  varejo: { modalidades: ['pdv'], tipo_loja: 'varejo' },
}
let modo = 'lanchonete'

const PIZZA = {
  id: 'aaaaaaaa-1111-4111-8111-111111111111', nome: 'Pizza', preco: 0, estoque: 80, ativo: true, categoria: 'Pizzas',
  cardapio_config: { grupos: [
    { id: 'tam', nome: 'Tamanho', tipo: 'unico', min: 1, max: 1, regra_preco: 'maior', ativo: true, opcoes: op([['b', 'Broto', 30], ['m', 'Média', 42], ['g', 'Grande', 52], ['f', 'Família', 64]]) },
    { id: 'sab', nome: 'Sabores', tipo: 'multiplo', min: 1, max: 4, regra_preco: 'maior', ativo: true, opcoes: op([['cal', 'Calabresa', 0], ['mus', 'Mussarela', 0], ['fra', 'Frango c/ catupiry', 4], ['por', 'Portuguesa', 4], ['qua', 'Quatro queijos', 8], ['pep', 'Pepperoni', 8], ['mar', 'Marguerita', 2], ['cho', 'Chocolate', 6]]) },
    { id: 'bor', nome: 'Borda', tipo: 'unico', min: 0, max: 1, regra_preco: 'somar', ativo: true, opcoes: op([['cat', 'Catupiry', 10], ['ched', 'Cheddar', 10]]) },
  ] },
}
const COMBO = {
  id: 'cccccccc-3333-4333-8333-333333333333', nome: 'Combo X-Burguer', preco: 32.9, estoque: 50, ativo: true, categoria: 'Combos',
  cardapio_config: { grupos: [
    { id: 'bat', nome: 'Batata', tipo: 'unico', min: 1, max: 1, regra_preco: 'somar', ativo: true, opcoes: op([['p', 'P', 0], ['m', 'M', 0], ['g', 'G', 4]]) },
    { id: 'beb', nome: 'Bebida', tipo: 'unico', min: 1, max: 1, regra_preco: 'somar', ativo: true, opcoes: op([['coca', 'Coca lata', 0], ['gua', 'Guaraná', 0], ['suco', 'Suco', 3]]) },
    { id: 'adi', nome: 'Adicionais e retirar', tipo: 'multiplo', min: 0, max: 4, regra_preco: 'somar', ativo: true, opcoes: op([['bacon', '+ Bacon', 4], ['ovo', '+ Ovo', 2], ['scebola', 'Sem cebola', 0], ['spicles', 'Sem picles', 0]]) },
  ] },
}
const PRODUTOS_FOOD = [
  ['X-Burguer artesanal', 24.9, 40, 10, 'Lanches'], ['X-Salada', 22.9, 35, 10, 'Lanches'], ['Pastel de carne', 9, 60, 15, 'Pastéis'],
  ['Coxinha de frango', 7, 4, 12, 'Salgados'], ['Açaí 500 ml', 18, 25, 8, 'Açaí'], ['Batata frita média', 16, 50, 10, 'Porções'],
  ['Bolo de pote ninho com morango', 12, 30, 10, 'Doces'], ['Refrigerante 2 L', 14, 3, 6, 'Bebidas'], ['Suco de acerola 1 L', 15, 20, 6, 'Bebidas'],
  ['Caldo de cana 500 ml', 7, 45, 10, 'Bebidas'], ['Chopp 300 ml', 12, 80, 20, 'Bebidas'],
]
const PRODUTOS_VAREJO = [
  ['Arroz tipo 1 5 kg', 27.9, 42, 10, 'Mercearia'], ['Feijão carioca 1 kg', 8.49, 60, 15, 'Mercearia'], ['Óleo de soja 900 ml', 7.99, 5, 12, 'Mercearia'],
  ['Café torrado 500 g', 18.9, 30, 8, 'Mercearia'], ['Leite integral 1 L', 5.49, 96, 24, 'Laticínios'], ['Sabão em pó 1,6 kg', 21.9, 18, 6, 'Limpeza'],
  ['Detergente 500 ml', 2.79, 3, 12, 'Limpeza'], ['Papel higiênico 12 rolos', 19.9, 25, 6, 'Higiene'], ['Refrigerante 2 L', 9.99, 48, 12, 'Bebidas'],
  ['Biscoito recheado 130 g', 3.49, 70, 20, 'Mercearia'], ['Açúcar refinado 1 kg', 4.99, 55, 15, 'Mercearia'],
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
const vendasFicticias = (base = {}) => [
  venda(base, { min: 1, origem: 'online', modalidade: 'delivery', forma_entrega: 'entrega', cliente: 'Ana Paula', status: 'pendente_aprovacao', status_operacional: 'aguardando_confirmacao', pagamento_status: 'pendente', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix', pix_informado_em: min(0.5) }, itens: [item('Pizza grande calabresa / quatro queijos', 1, 70), item('Refrigerante 2 L', 1, 14)] }),
  venda(base, { min: 4, origem: 'pdv', modalidade: 'consumo_local', cliente: 'Marcos', senha_chamada: 23, status: 'concluida', status_operacional: 'em_preparo', pagamento_status: 'pago', forma_pagamento: 'pix', itens: [item('Pastel de carne', 2, 9), item('Caldo de cana 500 ml', 1, 7, 'Sem gelo')] }),
  venda(base, { min: 7, origem: 'online', modalidade: 'mesa', mesa_ref: 'Mesa 4', cliente: 'Mesa 4', status: 'pendente_pagamento', status_operacional: 'em_preparo', pagamento_status: 'pendente', forma_pagamento: 'dinheiro', itens: [item('Pizza família portuguesa (borda de catupiry)', 1, 74), item('Suco de acerola 1 L', 1, 15)] }),
  venda(base, { min: 9, origem: 'pdv', modalidade: 'retirada', cliente: 'Júlia', senha_chamada: 22, status: 'concluida', status_operacional: 'pronto', pagamento_status: 'pago', forma_pagamento: 'cartao', itens: [item('Açaí 500 ml com granola', 1, 18)] }),
  venda(base, { min: 12, origem: 'pdv', modalidade: 'comanda', comanda_ref: '12', cliente: 'Comanda 12', status: 'pendente_pagamento', status_operacional: 'pronto', pagamento_status: 'pendente', forma_pagamento: 'dinheiro', itens: [item('Porção de batata frita', 1, 22), item('Chopp 300 ml', 3, 12)] }),
  venda(base, { min: 18, origem: 'online', modalidade: 'retirada', forma_entrega: 'retirada', cliente: 'Carla (encomenda)', agendado_para: amanha15h, status: 'pendente_pagamento', status_operacional: 'em_preparo', pagamento_status: 'pendente', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix' }, sinal_valor: 60, sinal_informado_em: min(30), sinal_pago_em: min(20), sinal_forma: 'pix', itens: [item('Bolo de pote ninho com morango', 10, 12)] }),
  venda(base, { min: 25, origem: 'online', modalidade: 'delivery', forma_entrega: 'entrega', cliente: 'Roberto', status: 'concluida', status_operacional: 'em_entrega', pagamento_status: 'pago', forma_pagamento: 'pix', pagamento_detalhes: { forma_escolhida: 'pix', pix_informado_em: min(26) }, itens: [item('X-Salada', 1, 22.9), item('Batata frita média', 1, 16)] }),
  venda(base, { min: 48, origem: 'pdv', modalidade: 'pdv', cliente: null, status: 'concluida', status_operacional: 'finalizado', pagamento_status: 'pago', forma_pagamento: 'dinheiro', itens: [item('Coxinha de frango', 3, 7), item('Café com leite', 2, 6)] }),
]
const MESAS = [
  ['Mesa 1', 'livre', 0], ['Mesa 2', 'ocupada', 2, 14], ['Mesa 3', 'livre', 0], ['Mesa 4', 'ocupada', 1, 7],
  ['Mesa 5', 'reservada', 0], ['Mesa 6', 'ocupada', 3, 32], ['Mesa 7', 'livre', 0], ['Varanda 1', 'ocupada', 1, 5],
].map(([nome, status, pedidos, desde]) => ({
  id: uuid(), organizacao_id: ORG, nome, token: uuid(), ativa: true, status, observacao: status === 'reservada' ? 'Aniversário 20h' : null,
  created_at: min(60 * 24 * 30), updated_at: min(10), pedidos_abertos: pedidos, ocupada_desde: desde ? min(desde) : null,
}))

const dia = (d) => new Date(agora - d * 86400000).toISOString()
const OS = [
  ['Rafaela Souza', 'Troca de tela iPhone 12', 'em_andamento', 'alta', 690, 1],
  ['Oficina do Zé', 'Manutenção preventiva — impressora térmica', 'aberta', 'normal', 180, 0],
  ['Clínica Bem Viver', 'Instalação de rede e 4 pontos de Wi-Fi', 'aguardando_assinatura', 'normal', 1450, 2],
  ['Mercadinho Bom Preço', 'Conserto do leitor de código de barras', 'concluida', 'baixa', 120, 4],
  ['Academia Força Total', 'Formatação e backup de 3 computadores', 'assinada', 'normal', 540, 6],
  ['Pedro Henrique', 'Notebook não liga — diagnóstico', 'aberta', 'urgente', 90, 0],
].map(([cliente_nome, descricao, status, prioridade, valor_total, d], i) => ({
  id: `${['1a4f7c', '2b8e3d', '3c1d9a', '4d6b2e', '5e9a4f', '6f3c8b'][i]}00-6666-4666-8666-${String(i).padStart(12, '0')}`, organizacao_id: ORG, numero: 1040 + i, cliente_nome, descricao, status, prioridade,
  valor_total, data_abertura: dia(d), created_at: dia(d), updated_at: dia(d / 2), cliente_telefone: '(98) 90000-0000', tecnico: 'Carlos',
}))
const OPORTUNIDADES = [
  ['Sistema para 3 lojas', 'Rede Sabor Norte', 'prospeccao', 4800, 30], ['Contrato de manutenção mensal', 'Clínica Bem Viver', 'proposta', 1450, 50],
  ['Cardápio digital + QR das mesas', 'Restaurante Maré Alta', 'proposta', 2200, 60], ['Renovação anual', 'Academia Força Total', 'negociacao', 3600, 75],
  ['Implantação do caixa', 'Mercadinho Bom Preço', 'fechado_ganho', 1800, 100], ['Treinamento da equipe', 'Padaria Pão Quente', 'negociacao', 900, 70],
].map(([titulo, razao_social, etapa, valor, probabilidade], i) => ({
  id: `99999999-7777-4777-8777-${String(i).padStart(12, '0')}`, organizacao_id: ORG, titulo, etapa, valor, probabilidade, responsavel: 'Carlos',
  created_at: dia(i + 1), updated_at: dia(i), crm_clientes: { razao_social, nome_fantasia: razao_social, telefone: '(98) 90000-0000', email: null },
}))

// RPCs que só leem: seguem para o banco. As demais são respondidas aqui (nada é gravado).
const RPC_LEITURA = /^rpc\/(listar_|obter_|caixa_sessao_atual|estoque_resumo|minha_cobranca|app_|acompanhar_|catalogo_(formas|dados|opcoes|publico|por)|pdv_cliente_por_telefone|financeiro_(resumo|saldo|listar|fluxo|dre|indicadores)|saude_(resumo|listar))/

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addInitScript((chave) => { try { localStorage.setItem(chave, '1') } catch { /* */ } }, chaveTour(env.QA_USER_ID))
await ctx.addInitScript(() => {
  const f = () => document.body?.classList.add('captura-sem-lia')
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f, { once: true }); else f()
})
const page = await ctx.newPage()
let bloqueadas = 0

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

function fakeProdutos(base) {
  const lista = modo === 'varejo' ? PRODUTOS_VAREJO : PRODUTOS_FOOD
  const fakes = lista.map(([nome, preco, estoque, minimo, categoria], i) => ({
    id: `eeeeeeee-5555-4555-8555-${String(i).padStart(12, '0')}`, nome, preco, preco_venda: preco, custo: +(preco * 0.42).toFixed(2), preco_custo: +(preco * 0.42).toFixed(2),
    estoque, estoque_minimo: minimo, categoria, img_url: null, imagem_url: null, codigo: String(7890000 + i), sku: 'SC-' + String(i + 1).padStart(3, '0'),
    codigo_barras: null, descricao: null, exibir_catalogo: true, cardapio_config: null, ativo: true,
  }))
  const extras = modo === 'pizzaria' ? [PIZZA] : modo === 'lanchonete' ? [COMBO] : []
  return [...extras, ...fakes].map((f) => ({ ...Object.fromEntries(Object.keys(base).map((k) => [k, k in f ? f[k] : base[k]])), ...f, organizacao_id: base.organizacao_id ?? ORG }))
}

await page.route(/\/rest\/v1\//, async (route) => {
  const req = route.request()
  const u = new URL(req.url())
  const rota = u.pathname.replace(/^.*\/rest\/v1\//, '')
  if (rota === 'rpc/listar_mesas_salao') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MESAS) })
  const ehRpc = rota.startsWith('rpc/')
  if ((!ehRpc && req.method() !== 'GET' && req.method() !== 'HEAD') || (ehRpc && !RPC_LEITURA.test(rota))) {
    bloqueadas++
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  }
  const resp = await route.fetch()
  let corpo = await resp.text()
  for (const [de, para] of TROCAS) corpo = corpo.replace(de, para)
  try {
    const j = JSON.parse(corpo)
    const patchCom = (dados) => (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).map((k) => [k, k in dados ? dados[k] : o[k]])) : o)
    if (rota.startsWith('organizacoes')) {
      const p = (o) => { const x = patchCom(EMPRESA)(o); if (x && typeof x === 'object' && 'food_config' in x) x.food_config = FOOD[modo]; return x }
      corpo = JSON.stringify(Array.isArray(j) ? j.map(p) : p(j))
    } else if (rota.startsWith('perfis')) {
      corpo = JSON.stringify(Array.isArray(j) ? j.map(patchCom(PERFIL)) : patchCom(PERFIL)(j))
    } else if (rota.startsWith('produtos') && Array.isArray(j) && j.length) {
      corpo = JSON.stringify(fakeProdutos(j[0]))
    } else if (rota.startsWith('ordens_servico') && Array.isArray(j)) {
      corpo = JSON.stringify(OS)
    } else if (rota.startsWith('crm_oportunidades') && Array.isArray(j)) {
      corpo = JSON.stringify(OPORTUNIDADES)
    } else if (rota.startsWith('vendas') && Array.isArray(j) && modo !== 'varejo') {
      corpo = JSON.stringify(vendasFicticias(j[0] ? Object.fromEntries(Object.keys(j[0]).map((k) => [k, null])) : {}))
    }
  } catch { /* não é JSON */ }
  return route.fulfill({ response: resp, body: corpo })
})

const feitos = []
async function salvar(nome) {
  await page.screenshot({ path: path.join(OUT, nome) })
  feitos.push(nome)
  console.log('✓', nome)
}
async function ir(rota, espera = 3500) { await page.goto(BASE + rota, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(espera) }
const quer = (nome) => !SO || SO.includes(nome.replace(/\.png$/, ''))
async function tentar(nome, fn) {
  if (!quer(nome)) return
  try { await fn() } catch (e) { console.log('!', nome, '—', e.message.split('\n')[0]) }
}

try {
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('input[type=email]', { timeout: 60000 })
  await page.fill('input[type=email]', env.QA_EMAIL)
  await page.fill('input[type=password]', env.QA_PASSWORD)
  await page.click('button:has-text("Entrar")')
  await page.waitForURL((x) => !x.pathname.includes('/login'), { timeout: 30000 })
  await page.waitForTimeout(2500)

  // Navegação completa para o manual (docs/manual); com o 3º argumento "nenhum" os prints da vitrine são pulados.
  if (process.env.MANUAL) await (await import('../ajuda/tour-manual.mjs')).default({ page, ir, base: BASE, modoLoja: (m) => { modo = m }, ORG })

  // ---------- Pizzaria ----------
  modo = 'pizzaria'
  await tentar('pizzaria-caixa.png', async () => {
    await ir('/caixa')
    await page.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 20000 })
    const m = page.locator('#montador-pizza')
    await m.waitFor({ timeout: 20000 })
    await m.getByRole('radio', { name: /Grande/ }).click()
    await m.getByRole('radio', { name: '2 sabores' }).click()
    await m.getByRole('button', { name: /Calabresa/ }).click()
    await m.getByRole('button', { name: /Quatro queijos/ }).click()
    await m.getByRole('button', { name: /Adicionar ao pedido/ }).click()
    await page.waitForTimeout(600)
    await salvar('pizzaria-caixa.png')
  })
  await tentar('pizzaria-montador.png', async () => {
    await ir('/pdv')
    await page.getByRole('button', { name: /^Caixa$/ }).first().click({ timeout: 20000 })
    await page.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 8000 }).catch(() => {})
    const m = page.locator('#montador-pizza')
    await m.waitFor({ timeout: 20000 })
    await m.getByRole('radio', { name: /Grande/ }).click()
    await m.getByRole('radio', { name: '2 sabores' }).click()
    await m.getByRole('button', { name: /Calabresa/ }).click()
    await m.getByRole('button', { name: /Quatro queijos/ }).click()
    await m.getByRole('radio', { name: /Catupiry/ }).click()
    await page.waitForTimeout(600)
    await salvar('pizzaria-montador.png')
    await m.getByRole('button', { name: /Adicionar ao pedido/ }).click()
    await page.getByRole('radio', { name: /Delivery/ }).click()
    const cd = page.locator('#cliente-delivery')
    await cd.getByLabel('Telefone do cliente').fill('(98) 90000-0000')
    await page.route(/\/rest\/v1\/rpc\/pdv_cliente_por_telefone/, (r) => r.fulfill({ json: {
      nome: 'Fernanda Lima', telefone: '98900000000', endereco: 'Rua das Palmeiras, 120 - Renascença (portão azul)', ultimo_pedido_em: min(60 * 24 * 3), ultimo_total: 84, pedidos: 6,
      itens: [{ produto_id: PIZZA.id, nome_produto: 'Pizza', qtd: 1, opcoes: [{ grupo_id: 'tam', opcoes: [{ id: 'g' }] }, { grupo_id: 'sab', opcoes: [{ id: 'cal' }, { id: 'mus' }] }] }],
    } }))
    await cd.getByLabel('Telefone do cliente').press('Enter')
    await cd.getByText('Cliente encontrado').waitFor({ timeout: 10000 })
    await page.waitForTimeout(600)
    await salvar('pizzaria-delivery.png')
  })
  await tentar('pizzaria-cozinha.png', async () => { await ir('/cozinha'); await salvar('pizzaria-cozinha.png') })

  // ---------- Lanchonete / restaurante ----------
  modo = 'lanchonete'
  await tentar('food-caixa.png', async () => {
    await page.addInitScript((org) => { try { localStorage.setItem('lsys_cupom_cliente:' + org, 'comprovante') } catch { /* */ } }, ORG)
    await ir('/pdv')
    await page.getByRole('button', { name: /^Caixa$/ }).first().click({ timeout: 20000 })
    await page.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 8000 }).catch(() => {})
    await page.getByRole('button', { name: 'Adicionar Combo X-Burguer' }).first().click({ timeout: 20000 })
    const painel = page.locator('#pdv-opcoes-inline')
    await painel.waitFor({ timeout: 15000 })
    await painel.getByRole('button', { name: 'M', exact: true }).click()
    await painel.getByRole('button', { name: 'Coca lata' }).click()
    await painel.getByRole('button', { name: /\+ Bacon/ }).click()
    await painel.getByRole('button', { name: 'Sem cebola' }).click()
    await page.waitForTimeout(600)
    await salvar('food-caixa.png')
  })
  await tentar('food-pedidos.png', async () => { await ir('/pedidos'); await salvar('food-pedidos.png') })
  await tentar('food-cozinha.png', async () => { await ir('/cozinha'); await salvar('food-cozinha.png') })
  await tentar('food-mesas.png', async () => { await ir('/mesas'); await salvar('food-mesas.png') })
  await tentar('food-pix.png', async () => { await ir('/configuracoes/pagamentos'); await salvar('food-pix.png') })
  await tentar('food-dashboard.png', async () => { await ir('/', 4500); await salvar('food-dashboard.png') })

  // ---------- Varejo / estoque ----------
  modo = 'varejo'
  await tentar('varejo-caixa.png', async () => {
    await ir('/pdv')
    await page.getByRole('button', { name: /^Caixa$/ }).first().click({ timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(1200)
    for (const n of ['Arroz tipo 1 5 kg', 'Feijão carioca 1 kg', 'Café torrado 500 g', 'Leite integral 1 L']) await page.getByText(n, { exact: true }).first().click().catch(() => {})
    await page.waitForTimeout(1000)
    await salvar('varejo-caixa.png')
  })
  await tentar('estoque-produtos.png', async () => { await ir('/produtos', 4500); await salvar('estoque-produtos.png') })
  await tentar('estoque-relatorios.png', async () => { await ir('/relatorios', 4500); await salvar('estoque-relatorios.png') })
  await tentar('estoque-entrada.png', async () => {
    const FORN = { id: 'bbbbbbbb-2222-4222-8222-222222222222', organizacao_id: ORG, nome: 'Atacadão Central', telefone: '(98) 3000-0000', ativo: true }
    const em = (dias) => new Date(agora + dias * 86400000).toISOString().slice(0, 10)
    const umOuLista = (route, lista) => (String(route.request().headers().accept || '').includes('vnd.pgrst.object') ? route.fulfill({ json: lista[0] ?? null }) : route.fulfill({ json: lista }))
    await page.route(/\/rest\/v1\/estoque_fornecedores/, (route) => umOuLista(route, [FORN]))
    await page.route(/\/rest\/v1\/lotes\?/, (route) => route.fulfill({ json: [{ id: 'l1', produto_id: 'x', numero_lote: 'L2412', quantidade: 6, validade: em(9), produtos: { nome: 'Leite integral 1 L', sigla: 'UN' } }] }))
    await page.route(/\/rest\/v1\/estoque_inventarios\?/, (route) => umOuLista(route, [{ id: 'cccccccc-3333-4333-8333-333333333333', organizacao_id: ORG, descricao: 'Inventário de fim de mês', status: 'aberto', created_at: new Date(agora).toISOString() }]))
    await page.route(/\/rest\/v1\/estoque_inventario_itens\?/, (route) => route.fulfill({ json: [
      ['Arroz tipo 1 5 kg', '7890000', 42, 41, 11.72], ['Feijão carioca 1 kg', '7890001', 60, 60, 3.57],
      ['Óleo de soja 900 ml', '7890002', 5, 8, 3.36], ['Café torrado 500 g', '7890003', 30, null, 7.94],
      ['Detergente 500 ml', '7890006', 3, null, 1.17],
    ].map(([nome, codigo, saldo, contado, custo], i) => ({ id: 'i' + i, produto_id: 'dddddddd-4444-4444-8444-44444444444' + i, saldo_sistema: saldo, contado, custo, produtos: { nome, codigo, sigla: 'UN', categoria: 'Mercearia' } })) }))
    await ir('/produtos', 4000)
    await page.getByRole('button', { name: 'Entrada', exact: true }).first().click()
    await page.locator('#modal-movimentar').waitFor({ timeout: 10000 })
    await page.locator('#mov-quantidade').fill('24')
    await page.locator('#mov-fornecedor').selectOption(FORN.id)
    await page.locator('#mov-validade').fill(em(180))
    await page.waitForTimeout(500)
    await salvar('estoque-entrada.png')
    await page.keyboard.press('Escape')
    await page.locator('#aba-estoque-inventario').click()
    await page.locator('#inventario-aberto').waitFor({ timeout: 15000 })
    await page.waitForTimeout(600)
    await salvar('estoque-inventario.png')
  })

  // ---------- Financeiro ----------
  await tentar('financeiro-painel.png', async () => { await ir('/financeiro', 6000); await salvar('financeiro-painel.png') })
  await tentar('financeiro-saude.png', async () => { await ir('/saude?ambiente=empresarial&aba=dashboard', 6000); await salvar('financeiro-saude.png') })
  await tentar('financeiro-notas.png', async () => { await ir('/notas-fiscais', 5000); await salvar('financeiro-notas.png') })

  // ---------- Serviços ----------
  await tentar('servicos-os.png', async () => { await ir('/ordens-servico', 5000); await salvar('servicos-os.png') })
  await tentar('servicos-crm.png', async () => { await ir('/crm/oportunidades', 5000); await salvar('servicos-crm.png') })
  await tentar('servicos-contratos.png', async () => { await ir('/contratos', 5000); await salvar('servicos-contratos.png') })

  console.log('prints:', feitos.length, '| escritas bloqueadas:', bloqueadas)
} finally {
  await browser.close()
}
