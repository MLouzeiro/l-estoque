// Junta Autoajuda + pontos das telas + conteudo.mjs e gera docs/manual/dados.js, docs/POPS.md e docs/CONTROLE_DE_VERSAO.md.
import fs from 'node:fs'
import { GUIAS_AUTOAJUDA } from '../../src/data/autoajudaGuias.js'
import { TELAS } from './tour-manual.mjs'
import * as C from '../../docs/manual/conteudo.mjs'

const guia = Object.fromEntries(GUIAS_AUTOAJUDA.map((g) => [g.id, g]))
const erro = (m) => { throw new Error(m) }
const passosDe = (t) => {
  if (C.PASSOS_PROPRIOS[t.id]) return C.PASSOS_PROPRIOS[t.id]
  const ref = C.PASSOS[t.id]
  const lista = ref ? ref.split(';').flatMap((r) => { const [g, i] = r.split(':'); return i.split(',').map((n) => guia[g]?.passos[+n] || erro(`Passo ${g}:${n} não existe`)) }) : guia[t.guia].passos
  return lista.map((p) => [p.titulo, p.detalhe])
}
const vistos = new Set()
const telas = TELAS.map((t) => {
  const { pontos } = JSON.parse(fs.readFileSync(`docs/manual/pontos/${t.id}.json`, 'utf8'))
  if (!fs.existsSync(`docs/manual/prints/${t.id}.jpg`)) erro('Falta o print de ' + t.id)
  // As dúvidas do guia aparecem uma vez só, na primeira tela que usa o guia.
  const duvidas = vistos.has(t.guia) ? [] : (guia[t.guia].duvidas || []).map((d) => [d.pergunta, d.resposta])
  vistos.add(t.guia)
  return { id: t.id, grupo: t.grupo, nome: t.nome, rota: t.rota.replace(/^\/(catalogo|pedido)$/, '/$1/…'), quem: t.quem, pontos, passos: passosDe(t), duvidas, chaves: (guia[t.guia].palavrasChave || []).join(' ') }
})
for (const p of C.POPS) {
  if (!TELAS.some((t) => t.id === p.tela)) erro(`POP ${p.cod}: tela ${p.tela} não existe`)
  if (p.passos.length < 5 || p.passos.length > 7) erro(`POP ${p.cod}: use de 5 a 7 passos`)
}
const { DOCUMENTO: D, REGRAS, REVISOES, ENTREGAS, POPS } = C
fs.writeFileSync('docs/manual/dados.js', '// Gerado por scripts/ajuda/gerar-manual.mjs. Não edite.\nwindow.MANUAL = ' + JSON.stringify({ doc: D, regras: REGRAS, revisoes: REVISOES, entregas: ENTREGAS, pops: POPS, telas }, null, 1) + '\n')

const aviso = '<!-- Gerado por scripts/ajuda/gerar-manual.mjs a partir de docs/manual/conteudo.mjs. Não edite aqui. -->\n'
fs.writeFileSync('docs/POPS.md', aviso + `# POPs do L-Sistema\n\nVersão ${D.versao} · ${D.data}\n\n` + POPS.map((p) => `## POP ${p.cod}: ${p.nome}\n\n**Versão:** ${p.versao} (${p.data}) · **Área:** ${p.area} · **Dono:** ____________________\n\n- **Entrada:** ${p.entrada}\n- **Responsável:** ${p.quem}\n\n**Passos**\n\n${p.passos.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n**Decisão**\n\n${p.decisao.map(([a, b]) => `- Se ${a}: ${b}`).join('\n')}\n\n**Emergência:** ${p.emergencia[0]} ${p.emergencia[1]}\n\n**Pronto quando:** ${p.pronto}\n`).join('\n---\n\n'))
fs.writeFileSync('docs/CONTROLE_DE_VERSAO.md', aviso + `# Controle de versão\n\n**Documento:** ${D.nome} · **Versão:** ${D.versao} · **Data:** ${D.data}\n**Base do sistema:** commit \`${D.base}\`, migrations até ${D.migration} · **Aprovação:** ${D.aprovado}\n\n## Quando subir a versão\n\n| O que mudou | Versão | Depois |\n|---|---|---|\n${REGRAS.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n\n## Revisões do manual e dos POPs\n\n| Versão | Data | Autor | O que mudou | Aprovado por |\n|---|---|---|---|---|\n${REVISOES.map((r) => `| ${r.versao} | ${r.data} | ${r.autor} | ${r.itens.join(' ')} | ${r.aprovado} |`).join('\n')}\n\n## Versão de cada POP\n\n| POP | Nome | Versão | Data |\n|---|---|---|---|\n${POPS.map((p) => `| ${p.cod} | ${p.nome} | ${p.versao} | ${p.data} |`).join('\n')}\n\n## Entregas do sistema\n\n| Data | Entrega | Migrations | Commits |\n|---|---|---|---|\n${ENTREGAS.map((e) => `| ${e.data} | **${e.titulo}.** ${e.itens.join('; ')}. | ${e.migrations || 'nenhuma'} | ${e.commits.split(', ').map((c) => '`' + c + '`').join(' ')} |`).join('\n')}\n`)
console.log(telas.length, 'telas,', POPS.length, 'POPs,', telas.reduce((s, t) => s + t.pontos.length, 0), 'pontos')
