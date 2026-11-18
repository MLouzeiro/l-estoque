/**
 * money.js — aritmética monetária em centavos inteiros (decisão aprovada).
 * Regras:
 *  - toCents aceita number finito ou string APENAS pt-BR (pontos = milhar, vírgula = decimal).
 *  - '1.234,56' -> 123456 | '1,5' -> 150 | '1.234' -> 123400 (regra única pt-BR).
 *  - null/NaN/vazio/formato inválido ('1.5') -> lança erro (nunca fallback silencioso).
 * Banco usa NUMERIC(12,2); no front NUNCA soma em float.
 */

export function toCents(v) {
  if (v === null || v === undefined) throw new Error(`money.toCents: valor nulo/ausente (${JSON.stringify(v)})`)
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`money.toCents: número inválido (${v})`)
    return Math.round(v * 100)
  }
  if (typeof v !== 'string') throw new Error(`money.toCents: tipo não suportado (${typeof v})`)

  let s = v.trim().replace(/^R\$\s*/i, '').replace(/\s/g, '')
  if (s === '') throw new Error('money.toCents: string vazia')

  if (s.includes(',')) {
    // pt-BR: pontos são milhar, vírgula é decimal
    s = s.replace(/\./g, '').replace(',', '.')
    if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error(`money.toCents: formato inválido (${v})`)
  } else {
    // sem vírgula: inteiro com pontos de milhar opcionais — '1.234' = mil;
    // '1.5' é ambíguo e REJEITADO (use 1,5 para decimal)
    if (!/^-?\d+(\.\d{3})*$/.test(s)) throw new Error(`money.toCents: formato inválido (${v}) — use vírgula decimal`)
    s = s.replace(/\./g, '')
  }
  const n = Number(s)
  if (!Number.isFinite(n)) throw new Error(`money.toCents: valor inválido (${v})`)
  return Math.round(n * 100)
}

export function fromCents(centavos) {
  if (!Number.isInteger(centavos)) throw new Error(`money.fromCents: esperado inteiro de centavos (${centavos})`)
  return centavos / 100
}

export function sumCents(lista) {
  if (!Array.isArray(lista)) throw new Error('money.sumCents: esperado array')
  return lista.reduce((acc, v) => acc + toCents(v), 0)
}

export function centsToBRL(centavos) {
  if (!Number.isInteger(centavos)) throw new Error(`money.centsToBRL: esperado inteiro de centavos (${centavos})`)
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
