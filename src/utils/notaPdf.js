import { jsPDF } from "jspdf";

const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function gerarPdfNota(nota) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 15;

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("NOTA FISCAL DE SERVICO ELETRONICA (NFS-e)", pageWidth / 2, y, { align: "center" });
  y += 8;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Numero: ${nota.numero || "-"}  |  Serie: ${nota.serie || "1"}  |  Competencia: ${
      nota.competencia ? new Date(nota.competencia + "T00:00:00").toLocaleDateString("pt-BR") : "-"
    }`,
    pageWidth / 2,
    y,
    { align: "center" }
  );
  y += 6;

  if (nota.simulada) {
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.8);
    doc.rect(pageWidth - 55, 10, 40, 14);
    doc.setTextColor(217, 119, 6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("SIMULADA", pageWidth - 35, 18.5, { align: "center" });
    doc.setTextColor(0, 0, 0);
  }

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.5);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  const label = (t, x, yy) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(t, x, yy);
  };
  const valor = (v, x, yy) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(String(v ?? "-"), x, yy);
  };
  const lineH = 5;
  const col1 = 15;
  const col2 = 105;
  const labelW = 30;

  label("Tomador:", col1, y);
  valor(nota.tomador_nome, col1 + labelW, y);
  label("Documento:", col2, y);
  valor(nota.tomador_documento, col2 + labelW, y);
  y += lineH;
  if (nota.tomador_endereco) {
    label("Endereco:", col1, y);
    valor(nota.tomador_endereco, col1 + labelW, y);
    y += lineH;
  }
  if (nota.tomador_email) {
    label("E-mail:", col1, y);
    valor(nota.tomador_email, col1 + labelW, y);
    y += lineH;
  }

  y += 4;
  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  label("Descricao do servico:", col1, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const linhas = doc.splitTextToSize(nota.descricao_servico || "-", pageWidth - 30);
  doc.text(linhas, col1, y);
  y += linhas.length * 4.5 + 4;

  label("Codigo de servico:", col1, y);
  valor(nota.codigo_servico || "-", col1 + labelW, y);
  y += lineH;

  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  label("Valor dos servicos:", col1, y);
  valor(fmtBRL(nota.valor_servicos), col1 + labelW, y);
  y += lineH;
  label("Deducoes:", col1, y);
  valor(fmtBRL(nota.valor_deducoes), col1 + labelW, y);
  y += lineH;
  label(`ISS (${nota.aliquota_iss || 0}%):`, col1, y);
  valor(fmtBRL(nota.valor_iss), col1 + labelW, y);
  y += lineH;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Valor liquido:", col1, y);
  doc.text(fmtBRL(nota.valor_liquido), col1 + labelW, y);
  y += 8;

  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  if (nota.codigo_verificacao) {
    doc.text(`Codigo de verificacao: ${nota.codigo_verificacao}`, col1, y);
    y += 4;
  }
  if (nota.chave_acesso) {
    const chaveLinhas = doc.splitTextToSize(`Chave de acesso: ${nota.chave_acesso}`, pageWidth - 30);
    doc.text(chaveLinhas, col1, y);
    y += chaveLinhas.length * 4;
  }
  if (nota.data_autorizacao) {
    doc.text(`Data autorizacao: ${new Date(nota.data_autorizacao).toLocaleString("pt-BR")}`, col1, y);
    y += 4;
  }
  doc.text(`Origem: ${nota.origem} | Emitido em: ${new Date(nota.created_at).toLocaleString("pt-BR")}`, col1, y);
  y += 6;

  if (nota.simulada) {
    doc.setTextColor(180, 83, 9);
    doc.setFontSize(8);
    doc.text("Documento SIMULADO - nao possui validade fiscal.", col1, y);
    doc.setTextColor(0, 0, 0);
  }

  doc.save(`NFSe_${nota.numero || nota.id}.pdf`);
}
