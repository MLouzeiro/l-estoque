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
