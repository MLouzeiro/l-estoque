// Adaptador Financeiro -> Saúde Financeira (ambiente Empresa).
// Fonte única: titulos + titulo_baixas carregados por financeiroResumo.
// O motor da Saúde recebe valores em REAIS e converte para centavos internamente.
import { indicadoresEmpresa } from './financeiroIndicadores'
import { indexarBaixas } from './financeiroCalculos'
import { diaFortaleza } from '../../utils/data'

export const CONTA_EMPRESA_ID = 'financeiro-empresa-caixa'

const reais = (cents) => Math.round(Number(cents) || 0) / 100
const dia = (v) => (v ? String(v).slice(0, 10) : null)
const categoria = (t) => t.categoriaNome || t.grupoDre || 'Outros'
const classificacao = (t) => (t.grupoDre === 'despesa_fixa' ? 'fixa' : 'variavel')
const descricao = (t) => t.descricao || t.contraparte || 'Lançamento do Financeiro'

function transacaoDeBaixa(b, t) {
  return {
    id: `baixa:${b.id}`,
    tipo: t.tipo === 'receita' ? 'receita' : 'despesa',
    valor: reais(b.valor),
    data: dia(b.data),
    efetivada: true,
    descricao: descricao(t),
    categoria: categoria(t),
    classificacao: t.tipo === 'receita' ? undefined : classificacao(t),
    fonte: 'recorrente',
    origem: t.origem || 'financeiro',
    conta_id: null,
    titulo_id: t.id,
    titulo_status: t.status,
    contraparte: t.contraparte || null,
    origem_id: t.origemId || null,
    contrato_id: t.contratoId || null,
  }
}

function transacaoDeTitulo(t, restante, hoje) {
  return {
    id: `titulo:${t.id}`,
    tipo: t.tipo === 'receita' ? 'receita' : 'despesa',
    valor: reais(restante),
    data: dia(t.vencimento) || dia(t.competencia) || hoje,
    efetivada: false,
    descricao: descricao(t),
    categoria: categoria(t),
    classificacao: t.tipo === 'receita' ? undefined : classificacao(t),
    fonte: 'temporaria',
    origem: t.origem || 'financeiro',
    conta_id: null,
    titulo_id: t.id,
    titulo_status: t.status,
    contraparte: t.contraparte || null,
    origem_id: t.origemId || null,
    contrato_id: t.contratoId || null,
  }
}

export function adaptarFinanceiroParaSaude(fin, { de, ate } = {}) {
  const hoje = diaFortaleza()
  const indicadores = indicadoresEmpresa(fin, { de, ate })
  const titulos = fin?.titulos || []
  const baixas = (fin?.baixas || []).filter((b) => !b.estornada && b.data)
  const idx = indexarBaixas(baixas)
  const porId = new Map(titulos.map((t) => [t.id, t]))

  const transacoes = []
  for (const b of baixas) {
    const t = porId.get(b.tituloId)
    if (t) transacoes.push(transacaoDeBaixa(b, t))
  }

  for (const t of titulos) {
    if (t.status === 'cancelado') continue
    const pago = idx.resumo.get(t.id)?.pago || 0
    const restante = t.valor - pago
    if (restante > 0) transacoes.push(transacaoDeTitulo(t, restante, hoje))
  }

  const saldoContas = reais(indicadores.saldoContas)
  const entradaMes = reais(indicadores.recebido)

  return {
    contas: [{
      id: CONTA_EMPRESA_ID,
      nome: 'Caixa da empresa',
      tipo: 'conta_corrente',
      saldo_inicial: saldoContas,
      saldo_atual: saldoContas,
    }],
    transacoes,
    dividas: [],
    metas: [],
    orcamentos: [],
    indicadores,
    financeiro: fin,
    espaco: {
      id: `empresa:${fin?.resumo?.organizacao_id || 'financeiro'}`,
      tipo: 'empresarial',
      nome: 'Empresa (Louzeiro TI)',
      renda_referencia: entradaMes,
    },
  }
}
