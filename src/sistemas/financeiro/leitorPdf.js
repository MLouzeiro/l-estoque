// Lê o texto de um PDF no navegador (pdf.js carregado só quando usado).
import { linhasDosItensPdf } from './debitosImport'

export async function extrairTextoPdf(file) {
  const pdfjs = await import('pdfjs-dist')
  const { default: worker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  let doc
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Error(`"${file.name}" tem senha. Abra, salve sem senha e envie de novo.`)
    throw new Error(`Não foi possível ler "${file.name}". Confira se é um PDF válido.`)
  }
  const linhas = []
  for (let p = 1; p <= doc.numPages; p += 1) {
    const pagina = await doc.getPage(p)
    const { items } = await pagina.getTextContent()
    linhas.push(...linhasDosItensPdf(items))
  }
  await doc.destroy()
  const texto = linhas.join('\n')
  if (!texto.trim()) throw new Error(`"${file.name}" não tem texto (parece digitalizado). Baixe o relatório original do site.`)
  return texto
}
