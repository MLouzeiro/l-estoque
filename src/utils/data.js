// Datas em America/Fortaleza — nunca usar toISOString() para comparar dia/mês.
export const FUSO = 'America/Fortaleza'

const fmtDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
})

// 'YYYY-MM-DD' de hoje (ou de um Date/timestamptz) no fuso de Fortaleza
export function diaFortaleza(data = new Date()) {
  const d = data instanceof Date ? data : new Date(data)
  if (Number.isNaN(d.getTime())) throw new Error(`diaFortaleza: data inválida (${data})`)
  return fmtDia.format(d) // en-CA = ISO curto
}

// 'YYYY-MM' (competência) no fuso de Fortaleza
export function mesFortaleza(data = new Date()) {
  return diaFortaleza(data).slice(0, 7)
}
