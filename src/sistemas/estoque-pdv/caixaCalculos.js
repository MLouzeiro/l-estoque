// Controle de caixa (migration 039): cálculos puros da conferência do fechamento.
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const FORMAS_CAIXA = [
  { id: "dinheiro", label: "Dinheiro", dica: "Conte as notas e moedas da gaveta (inclui o fundo de troco)." },
  { id: "pix", label: "Pix", dica: "Confira no extrato do banco." },
  { id: "cartao", label: "Cartão (débito e crédito)", dica: "Confira no relatório da maquininha." },
  { id: "outros", label: "Outros", dica: "Vale, fiado ou outra forma." },
];

const num = (v) => {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

/** Converte o texto digitado ("1.234,50" ou "12.5") em número; vazio = 0; inválido = NaN. */
export function lerValorCaixa(v) {
  if (typeof v === "number") return v;
  const s = String(v ?? "").trim();
  if (!s) return 0;
  // "12.5" (ponto decimal sem vírgula) também vale
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s);
  return num(s);
}

/** Diferença por forma e no total. Positivo = sobrou; negativo = faltou. */
export function conferirFechamento(esperado = {}, contado = {}) {
  const linhas = FORMAS_CAIXA.map((f) => {
    const esp = r2(Number(esperado?.[f.id]) || 0);
    const raw = lerValorCaixa(contado?.[f.id]);
    const cont = Number.isFinite(raw) ? r2(raw) : NaN;
    return { ...f, esperado: esp, contado: cont, diferenca: Number.isFinite(cont) ? r2(cont - esp) : NaN };
  });
  const validas = linhas.every((l) => Number.isFinite(l.contado) && l.contado >= 0);
  const totalEsperado = r2(linhas.reduce((s, l) => s + l.esperado, 0));
  const totalContado = validas ? r2(linhas.reduce((s, l) => s + l.contado, 0)) : NaN;
  const diferenca = validas ? r2(totalContado - totalEsperado) : NaN;
  return { linhas, validas, totalEsperado, totalContado, diferenca, situacao: situacaoDiferenca(diferenca) };
}

/** "ok" (bateu, tolerância de 1 centavo), "sobra" ou "falta". */
export function situacaoDiferenca(dif) {
  if (!Number.isFinite(dif)) return "invalido";
  if (Math.abs(dif) < 0.01) return "ok";
  return dif > 0 ? "sobra" : "falta";
}

/** Payload do fechamento para a RPC caixa_fechar. */
export function payloadContado(contado = {}) {
  return Object.fromEntries(FORMAS_CAIXA.map((f) => {
    const v = lerValorCaixa(contado?.[f.id]);
    return [f.id, Number.isFinite(v) ? r2(v) : 0];
  }));
}
