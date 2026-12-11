const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export function normalizarCompetencia(data) {
  if (!data) return null;
  const match = String(data).match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}` : null;
}

export function labelCompetencia(competencia) {
  const normalizada = normalizarCompetencia(competencia);
  if (!normalizada) return competencia || "";
  const [ano, mes] = normalizada.split("-");
  const nome = MESES[Number(mes) - 1];
  return nome ? `${nome}/${ano}` : normalizada;
}

export function competenciaParaData(competencia) {
  const normalizada = normalizarCompetencia(competencia);
  return normalizada ? `${normalizada}-01` : null;
}

export function agruparParcelasPorCompetencia(itens = []) {
  const mapa = new Map();

  for (const item of Array.isArray(itens) ? itens : []) {
    const competencia = normalizarCompetencia(item?.data_execucao || item?.data_competencia);
    if (!competencia) continue;

    const grupo = mapa.get(competencia) || { competencia, valor: 0, itens: [] };
    grupo.valor += Number(item?.valor) || 0;
    grupo.itens.push(item);
    mapa.set(competencia, grupo);
  }

  return [...mapa.values()]
    .sort((a, b) => a.competencia.localeCompare(b.competencia))
    .map((grupo) => ({
      ...grupo,
      descricao: grupo.itens.map((item) => item.descricao).filter(Boolean).join(", "),
    }));
}
