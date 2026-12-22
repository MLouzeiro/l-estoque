// Data e horário de retirada/entrega (encomendas). Funções puras, sem Supabase.

export const MODOS_AGENDAMENTO = [
  { id: "desligado", label: "Não usar" },
  { id: "opcional", label: "Opcional" },
  { id: "obrigatorio", label: "Obrigatório" },
];

export function normalizarOpcoesAgendamento(dados) {
  const modo = MODOS_AGENDAMENTO.some((m) => m.id === dados?.modo) ? dados.modo : "desligado";
  const horas = Math.min(720, Math.max(0, Math.round(Number(dados?.antecedencia_horas) || 0)));
  return { modo, antecedencia_horas: horas };
}

const pad = (n) => String(n).padStart(2, "0");

/** Date -> "AAAA-MM-DDTHH:MM" no horário local (valor de <input type="datetime-local">). */
export function paraInputLocal(data) {
  const d = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "AAAA-MM-DDTHH:MM" (horário local) -> ISO em UTC, ou null. */
export function inputLocalParaIso(valor) {
  const texto = String(valor || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(texto)) return null;
  const d = new Date(texto);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Primeiro horário aceito: agora + antecedência, arredondado para os próximos 15 min. */
export function minimoAgendamento(antecedenciaHoras = 0, agora = new Date()) {
  const d = new Date(agora.getTime() + Math.max(0, Number(antecedenciaHoras) || 0) * 3600000);
  d.setSeconds(0, 0);
  const resto = d.getMinutes() % 15;
  if (resto) d.setMinutes(d.getMinutes() + (15 - resto));
  return d;
}

/** Confere a data escolhida no catálogo. Retorna { ok, iso, erro }. */
export function validarAgendamento(valorInput, opcoes, agora = new Date()) {
  const { modo, antecedencia_horas } = normalizarOpcoesAgendamento(opcoes);
  if (modo === "desligado") return { ok: true, iso: null };
  const iso = inputLocalParaIso(valorInput);
  if (!iso) {
    return modo === "obrigatorio"
      ? { ok: false, iso: null, erro: "Escolha a data e o horário de retirada." }
      : { ok: true, iso: null };
  }
  const minimo = minimoAgendamento(antecedencia_horas, agora);
  // mesma regra do servidor: agora + antecedência, com tolerância de 10 min
  if (new Date(iso).getTime() < agora.getTime() + antecedencia_horas * 3600000 - 10 * 60000) {
    return { ok: false, iso: null, erro: `Escolha um horário a partir de ${formatarAgendamento(minimo)}.` };
  }
  if (new Date(iso).getTime() > agora.getTime() + 120 * 86400000) {
    return { ok: false, iso: null, erro: "Escolha uma data em até 120 dias." };
  }
  return { ok: true, iso };
}

/** "sex, 25/12 às 15:00" */
export function formatarAgendamento(valor) {
  if (!valor) return "";
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
  return `${dia} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Retirada" ou "Entrega", conforme o pedido. */
export function rotuloAgendamento(pedido) {
  return pedido?.forma_entrega === "entrega" || pedido?.modalidade === "delivery" ? "Entrega" : "Retirada";
}

/** "hoje" | "amanha" | "atrasado" | "futuro" | null — para destacar no painel. */
export function situacaoAgendamento(valor, agora = new Date()) {
  if (!valor) return null;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() < agora.getTime()) return "atrasado";
  const chave = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (chave(d) === chave(agora)) return "hoje";
  const amanha = new Date(agora);
  amanha.setDate(amanha.getDate() + 1);
  if (chave(d) === chave(amanha)) return "amanha";
  return "futuro";
}
