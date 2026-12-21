// Cálculo da mensalidade de uma empresa (regra da migration 029).
// Pacote: valor do plano + preço dos módulos marcados que o pacote não inclui.
// Personalizado (ou sem plano): soma dos preços dos módulos marcados.
// valorFixo (negociado) substitui o cálculo quando informado.

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function ehPersonalizado(plano) {
  return !plano || plano.slug === "personalizado";
}

export function calcularMensalidade({ plano = null, modulos = [], precos = [], valorFixo = null } = {}) {
  const precoDe = new Map((precos || []).map((p) => [p.modulo, r2(p.preco_mensal)]));
  const marcados = [...new Set(modulos || [])];
  const personalizado = ehPersonalizado(plano);
  const inclusos = personalizado ? [] : (plano.modulos || []);
  const base = personalizado ? 0 : r2(plano.valor_mensal);
  const avulsos = marcados
    .filter((m) => !inclusos.includes(m))
    .map((m) => ({ modulo: m, preco: precoDe.get(m) ?? 0 }));
  const somaAvulsos = r2(avulsos.reduce((s, a) => s + a.preco, 0));
  const calculado = r2(base + somaAvulsos);
  const fixo = valorFixo === null || valorFixo === undefined || valorFixo === "" ? null : r2(valorFixo);
  return {
    personalizado,
    base,
    avulsos,
    somaAvulsos,
    calculado,
    fixo,
    total: fixo ?? calculado,
    faltandoDoPacote: personalizado ? [] : inclusos.filter((m) => !marcados.includes(m)),
  };
}
