// Aba Alertas — recomendações determinísticas priorizadas, com decisão do
// usuário registrada em histórico (migration 012). Nunca altera lançamentos
// nem dívidas; apenas orienta e arquiva a decisão.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Card, Modal, toast } from '../../../components/v2/ui'
import RecomendacaoCard from '../../../components/v2/RecomendacaoCard'
import * as saudeService from '../../../services/saudeService'

const fmtData = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v)
  return d.toLocaleDateString('pt-BR')
}
const ROTULO_STATUS = { novo: 'Novo', lido: 'Lido', resolvido: 'Resolvido', ignorado: 'Ignorado' }
const COR_STATUS = { novo: 'blue', lido: 'gray', resolvido: 'green', ignorado: 'amber' }

export default function SaudeAlertas({ espaco, dados, analise, reload, pronto, inteligencia, irPara }) {
  const [historico, setHistorico] = useState([])
  const [carregandoHist, setCarregandoHist] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [salvandoChave, setSalvandoChave] = useState(null)
  const [ignorando, setIgnorando] = useState(null)
  const [motivo, setMotivo] = useState('')
  const salvoRef = useRef(new Set())

  const recs = useMemo(() => analise?.recomendacoes || [], [analise])
  const recsKey = recs.map((r) => r.chave).join('|')
  const persistencia = !!espaco && espaco.tipo !== 'empresarial' && !!inteligencia?.alertas

  const carregarHistorico = useCallback(async () => {
    salvoRef.current = new Set()
    if (!persistencia) { setHistorico([]); return }
    setCarregandoHist(true)
    try {
      const rows = await saudeService.listarAlertas(espaco.id)
      setHistorico(rows)
      for (const r of rows) salvoRef.current.add(r.chave)
    } catch { setHistorico([]) } finally { setCarregandoHist(false) }
  }, [persistencia, espaco?.id])

  useEffect(() => { carregarHistorico() }, [carregarHistorico])

  // Persiste uma vez por sessão cada recomendação exibida; não reescreve as já
  // existentes para não apagar decisões do usuário.
  useEffect(() => {
    if (!persistencia || carregandoHist) return
    const pendentes = recs.filter((r) => !salvoRef.current.has(r.chave))
    if (pendentes.length === 0) return
    let cancelado = false
    ;(async () => {
      for (const r of pendentes) {
        if (cancelado) return
        try {
          await saudeService.salvarAlerta(espaco.id, r)
          salvoRef.current.add(r.chave)
        } catch { return }
      }
      if (!cancelado) carregarHistorico()
    })()
    return () => { cancelado = true }
  }, [recsKey, carregandoHist, persistencia, espaco, recs, carregarHistorico])

  const mapa = useMemo(() => {
    const m = new Map()
    for (const h of historico) m.set(h.chave, h)
    return m
  }, [historico])

  const visiveis = useMemo(() => recs.filter((r) => {
    const st = mapa.get(r.chave)?.status || 'novo'
    if (filtro === 'arquivadas') return st === 'ignorado' || st === 'resolvido'
    if (st === 'ignorado' || st === 'resolvido') return false
    if (filtro === 'risco') return r.severidade === 'critico' || r.severidade === 'alerta'
    if (filtro === 'oportunidade') return r.severidade === 'oportunidade'
    return true
  }), [recs, mapa, filtro])

  const contagem = useMemo(() => ({
    critico: recs.filter((r) => r.severidade === 'critico').length,
    alerta: recs.filter((r) => r.severidade === 'alerta').length,
    oportunidade: recs.filter((r) => r.severidade === 'oportunidade').length,
    ignorado: historico.filter((h) => h.status === 'ignorado').length,
    resolvido: historico.filter((h) => h.status === 'resolvido').length,
  }), [recs, historico])

  const ultimaConsolidacao = useMemo(() => {
    const datas = historico.map((h) => new Date(h.updated_at || h.gerado_em)).filter((d) => !Number.isNaN(d.getTime()))
    return datas.length ? new Date(Math.max(...datas.map((d) => d.getTime()))).toISOString() : null
  }, [historico])

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Analisando dados…</div>
  if (!analise) return <div className="card" style={{ padding: 24 }}>Sem dados para analisar. Cadastre contas e lançamentos em Meu Dinheiro.</div>

  async function decidir(rec, status, motivoDecisao = null) {
    if (!persistencia) {
      toast(espaco?.tipo === 'empresarial'
        ? 'No ambiente Empresa as recomendações são recalculadas em tempo real e não são arquivadas.'
        : 'O histórico de decisões requer a migration 012_saude_inteligencia.sql. Nenhum dado foi alterado.')
      return
    }
    setSalvandoChave(rec.chave)
    try {
      let row = mapa.get(rec.chave)
      if (!row) row = await saudeService.salvarAlerta(espaco.id, rec)
      await saudeService.atualizarAlerta(row.id, {
        status,
        decisao_motivo: motivoDecisao,
        decidido_em: new Date().toISOString(),
      })
      salvoRef.current.add(rec.chave)
      await carregarHistorico()
      toast(status === 'resolvido' ? 'Recomendação marcada como resolvida.' : status === 'lido' ? 'Recomendação marcada como lida.' : 'Recomendação arquivada.')
    } catch (e) { toast('Erro: ' + e.message) } finally { setSalvandoChave(null) }
  }

  async function confirmarIgnorar() {
    if (!ignorando) return
    await decidir(ignorando, 'ignorado', motivo.trim() || null)
    setIgnorando(null); setMotivo('')
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="kpi-grid">
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Críticos</div><div style={{ fontSize: 22, fontWeight: 800, color: 'var(--danger, #e11d48)' }}>{contagem.critico}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Alertas</div><div style={{ fontSize: 22, fontWeight: 800, color: 'var(--amber, #d97706)' }}>{contagem.alerta}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Oportunidades</div><div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ok, #059669)' }}>{contagem.oportunidade}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Ignoradas</div><div style={{ fontSize: 22, fontWeight: 800 }}>{contagem.ignorado}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Resolvidas</div><div style={{ fontSize: 22, fontWeight: 800 }}>{contagem.resolvido}</div></Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Última consolidação</div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtData(ultimaConsolidacao)}</div>
          <small style={{ opacity: 0.65 }}>dados até {analise.proveniencia.ultimaMovimentacao || '—'}</small>
        </Card>
      </div>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <b>Recomendações priorizadas</b>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              Análise determinística por regras. Não é previsão garantida nem IA generativa.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {espaco?.tipo === 'empresarial' && <Badge color="gray">Modo empresa: sem histórico persistido</Badge>}
            {espaco?.tipo !== 'empresarial' && !inteligencia?.alertas && <Badge color="amber">Histórico após migration 012</Badge>}
            <button className="btn btn-ghost btn-sm" onClick={reload}>Reanalisar agora</button>
          </div>
        </div>
        <div className="seg" style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {[
            ['todos', 'Todos'],
            ['risco', 'Riscos'],
            ['oportunidade', 'Oportunidades'],
            ['arquivadas', 'Arquivadas'],
          ].map(([v, r]) => (
            <button key={v} className={filtro === v ? 'on' : ''} onClick={() => setFiltro(v)}>{r}</button>
          ))}
        </div>

        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {visiveis.length === 0 && (
            <div style={{ padding: 20, textAlign: 'center', opacity: 0.65 }}>
              {filtro === 'arquivadas' ? 'Nenhuma recomendação arquivada.' : 'Nenhuma recomendação nesta categoria.'}
            </div>
          )}
          {visiveis.map((rec) => {
            const st = mapa.get(rec.chave)?.status || 'novo'
            return (
              <div key={rec.chave} style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <Badge color={COR_STATUS[st] || 'gray'} dot>{ROTULO_STATUS[st] || st}</Badge>
                  {mapa.get(rec.chave)?.decidido_em && <small style={{ opacity: 0.6 }}>decisão em {fmtData(mapa.get(rec.chave).decidido_em)}</small>}
                </div>
                <RecomendacaoCard
                  rec={rec}
                  acoes={(
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => irPara?.(rec.acaoTab)} disabled={salvandoChave === rec.chave}>
                        {rec.acaoTab === 'dinheiro' ? 'Ver Meu Dinheiro' : rec.acaoTab === 'dividas' ? 'Ver Dívidas' : rec.acaoTab === 'metas' ? 'Ver Objetivos' : 'Abrir'}
                      </button>
                      {persistencia && (
                        <>
                          <button className="btn btn-ghost btn-sm" onClick={() => decidir(rec, 'lido')} disabled={salvandoChave === rec.chave || st === 'lido'}>Lido</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => decidir(rec, 'resolvido')} disabled={salvandoChave === rec.chave || st === 'resolvido'}>Resolvido</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setIgnorando(rec); setMotivo('') }} disabled={salvandoChave === rec.chave || st === 'ignorado'}>Ignorar</button>
                        </>
                      )}
                    </div>
                  )}
                />
              </div>
            )
          })}
        </div>
      </Card>

      {historico.length > 0 && (
        <Card>
          <b>Histórico recente de decisões</b>
          <table className="tbl" style={{ marginTop: 8 }}>
            <thead><tr><th>Recomendação</th><th>Status</th><th>Decisão</th><th>Motivo</th></tr></thead>
            <tbody>
              {historico.slice(0, 12).map((h) => (
                <tr key={h.id}>
                  <td>{h.titulo}</td>
                  <td><Badge color={COR_STATUS[h.status] || 'gray'}>{ROTULO_STATUS[h.status] || h.status}</Badge></td>
                  <td>{fmtData(h.decidido_em)}</td>
                  <td style={{ opacity: 0.75 }}>{h.decisao_motivo || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small style={{ opacity: 0.65 }}>Impacto registrado na ocasião: os valores são os do momento da geração, não recalculados retroativamente.</small>
        </Card>
      )}

      {ignorando && (
        <Modal
          id="saude-ignorar-alerta"
          title="Ignorar recomendação"
          subtitle={ignorando?.titulo}
          onClose={() => { setIgnorando(null); setMotivo('') }}
          footer={(
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => { setIgnorando(null); setMotivo('') }}>Cancelar</button>
              <button className="btn btn-sm" onClick={confirmarIgnorar} disabled={salvandoChave === ignorando?.chave}>
                {salvandoChave === ignorando?.chave ? 'Salvando…' : 'Confirmar'}
              </button>
            </>
          )}
        >
          <p style={{ fontSize: 13, opacity: 0.8 }}>
            O motivo é opcional e ajuda a evitar que a mesma recomendação incomode novamente.
          </p>
          <label className="lbl">Motivo</label>
          <textarea className="inp" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: decisão consciente, situação temporária, já tratado fora do sistema…" />
        </Modal>
      )}
    </div>
  )
}
