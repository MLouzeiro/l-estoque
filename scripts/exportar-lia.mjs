// Exporta o conhecimento da Autoajuda para o widget portatil da Lia.
// Uso: npm run lia:exportar
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GUIAS_AUTOAJUDA } from '../src/data/autoajudaGuias.js'
import { SUGESTOES_ASSISTENTE } from '../src/utils/assistenteConhecimento.js'
import {
  ASSISTENTE_NOME,
  ASSISTENTE_SAUDACAO,
  MARCA_DESENVOLVEDOR,
} from '../src/config/desenvolvedor.js'
import { MARCA_MLOUZEIRO_CONTEUDO, MARCA_MLOUZEIRO_SVG } from '../src/components/marca/marcaMlouzeiroSvg.js'
import { MASCOTE_LIA_SVG } from '../src/components/assistente/mascoteLiaSvg.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DESTINO = path.join(ROOT, 'integracao', 'lia', 'conhecimento.l-estoque.js')
const WIDGET = path.join(ROOT, 'integracao', 'lia', 'lia.js')

const config = {
  nome: ASSISTENTE_NOME,
  desenvolvedor: MARCA_DESENVOLVEDOR,
  saudacao: ASSISTENTE_SAUDACAO,
  tituloPainel: 'assistente do sistema',
  rotasOcultas: ['/pdv'],
  sugestoes: SUGESTOES_ASSISTENTE,
  guias: GUIAS_AUTOAJUDA,
}

const conteudo = `/* Gerado por scripts/exportar-lia.mjs em ${new Date().toISOString()}.\n   Nao edite manualmente: rode "npm run lia:exportar" novamente. */\nwindow.LIA_CONHECIMENTO = ${JSON.stringify(config, null, 2)};\n`

fs.writeFileSync(DESTINO, conteudo, 'utf8')
console.log('Conhecimento exportado:', path.relative(ROOT, DESTINO))
console.log(`${config.guias.length} guias e ${config.sugestoes.length} sugestoes.`)

function injetar(arquivo, marcador, nomeVar, valor) {
  const atual = fs.readFileSync(arquivo, 'utf8')
  const regex = new RegExp(`(// <${marcador}>\\s*)[\\s\\S]*?(\\s*// </${marcador}>)`)
  if (!regex.test(atual)) throw new Error(`Marcador ${marcador} nao encontrado em ${arquivo}`)
  const novo = atual.replace(regex, (_, abre, fecha) => `${abre}${nomeVar}${JSON.stringify(valor)}${fecha}`)
  fs.writeFileSync(arquivo, novo, 'utf8')
}

injetar(WIDGET, 'lia-mascote', 'var MASCOTE = ', MASCOTE_LIA_SVG)
injetar(WIDGET, 'lia-marca', 'var MARCA_MARK = ', MARCA_MLOUZEIRO_CONTEUDO)
fs.writeFileSync(path.join(ROOT, 'public', 'marca-mlouzeiro.svg'), MARCA_MLOUZEIRO_SVG, 'utf8')
fs.writeFileSync(path.join(ROOT, 'integracao', 'lia', 'logo-mlouzeiro.svg'), MARCA_MLOUZEIRO_SVG, 'utf8')
console.log('Mascote, marca e favicon sincronizados a partir de src/components.')
