// reproduzir.mjs — Etapa 1: reproduz os bugs A/B/C no navegador como QA
// Uso: node scripts/qa/reproduzir.mjs
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const ROOT = path.resolve(import.meta.dirname, '../..')
const envTest = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, '.env.test'), 'utf8')
    .split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)] })
)
const BASE = process.env.BASE_URL || 'http://localhost:5173'

// ---- dev server ----
let dev
if (!process.env.BASE_URL) {
  dev = spawn('npm', ['run', 'dev'], { cwd: ROOT, shell: true, stdio: 'pipe' })
  process.stdout.write('aguardando dev server')
  const t0 = Date.now()
  while (Date.now() - t0 < 60000) {
    try { const r = await fetch(BASE); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 1500))
    process.stdout.write('.')
  }
  console.log(' ok')
}

const findings = []
const nota = (bug, info) => { findings.push({ bug, ...info }); console.log(`\n### ${bug}\n` + JSON.stringify(info, null, 2)) }

const browser = await chromium.launch()
const page = await browser.newPage()
const consoleErros = []
page.on('console', (m) => { if (m.type() === 'error') consoleErros.push(m.text().slice(0, 500)) })
const rede = []
page.on('response', async (r) => {
  if (r.url().includes('/rest/v1/')) {
    let body = ''
    try { body = (await r.text()).slice(0, 600) } catch {}
    rede.push({ url: r.url().split('/rest/v1/')[1]?.split('?')[0], method: r.request().method(), status: r.status(), body })
  }
})

try {
  // login
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await page.fill('input[type=email]', envTest.QA_EMAIL)
  await page.fill('input[type=password]', envTest.QA_PASSWORD)
  await page.click('button:has-text("Entrar no sistema")')
  await page.waitForURL(BASE + '/', { timeout: 30000 }).catch(() => nota('LOGIN', { falhou: true, url: page.url(), erro: consoleErros.slice(-3) }))
  console.log('login ok:', page.url())

  await page.waitForTimeout(3000)

  // ---- BUG A: criar lançamento (saída 1000) ----
  await page.goto(BASE + '/financeiro', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)
  rede.length = 0
  await page.click('button:has-text("+ Novo Lançamento")').catch(() => nota('A-UI', { falhou: 'botão Novo Lançamento não encontrado' }))
  await page.fill('input[placeholder*="Salário"]', 'QA Despesa Reprodução')
  await page.fill('input[type=number][step="0.01"]', '1000')
  await page.click('button:has-text("Salvar")')
  await page.waitForTimeout(4000)
  const post = rede.find((r) => r.method === 'POST' && r.url === 'despesas')
  nota('A-criar-lancamento', {
    status: post?.status ?? 'sem POST',
    corpo: post?.body ?? null,
    toast: await page.locator('.toast, [class*=toast]').last().textContent().catch(() => null),
    modalAindaAberto: await page.locator('text=Novo Lançamento').count() > 0,
  })

  // ---- BUG B/C: registrar pagamento parcial (se o lançamento existir) ----
  rede.length = 0
  const linha = page.locator('tr', { hasText: 'QA Despesa Reprodução' })
  if (await linha.count()) {
    await linha.locator('button[title="Registrar pagamento"]').click()
    await page.waitForTimeout(500)
    const campo = page.locator('input[type=number][step="0.01"]').last()
    await campo.fill('500')
    await page.click('button:has-text("Confirmar Pagamento")')
    await page.waitForTimeout(4000)
    const patch = rede.find((r) => r.method === 'PATCH' && r.url === 'despesas')
    nota('C-pagamento-parcial', {
      status: patch?.status ?? 'sem PATCH',
      corpo: patch?.body ?? null,
      linhaAgora: (await linha.textContent())?.slice(0, 200),
    })

    // ---- BUG B: desmarcar como pago ----
    rede.length = 0
    await linha.locator('button[title*="Marcar como pago"]').click()
    await page.waitForTimeout(4000)
    const patch2 = rede.find((r) => r.method === 'PATCH' && r.url === 'despesas')
    nota('B-marcar-desmarcar', {
      status: patch2?.status ?? 'sem PATCH',
      corpo: patch2?.body ?? null,
    })
  } else {
    nota('B/C', { bloqueado: 'lançamento não foi criado — Bug A impede o resto' })
  }

  // ---- BUG D: KPI atrasadas — verificar se é clicável ----
  const kpiAtrasadas = page.locator('.kpi', { hasText: 'Contas atrasadas' })
  nota('D-kpi-atrasadas', {
    existe: await kpiAtrasadas.count() > 0,
    clicavel: await kpiAtrasadas.locator('button, a, [role=button]').count() > 0,
    valor: (await kpiAtrasadas.textContent())?.slice(0, 120),
  })
} catch (e) {
  nota('EXCECAO', { erro: String(e).slice(0, 800), consoleErros: consoleErros.slice(-5) })
}

console.log('\n=== CONSOLE ERRORS ==='); consoleErros.forEach((c) => console.log('-', c))
console.log('\n=== REDE (rest/v1) ==='); rede.forEach((r) => console.log(`${r.method} ${r.url} → ${r.status}\n  ${r.body}`))
fs.writeFileSync(path.join(ROOT, 'scripts/qa/resultado-reproducao.json'), JSON.stringify({ findings, consoleErros, rede }, null, 2))

await browser.close()
if (dev) { dev.kill(); process.exit(0) }
