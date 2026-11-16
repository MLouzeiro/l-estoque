// Cálculos monetários em centavos (inteiro) — fonte única de aritmética de dinheiro.
// Banco usa NUMERIC(12,2); no front NUNCA soma em float.

export function toCents(valor) {
  if (valor === null || valor === undefined || valor === '') {
    throw new Error(`toCents: valor ausente/inválido (${JSON.stringify(valor)})`)
  }
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) throw new Error(`toCents: número não finito (${valor})`)
    return Math.round(valor * 100)
  }
  if (typeof valor === 'string') {
    let s = valor.trim().replace(/\s|R\$/gi, '')
    if (!s) throw new Error('toCents: string vazia')
    const temVirgula = s.includes(',')
    const temPonto = s.includes('.')
    if (temVirgula && temPonto) s = s.replace(/\./g, '').replace(',', '.')
    else if (temVirgula) s = s.replace(',', '.')
    const n = Number(s)
    if (!Number.isFinite(n)) throw new Error(`toCents: valor inválido (${JSON.stringify(valor)})`)
    return Math.round(n * 100)
  }
  throw new Error(`toCents: tipo não suportado (${typeof valor})`)
}

export function fromCents(centavos) {
  if (!Number.isInteger(centavos)) {
    throw new Error(`fromCents: esperado inteiro de centavos, recebido (${centavos})`)
  }
  return centavos / 100
}

export function sumCents(lista) {
  if (!Array.isArray(lista)) throw new Error('sumCents: esperado array')
  return lista.reduce((acc, v) => acc + toCents(v), 0)
}

export function centsToBRL(centavos) {
  if (!Number.isInteger(centavos)) {
    throw new Error(`centsToBRL: esperado inteiro de centavos, recebido (${centavos})`)
  }
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
