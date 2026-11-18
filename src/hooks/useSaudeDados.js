// Carrega os dados de um espaço de saúde financeira com reload
import { useCallback, useEffect, useState } from 'react'
import * as saude from '../services/saudeService'
import { construirContexto } from '../utils/saudeConsultor'

const VAZIO = { contas: [], transacoes: [], dividas: [], metas: [] }

export function useSaudeDados(espacoId, pronto) {
  const [dados, setDados] = useState(VAZIO)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const reload = useCallback(async () => {
    if (!espacoId || !pronto) { setDados(VAZIO); return }
    setLoading(true); setErro(null)
    try {
      const [contas, transacoes, dividas, metas] = await Promise.all([
        saude.listarContas(espacoId),
        saude.listarTransacoes(espacoId),
        saude.listarDividas(espacoId),
        saude.listarMetas(espacoId),
      ])
      setDados({ contas, transacoes, dividas, metas })
    } catch (e) {
      setErro(e.message || String(e)); setDados(VAZIO)
    } finally { setLoading(false) }
  }, [espacoId, pronto])

  useEffect(() => { reload() }, [reload])
  return { ...dados, loading, erro, reload }
}

// Contexto derivado (renda, resumo, dívidas, saldo) para diagnóstico/consultor
export function useSaudeContexto(espaco, dados, mesStr) {
  if (!espaco) return null
  return construirContexto({
    espaco, transacoes: dados.transacoes, dividas: dados.dividas,
    contas: dados.contas, metas: dados.metas, mesStr,
  })
}
