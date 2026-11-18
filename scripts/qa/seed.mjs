// seed.mjs — cria (idempotente) a empresa de teste + usuário QA no Supabase
// Uso: node scripts/qa/seed.mjs
// Requer: .env.test (QA_EMAIL, QA_PASSWORD, SUPABASE_PROJECT_REF) e
//         SUPABASE_ACCESS_TOKEN no ambiente (nunca no .env.test commitado).
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const envTest = Object.fromEntries(
  fs.readFileSync(path.join(ROOT, '.env.test'), 'utf8')
    .split(/\r?\n/).filter(Boolean).map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    })
)
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN
if (!TOKEN) { console.error('ERRO: exporte SUPABASE_ACCESS_TOKEN'); process.exit(1) }
const REF = envTest.SUPABASE_PROJECT_REF
const EMAIL = envTest.QA_EMAIL
const PASS = envTest.QA_PASSWORD

const q = async (sql) => {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(`SQL (${r.status}): ${JSON.stringify(j)}`)
  return j
}
const lit = (s) => s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`

// 1) Organização
let [org] = await q(`SELECT id FROM organizacoes WHERE nome = ${lit('Empresa Teste QA')}`)
if (!org) {
  ;[org] = await q(`INSERT INTO organizacoes (nome, ativo, status_assinatura, plano_id, catalogo_ativo)
    VALUES (${lit('Empresa Teste QA')}, true, 'ativa', (SELECT id FROM planos WHERE nome = 'Profissional'), false)
    RETURNING id`)
  console.log('organizacao criada:', org.id)
}
const ORG = org.id

// 2) Convite (o trigger handle_new_user cria o perfil vinculado)
await q(`INSERT INTO convites (email, organizacao_id, nome, cargo)
  VALUES (${lit(EMAIL)}, ${lit(ORG)}, 'QA Tester', 'admin')
  ON CONFLICT DO NOTHING`)

// 3) Usuário de autenticação
let [user] = await q(`SELECT id FROM auth.users WHERE email = ${lit(EMAIL)}`)
if (!user) {
  ;[user] = await q(`INSERT INTO auth.users
    (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
     raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new, phone, phone_change_token)
    VALUES ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
            ${lit(EMAIL)}, crypt(${lit(PASS)}, gen_salt('bf', 10)), now(), now(), now(),
            '{"provider":"email","providers":["email"]}', '{"nome":"QA Tester"}', '', '', '', '', '', '')
    RETURNING id`)
  console.log('auth user criado:', user.id)
} else {
  await q(`UPDATE auth.users SET encrypted_password = crypt(${lit(PASS)}, gen_salt('bf', 10)),
    email_confirmed_at = coalesce(email_confirmed_at, now()) WHERE id = ${lit(user.id)}`)
}
const UID = user.id

// identidade email (obrigatória p/ login)
await q(`INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  VALUES (gen_random_uuid(), ${lit(UID)},
          jsonb_build_object('sub', ${lit(UID)}, 'email', ${lit(EMAIL)}, 'email_verified', true),
          'email', 'email', now(), now(), now())
  ON CONFLICT DO NOTHING`)

// 4) Perfil: admin da org QA com permissões
await q(`INSERT INTO perfis (id, organizacao_id, nome, cargo, email, is_admin, permissoes)
  VALUES (${lit(UID)}, ${lit(ORG)}, 'QA Tester', 'admin', ${lit(EMAIL)}, true,
          '["financeiro","estoque","pdv","contratos","dashboard","administracao"]'::jsonb)
  ON CONFLICT (id) DO UPDATE SET organizacao_id = ${lit(ORG)}, cargo = 'admin', is_admin = true,
    permissoes = '["financeiro","estoque","pdv","contratos","dashboard","administracao"]'::jsonb`)

// 5) Contas financeiras
const contas = [
  ['Caixa', 'caixa'], ['Banco/Pix', 'banco'],
]
for (const [nome, tipo] of contas) {
  await q(`INSERT INTO contas_financeiras (organizacao_id, nome, tipo, saldo_inicial, ativa)
    VALUES (${lit(ORG)}, ${lit(nome)}, ${lit(tipo)}, 0, true)
    ON CONFLICT DO NOTHING`)
}
const contaIds = await q(`SELECT nome, id FROM contas_financeiras WHERE organizacao_id = ${lit(ORG)}`)
const caixa = contaIds.find((c) => c.nome === 'Caixa').id
const banco = contaIds.find((c) => c.nome === 'Banco/Pix').id

// 6) Categorias (por slug, formato do app)
const categorias = [
  ['geral', 'Geral', 'despesa_variavel'], ['aluguel', 'Aluguel', 'despesa_fixa'],
  ['salarios', 'Salários', 'despesa_fixa'], ['insumos', 'Insumos', 'despesa_variavel'],
  ['taxas-cartao', 'Taxas de cartão', 'despesa_financeira'],
]
for (const [slug, nome, grupo] of categorias) {
  await q(`INSERT INTO financeiro_categorias (organizacao_id, slug, nome, grupo_dre)
    VALUES (${lit(ORG)}, ${lit(slug)}, ${lit(nome)}, ${lit(grupo)})
    ON CONFLICT (organizacao_id, slug) DO UPDATE SET nome = ${lit(nome)}, grupo_dre = ${lit(grupo)}`)
}
const catIds = await q(`SELECT slug, id FROM financeiro_categorias WHERE organizacao_id = ${lit(ORG)}`)

// 7) Produtos (5, com estoque e mínimo)
const produtos = [
  ['QA-Produto A', 'QA-A', '199.90', '80.00', 20, 5],
  ['QA-Produto B', 'QA-B', '249.90', '120.00', 15, 5],
  ['QA-Produto C', 'QA-C', '89.90', '35.00', 3, 5],
  ['QA-Produto D', 'QA-D', '499.90', '250.00', 10, 3],
  ['QA-Produto E', 'QA-E', '59.90', '20.00', 50, 10],
]
const prodIds = {}
for (const [nome, codigo, preco, custo, estoque, min] of produtos) {
  const [p] = await q(`INSERT INTO produtos (organizacao_id, nome, codigo, preco, custo, estoque, estoque_minimo, disponivel_venda)
    SELECT ${lit(ORG)}, ${lit(nome)}, ${lit(codigo)}, ${preco}, ${custo}, ${estoque}, ${min}, true
    WHERE NOT EXISTS (SELECT 1 FROM produtos WHERE organizacao_id = ${lit(ORG)} AND nome = ${lit(nome)})
    RETURNING id`)
  if (p) prodIds[codigo] = p.id
  else { const [x] = await q(`SELECT id FROM produtos WHERE organizacao_id = ${lit(ORG)} AND nome = ${lit(nome)}`); prodIds[codigo] = x.id }
}

// 8) Contratos ×2 com parcelas (contrato B tem parcela ATRASADA)
const hoje = new Date().toISOString().slice(0, 10)
const antigo = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10)
const futuro = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10)
const contratos = [
  { cliente: 'Cliente QA Um', titulo: 'Contrato QA A', valor: '3000.00', status: 'ATIVO', data_inicio: antigo, parcelas: [['Parcela A1', '1000.00', antigo, '1000.00', 'PAGO'], ['Parcela A2', '1000.00', hoje, null, 'PENDENTE'], ['Parcela A3', '1000.00', futuro, null, 'PENDENTE']] },
  { cliente: 'Cliente QA Dois', titulo: 'Contrato QA B', valor: '2000.00', status: 'ATIVO', data_inicio: antigo, parcelas: [['Parcela B1', '500.00', antigo, '200.00', 'PARCIAL'], ['Parcela B2', '500.00', antigo, null, 'PENDENTE'], ['Parcela B3', '1000.00', futuro, null, 'PENDENTE']] },
]
const contratoIds = {}
for (const c of contratos) {
  let [ct] = await q(`SELECT id FROM contratos WHERE organizacao_id = ${lit(ORG)} AND titulo = ${lit(c.titulo)}`)
  if (!ct) {
    ;[ct] = await q(`INSERT INTO contratos (organizacao_id, cliente, titulo, valor, status, data_inicio)
      VALUES (${lit(ORG)}, ${lit(c.cliente)}, ${lit(c.titulo)}, ${c.valor}, ${lit(c.status)}, ${lit(c.data_inicio)}) RETURNING id`)
  }
  contratoIds[c.titulo] = ct.id
  for (const [desc, valor, execucao, pago, situacao] of c.parcelas) {
    await q(`INSERT INTO contrato_itens (organizacao_id, contrato_id, descricao, valor, data_execucao, valor_pago, situacao, percentual_pago)
      SELECT ${lit(ORG)}, ${lit(ct.id)}, ${lit(desc)}, ${valor}, ${lit(execucao)}, ${pago ? pago : 'NULL'}, ${lit(situacao)},
             CASE WHEN ${pago ? pago : 'NULL'}::numeric IS NULL THEN 0 ELSE round(100 * ${pago}::numeric / ${valor}::numeric) END
      WHERE NOT EXISTS (SELECT 1 FROM contrato_itens WHERE contrato_id = ${lit(ct.id)} AND descricao = ${lit(desc)})`)
  }
}

// 9) Recorrência (salário mensal, dia 5)
await q(`INSERT INTO recorrencias (organizacao_id, descricao, tipo, valor, dia_vencimento, mes_inicio, categoria_id, centro_custo, conta_id, ativa, created_by)
  SELECT ${lit(ORG)}, 'Salário QA equipe', 'despesa', 2500.00, 5, date_trunc('month', now())::date,
         (SELECT id FROM financeiro_categorias WHERE organizacao_id = ${lit(ORG)} AND slug = 'salarios'),
         'folha', ${lit(caixa)}, true, ${lit(UID)}
  WHERE NOT EXISTS (SELECT 1 FROM recorrencias WHERE organizacao_id = ${lit(ORG)} AND descricao = 'Salário QA equipe')`)

fs.writeFileSync(path.join(ROOT, '.env.test'),
  fs.readFileSync(path.join(ROOT, '.env.test'), 'utf8')
    .split(/\r?\n/).filter((l) => !/^QA_ORG_ID=|^QA_USER_ID=|^CAIXA_ID=|^BANCO_ID=/.test(l)).join('\n')
  + `\nQA_ORG_ID=${ORG}\nQA_USER_ID=${UID}\nCAIXA_ID=${caixa}\nBANCO_ID=${banco}\n`)

console.log(`\nSEED OK
org=${ORG} user=${UID}
produtos=${Object.keys(prodIds).length} contratos=2 (B1 parcial 200/500, B2 atrasada)
contas: Caixa=${caixa.slice(0, 8)}… Banco=${banco.slice(0, 8)}…`)
