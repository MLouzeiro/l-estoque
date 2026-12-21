// PDF do relatorio do agente Contador (jsPDF + autoTable).

import { jsPDF } from 'jspdf'
import 'jspdf-autotable'

const MARGIN = 12
const LARGURA = 210 - MARGIN * 2
const RODAPE = 285

const COR = {
  principal: [18, 59, 92],
  texto: [38, 45, 52],
  suave: [105, 115, 125],
  linha: [210, 218, 226],
}

function escreverBloco(doc, texto, y, { tamanho = 9, negrito = false, cor = COR.texto, espaco = 5 } = {}) {
  doc.setFontSize(tamanho)
  doc.setFont('helvetica', negrito ? 'bold' : 'normal')
  doc.setTextColor(...cor)
  const linhas = doc.splitTextToSize(String(texto || ''), LARGURA)
  for (const linha of linhas) {
    if (y > RODAPE) { doc.addPage(); y = 20 }
    doc.text(linha, MARGIN, y)
    y += espaco
  }
  return y
}

export function exportarRelatorioContadorPdf(relatorio, { ano } = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  let y = 18

  doc.setFillColor(...COR.principal)
  doc.rect(0, 0, 210, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(relatorio.titulo || 'Relatório do contador', MARGIN, 15)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const gerado = relatorio.geradoEm ? new Date(relatorio.geradoEm) : new Date()
  doc.text(`Gerado em ${gerado.toLocaleDateString('pt-BR')} às ${gerado.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, MARGIN, 23)

  y = 40

  for (const secao of relatorio.secoes || []) {
    if (y > RODAPE - 10) { doc.addPage(); y = 20 }
    doc.setTextColor(...COR.principal)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(String(secao.titulo || ''), MARGIN, y)
    y += 2

    const linhas = (secao.linhas || []).map((l) => [String(l.rotulo || ''), String(l.valor || '')])
    if (linhas.length) {
      doc.autoTable({
        startY: y + 2,
        margin: { left: MARGIN, right: MARGIN },
        body: linhas,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 1.4, textColor: COR.texto },
        columnStyles: {
          0: { cellWidth: LARGURA * 0.62 },
          1: { halign: 'right', fontStyle: 'bold' },
        },
        didParseCell(data) {
          const original = secao.linhas?.[data.row.index]
          if (original?.destaque && data.column.index === 1) data.cell.styles.textColor = COR.principal
        },
        didDrawCell(data) {
          if (data.section === 'body') {
            doc.setDrawColor(...COR.linha)
            doc.setLineWidth(0.1)
            doc.line(MARGIN, data.cell.y + data.cell.height, 210 - MARGIN, data.cell.y + data.cell.height)
          }
        },
      })
      y = doc.lastAutoTable.finalY + 7
    } else {
      y += 6
    }
  }

  if ((relatorio.alertas || []).length) {
    if (y > RODAPE - 20) { doc.addPage(); y = 20 }
    y = escreverBloco(doc, 'Pontos de atenção', y, { tamanho: 11, negrito: true, cor: COR.principal })
    for (const alerta of relatorio.alertas) {
      y = escreverBloco(doc, `• ${alerta.titulo}: ${alerta.detalhe}`, y, { tamanho: 8.5, espaco: 4.2 })
      y += 1
    }
    y += 3
  }

  if ((relatorio.checklist || []).length) {
    if (y > RODAPE - 20) { doc.addPage(); y = 20 }
    doc.setTextColor(...COR.principal)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Documentos para separar', MARGIN, y)
    y += 2
    doc.autoTable({
      startY: y + 2,
      margin: { left: MARGIN, right: MARGIN },
      head: [['Documento', 'Por quê']],
      body: relatorio.checklist.map((i) => [i.item, i.dica]),
      theme: 'grid',
      headStyles: { fillColor: COR.principal, fontSize: 9 },
      styles: { fontSize: 8.5, cellPadding: 2 },
      columnStyles: { 0: { cellWidth: LARGURA * 0.42 } },
    })
    y = doc.lastAutoTable.finalY + 8
  }

  if ((relatorio.instrucoes || []).length) {
    if (y > RODAPE - 20) { doc.addPage(); y = 20 }
    y = escreverBloco(doc, 'Passo a passo da declaração', y, { tamanho: 11, negrito: true, cor: COR.principal })
    relatorio.instrucoes.forEach((passo, i) => {
      y = escreverBloco(doc, `${i + 1}. ${passo}`, y, { tamanho: 9, espaco: 4.6 })
      y += 1.5
    })
    y += 2
  }

  if (y > RODAPE - 18) { doc.addPage(); y = 20 }
  doc.setDrawColor(...COR.linha)
  doc.line(MARGIN, y, 210 - MARGIN, y)
  y += 5
  escreverBloco(doc, relatorio.aviso || '', y, { tamanho: 8, cor: COR.suave, espaco: 4 })

  const total = doc.getNumberOfPages()
  for (let p = 1; p <= total; p++) {
    doc.setPage(p)
    doc.setFontSize(8)
    doc.setTextColor(...COR.suave)
    doc.text(`Página ${p} de ${total}`, 210 - MARGIN, 292, { align: 'right' })
  }

  doc.save(`relatorio-contador-${ano || new Date().getFullYear()}.pdf`)
}
