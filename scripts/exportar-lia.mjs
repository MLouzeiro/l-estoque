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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DESTINO = path.join(ROOT, 'integracao', 'lia', 'conhecimento.l-estoque.js')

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
