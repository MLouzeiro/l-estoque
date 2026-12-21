// Agente Contador: transforma os numeros da aba Uber & IR em um relatorio
// explicativo, checklist de documentos, roteiro para a declaracao e respostas
// a duvidas comuns. Orientacao educativa; nao substitui contador/Receita.

import { centsToBRL } from '../../utils/money'
import { rotuloMes, dataVencimentoCarneLeao } from './irCalculos'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))

function resumo(ctx = {}) {
  const agregado = ctx.agregado || {}
  const total = agregado.total || {}
  const outrasRendas = ctx.outrasRendas?.total || 0
  const meses = ctx.meses || []
  const guias = ctx.guias || {}
  const anual = ctx.anual || {}
  const mei = ctx.mei || null
  const ehMei = Boolean(ctx.ehMei ?? (ctx.config?.regime === 'mei'))
  const totalMensal = meses.reduce((acc, m) => acc + (m.carneLeao?.imposto || 0), 0)
  const rendimentoMensal = meses.reduce((acc, m) => acc + (m.carneLeao?.rendimento || 0), 0)
  const guiasAbertas = meses
    .filter((m) => (m.carneLeao?.imposto || 0) > 0 && !guias[String(m.mesNum)]?.pago_em)
    .map((m) => ({
      mes: m.mes,
      imposto: m.carneLeao.imposto,
      vencimento: m.vencimento || dataVencimentoCarneLeao(m.mes),
    }))
  const conta = (v) => Number(v) || 0
  const config = ctx.config || {}
  const clt = Math.round(conta(config.renda_clt_anual) * 100)
  const irrf = Math.round(conta(config.irrf_clt_anual) * 100)
  return {
    ano: ctx.ano || '',
    ehMei,
    corridas: Number(total.corridas) || 0,
    uberBruto: (Number(total.bruto) || 0) + (Number(total.gorjeta) || 0),
    uberCustos: (Number(total.taxa) || 0) + (Number(total.custos) || 0),
    outrasRendas,
    outrasRendasPorMes: ctx.outrasRendas?.porMes || new Map(),
    meses,
    rendimentoMensal,
    totalMensal,
    guiasAbertas,
    guiasPagas: meses.filter((m) => guias[String(m.mesNum)]?.pago_em).length,
    anual,
    mei,
    clt,
    irrf,
    diagnostico: ctx.diagnosticos || [],
    temDeducoes: [config.previdencia_anual, config.instrucao_anual, config.saude_anual,
      config.pensao_anual, config.outras_deducoes_anual].some((v) => conta(v) > 0) ||
      conta(config.dependentes) > 0,
  }
}

function documentoChecklist(r) {
  const itens = [
    { id: 'informe', item: 'Informe de rendimentos da empresa/INSS', dica: 'Obrigatório se houve vínculo CLT ou benefício do INSS.', relevante: r.clt > 0 },
    { id: 'extratos', item: 'Extratos mensais da Uber/99 (ou recibos de corridas)', dica: 'Use os extratos para conferir bruto, gorjetas e taxas.', relevante: r.corridas > 0 },
    { id: 'extras', item: 'Recibos e notas das rendas extras', dica: 'Freelas, aluguéis e serviços recebidos de pessoa física.', relevante: r.outrasRendas > 0 },
    { id: 'custos', item: 'Notas de combustível, manutenção e outros custos do veículo', dica: 'Reduzem a base do carnê-leão; guarde por 5 anos.', relevante: r.corridas > 0 },
    { id: 'deducoes', item: 'Comprovantes de previdência, saúde, educação, pensão e dependentes', dica: 'Saúde e educação exigem recibo/nome do beneficiário.', relevante: r.temDeducoes },
    { id: 'darf', item: 'DARFs do carnê-leão (código 0190) pagos no ano', dica: 'Informe os valores pagos para abater do imposto anual.', relevante: r.totalMensal > 0 || r.guiasAbertas.length > 0 || r.guiasPagas > 0 },
    { id: 'das', item: 'Guias DAS do MEI pagas', dica: 'O DAS é despesa do MEI e não deduz do IRPF pessoal.', relevante: r.ehMei },
    { id: 'bens', item: 'Extratos de contas, investimentos, imóveis e veículos em 31/12', dica: 'Declare bens e direitos pelo custo de aquisição.', relevante: true },
    { id: 'ano-anterior', item: 'Cópia da declaração do ano anterior e recibo', dica: 'Facilita importar bens, dívidas e dados cadastrais.', relevante: true },
  ]
  return itens.filter((i) => i.relevante).map(({ id, item, dica }) => ({ id, item, dica }))
}

function roteiroDeclaracao(r) {
  const modelo = r.anual?.usarSimplificado ? 'simplificado' : 'completo'
  const passos = [
    'Reúna os documentos do checklist e confira os totais com os relatórios desta aba.',
    `Baixe o programa oficial do IRPF ${r.ano || ''} no site da Receita Federal (ou use o Meu Imposto de Renda) e importe a declaração do ano anterior.`,
    'Em "Rendimentos Tributáveis Recebidos de Pessoa Jurídica", informe salário e IRRF quando houver vínculo CLT.',
    'Em "Rendimentos Tributáveis Recebidos de Pessoa Física/Exterior", lance mês a mês o carnê-leão do Uber e as rendas extras, com as despesas dedutíveis.',
  ]
  if (r.ehMei) {
    passos.push('Como MEI, declare o faturamento e o lucro distribuído em "Rendimentos Isentos e Não Tributáveis" (respeitando os limites legais); não lance o faturamento como rendimento tributável.')
  } else if (r.corridas > 0) {
    passos.push('Confira em "Imposto Pago" os DARFs 0190 do carnê-leão já recolhidos para abater do imposto devido.')
  }
  passos.push(
    'Lance as deduções legais (previdência, dependentes, saúde, educação, pensão) e compare o modelo completo com o simplificado; o programa indica o mais vantajoso.',
    `Nesta simulação, o modelo ${modelo} foi o mais vantajoso. Revise os valores antes de confirmar.`,
    'Em "Bens e Direitos", atualize saldos, investimentos, imóveis e veículos em 31/12.',
    'Confira o resumo da declaração: se houver imposto a pagar, escolha cota única ou parcelas e gere o DARF; se houver restituição, informe a conta bancária.',
    'Transmita a declaração, salve o recibo e guarde documentos e DARFs por pelo menos 5 anos.',
    'O prazo legal costuma ser até o último dia útil de maio; declarar após o prazo gera multa mínima. Confirme as datas no site da Receita Federal.',
  )
  return passos
}

export function gerarRelatorioContador(ctx = {}) {
  const r = resumo(ctx)
  const secoes = []
  const a = r.anual || {}

  secoes.push({
    titulo: 'Perfil e regime',
    linhas: [
      { rotulo: 'Ano-calendário', valor: String(r.ano || '—') },
      { rotulo: 'Regime', valor: r.ehMei ? 'MEI (DAS)' : 'Autônomo (carnê-leão)' },
      { rotulo: 'Corridas registradas', valor: String(r.corridas) },
    ],
  })

  secoes.push({
    titulo: 'Rendimentos tributáveis',
    linhas: [
      { rotulo: 'Uber bruto + gorjetas', valor: fmt(r.uberBruto) },
      { rotulo: 'Outras rendas extras', valor: fmt(r.outrasRendas) },
      { rotulo: 'Salário CLT (informado)', valor: fmt(r.clt) },
      { rotulo: 'Total de rendimentos (anual)', valor: fmt(a.rendimentos || 0), destaque: true },
    ],
  })

  secoes.push({
    titulo: 'Custos e deduções',
    linhas: [
      { rotulo: 'Taxa da plataforma + custos', valor: fmt(r.uberCustos) },
      { rotulo: 'Deduções legais informadas', valor: fmt(a.deducoesCompletas || 0) },
      { rotulo: 'Desconto simplificado', valor: fmt(a.descontoSimplificado || 0) },
      { rotulo: 'Modelo mais vantajoso', valor: a.usarSimplificado ? 'Simplificado' : 'Completo' },
    ],
  })

  const linhasMensais = r.meses
    .filter((m) => (m.carneLeao?.imposto || 0) > 0 || (m.carneLeao?.rendimento || 0) > 0)
    .map((m) => ({
      rotulo: `${rotuloMes(m.mes)}${m.extraMes ? ' (inclui renda extra)' : ''}`,
      valor: `${fmt(m.carneLeao.rendimento)} · imposto ${fmt(m.carneLeao.imposto)}`,
    }))
  secoes.push({
    titulo: 'Carnê-leão mensal',
    linhas: [
      { rotulo: 'Rendimento mensal somado', valor: fmt(r.rendimentoMensal) },
      { rotulo: 'Imposto mensal estimado', valor: fmt(r.totalMensal), destaque: r.totalMensal > 0 },
      { rotulo: 'Guias em aberto', valor: String(r.guiasAbertas.length) },
      ...linhasMensais,
    ],
  })

  secoes.push({
    titulo: 'Ajuste anual',
    linhas: [
      { rotulo: 'Base de cálculo', valor: fmt(a.base || 0) },
      { rotulo: 'Imposto devido', valor: fmt(a.impostoDevido || 0) },
      { rotulo: 'Já pago (IRRF + carnê-leão)', valor: fmt(a.jaPago || 0) },
      {
        rotulo: (a.saldo || 0) >= 0 ? 'Saldo a pagar' : 'Restituição estimada',
        valor: fmt(Math.abs(a.saldo || 0)),
        destaque: true,
      },
    ],
  })

  if (r.ehMei && r.mei) {
    secoes.push({
      titulo: 'MEI',
      linhas: [
        { rotulo: 'Faturamento bruto', valor: fmt(r.mei.faturamento) },
        { rotulo: 'Limite anual do MEI', valor: fmt(r.mei.limite) },
        { rotulo: 'Situação', valor: r.mei.dentroDoLimite ? 'Dentro do limite' : 'Acima do limite' },
        { rotulo: 'DAS anual estimado', valor: fmt(r.mei.dasAnual) },
      ],
    })
  }

  return {
    titulo: `Relatório do contador — ${r.ano || 'ano'}`,
    geradoEm: new Date().toISOString(),
    secoes,
    checklist: documentoChecklist(r),
    instrucoes: roteiroDeclaracao(r),
    alertas: r.diagnostico,
    aviso: 'Orientação educativa gerada com base nos dados lançados. Não substitui contador nem a legislação da Receita Federal.',
  }
}

const PERGUNTAS = [
  {
    id: 'obrigatoriedade',
    titulo: 'Preciso declarar?',
    teste: /obrigad|preciso declarar|quem declara|declarar\?/i,
    responder: (r) => `Depende dos limites anuais definidos pela Receita Federal (rendimentos tributáveis, rendimentos isentos, bens e operações). ` +
      `Neste ano você tem ${fmt((r.anual?.rendimentos) || 0)} em rendimentos tributáveis e ${fmt(r.outrasRendas)} em rendas extras. ` +
      'Se superar qualquer limite ou tiver bens/operações sujeitas, a declaração é obrigatória — confirme os limites vigentes no site da Receita.',
  },
  {
    id: 'carne-leao',
    titulo: 'Como funciona o carnê-leão?',
    teste: /carn[eê][- ]?le[aã]o|darf|0190|mensal|mensais/i,
    responder: (r) => `O carnê-leão é a apuração mensal do IR sobre rendimentos recebidos de pessoa física ou do exterior (Uber/99 e rendas extras). ` +
      `Nesta simulação o imposto mensal soma ${fmt(r.totalMensal)} em ${r.meses.filter((m) => (m.carneLeao?.imposto || 0) > 0).length} mês(es). ` +
      `Guias em aberto: ${r.guiasAbertas.length}. ` +
      (r.guiasAbertas.length
        ? `Próximo vencimento: ${rotuloMes(r.guiasAbertas[0].mes)} em ${r.guiasAbertas[0].vencimento} (DARF código 0190).`
        : 'Registre os pagamentos na aba Uber & IR para abater no ajuste anual.') +
      ' O vencimento é o último dia útil do mês seguinte ao recebimento.',
  },
  {
    id: 'mei',
    titulo: 'MEI e DAS',
    teste: /mei|das|simples|limite/i,
    responder: (r) => (r.ehMei && r.mei
      ? `No MEI, o faturamento (${fmt(r.mei.faturamento)}) é tributado pelo DAS (${fmt(r.mei.dasAnual)} estimado no ano) e não pelo carnê-leão. ` +
        `Limite anual: ${fmt(r.mei.limite)} — situação: ${r.mei.dentroDoLimite ? 'dentro do limite' : 'acima do limite'}. ` +
        'No IRPF, declare o lucro distribuído como rendimento isento dentro dos limites legais e os rendimentos CLT/rendas extras separadamente.'
      : 'O regime atual está como autônomo (carnê-leão). Se você é MEI, altere o regime na configuração de IR para recalcular o DAS e o limite de faturamento.'),
  },
  {
    id: 'deducoes',
    titulo: 'Deduções e modelo',
    teste: /dedu|sa[uú]de|educa|previd|dependente|pens[aã]o|completo|simplificado|modelo/i,
    responder: (r) => {
      const a = r.anual || {}
      return `Deduções legais somam ${fmt(a.deducoesCompletas || 0)} contra desconto simplificado de ${fmt(a.descontoSimplificado || 0)}. ` +
        `Nesta simulação o modelo ${a.usarSimplificado ? 'simplificado' : 'completo'} foi mais vantajoso. ` +
        'Deduzem-se previdência oficial, dependentes (conforme tabela), saúde e educação (com limites) e pensão judicial; custos do Uber também reduzem a base do carnê-leão.'
    },
  },
  {
    id: 'documentos',
    titulo: 'Documentos para guardar',
    teste: /documento|comprovante|nota|guarda|recibo|checklist/i,
    responder: (r) => {
      const lista = documentoChecklist(r).map((i) => `• ${i.item}`).join('\n')
      return `Separe e guarde por 5 anos:\n${lista}\nAnote os valores pagos de DARF 0190 e DAS para conferir com a declaração.`
    },
  },
  {
    id: 'saldo',
    titulo: 'Saldo, imposto ou restituição',
    teste: /restitu|saldo|pagar|imposto|quanto/i,
    responder: (r) => {
      const a = r.anual || {}
      const saldo = a.saldo || 0
      return saldo > 0
        ? `A estimativa indica ${fmt(saldo)} a pagar no ajuste anual, após IRRF e carnê-leão pagos (${fmt(a.jaPago || 0)}). ` +
          'Confira as deduções e escolha cota única ou parcelas no programa oficial.'
        : saldo < 0
          ? `A estimativa indica ${fmt(Math.abs(saldo))} a restituir, se os dados estiverem corretos. Informe conta bancária na declaração.`
          : 'Com os dados atuais não há imposto a pagar nem restituição estimada no ajuste anual.'
    },
  },
  {
    id: 'uber',
    titulo: 'Uber e deduções da atividade',
    teste: /uber|99|cabify|indrive|corrida|aplicativo/i,
    responder: (r) => `As corridas somam ${fmt(r.uberBruto)} de receita bruta e ${fmt(r.uberCustos)} de taxa/custos dedutíveis. ` +
      'Guarde notas de combustível, manutenção, lavagem e aluguel do veículo quando ligados à atividade; a taxa da plataforma é despesa obrigatória.',
  },
  {
    id: 'extras',
    titulo: 'Rendas extras',
    teste: /renda extra|freela|outras rendas|extra|aluguel/i,
    responder: (r) => `Você tem ${fmt(r.outrasRendas)} em rendas extras tributáveis (freelas, renda extra e outras receitas fora do Uber). ` +
      'Elas entram no carnê-leão do mês de recebimento e nos rendimentos tributáveis da declaração anual. Salário, dividendos e presentes não entram nesse total.',
  },
  {
    id: 'prazo',
    titulo: 'Prazo da declaração',
    teste: /prazo|quando|data|multa/i,
    responder: () => 'O prazo usual da declaração anual do IRPF é até o último dia útil de maio do ano seguinte ao ano-calendário. ' +
      'Após o prazo há multa mínima de R$ 165,74 (ou 1% do imposto devido ao mês, limitada a 20%). Confirme as datas oficiais no site da Receita Federal.',
  },
  {
    id: 'como-declarar',
    titulo: 'Como declarar passo a passo',
    teste: /como declarar|passo|programa|enviar|transmit|roteiro/i,
    responder: (r) => roteiroDeclaracao(r).map((p, i) => `${i + 1}. ${p}`).join('\n'),
  },
]

export const SUGESTOES_CONTADOR = PERGUNTAS.map((p) => p.titulo)

export function responderContador(pergunta, ctx = {}) {
  const texto = String(pergunta || '').trim()
  if (!texto) return { titulo: 'Dúvida', resposta: 'Digite uma pergunta sobre imposto, carnê-leão, MEI, deduções ou documentos.', id: 'vazio' }
  const r = resumo(ctx)
  const achar = PERGUNTAS.find((p) => p.teste.test(texto))
  if (achar) return { id: achar.id, titulo: achar.titulo, resposta: achar.responder(r) }
  return {
    id: 'geral',
    titulo: 'Resumo geral',
    resposta: `Ano ${r.ano || '—'} (${r.ehMei ? 'MEI' : 'autônomo'}): rendimentos de ${fmt(r.anual?.rendimentos || 0)}, ` +
      `carnê-leão mensal estimado de ${fmt(r.totalMensal)} e saldo anual de ${fmt(Math.abs(r.anual?.saldo || 0))} ` +
      `${(r.anual?.saldo || 0) >= 0 ? 'a pagar' : 'a restituir'}. ` +
      `Pergunte sobre: ${SUGESTOES_CONTADOR.join(', ')}.`,
  }
}
