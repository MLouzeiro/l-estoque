// Período de teste da empresa: libera todos os módulos por alguns dias.
// Usa organizacoes.trial_inicio / trial_fim (DATE, só super_admin altera — migration 019).
// trial_fim é o último dia liberado, inclusive. Funções puras, sem Supabase.

export const DIAS_TESTE = 7;

const DIA = 86400000;

/** Data de hoje (YYYY-MM-DD) no horário de Brasília. */
export function hojeBrasilia(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

function paraDia(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function somarDias(iso, dias) {
  return new Date(paraDia(iso) + dias * DIA).toISOString().slice(0, 10);
}

/** Datas de um novo teste começando hoje: { trial_inicio, trial_fim }. */
export function datasNovoTeste(hoje = hojeBrasilia(), dias = DIAS_TESTE) {
  const n = Math.max(1, Math.min(90, Math.round(Number(dias) || DIAS_TESTE)));
  return { trial_inicio: hoje, trial_fim: somarDias(hoje, n - 1) };
}

/**
 * Situação do teste da empresa.
 * status: "sem_teste" | "ativo" | "vencido"
 * diasRestantes: contando hoje (1 = último dia). diasVencido: dias desde o fim.
 */
export function situacaoTeste(empresa, hoje = hojeBrasilia()) {
  const fim = paraDia(empresa?.trial_fim);
  const dHoje = paraDia(hoje);
  if (fim === null || dHoje === null) return { status: "sem_teste", diasRestantes: 0, diasVencido: 0, fim: null, inicio: null };
  const base = { fim: empresa.trial_fim, inicio: empresa.trial_inicio || null };
  if (fim >= dHoje) return { ...base, status: "ativo", diasRestantes: Math.round((fim - dHoje) / DIA) + 1, diasVencido: 0 };
  return { ...base, status: "vencido", diasRestantes: 0, diasVencido: Math.round((dHoje - fim) / DIA) };
}

export function testeAtivo(empresa, hoje = hojeBrasilia()) {
  return situacaoTeste(empresa, hoje).status === "ativo";
}

/** Texto curto para selos: "Teste: último dia", "Teste: faltam 3 dias", "Teste vencido". */
export function rotuloTeste(sit) {
  if (!sit || sit.status === "sem_teste") return "";
  if (sit.status === "vencido") return "Teste vencido";
  return sit.diasRestantes === 1 ? "Teste: último dia" : `Teste: faltam ${sit.diasRestantes} dias`;
}
