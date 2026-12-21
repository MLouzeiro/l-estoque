import { jsPDF } from "jspdf";

const MARGIN = 8;
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLORS = {
  primary: [18, 59, 92],
  primaryDark: [12, 42, 67],
  border: [184, 198, 210],
  label: [96, 112, 128],
  text: [28, 38, 48],
  sectionBg: [235, 241, 246],
  tableHead: [242, 246, 249],
  white: [255, 255, 255],
  simulated: [190, 120, 40],
  simulatedBg: [255, 249, 238],
  canceled: [170, 55, 55],
  canceledBg: [255, 242, 242],
};

const REGIMES = {
  mei: "MEI",
  simples: "Simples Nacional",
  presumido: "Lucro Presumido",
  real: "Lucro Real",
  isento: "Isento",
};

const STATUS = {
  emitida: "EMITIDA",
  simulada: "SIMULADA",
  pendente: "PENDENTE",
  cancelada: "CANCELADA",
  erro: "ERRO",
};

const fmtBRL = (value) =>
  Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const safe = (value, fallback = "—") => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
};

function obterPayload(nota) {
  const raw = nota?.payload_json;
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw;
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const raw = String(value);
  const date = raw.length <= 10 ? new Date(`${raw}T12:00:00`) : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatCompetencia(value) {
  const date = toDate(value);
  return date
    ? date.toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" })
    : "—";
}

function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDocumento(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  return safe(value);
}

function formatCep(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 8) return digits.replace(/(\d{5})(\d{3})/, "$1-$2");
  return safe(value);
}

function fitLines(doc, value, width, maxLines) {
  const lines = doc.splitTextToSize(safe(value), width);
  if (lines.length <= maxLines) return lines;
  const clipped = lines.slice(0, maxLines);
  clipped[maxLines - 1] = `${clipped[maxLines - 1].replace(/\s+$/, "")}…`;
  return clipped;
}

function drawField(doc, x, y, w, h, label, value, options = {}) {
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  doc.rect(x, y, w, h, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(4.8);
  doc.setTextColor(...COLORS.label);
  doc.text(String(label).toUpperCase(), x + 1.5, y + 2.6);

  const size = options.size || 7.2;
  const maxLines = options.maxLines || Math.max(1, Math.floor((h - 4.8) / 3));
  doc.setFont("helvetica", options.bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(...COLORS.text);
  const lines = fitLines(doc, value, w - 3, maxLines);
  lines.forEach((line, index) => {
    doc.text(line, x + 1.5, y + 5.5 + index * 3);
  });
}

function drawFieldRow(doc, y, fields, h = 8.2) {
  const gap = 1.2;
  const available = CONTENT_WIDTH - gap * (fields.length - 1);
  const totalWeight = fields.reduce((sum, field) => sum + field.w, 0);
  let x = MARGIN;

  fields.forEach((field, index) => {
    const width = (field.w / totalWeight) * available;
    drawField(doc, x, y, width, h, field.label, field.value, field);
    x += width + (index < fields.length - 1 ? gap : 0);
  });

  return y + h;
}

function drawSection(doc, y, title) {
  doc.setFillColor(...COLORS.sectionBg);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN, y, CONTENT_WIDTH, 5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.primaryDark);
  doc.text(String(title).toUpperCase(), MARGIN + 2, y + 3.5);
  return y + 5;
}

function drawHeader(doc, nota, emitente) {
  doc.setFillColor(...COLORS.primary);
  doc.rect(MARGIN, MARGIN, CONTENT_WIDTH, 21, "F");

  doc.setTextColor(...COLORS.white);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.text("PREFEITURA MUNICIPAL DE", MARGIN + 4, MARGIN + 5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(safe(emitente.municipio || emitente.municipio_codigo, "MUNICÍPIO").toUpperCase(), MARGIN + 4, MARGIN + 9.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.text("Secretaria Municipal de Finanças", MARGIN + 4, MARGIN + 13.2);
  doc.text("NFS-e — Nota Fiscal de Serviços Eletrônica", MARGIN + 4, MARGIN + 16.4);
  if (emitente.uf) doc.text(`UF: ${emitente.uf}`, MARGIN + 4, MARGIN + 19.4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("DANFSe", MARGIN + CONTENT_WIDTH - 4, MARGIN + 8, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.text("Documento Auxiliar da", MARGIN + CONTENT_WIDTH - 4, MARGIN + 11.5, { align: "right" });
  doc.text("Nota Fiscal de Serviços Eletrônica", MARGIN + CONTENT_WIDTH - 4, MARGIN + 14.6, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text(
    `Nº ${safe(nota.numero)} · Série ${safe(nota.serie, "1")}`,
    MARGIN + CONTENT_WIDTH - 4,
    MARGIN + 18.5,
    { align: "right" }
  );

  let y = MARGIN + 21;
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.rect(MARGIN, y, CONTENT_WIDTH, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.primaryDark);
  doc.text("NOTA FISCAL DE SERVIÇOS ELETRÔNICA — NFS-e", PAGE_WIDTH / 2, y + 4.2, {
    align: "center",
  });
  y += 6;
  return y;
}

function drawIdentification(doc, y, nota) {
  y += 1.5;
  y = drawFieldRow(doc, y, [
    { label: "Número da NFS-e", value: safe(nota.numero), w: 24, bold: true },
    { label: "Série", value: safe(nota.serie, "1"), w: 10, bold: true },
    { label: "Competência", value: formatCompetencia(nota.competencia), w: 22 },
    { label: "Data de emissão", value: formatDateTime(nota.data_autorizacao || nota.data_emissao || nota.created_at), w: 24 },
    { label: "Código de verificação", value: safe(nota.codigo_verificacao), w: 24, bold: true },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Chave de acesso", value: safe(nota.chave_acesso), w: 62, size: 6.5 },
    { label: "Identificador da DPS", value: safe(nota.identificador_dps), w: 38, size: 6.5 },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Natureza da operação", value: "Prestação de serviços", w: 62 },
    { label: "Status do documento", value: STATUS[nota.status] || safe(nota.status).toUpperCase(), w: 38, bold: true },
  ]);
  return y;
}

function drawEmitente(doc, y, emitente) {
  y = drawSection(doc, y, "Prestador de Serviços");
  y = drawFieldRow(doc, y, [
    { label: "Razão social / Nome", value: safe(emitente.razao_social), w: 70, bold: true },
    { label: "CNPJ / CPF", value: formatDocumento(emitente.cnpj || emitente.cpf), w: 30, bold: true },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Nome fantasia", value: safe(emitente.nome_fantasia), w: 50 },
    { label: "Inscrição municipal", value: safe(emitente.inscricao_municipal), w: 50 },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Regime tributário", value: REGIMES[emitente.regime_tributario] || safe(emitente.regime_tributario), w: 35 },
    { label: "Alíquota ISS", value: `${Number(emitente.aliquota_iss || 0).toFixed(2)}%`, w: 15 },
    { label: "Código do serviço", value: safe(emitente.codigo_servico), w: 25 },
    { label: "Item da lista de serviço", value: safe(emitente.item_lista_servico), w: 25 },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Endereço", value: safe(emitente.endereco), w: 70, maxLines: 2 },
    { label: "Número", value: safe(emitente.numero), w: 10 },
    { label: "Complemento", value: safe(emitente.complemento), w: 20 },
  ], 9.4);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Bairro", value: safe(emitente.bairro), w: 30 },
    { label: "Município", value: safe(emitente.municipio), w: 40 },
    { label: "UF", value: safe(emitente.uf), w: 10 },
    { label: "CEP", value: formatCep(emitente.cep), w: 20 },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Telefone", value: safe(emitente.telefone), w: 35 },
    { label: "E-mail", value: safe(emitente.email), w: 65 },
  ]);
  return y;
}

function drawTomador(doc, y, nota, tomador) {
  y = drawSection(doc, y, "Tomador de Serviços");
  y = drawFieldRow(doc, y, [
    { label: "Nome / Razão social", value: safe(tomador.nome || nota.tomador_nome), w: 70, bold: true },
    { label: "CPF / CNPJ", value: formatDocumento(tomador.documento || nota.tomador_documento), w: 30, bold: true },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Endereço", value: safe(tomador.endereco || nota.tomador_endereco), w: 70, maxLines: 2 },
    { label: "CEP", value: formatCep(tomador.cep || nota.tomador_cep), w: 30 },
  ], 9.4);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "Município / Código IBGE", value: safe(tomador.municipio_codigo || nota.tomador_municipio_codigo), w: 55 },
    { label: "UF", value: safe(tomador.uf || nota.tomador_uf), w: 15 },
    { label: "Tipo de pessoa", value: (tomador.tipo_pessoa || nota.tipo_tomador) === "fisica" ? "Pessoa Física" : "Pessoa Jurídica", w: 30 },
  ]);
  y = drawFieldRow(doc, y + 1.2, [
    { label: "E-mail", value: safe(tomador.email || nota.tomador_email), w: 100 },
  ]);
  return y;
}

function drawDescricao(doc, y, nota, servico) {
  const descricao = safe(nota.descricao_servico || servico.descricao);
  const codigo = safe(nota.codigo_servico || servico.codigo);
  const codeWidth = 26;
  const valueWidth = 28;
  const descWidth = CONTENT_WIDTH - codeWidth - valueWidth;
  const lines = fitLines(doc, descricao, descWidth - 4, 6);
  const bodyHeight = Math.max(10, lines.length * 3.1 + 4);

  y = drawSection(doc, y, "Discriminação dos Serviços");

  doc.setFillColor(...COLORS.tableHead);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN, y, CONTENT_WIDTH, 5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(...COLORS.label);
  doc.text("DESCRIÇÃO DO SERVIÇO", MARGIN + 2, y + 3.5);
  doc.text("CÓDIGO", MARGIN + descWidth + 2, y + 3.5);
  doc.text("VALOR (R$)", MARGIN + CONTENT_WIDTH - 2, y + 3.5, { align: "right" });
  y += 5;

  doc.setFillColor(...COLORS.white);
  doc.rect(MARGIN, y, descWidth, bodyHeight, "FD");
  doc.rect(MARGIN + descWidth, y, codeWidth, bodyHeight, "FD");
  doc.rect(MARGIN + descWidth + codeWidth, y, valueWidth, bodyHeight, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.text);
  lines.forEach((line, index) => {
    doc.text(line, MARGIN + 2, y + 4.8 + index * 3.1);
  });

  doc.setFontSize(6.5);
  doc.text(codigo, MARGIN + descWidth + 2, y + 4.8);
  doc.setFont("helvetica", "bold");
  doc.text(fmtBRL(nota.valor_servicos), MARGIN + CONTENT_WIDTH - 2, y + 4.8, {
    align: "right",
  });

  return y + bodyHeight;
}

function drawTributos(doc, y, nota) {
  y = drawSection(doc, y, "Tributos Municipais");
  y = drawFieldRow(doc, y, [
    { label: "Base de cálculo", value: fmtBRL(nota.valor_servicos), w: 28, bold: true },
    { label: "Deduções", value: fmtBRL(nota.valor_deducoes), w: 20 },
    { label: "Alíquota ISS", value: `${Number(nota.aliquota_iss || 0).toFixed(2)}%`, w: 16 },
    { label: "Valor do ISS", value: fmtBRL(nota.valor_iss), w: 20, bold: true },
    { label: "Valor líquido", value: fmtBRL(nota.valor_liquido), w: 16, bold: true },
  ], 8.8);

  y += 2;
  doc.setFillColor(...COLORS.primary);
  doc.rect(MARGIN, y, CONTENT_WIDTH, 11, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.text("VALOR TOTAL DOS SERVIÇOS", MARGIN + 4, y + 4.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text(fmtBRL(nota.valor_servicos), MARGIN + CONTENT_WIDTH - 4, y + 8.2, {
    align: "right",
  });
  return y + 11;
}

function drawAviso(doc, y, nota) {
  if (nota.status === "cancelada") {
    doc.setFillColor(...COLORS.canceledBg);
    doc.setDrawColor(...COLORS.canceled);
    doc.setLineWidth(0.4);
    doc.rect(MARGIN, y, CONTENT_WIDTH, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.canceled);
    doc.text("DOCUMENTO CANCELADO — SEM EFEITOS FISCAIS", PAGE_WIDTH / 2, y + 5.2, {
      align: "center",
    });
    return y + 9.5;
  }

  if (nota.simulada) {
    doc.setFillColor(...COLORS.simulatedBg);
    doc.setDrawColor(...COLORS.simulated);
    doc.setLineWidth(0.4);
    doc.rect(MARGIN, y, CONTENT_WIDTH, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.simulated);
    doc.text("DOCUMENTO SIMULADO — SEM VALIDADE FISCAL", PAGE_WIDTH / 2, y + 5.2, {
      align: "center",
    });
    return y + 9.5;
  }

  return y;
}

function drawInformacoes(doc, y, nota) {
  const informacoes = [
    `Documento gerado eletronicamente em ${formatDateTime(nota.data_autorizacao || nota.created_at)}.`,
  ];

  if (nota.status === "cancelada") {
    informacoes.push("Documento cancelado. Os efeitos fiscais foram anulados.");
  } else if (nota.simulada) {
    informacoes.push("Emitido em ambiente de homologação/simulado, sem produção de efeitos fiscais.");
  } else {
    informacoes.push(
      "A autenticidade deste documento pode ser confirmada pelo código de verificação junto à prefeitura do município emitente."
    );
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  const widths = CONTENT_WIDTH - 6;
  const wrapped = informacoes.map((texto) => doc.splitTextToSize(texto, widths));
  const height = wrapped.reduce((sum, lines) => sum + lines.length * 2.9, 0) + 4;

  y = drawSection(doc, y, "Informações Complementares");

  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  doc.rect(MARGIN, y, CONTENT_WIDTH, height, "FD");

  let cursor = y + 3.8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...COLORS.text);
  wrapped.forEach((lines) => {
    lines.forEach((line) => {
      doc.text(line, MARGIN + 3, cursor);
      cursor += 2.9;
    });
  });

  return y + height;
}

function drawWatermark(doc, nota) {
  const cancelada = nota.status === "cancelada";
  const simulada = !!nota.simulada;
  if (!cancelada && !simulada) return;

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...(cancelada ? [248, 224, 224] : [250, 232, 205]));
  doc.setFontSize(cancelada ? 50 : 56);
  doc.text(cancelada ? "CANCELADA" : "SIMULADA", PAGE_WIDTH / 2, 168, {
    align: "center",
    angle: 30,
  });
  doc.setFontSize(11);
  doc.text("SEM VALIDADE FISCAL", PAGE_WIDTH / 2, 182, {
    align: "center",
    angle: 30,
  });
  doc.setTextColor(...COLORS.text);
}

function drawFooter(doc, nota) {
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.2);
  doc.line(MARGIN, PAGE_HEIGHT - 14, MARGIN + CONTENT_WIDTH, PAGE_HEIGHT - 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...COLORS.label);
  doc.text("DANFSe — Documento Auxiliar da NFS-e", MARGIN, PAGE_HEIGHT - 10);
  doc.text(
    `Gerado em ${formatDateTime(nota.created_at)}`,
    MARGIN + CONTENT_WIDTH,
    PAGE_HEIGHT - 10,
    { align: "right" }
  );
}

export function criarPdfNota(nota) {
  if (!nota) return null;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const payload = obterPayload(nota);
  const emitente = payload.emitente || {};
  const tomador = payload.tomador || {
    nome: nota.tomador_nome,
    documento: nota.tomador_documento,
    email: nota.tomador_email,
    endereco: nota.tomador_endereco,
    municipio_codigo: nota.tomador_municipio_codigo,
    uf: nota.tomador_uf,
    cep: nota.tomador_cep,
    tipo_pessoa: nota.tipo_tomador,
  };
  const servico = payload.servico || {};

  let y = drawHeader(doc, nota, emitente);
  y = drawIdentification(doc, y, nota);
  y = drawEmitente(doc, y + 3, emitente);
  y = drawTomador(doc, y + 3, nota, tomador);
  y = drawDescricao(doc, y + 3, nota, servico);
  y = drawTributos(doc, y + 3, nota);
  y = drawAviso(doc, y + 2.5, nota);
  drawInformacoes(doc, y + 2.5, nota);

  drawWatermark(doc, nota);
  drawFooter(doc, nota);

  return doc;
}

export function gerarPdfNota(nota) {
  const doc = criarPdfNota(nota);
  if (!doc) return;
  doc.save(`NFSe_${nota.numero || nota.id}.pdf`);
}
