// Instala o widget portatil da Lia em outro projeto.
// Uso:
//   node scripts/instalar-lia.mjs C:\caminho\do\projeto --public
//   node scripts/instalar-lia.mjs C:\caminho\do\projeto --public --prints
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ORIGEM = path.join(ROOT, 'integracao', 'lia')
const args = process.argv.slice(2)
const flags = new Set(args.filter((arg) => arg.startsWith('--')))
const destinoArg = args.find((arg) => !arg.startsWith('--'))

if (!destinoArg) {
  console.error('Uso: node scripts/instalar-lia.mjs <pasta-do-projeto> [--public] [--prints]')
  console.error('  --public  copia para <projeto>/public/lia (recomendado em Vite/Next)')
  console.error('  --prints  copia tambem public/ajuda/prints deste projeto')
  process.exit(1)
}

const destino = path.resolve(destinoArg)
if (!fs.existsSync(destino) || !fs.statSync(destino).isDirectory()) {
  console.error('Destino invalido:', destino)
  process.exit(1)
}

const publico = flags.has('--public')
const comPrints = flags.has('--prints')
const alvo = publico ? path.join(destino, 'public', 'lia') : path.join(destino, 'lia')
fs.mkdirSync(alvo, { recursive: true })

for (const arquivo of ['lia.js', 'lia.css', 'logo-mlouzeiro.svg']) {
  fs.copyFileSync(path.join(ORIGEM, arquivo), path.join(alvo, arquivo))
  console.log('copiado:', path.relative(destino, path.join(alvo, arquivo)))
}

const conhecimento = path.join(ORIGEM, 'conhecimento.l-estoque.js')
if (fs.existsSync(conhecimento)) {
  fs.copyFileSync(conhecimento, path.join(alvo, 'conhecimento.l-estoque.js'))
  console.log('copiado:', path.relative(destino, path.join(alvo, 'conhecimento.l-estoque.js')))
}

if (comPrints) {
  const origemPrints = path.join(ROOT, 'public', 'ajuda', 'prints')
  const destinoPrints = path.join(destino, 'public', 'ajuda', 'prints')
  if (fs.existsSync(origemPrints)) {
    fs.cpSync(origemPrints, destinoPrints, { recursive: true, force: true })
    console.log('copiado:', path.relative(destino, destinoPrints))
  } else {
    console.warn('Prints nao encontrados em public/ajuda/prints; nada copiado.')
  }
}

const base = publico ? '/lia' : './lia'
console.log(`
Widget instalado em: ${alvo}

Inclua no HTML (antes do </body>):

<link rel="stylesheet" href="${base}/lia.css">
<script>
  window.LIA_CONFIG = {
    nome: 'Lia',
    desenvolvedor: 'M.Louzeiro',
    guias: [], // veja o formato em integracao/lia/README.md
    sugestoes: []
  }
</script>
<script src="${base}/lia.js"></script>

Ou use o conhecimento deste projeto:
<script src="${base}/conhecimento.l-estoque.js"></script>
<script src="${base}/lia.js"></script>
`)
