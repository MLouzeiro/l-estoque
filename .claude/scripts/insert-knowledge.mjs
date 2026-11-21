import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const dbPath = path.join(root, '.claude', 'rag.db')
const file = process.argv[2]
const category = process.argv[3] || 'decisao_arquitetura'
const agent = process.argv[4] || 'general'

if (!file) throw new Error('uso: node .claude/scripts/insert-knowledge.mjs <arquivo.md> [categoria] [agent]')
if (!['bug', 'decisao_arquitetura', 'padrao_time', 'nao_funcionou'].includes(category)) {
  throw new Error(`categoria inválida: ${category}`)
}

const abs = path.resolve(root, file)
const content = fs.readFileSync(abs, 'utf8')
const rel = path.relative(root, abs).replaceAll('\\', '/')

function computeEmbedding(text) {
  const dim = 128
  const vector = new Array(dim).fill(0)
  const cleaned = text.toLowerCase().replace(/[^a-z0-9áàâãéèêíìóòôõúùûç\s]/g, '')
  for (const word of cleaned.split(/\s+/).filter(Boolean)) {
    for (let i = 0; i < word.length - 1; i++) {
      const bigram = word.slice(i, i + 2)
      let hash = 0
      for (let j = 0; j < bigram.length; j++) {
        hash = (hash * 31 + bigram.charCodeAt(j)) % dim
      }
      vector[hash] += 1
    }
  }
  const magnitude = Math.sqrt(vector.reduce((s, v) => s + v * v, 0))
  if (magnitude > 0) {
    for (let i = 0; i < dim; i++) vector[i] /= magnitude
  }
  return vector
}

const db = new DatabaseSync(dbPath)
db.exec(`
  CREATE TABLE IF NOT EXISTS knowledge (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    content TEXT NOT NULL,
    embedding TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN (
      'bug', 'decisao_arquitetura', 'padrao_time', 'nao_funcionou'
    )),
    agent TEXT NOT NULL DEFAULT 'general',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge(category);
  CREATE INDEX IF NOT EXISTS idx_knowledge_agent ON knowledge(agent);
  CREATE INDEX IF NOT EXISTS idx_knowledge_created ON knowledge(created_at);
`)
db.prepare('DELETE FROM knowledge WHERE path = ?').run(rel)
const result = db.prepare(
  'INSERT INTO knowledge (path, content, embedding, category, agent) VALUES (?, ?, ?, ?, ?)',
).run(rel, content, JSON.stringify(computeEmbedding(content)), category, agent)
db.close()
console.log(`ok id=${result.lastInsertRowid} path=${rel} category=${category} agent=${agent}`)
