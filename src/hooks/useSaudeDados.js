// Carrega os dados de um espaço de saúde financeira com reload.
// Leituras opcionais (orçamentos) degradam para [] se a migration 012 não estiver aplicada.
import { useCallback, useEffect, useMemo, useState } from 'react'
import * as saude from '../services/saudeService'
import * as uberIr from '../services/saudeUberIrService'
import { construirContexto } from '../utils/saudeConsultor'
import { resumoCompleto } from '../services/financeiroResumo'
import { adaptarFinanceiroParaSaude } from '../services/financeiroParaSaude'

const VAZIO = { contas: [], transacoes: [], dividas: [], metas: [], orcamentos: [], corridas: [] }
const VAZIO_EMPRESA = {
  ...VAZIO, financeiro: null, indicadores: null, espaco: null,
}

export function useSaudeDados(espacoId, pronto) {
  const [dados, setDados] = useState(VAZIO)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const reload = useCallback(async () => {
    if (!espacoId || !pronto) { setDados(VAZIO); return }
    setLoading(true); setErro(null)
    try {
      const [contas, transacoes, dividas, metas, orcamentos, corridas] = await Promise.all([
        saude.listarContas(espacoId),
        saude.listarTransacoes(espacoId),
        saude.listarDividas(espacoId),
        saude.listarMetas(espacoId),
        saude.listarOrcamentos(espacoId),
        uberIr.listarCorridas(espacoId),
      ])
      setDados({ contas, transacoes, dividas, metas, orcamentos, corridas })
    } catch (e) {
      setErro(e.message || String(e)); setDados(VAZIO)
    } finally { setLoading(false) }
  }, [espacoId, pronto])

  useEffect(() => { reload() }, [reload])
  return { ...dados, loading, erro, reload }
}

// Ambiente Empresa: lê o Financeiro real (títulos + baixas), adapta para o
// mesmo formato do motor da Saúde e devolve um espaço sintético sem gravar nada.
export function useSaudeEmpresa(organizacaoId, pronto) {
  const [dados, setDados] = useState(VAZIO_EMPRESA)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const reload = useCallback(async () => {
    if (!organizacaoId || !pronto) { setDados(VAZIO_EMPRESA); return }
    setLoading(true); setErro(null)
    try {
      const fin = await resumoCompleto(organizacaoId)
      setDados(adaptarFinanceiroParaSaude(fin))
    } catch (e) {
      setErro(e.message || String(e)); setDados(VAZIO_EMPRESA)
    } finally { setLoading(false) }
  }, [organizacaoId, pronto])

  useEffect(() => { reload() }, [reload])
  return { ...dados, loading, erro, reload }
}

// Contexto derivado (renda, resumo, dívidas, saldo) para diagnóstico/consultor.
// Memoizado para não recalcular a análise a cada render.
export function useSaudeContexto(espaco, dados, mesStr, saldoTotalOficial = null) {
  const { transacoes, dividas, contas, metas, orcamentos } = dados
  return useMemo(() => {
    if (!espaco) return null
    return construirContexto({
      espaco, transacoes, dividas, contas, metas, orcamentos, mesStr, saldoTotalOficial,
    })
  }, [espaco, transacoes, dividas, contas, metas, orcamentos, mesStr, saldoTotalOficial])
}
