import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { listarOrdensServico, getOrdemServico, atualizarStatusOS } from '../../services/ordemServicoService'
import { Drawer, KV, PageHead, toast, useEscape } from '../../components/v2/ui'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const STATUS = [
  { key: 'aberta', label: 'Aberta', cls: 'sb-aberta', dot: 'var(--blue)' },
  { key: 'em_andamento', label: 'Em andamento', cls: 'sb-andamento', dot: 'var(--amber)' },
  { key: 'aguardando_assinatura', label: 'Aguardando assinatura', cls: 'sb-aguardando', dot: 'var(--accent-2)' },
  { key: 'assinada', label: 'Assinada', cls: 'sb-concluida', dot: 'var(--green)' },
  { key: 'concluida', label: 'Concluída', cls: 'sb-concluida', dot: 'var(--green)' },
  { key: 'cancelada', label: 'Cancelada', cls: 'sb-cancelada', dot: 'var(--red)' },
]
const PRIORIDADE = { baixa: 'b-gray', normal: 'b-blue', alta: 'b-amber', urgente: 'b-red' }

const STAGES = [
  { key: 'aberta', label: 'OS aberta', desc: 'Registrada no sistema' },
  { key: 'em_andamento', label: 'Em execução', desc: 'Serviço em andamento' },
  { key: 'aguardando_assinatura', label: 'Aguardando assinatura', desc: 'Link enviado ao cliente' },
  { key: 'assinada', label: 'Assinada', desc: 'Concluída e assinada' },
]

export default function OrdensServicoV2() {
  const { empresa } = useAuth()
  const navigate = useNavigate()
  const oid = empresa?.id
  const [oss, setOss] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fStatus, setFStatus] = useState('todas')
  const [fPrioridade, setFPrioridade] = useState('todas')
  const [detalhe, setDetalhe] = useState(null)
  const [detalheLoading, setDetalheLoading] = useState(false)

  useEscape(() => setDetalhe(null), !!detalhe)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try { setOss(await listarOrdensServico(oid, {})) } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const filtradas = useMemo(() => oss.filter((o) => {
    if (fStatus !== 'todas' && o.status !== fStatus) return false
    if (fPrioridade !== 'todas' && o.prioridade !== fPrioridade) return false
    if (busca) {
      const t = `${o.cliente_nome || ''} ${o.descricao || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [oss, fStatus, fPrioridade, busca])

  async function abrirDetalhe(os) {
    setDetalheLoading(true)
    setDetalhe({ ...os, itens: [], historico: [] })
    try {
      const full = await getOrdemServico(os.id)
      setDetalhe(full)
    } catch (e) { toast('Erro ao carregar detalhe: ' + e.message) } finally { setDetalheLoading(false) }
  }

  async function mudarStatus(os, novoStatus) {
    try {
      await atualizarStatusOS(os.id, novoStatus, null)
      toast('Status atualizado ✓')
      setDetalhe(null)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) }
  }

  const stageIdxOf = (status) => {
    const i = STAGES.findIndex((s) => s.key === status)
    if (status === 'assinada' || status === 'concluida') return 3
    return i
  }

  return (
    <>
      <PageHead
        title="Ordens de Serviço"
        sub={`${filtradas.length} OS · ${filtradas.filter((o) => o.status === 'aberta').length} abertas · ${filtradas.filter((o) => o.status === 'em_andamento').length} em andamento`}
        actions={<button className="btn btn-primary" onClick={() => navigate('/ordens-servico/nova')}>+ Nova OS</button>}
      />

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input placeholder="Buscar cliente ou descrição…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="todas">Todos os status</option>
          {STATUS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <select className="select-mini" value={fPrioridade} onChange={(e) => setFPrioridade(e.target.value)}>
          <option value="todas">Toda prioridade</option>
          {['baixa', 'normal', 'alta', 'urgente'].map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>OS</th>
              <th>Cliente</th>
              <th>Status</th>
              <th>Prioridade</th>
              <th style={{ textAlign: 'right' }}>Valor</th>
              <th>Abertura</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando OS…</td></tr>}
            {!loading && filtradas.length === 0 && <tr><td colSpan={6} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhuma OS encontrada.</td></tr>}
            {filtradas.map((o) => {
              const st = STATUS.find((s) => s.key === o.status) || STATUS[0]
              return (
                <tr key={o.id} onClick={() => abrirDetalhe(o)} style={{ cursor: 'pointer' }}>
                  <td>
                    <div className="person">
                      <div className="prod-img">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M9 13h6M9 17h4" /></svg>
                      </div>
                      <div>
                        <b>#{(o.id || '').substring(0, 8)}</b>
                        <span>{(o.descricao || '').substring(0, 46) || 'sem descrição'}</span>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: '.78rem' }}>{o.cliente_nome || '—'}</td>
                  <td><span className={`stage-badge ${st.cls}`}>{st.label}</span></td>
                  <td><span className={`badge ${PRIORIDADE[o.prioridade] || 'b-gray'}`}>{o.prioridade || 'normal'}</span></td>
                  <td style={{ textAlign: 'right' }} className="num big">{fmtFull(o.valor_total)}</td>
                  <td className="num">{(o.data_abertura || '').substring(0, 10)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {detalhe && (
        <Drawer
          title={detalheLoading ? 'Carregando…' : `OS #${(detalhe.id || '').substring(0, 8)}`}
          subtitle={detalhe.cliente_nome}
          onClose={() => setDetalhe(null)}
          footer={
            <>
              {['aberta', 'em_andamento', 'aguardando_assinatura'].includes(detalhe.status) && (
                <button className="btn btn-green" onClick={() => mudarStatus(detalhe, detalhe.status === 'aberta' ? 'em_andamento' : 'concluida')}>
                  {detalhe.status === 'aberta' ? '▶ Iniciar execução' : '✓ Marcar concluída'}
                </button>
              )}
              {detalhe.status === 'concluida' && (
                <button className="btn btn-green" onClick={() => mudarStatus(detalhe, 'assinada')}>✓ Confirmar assinada</button>
              )}
              <button className="btn btn-ghost" onClick={() => setDetalhe(null)}>Fechar</button>
            </>
          }
        >
          <div className="drawer-kv">
            <KV k="Status" v={<span className={`stage-badge ${(STATUS.find((s) => s.key === detalhe.status) || STATUS[0]).cls}`}>{(STATUS.find((s) => s.key === detalhe.status) || STATUS[0]).label}</span>} />
            <KV k="Prioridade" v={detalhe.prioridade || 'normal'} />
            <KV k="Abertura" v={(detalhe.data_abertura || '').substring(0, 10) || '—'} />
            <KV k="Valor total" v={fmtFull(detalhe.valor_total)} />
          </div>
          <div className="drawer-section">
            {detalhe.descricao && (
              <>
                <h4>Descrição do serviço</h4>
                <p style={{ fontSize: '.8rem', color: 'var(--text-dim)', lineHeight: 1.6, marginBottom: 18 }}>{detalhe.descricao}</p>
              </>
            )}

            <h4>Progresso</h4>
            <div style={{ marginBottom: 20 }}>
              {(() => {
                const idx = stageIdxOf(detalhe.status)
                return STAGES.map((s, i) => (
                  <div className={`step-item${i < idx ? ' done' : i === idx ? ' current' : ''}`} key={s.key}>
                    <div className="s-dot">{i < idx ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg> : null}</div>
                    <div><b>{s.label}</b><span>{s.desc}</span></div>
                  </div>
                ))
              })()}
            </div>

            <h4>Itens da OS ({(detalhe.itens || []).length})</h4>
            {(detalhe.itens || []).length === 0 ? (
              <p style={{ fontSize: '.76rem', color: 'var(--muted)', marginBottom: 18 }}>Nenhum item lançado.</p>
            ) : (
              <table className="tbl" style={{ marginBottom: 18 }}>
                <thead>
                  <tr><th>Item</th><th style={{ textAlign: 'right' }}>Qtd</th><th style={{ textAlign: 'right' }}>Valor</th></tr>
                </thead>
                <tbody>
                  {detalhe.itens.map((it) => (
                    <tr key={it.id}>
                      <td style={{ fontSize: '.76rem' }}>{it.descricao || it.nome || '—'}</td>
                      <td style={{ textAlign: 'right' }} className="num">{it.quantidade}</td>
                      <td style={{ textAlign: 'right' }} className="num big">{fmtFull(it.valor_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <h4>Histórico</h4>
            {(detalhe.historico || []).length === 0 ? (
              <p style={{ fontSize: '.76rem', color: 'var(--muted)' }}>Sem eventos registrados.</p>
            ) : (
              <div>
                {detalhe.historico.map((h) => (
                  <div className="tl-item" key={h.id}>
                    <div className="tl-dot" />
                    <div>
                      <p>{h.acao || h.descricao || h.status_novo || 'Evento'}</p>
                      <div className="tl-meta">{(h.created_at || '').substring(0, 16).replace('T', ' · ')} {h.usuario ? `· ${h.usuario}` : ''}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Drawer>
      )}
    </>
  )
}
