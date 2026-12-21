import { toCents, centsToBRL } from '../../utils/money'

export { centsToBRL }

const cent = (v) => {
  if (v === null || v === undefined || v === '') return 0
  try { return toCents(v) } catch { return 0 }
}
const pos = (c) => Math.max(0, Math.round(Number(c) || 0))
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100

export const TABELAS_IR = {
  2026: {
    mensal: {
      faixas: [
        { ate: 242880, aliquota: 0, deducao: 0 },
        { ate: 282665, aliquota: 7.5, deducao: 18216 },
        { ate: 375105, aliquota: 15, deducao: 39416 },
        { ate: 466468, aliquota: 22.5, deducao: 67549 },
        { ate: Infinity, aliquota: 27.5, deducao: 90873 },
      ],
      deducaoDependente: 18959,
      descontoSimplificado: 60720,
      reducao: { limite1: 500000, valor1: 31289, limite2: 735000, base: 97862, fator: 0.133145 },
    },
    anual: {
      faixas: [
        { ate: 2914560, aliquota: 0, deducao: 0 },
        { ate: 3391980, aliquota: 7.5, deducao: 218592 },
        { ate: 4501260, aliquota: 15, deducao: 472991 },
        { ate: 5597616, aliquota: 22.5, deducao: 810585 },
        { ate: Infinity, aliquota: 27.5, deducao: 1090466 },
      ],
      deducaoDependente: 227508,
      descontoSimplificado: 1764000,
      limiteEducacao: 356150,
      reducao: { limite1: 6000000, valor1: 269415, limite2: 8820000, base: 842973, fator: 0.095575 },
    },
  },
  2025: {
    mensal: {
      faixas: [
        { ate: 225920, aliquota: 0, deducao: 0 },
        { ate: 282665, aliquota: 7.5, deducao: 16944 },
        { ate: 375105, aliquota: 15, deducao: 38144 },
        { ate: 466468, aliquota: 22.5, deducao: 66277 },
        { ate: Infinity, aliquota: 27.5, deducao: 89600 },
      ],
      deducaoDependente: 18959,
      descontoSimplificado: 56480,
    },
    anual: {
      faixas: [
        { ate: 2696320, aliquota: 0, deducao: 0 },
        { ate: 3391980, aliquota: 7.5, deducao: 202224 },
        { ate: 4501260, aliquota: 15, deducao: 456623 },
        { ate: 5597616, aliquota: 22.5, deducao: 794217 },
        { ate: Infinity, aliquota: 27.5, deducao: 1074000 },
      ],
      deducaoDependente: 227508,
      descontoSimplificado: 1675434,
      limiteEducacao: 356150,
    },
  },
}

export function tabelaDoAno(ano) {
  const a = Number(ano) || 2026
  return { ano: TABELAS_IR[a] ? a : 2026, ...(TABELAS_IR[a] || TABELAS_IR[2026]) }
}

export function aplicarTabela(baseCents, tabela) {
  const base = pos(baseCents)
  const faixa = tabela.faixas.find((f) => base <= f.ate) || tabela.faixas[tabela.faixas.length - 1]
  const imposto = Math.max(0, Math.round((base * faixa.aliquota) / 100) - faixa.deducao)
  return { faixa, aliquota: faixa.aliquota, deducao: faixa.deducao, imposto }
}

export function reducaoMensal(rendimentoCents, tabela) {
  const r = tabela?.reducao
  if (!r) return 0
  const rend = pos(rendimentoCents)
  if (rend <= r.limite1) return r.valor1
  if (rend >= r.limite2) return 0
  return Math.max(0, Math.round(r.base - r.fator * rend))
}

export function reducaoAnual(rendimentoCents, tabela) {
  const r = tabela?.reducao
  if (!r) return 0
  const rend = pos(rendimentoCents)
  if (rend <= r.limite1) return r.valor1
  if (rend >= r.limite2) return 0
  return Math.max(0, Math.round(r.base - r.fator * rend))
}

export function agregarCorridas(corridas) {
  const vazio = () => ({
    corridas: 0, bruto: 0, gorjeta: 0, taxa: 0, combustivel: 0,
    manutencao: 0, outrosCustos: 0, custos: 0, liquido: 0, base: 0, km: 0, horas: 0,
  })
  const total = vazio()
  const porMes = new Map()
  for (const c of corridas || []) {
    const mes = c.data ? String(c.data).slice(0, 7) : null
    if (!mes) continue
    const linha = porMes.get(mes) || vazio()
    const bruto = cent(c.valor_bruto)
    const gorjeta = cent(c.gorjeta)
    const taxa = cent(c.taxa_plataforma)
    const combustivel = cent(c.combustivel)
    const manutencao = cent(c.manutencao)
    const outrosCustos = cent(c.outros_custos)
    const custos = combustivel + manutencao + outrosCustos
    const liquido = bruto + gorjeta - taxa
    for (const alvo of [total, linha]) {
      alvo.corridas += 1
      alvo.bruto += bruto
      alvo.gorjeta += gorjeta
      alvo.taxa += taxa
      alvo.combustivel += combustivel
      alvo.manutencao += manutencao
      alvo.outrosCustos += outrosCustos
      alvo.custos += custos
      alvo.liquido += liquido
      alvo.base += liquido - custos
      alvo.km += Number(c.km) || 0
      alvo.horas += Number(c.horas) || 0
    }
    porMes.set(mes, linha)
  }
  return { total, porMes }
}

// Rendas extras tributáveis: receitas lançadas no Meu Dinheiro que não são
// corridas de aplicativo e não são rendas já tratadas à parte (CLT, dividendos,
// presentes). Entram no carnê-leão do mês e nos rendimentos do ajuste anual.
export const RENDAS_EXTRAS_NAO_TRIBUTAVEIS = ['Salário', 'Dividendos', 'Presente']

export function agregarOutrasRendas(transacoes = [], { ano } = {}) {
  let total = 0
  const porMes = new Map()
  for (const t of transacoes || []) {
    if (!t || t.tipo !== 'receita' || t.corrida_id || t.efetivada === false) continue
    const categoria = String(t.categoria || 'Outros')
    if (RENDAS_EXTRAS_NAO_TRIBUTAVEIS.some((c) => c.toLowerCase() === categoria.toLowerCase())) continue
    const data = String(t.data || '')
    if (ano && data.slice(0, 4) !== String(ano)) continue
    const valor = cent(t.valor)
    if (valor <= 0) continue
    total += valor
    const mes = data.slice(0, 7)
    porMes.set(mes, (porMes.get(mes) || 0) + valor)
  }
  return { total, porMes }
}

export function calcularCarneLeaoAgregado(agregado, {
  tabela, aplicarReducao = true, dependentes = 0, outrasDeducoesCents = 0,
  rendimentoExtraCents = 0, despesasExtraCents = 0,
} = {}) {
  const t = tabela || tabelaDoAno(2026).mensal
  const rendimentoUber = pos(agregado?.bruto) + pos(agregado?.gorjeta)
  const rendimento = rendimentoUber + pos(rendimentoExtraCents)
  const deducoesLegais = pos(agregado?.taxa) + pos(agregado?.custos) +
    pos(despesasExtraCents) +
    pos(outrasDeducoesCents) + pos(dependentes) * t.deducaoDependente
  const descontoSimplificado = pos(t.descontoSimplificado)
  const baseCompleta = Math.max(0, rendimento - deducoesLegais)
  const baseSimplificada = Math.max(0, rendimento - descontoSimplificado)
  const usarSimplificado = baseSimplificada < baseCompleta
  const base = usarSimplificado ? baseSimplificada : baseCompleta
  const despesas = Math.max(0, rendimento - base)
  const calc = aplicarTabela(base, t)
  const reducaoSobreImposto = aplicarReducao ? Math.min(calc.imposto, reducaoMensal(rendimento, t)) : 0
  const imposto = Math.max(0, calc.imposto - reducaoSobreImposto)
  return {
    rendimento, rendimentoUber, despesas, base, deducoesLegais, descontoSimplificado,
    baseCompleta, baseSimplificada, usarSimplificado,
    impostoTabela: calc.imposto, reducao: reducaoSobreImposto, imposto,
    aliquota: calc.aliquota,
  }
}

export function calcularIrAnual({
  rendaClt = 0, irrfClt = 0, previdencia = 0, dependentes = 0, instrucao = 0,
  saude = 0, pensao = 0, outrasDeducoes = 0, uberBruto = 0, uberDespesas = 0,
  outrasRendasBruto = 0, outrasRendasDespesas = 0,
  carneLeaoPago = 0, tabela, regime = 'auto',
} = {}) {
  const t = tabela || tabelaDoAno(2026).anual
  const outrasRendas = cent(outrasRendasBruto)
  const rendimentos = cent(rendaClt) + cent(uberBruto) + outrasRendas
  const dependentesCents = pos(dependentes) * t.deducaoDependente
  const instrucaoAplicavel = Math.min(cent(instrucao), t.limiteEducacao ?? cent(instrucao))
  const deducoesCompletas = cent(previdencia) + dependentesCents + instrucaoAplicavel +
    cent(saude) + cent(pensao) + cent(outrasDeducoes) + cent(uberDespesas) + cent(outrasRendasDespesas)
  const baseCompleta = Math.max(0, rendimentos - deducoesCompletas)
  const descontoSimplificado = Math.min(Math.round(rendimentos * 0.2), t.descontoSimplificado)
  const baseSimplificada = Math.max(0, rendimentos - descontoSimplificado)
  const usarSimplificado = regime === 'simplificado' ||
    (regime !== 'completo' && baseSimplificada <= baseCompleta)
  const base = usarSimplificado ? baseSimplificada : baseCompleta
  const calc = aplicarTabela(base, t)
  const reducaoSobreImposto = Math.min(calc.imposto, reducaoAnual(rendimentos, t))
  const impostoDevido = Math.max(0, calc.imposto - reducaoSobreImposto)
  const jaPago = cent(irrfClt) + cent(carneLeaoPago)
  const saldo = impostoDevido - jaPago
  return {
    rendimentos, outrasRendas, deducoesCompletas, baseCompleta, descontoSimplificado, baseSimplificada,
    usarSimplificado, base, impostoTabela: calc.imposto, reducao: reducaoSobreImposto,
    impostoDevido, jaPago, saldo,
    aliquota: calc.aliquota,
    efetivaPct: rendimentos > 0 ? r2((impostoDevido / rendimentos) * 100) : 0,
  }
}

export function dataVencimentoCarneLeao(mes) {
  const [y, m] = String(mes || '').split('-').map(Number)
  if (!y || !m) return null
  const d = new Date(y, m + 1, 1)
  d.setDate(0)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const LIMITE_MEI = {
  anual: 8100000,
  tolerancia: 9720000,
}

export function calcularMei({ faturamentoBruto = 0, dasMensalCents = 0, mesesDas = 12 } = {}) {
  const faturamento = pos(faturamentoBruto)
  const dasMensal = pos(dasMensalCents)
  const meses = Math.min(12, Math.max(0, Math.floor(Number(mesesDas) || 0)))
  const limite = LIMITE_MEI.anual
  const excedente = Math.max(0, faturamento - limite)
  return {
    faturamento, dasMensal, mesesDas: meses,
    dasAnual: dasMensal * meses,
    limite, limiteTolerancia: LIMITE_MEI.tolerancia,
    excedente,
    dentroDoLimite: faturamento <= limite,
    dentroDaTolerancia: faturamento <= LIMITE_MEI.tolerancia,
    irEstimado: 0,
  }
}

export function diagnosticarIr({ agregado, meses, anual, tabela, guias = {}, mei = null, outrasRendas = 0 } = {}) {
  const achados = []
  const add = (severidade, titulo, detalhe) => achados.push({ severidade, titulo, detalhe })
  const total = agregado?.total || {}
  const corridas = Number(total.corridas) || 0
  const outrasRendasCents = pos(outrasRendas)

  if (mei) {
    const faturamento = Number(mei.faturamento) || 0
    if (faturamento > 0) {
      if (Number(mei.excedente) > 0) {
        if (mei.dentroDaTolerancia) {
          add('alerta', 'Faturamento acima do limite do MEI',
            `Excedente de ${centsToBRL(mei.excedente)} sobre ${centsToBRL(mei.limite)}. Pode ser necessário DAS complementar; confirme com um contador.`)
        } else {
          add('critico', 'Faturamento acima da tolerância do MEI',
            `Excedente de ${centsToBRL(mei.excedente)}. Avalie a migração para ME; o MEI pode ser desenquadrado.`)
        }
      } else if (faturamento >= Math.round(mei.limite * 0.8)) {
        add('alerta', 'Próximo do limite do MEI',
          `Faturamento de ${centsToBRL(faturamento)} em relação ao limite de ${centsToBRL(mei.limite)}.`)
      }
      add('info', 'DAS estimado',
        `${mei.mesesDas} × ${centsToBRL(mei.dasMensal)} = ${centsToBRL(mei.dasAnual)}. O DAS é fixo e não depende do faturamento; confirme o valor no Simples Nacional.`)
      add('ok', 'IR sobre o faturamento do MEI',
        'O MEI não recolhe carnê-leão sobre o faturamento. O lucro distribuído é isento dentro dos limites legais, mas a renda deve ser declarada no IRPF.')
    } else {
      add('info', 'Nenhuma corrida registrada no ano',
        'Lance as corridas ou importe o extrato para acompanhar o limite do MEI e o DAS.')
    }
  } else if (Number(total.liquido) || 0) {
    if (Number(total.custos) === 0) {
      add('alerta', 'Custos da atividade não informados',
        'Nenhum combustível ou manutenção foi registrado. Esses valores podem reduzir legalmente a base do carnê-leão; guarde comprovantes.')
    }
    if (Number(total.taxa) === 0) {
      add('info', 'Taxa da plataforma não informada',
        'Se a Uber retém comissão, informe a taxa para apurar corretamente a receita líquida e a despesa dedutível.')
    }
    if (Number(total.km) > 0 && Number(total.custos) > 0) {
      const custoKm = r2((Number(total.custos) / 100) / Number(total.km))
      add('info', 'Custo por quilômetro', `Seu custo médio registrado é ${custoKm.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} por km.`)
    }
  } else {
    add('info', 'Nenhuma corrida registrada no ano',
      'Lance as corridas ou importe o extrato para o cálculo do carnê-leão e do ajuste anual.')
  }

  if (!mei) {
    const comImposto = (meses || []).filter((m) => m.carneLeao.imposto > 0)
    if (comImposto.length) {
      const totalImposto = comImposto.reduce((acc, m) => acc + m.carneLeao.imposto, 0)
      const emAberto = comImposto.filter((m) => !guias[m.mes]?.pago_em)
      add(emAberto.length ? 'alerta' : 'ok', 'Carnê-leão mensal',
        `${comImposto.length} mês(es) com imposto, total ${centsToBRL(totalImposto)}. ` +
        (emAberto.length ? `${emAberto.length} guia(s) sem pagamento registrado.` : 'Todas as guias estão marcadas como pagas.'))
      for (const m of emAberto.slice(0, 3)) {
        add('alerta', `Guia de ${m.mes} em aberto`,
          `Vencimento estimado em ${dataVencimentoCarneLeao(m.mes)}. DARF código 0190.`)
      }
    }
  }

  if (anual) {
    if (anual.rendimentos > 0 && anual.impostoDevido === 0) {
      add('ok', 'Imposto anual estimado zerado',
        'Com os dados informados, o ajuste anual não apura imposto devido. Confira as deduções e a tabela vigente.')
    }
    if (anual.saldo > 0) {
      add('critico', 'Possível imposto a pagar no ajuste anual',
        `Estimativa de ${centsToBRL(anual.saldo)} a pagar após descontar IRRF e carnê-leão.`)
    } else if (anual.saldo < 0) {
      add('oportunidade', 'Possível restituição no ajuste anual',
        `Estimativa de ${centsToBRL(Math.abs(anual.saldo))} a restituir, se os dados estiverem corretos.`)
    }
    if (anual.usarSimplificado) {
      add('info', 'Modelo simplificado mais vantajoso',
        'A comparação entre deduções legais e desconto simplificado indica o modelo simplificado nesta simulação.')
    } else {
      add('info', 'Deduções legais mais vantajosas',
        'A comparação indica que deduzir previdência, dependentes, saúde, educação e custos da atividade reduz mais o imposto.')
    }
  }

  if (Number(cent(anual?.rendimentos)) > 0 && corridas > 0) {
    if (mei) {
      add('info', 'Múltiplas fontes de renda',
        'O salário CLT entra no ajuste anual como rendimento tributável; a renda do MEI é declarada separadamente e não passa pelo carnê-leão.')
    } else {
      add('info', 'Múltiplas fontes de renda',
        'Salário e Uber entram no mesmo ajuste anual. A redução mensal aplicada em cada fonte isoladamente pode exigir complementação na declaração.')
    }
  }

  if (outrasRendasCents > 0) {
    add('info', 'Rendas extras tributáveis',
      `${centsToBRL(outrasRendasCents)} em receitas fora do Uber (freelance, renda extra e outros). ` +
      'Elas entram no carnê-leão do mês de recebimento e nos rendimentos tributáveis da declaração anual; guarde os recibos.')
  }

  add('info', 'Estimativa, não substitui contador',
    `Cálculo baseado na tabela de ${tabela?.ano || 2026}. Confirme os valores e sua situação fiscal com a Receita Federal ou um contador.`)

  const ordem = { critico: 0, alerta: 1, oportunidade: 2, ok: 3, info: 4 }
  return achados.sort((a, b) => ordem[a.severidade] - ordem[b.severidade])
}

export function rotuloMes(mes) {
  const [y, m] = String(mes || '').split('-').map(Number)
  if (!y || !m) return String(mes || '')
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${nomes[m - 1]}/${String(y).slice(2)}`
}
