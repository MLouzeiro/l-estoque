// FONTE ÚNICA do financeiro: lê titulos + titulo_baixas e orquestra os cálculos
// puros de financeiroCalculos.js. Dashboard, Financeiro, Relatórios e Contratos
// consomem ESTE service. Datas sempre em America/Fortaleza (utils/data).

import { supabase } from '../../lib/supabaseClient'
import { diaFortaleza, mesFortaleza } from '../../utils/data'
import {
  mapearTitulo, mapearBaixa, calcularResumoTitulos, calcularAging, calcularCaixaPeriodo,
  montarFluxoCaixa, saldoPorContaMes, calcularDre, calcularCmvPorMes,
  calcularProjecao, centsToBRL,
} from './financeiroCalculos'

export {
  calcularResumoTitulos, calcularAging, calcularCaixaPeriodo, montarFluxoCaixa, saldoPorContaMes,
  calcularDre, calcularCmvPorMes, calcularProjecao, mapearTitulo, mapearBaixa, centsToBRL,
}

export const hojeStr = () => diaFortaleza()
export const mesAtualStr = () => mesFortaleza()

// ---------------------------------------------------------------------------
// CARGA DE DADOS
// ---------------------------------------------------------------------------

export async function carregarFinanceiro(oid) {
  if (!oid) throw new Error('financeiro: organização não informada')

  const [
    rTitulos, rBaixas, rContas, rCategorias, rPendentes, rItens, rRec,
  ] = await Promise.all([
    supabase.from('titulos').select('*, financeiro_categorias(nome, grupo_dre), contas_financeiras(nome)')
      .eq('organizacao_id', oid).order('vencimento', { ascending: true }),
    supabase.from('titulo_baixas').select('*').eq('organizacao_id', oid)
      .order('data', { ascending: true }),
    supabase.from('contas_financeiras').select('*').eq('organizacao_id', oid).order('nome'),
    supabase.from('financeiro_categorias').select('*').eq('organizacao_id', oid).order('nome'),
    supabase.from('vendas').select('id, total, status').eq('organizacao_id', oid)
      .in('status', ['pendente', 'pendente_aprovacao', 'pendente_pagamento']),
    supabase.from('venda_itens').select('id, qtd, produto:produtos(custo), venda:vendas!inner(created_at, status)')
      .eq('organizacao_id', oid),
    supabase.from('recorrencias').select('*').eq('organizacao_id', oid),
  ])

  for (const [nome, r] of [
    ['titulos', rTitulos], ['titulo_baixas', rBaixas], ['contas_financeiras', rContas],
    ['financeiro_categorias', rCategorias], ['vendas pendentes', rPendentes],
    ['venda_itens', rItens], ['recorrencias', rRec],
  ]) {
    if (r.error) throw new Error(`financeiro: falha ao carregar ${nome}: ${r.error.message}`)
  }

  const titulos = (rTitulos.data || []).map(mapearTitulo)
  const baixas = (rBaixas.data || []).map(mapearBaixa)
  const contas = rContas.data || []
  const categorias = rCategorias.data || []
  const vendasPendentes = (rPendentes.data || []).map((v) => ({
    id: v.id, valor: v.total, status: v.status,
  }))
  const vendaItens = (rItens.data || []).map((vi) => ({
    id: vi.id,
    qtd: Number(vi.qtd),
    custo: Number(vi.produto?.custo ?? 0),
    status: vi.venda?.status,
    mesVenda: vi.venda?.created_at ? mesFortaleza(new Date(vi.venda.created_at)) : null,
  }))
  const recorrencias = (rRec.data || []).map((rec) => ({
    ...rec,
    ultimoMesGerado: ultimoMesRecorrencia(titulos, rec.id),
  }))

  return { titulos, baixas, contas, categorias, vendasPendentes, vendaItens, recorrencias }
}

// último '<id>:YYYY-MM' gerado em titulos origem='recorrencia'
function ultimoMesRecorrencia(titulos, recId) {
  let max = null
  for (const t of titulos) {
    if (t.origem !== 'recorrencia' || !t.origemId?.startsWith(`${recId}:`)) continue
    const mes = t.origemId.split(':')[1]
    if (mes && (!max || mes > max)) max = mes
  }
  return max
}

// ---------------------------------------------------------------------------
// AGREGADOS PRONTOS PARA AS TELAS (valores em centavos)
// ---------------------------------------------------------------------------

export async function resumoCompleto(oid) {
  const dados = await carregarFinanceiro(oid)
  const hoje = new Date()
  const mesAtual = hoje

  const resumo = calcularResumoTitulos({
    titulos: dados.titulos, baixas: dados.baixas, contas: dados.contas, hoje, mesAtual,
  })
  resumo.agingReceber = calcularAging(resumo.atrasadosReceber)
  resumo.agingPagar = calcularAging(resumo.atrasadosPagar)
  resumo.pedidosAguardandoPagamento = {
    quantidade: dados.vendasPendentes.length,
    valor: dados.vendasPendentes.reduce((acc, v) => acc + Number(v.valor), 0),
  }

  const fluxo = montarFluxoCaixa({
    baixas: dados.baixas, titulos: dados.titulos, hoje, meses: 6,
  })
  const projecao = calcularProjecao({
    titulos: dados.titulos, baixas: dados.baixas,
    recorrencias: dados.recorrencias, hoje, meses: 3,
  })
  const competencia = mesAtualStr()
  const cmvPorMes = calcularCmvPorMes(dados.vendaItens)
  const dre = calcularDre({
    titulos: dados.titulos, baixas: dados.baixas,
    competencia, cmvCompetencia: cmvPorMes.get(competencia) || 0,
  })

  return { ...dados, resumo, fluxo, projecao, dre, competencia }
}
