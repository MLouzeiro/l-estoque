// Script de captura automática dos prints para a Central de Autoajuda
// Uso: npm run ajuda:prints (ou BASE_URL=https://... node scripts/ajuda/capturar-prints.mjs)
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'
import { chaveTour } from '../../src/data/tourPrimeiroAcesso.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT_DIR = path.join(ROOT, 'public', 'ajuda', 'prints')
fs.mkdirSync(OUT_DIR, { recursive: true })

function lerEnv(arquivo) {
  const full = path.join(ROOT, arquivo)
  if (!fs.existsSync(full)) return {}
  return Object.fromEntries(
    fs.readFileSync(full, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l && !l.trim().startsWith('#') && l.includes('='))
      .map((l) => {
        const i = l.indexOf('=')
        return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
      }),
  )
}

const envTest = { ...lerEnv('.env.test'), ...process.env }
const PORT = 5179
const BASE = envTest.BASE_URL || `http://127.0.0.1:${PORT}`

let dev
if (!envTest.BASE_URL) {
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  dev = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'pipe',
  })
  dev.stderr?.on('data', (d) => process.stderr.write(d))
  process.stdout.write('Aguardando Vite subir')
  const t0 = Date.now()
  let ok = false
  while (Date.now() - t0 < 60000) {
    try {
      const r = await fetch(BASE)
      if (r.ok) { ok = true; break }
    } catch {}
    await new Promise((r) => setTimeout(r, 1200))
    process.stdout.write('.')
  }
  console.log(ok ? ' ok' : ' timeout')
  if (!ok) {
    dev.kill()
    process.exit(1)
  }
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })

// O tour de boas-vindas não deve aparecer por cima dos prints.
await page.addInitScript((chave) => {
  try { if (chave) window.localStorage.setItem(chave, '1') } catch { /* sem storage */ }
}, envTest.QA_USER_ID ? chaveTour(envTest.QA_USER_ID) : '')

await page.addInitScript(() => {
  const esconderLia = () => document.body?.classList.add('captura-sem-lia')
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', esconderLia, { once: true })
  } else {
    esconderLia()
  }
})

async function esperarTela() {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1600)
}

async function salvar(nome) {
  const dest = path.join(OUT_DIR, nome)
  await page.screenshot({ path: dest })
  console.log('✓ print salvo:', nome)
}

async function irESalvar(rota, nome) {
  await page.goto(BASE + rota, { waitUntil: 'domcontentloaded' })
  await esperarTela()
  await salvar(nome)
}

try {
  if (!envTest.QA_EMAIL || !envTest.QA_PASSWORD) {
    throw new Error('Defina QA_EMAIL e QA_PASSWORD no .env.test para capturar os prints autenticados.')
  }

  await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await page.fill('input[type=email]', envTest.QA_EMAIL)
  await page.fill('input[type=password]', envTest.QA_PASSWORD)
  await page.click('button:has-text("Entrar")')
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 30000 })
  await esperarTela()

  await salvar('dashboard.png')
  await page.goto(BASE + '/pdv', { waitUntil: 'domcontentloaded' })
  await esperarTela()
  await page.getByRole('button', { name: /^Caixa$/ }).first().click().catch(() => {})
  await page.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 8000 }).catch(() => {})
  await esperarTela()
  await salvar('pdv.png')
  await irESalvar('/produtos', 'produtos.png')
  await irESalvar('/ordens-servico', 'ordens-servico.png')
  await irESalvar('/financeiro', 'financeiro.png')

  await irESalvar('/saude?ambiente=empresarial&aba=dashboard', 'saude-empresa.png')
  await irESalvar('/saude?ambiente=pessoal&aba=fluxo', 'saude-fluxo.png')
  await irESalvar('/saude?ambiente=pessoal&aba=uberir', 'saude-uber-ir.png')
  await irESalvar('/saude?ambiente=pessoal&aba=contador', 'saude-contador.png')

  const btnCorrida = page.locator('button:has-text("+ Corrida")')
  if (await btnCorrida.count()) {
    await btnCorrida.first().click()
    await page.waitForTimeout(500)
    await salvar('modal-corrida-uber.png')
    await page.keyboard.press('Escape').catch(() => {})
  } else {
    console.warn('! Uber & IR indisponível ou sem botão "+ Corrida"; modal-corrida-uber.png não foi gerado')
  }

  await irESalvar('/crm/clientes', 'crm-clientes.png')
  await irESalvar('/crm/oportunidades', 'crm-oportunidades.png')

  await irESalvar('/contratos', 'contratos.png')
  const primeiraLinhaContrato = page.locator('table.tbl tbody tr').first()
  if (await primeiraLinhaContrato.count()) {
    await primeiraLinhaContrato.click()
    await page.waitForURL((u) => /^\/contratos\/[^/]+$/.test(u.pathname), { timeout: 15000 })
    await esperarTela()
    const btnDadosEmpresa = page.locator('button:has-text("Ver Dados Completos da Empresa")')
    if (await btnDadosEmpresa.count()) {
      await btnDadosEmpresa.first().click()
      await page.waitForTimeout(500)
    }
    await salvar('contrato-detalhes.png')
  } else {
    console.warn('! nenhum contrato encontrado; contrato-detalhes.png não foi gerado')
  }

  await irESalvar('/notas-fiscais', 'notas-fiscais.png')
  const btnEmitirNota = page.locator('button:has-text("+ Emitir NFS-e")')
  if (await btnEmitirNota.count()) {
    await btnEmitirNota.first().click()
    await page.waitForTimeout(1000)
    await salvar('modal-nfse.png')
  }
  await page.keyboard.press('Escape').catch(() => {})
  await page.goto(BASE + '/notas-fiscais#nfce', { waitUntil: 'domcontentloaded' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('#nfce-painel').waitFor({ timeout: 30000 }).catch(() => {})
  await esperarTela()
  await salvar('nfce.png')

  await irESalvar('/equipe', 'equipe.png')
  await irESalvar('/configuracoes/pagamentos', 'pagamentos-pix.png')
  await irESalvar('/pedidos', 'pedidos.png')
  await irESalvar('/mesas', 'mesas.png')
  await irESalvar('/cozinha', 'cozinha.png')
  await irESalvar('/relatorios', 'relatorios.png')

  // Pizzaria (042): a empresa QA aparece como pizzaria e com uma pizza fictícia,
  // só nesta aba e por interceptação (nada é gravado no banco).
  {
    const ctxPz = await browser.newContext({ storageState: await page.context().storageState() })
    await ctxPz.addInitScript((chave) => {
      try { if (chave) window.localStorage.setItem(chave, '1') } catch { /* sem storage */ }
      document.addEventListener('DOMContentLoaded', () => document.body?.classList.add('captura-sem-lia'), { once: true })
    }, envTest.QA_USER_ID ? chaveTour(envTest.QA_USER_ID) : '')
    const pz = await ctxPz.newPage()
    await pz.setViewportSize({ width: 1440, height: 900 })
    const PIZZA = {
      id: 'aaaaaaaa-1111-4111-8111-111111111111', organizacao_id: envTest.QA_ORG_ID, nome: 'Pizza', preco: 0, estoque: 80, ativo: true, categoria: 'Pizzas',
      cardapio_config: { grupos: [
        { id: 'tam', nome: 'Tamanho', tipo: 'unico', min: 1, max: 1, regra_preco: 'maior', ativo: true, opcoes: [['b', 'Broto', 30], ['m', 'Média', 42], ['g', 'Grande', 52], ['f', 'Família', 64]].map(([id, nome, preco]) => ({ id, nome, preco, ativo: true })) },
        { id: 'sab', nome: 'Sabores', tipo: 'multiplo', min: 1, max: 4, regra_preco: 'maior', ativo: true, opcoes: [['cal', 'Calabresa', 0], ['mus', 'Mussarela', 0], ['fra', 'Frango c/ catupiry', 4], ['por', 'Portuguesa', 4], ['qua', 'Quatro queijos', 8], ['pep', 'Pepperoni', 8], ['mar', 'Marguerita', 2], ['cho', 'Chocolate', 6]].map(([id, nome, preco]) => ({ id, nome, preco, ativo: true })) },
        { id: 'bor', nome: 'Borda', tipo: 'unico', min: 0, max: 1, regra_preco: 'somar', ativo: true, opcoes: [['cat', 'Catupiry', 10], ['ched', 'Cheddar', 10]].map(([id, nome, preco]) => ({ id, nome, preco, ativo: true })) },
      ] },
    }
    await pz.route(/\/rest\/v1\/(organizacoes|produtos)\?/, async (route) => {
      const req = route.request()
      if (req.method() !== 'GET') return route.continue()
      const resp = await route.fetch()
      let body
      try { body = await resp.json() } catch { return route.fulfill({ response: resp }) }
      const fc = (o) => (o && typeof o === 'object' && 'food_config' in o ? { ...o, food_config: { modalidades: ['pdv', 'consumo_local', 'retirada', 'mesa', 'delivery'], tipo_loja: 'pizzaria', taxa_entrega: 5, senha_chamada: true } } : o)
      if (req.url().includes('/organizacoes')) body = Array.isArray(body) ? body.map(fc) : fc(body)
      else if (Array.isArray(body)) body = [PIZZA, ...body]
      return route.fulfill({ response: resp, json: body })
    })
    await pz.route(/\/rest\/v1\/rpc\/pdv_cliente_por_telefone/, (route) => route.fulfill({ json: {
      nome: 'Cliente Exemplo', telefone: '98900000000', endereco: 'Rua Exemplo, 100 - Centro (perto da praça)', ultimo_pedido_em: new Date().toISOString(), ultimo_total: 65, pedidos: 3,
      itens: [{ produto_id: PIZZA.id, nome_produto: 'Pizza', qtd: 1, opcoes: [{ grupo_id: 'tam', opcoes: [{ id: 'g' }] }, { grupo_id: 'sab', opcoes: [{ id: 'cal' }, { id: 'mus' }] }] }],
    } }))
    try {
      await pz.goto(BASE + '/pdv', { waitUntil: 'domcontentloaded' })
      await pz.getByRole('button', { name: /^Caixa$/ }).first().click({ timeout: 30000 })
      await pz.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 8000 }).catch(() => {})
      const m = pz.locator('#montador-pizza')
      await m.waitFor({ timeout: 30000 })
      await m.getByRole('radio', { name: /Grande/ }).click()
      await m.getByRole('radio', { name: '2 sabores' }).click()
      await m.getByRole('button', { name: /Calabresa/ }).click()
      await m.getByRole('button', { name: /Quatro queijos/ }).click()
      await m.getByRole('radio', { name: /Catupiry/ }).click()
      await pz.waitForTimeout(600)
      await pz.screenshot({ path: path.join(OUT_DIR, 'pizzaria-montador.png') })
      console.log('✓ print salvo: pizzaria-montador.png')
      await m.getByRole('button', { name: /Adicionar ao pedido/ }).click()
      await pz.getByRole('radio', { name: /Delivery/ }).click()
      const cd = pz.locator('#cliente-delivery')
      await cd.getByLabel('Telefone do cliente').fill('(98) 90000-0000')
      await cd.getByLabel('Telefone do cliente').press('Enter')
      await cd.getByText('Cliente encontrado').waitFor({ timeout: 10000 })
      await pz.waitForTimeout(600)
      await pz.screenshot({ path: path.join(OUT_DIR, 'pizzaria-delivery.png') })
      console.log('✓ print salvo: pizzaria-delivery.png')
    } catch (e) {
      console.log('! prints da pizzaria não capturados:', e.message.split('\n')[0])
    }
    await ctxPz.close()
  }

  // Caixa da lanchonete: combo fictício com opções na própria tela e cupom do cliente (nada é gravado).
  {
    const ctxLa = await browser.newContext({ storageState: await page.context().storageState() })
    await ctxLa.addInitScript(([chave, org]) => {
      try {
        if (chave) window.localStorage.setItem(chave, '1')
        window.localStorage.setItem('lsys_cupom_cliente:' + org, 'comprovante')
      } catch { /* sem storage */ }
      document.addEventListener('DOMContentLoaded', () => document.body?.classList.add('captura-sem-lia'), { once: true })
    }, [envTest.QA_USER_ID ? chaveTour(envTest.QA_USER_ID) : '', envTest.QA_ORG_ID])
    const la = await ctxLa.newPage()
    await la.setViewportSize({ width: 1440, height: 900 })
    const op = (lista) => lista.map(([id, nome, preco]) => ({ id, nome, preco, ativo: true }))
    const COMBO = {
      id: 'cccccccc-3333-4333-8333-333333333333', organizacao_id: envTest.QA_ORG_ID, nome: 'Combo X-Burguer', preco: 32.9, estoque: 50, ativo: true, categoria: 'Combos',
      cardapio_config: { grupos: [
        { id: 'bat', nome: 'Batata', tipo: 'unico', min: 1, max: 1, regra_preco: 'somar', ativo: true, opcoes: op([['p', 'P', 0], ['m', 'M', 0], ['g', 'G', 4]]) },
        { id: 'beb', nome: 'Bebida', tipo: 'unico', min: 1, max: 1, regra_preco: 'somar', ativo: true, opcoes: op([['coca', 'Coca lata', 0], ['gua', 'Guaraná', 0], ['suco', 'Suco', 3]]) },
        { id: 'adi', nome: 'Adicionais e retirar', tipo: 'multiplo', min: 0, max: 4, regra_preco: 'somar', ativo: true, opcoes: op([['bacon', '+ Bacon', 4], ['ovo', '+ Ovo', 2], ['scebola', 'Sem cebola', 0], ['spicles', 'Sem picles', 0]]) },
      ] },
    }
    await la.route(/\/rest\/v1\/(organizacoes|produtos)\?/, async (route) => {
      const req = route.request()
      if (req.method() !== 'GET') return route.continue()
      const resp = await route.fetch()
      let body
      try { body = await resp.json() } catch { return route.fulfill({ response: resp }) }
      const fc = (o) => (o && typeof o === 'object' && 'food_config' in o ? { ...o, food_config: { modalidades: ['pdv', 'consumo_local', 'retirada', 'delivery'], tipo_loja: 'lanchonete', senha_chamada: true } } : o)
      if (req.url().includes('/organizacoes')) body = Array.isArray(body) ? body.map(fc) : fc(body)
      else if (Array.isArray(body)) body = [COMBO, ...body]
      return route.fulfill({ response: resp, json: body })
    })
    try {
      await la.goto(BASE + '/pdv', { waitUntil: 'domcontentloaded' })
      await la.getByRole('button', { name: /^Caixa$/ }).first().click({ timeout: 30000 })
      await la.getByRole('button', { name: /Abrir cardápio para adicionar itens/ }).first().click({ timeout: 8000 }).catch(() => {})
      await la.getByRole('button', { name: 'Adicionar Combo X-Burguer' }).first().click({ timeout: 30000 })
      const painel = la.locator('#pdv-opcoes-inline')
      await painel.waitFor({ timeout: 15000 })
      await painel.getByRole('button', { name: 'M', exact: true }).click()
      await painel.getByRole('button', { name: 'Coca lata' }).click()
      await painel.getByRole('button', { name: /\+ Bacon/ }).click()
      await painel.getByRole('button', { name: 'Sem cebola' }).click()
      await la.locator('#pdv-cupom-cliente').scrollIntoViewIfNeeded().catch(() => {})
      await la.waitForTimeout(600)
      await la.screenshot({ path: path.join(OUT_DIR, 'lanchonete-caixa.png') })
      console.log('✓ print salvo: lanchonete-caixa.png')
    } catch (e) {
      console.log('! print do caixa da lanchonete não capturado:', e.message.split('\n')[0])
    }
    await ctxLa.close()
  }

  // Estoque (043): fornecedor, lote, resumo e inventário fictícios por interceptação (nada é gravado).
  {
    const ctxEs = await browser.newContext({ storageState: await page.context().storageState() })
    await ctxEs.addInitScript((chave) => {
      try { if (chave) window.localStorage.setItem(chave, '1') } catch { /* sem storage */ }
      document.addEventListener('DOMContentLoaded', () => document.body?.classList.add('captura-sem-lia'), { once: true })
    }, envTest.QA_USER_ID ? chaveTour(envTest.QA_USER_ID) : '')
    const es = await ctxEs.newPage()
    await es.setViewportSize({ width: 1440, height: 900 })
    const FORN = { id: 'bbbbbbbb-2222-4222-8222-222222222222', organizacao_id: envTest.QA_ORG_ID, nome: 'Atacadão Exemplo', telefone: '(98) 3000-0000', ativo: true }
    const em = (dias) => new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10)
    const umOuLista = (route, lista) => (String(route.request().headers().accept || '').includes('vnd.pgrst.object') ? route.fulfill({ json: lista[0] ?? null }) : route.fulfill({ json: lista }))
    await es.route(/\/rest\/v1\/estoque_fornecedores/, (route) => umOuLista(route, [FORN]))
    await es.route(/\/rest\/v1\/rpc\/estoque_resumo_movimentos/, (route) => route.fulfill({ json: [] }))
    await es.route(/\/rest\/v1\/lotes\?/, (route) => route.fulfill({ json: [{ id: 'l1', produto_id: 'x', numero_lote: 'L2412', quantidade: 6, validade: em(9), produtos: { nome: 'Leite condensado 395 g', sigla: 'UN' } }] }))
    await es.route(/\/rest\/v1\/estoque_inventarios\?/, (route) => umOuLista(route, [{ id: 'cccccccc-3333-4333-8333-333333333333', organizacao_id: envTest.QA_ORG_ID, descricao: 'Inventário de fim de mês', status: 'aberto', created_at: new Date().toISOString() }]))
    await es.route(/\/rest\/v1\/estoque_inventario_itens\?/, (route) => route.fulfill({ json: [
      ['Leite condensado 395 g', '7891000100103', 28, 27, 6.32], ['Creme de leite 200 g', '7891000055502', 30, 30, 3.19],
      ['Pote 250 ml com tampa', 'POTE-250', 0, 40, 0.85], ['Chocolate em pó 1 kg', '7896000200011', 2.5, null, 38.9],
      ['Leite em pó 400 g', '7891000300507', 12, null, 14.5],
    ].map(([nome, codigo, saldo, contado, custo], i) => ({ id: 'i' + i, produto_id: 'dddddddd-4444-4444-8444-44444444444' + i, saldo_sistema: saldo, contado, custo, produtos: { nome, codigo, sigla: 'UN', categoria: 'Mercearia' } })) }))
    try {
      await es.goto(BASE + '/produtos', { waitUntil: 'domcontentloaded' })
      await es.locator('#estoque-resumo').waitFor({ timeout: 30000 })
      await es.getByRole('button', { name: 'Entrada', exact: true }).first().waitFor({ timeout: 30000 })
      await es.waitForTimeout(800)
      await es.screenshot({ path: path.join(OUT_DIR, 'produtos.png') })
      console.log('✓ print salvo: produtos.png (estoque)')
      await es.getByRole('button', { name: 'Entrada', exact: true }).first().click()
      const mv = es.locator('#modal-movimentar')
      await mv.waitFor({ timeout: 10000 })
      await es.locator('#mov-quantidade').fill('24')
      await es.locator('#mov-fornecedor').selectOption(FORN.id)
      await es.locator('#mov-validade').fill(em(180))
      await es.waitForTimeout(500)
      await es.screenshot({ path: path.join(OUT_DIR, 'estoque-movimentar.png') })
      console.log('✓ print salvo: estoque-movimentar.png')
      await es.keyboard.press('Escape')
      await es.locator('#aba-estoque-inventario').click()
      await es.locator('#inventario-aberto').waitFor({ timeout: 15000 })
      await es.waitForTimeout(600)
      await es.screenshot({ path: path.join(OUT_DIR, 'estoque-inventario.png') })
      console.log('✓ print salvo: estoque-inventario.png')
    } catch (e) {
      console.log('! prints do estoque não capturados:', e.message.split('\n')[0])
    }
    await ctxEs.close()
  }
  await irESalvar('/perfil', 'perfil.png')

  await page.evaluate(() => document.body.classList.remove('captura-sem-lia'))
  const mascoteLia = page.locator('[data-lia-mascote]')
  if (await mascoteLia.count()) {
    await mascoteLia.first().click()
    await page.waitForTimeout(1500)
    await salvar('assistente-lia.png')
    await page.keyboard.press('Escape').catch(() => {})
  } else {
    console.warn('! mascote da Lia não encontrado; assistente-lia.png não foi gerado')
  }
} finally {
  await browser.close()
  if (dev) dev.kill()
}
