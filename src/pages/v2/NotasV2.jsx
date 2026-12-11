import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { listarNotas, cancelarNota } from '../../services/notaService'
import { PageHead, Badge, toast, Modal, KV } from '../../components/v2/ui'
import { gerarPdfNota } from '../../utils/notaPdf'
import { labelCompetencia } from '../../utils/notaContrato'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtData = (v) => {
  if (!v) return '—'
  const data = new Date(`${String(v).slice(0, 10)}T12:00:00`)
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleDateString('pt-BR')
}

const STATUS_MAP = {
  emitida: { label: 'EMITIDA', color: 'green' },
  simulada: { label: 'SIMULADA', color: 'violet' },
  pendente: { label: 'PENDENTE', color: 'amber' },
  cancelada: { label: 'CANCELADA', color: 'red' },
  erro: { label: 'ERRO', color: 'red' },
}

export default function NotasV2() {
  const { empresa } = useAuth()
  const oid = empresa?.id
  const [notas, setNotas] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fOrigem, setFOrigem] = useState('')
  const [detalhe, setDetalhe] = useState(null)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try { setNotas(await listarNotas(oid)) } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const filtradas = useMemo(() => notas.filter((n) => {
    if (fStatus && n.status !== fStatus) return false
    if (fOrigem && n.origem !== fOrigem) return false
    if (busca) {
      const t = `${n.tomador_nome || ''} ${n.tomador_documento || ''} ${n.numero || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [notas, fStatus, fOrigem, busca])

  const resumo = useMemo(() => {
    const validas = notas.filter((n) => ['emitida', 'simulada'].includes(n.status))
    return {
      qtd: validas.length,
      valor: validas.reduce((a, n) => a + Number(n.valor_servicos || 0), 0),
      iss: validas.reduce((a, n) => a + Number(n.valor_iss || 0), 0),
    }
  }, [notas])

  async function cancelar(n) {
    if (!window.confirm(`Cancelar NFS-e ${n.numero || n.id}?`)) return
    try { await cancelarNota(n); toast('Nota cancelada ✓'); carregar() } catch (e) { toast('Erro: ' + e.message) }
  }

  return (
    <>
      <PageHead
        title="Notas Fiscais (NFS-e)"
        sub={`${resumo.qtd} notas válidas · ${fmtFull(resumo.valor)} em serviços · ISS ${fmtFull(resumo.iss)}`}
      />

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input placeholder="Buscar tomador, número…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {Object.keys(STATUS_MAP).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="select-mini" value={fOrigem} onChange={(e) => setFOrigem(e.target.value)}>
          <option value="">Todas as origens</option>
          <option value="financeiro">Financeiro (parcelas)</option>
          <option value="contrato">Contratos (mensal)</option>
          <option value="pdv">PDV</option>
        </select>
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Tomador</th>
              <th>Origem</th>
              <th>Competência</th>
              <th style={{ textAlign: 'right' }}>Serviços</th>
              <th style={{ textAlign: 'right' }}>ISS</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando notas…</td></tr>}
            {!loading && filtradas.length === 0 && <tr><td colSpan={8} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhuma nota encontrada. Emita pela tela de Contratos ou Financeiro.</td></tr>}
            {filtradas.map((n) => {
              const st = STATUS_MAP[n.status] || { label: (n.status || '—').toUpperCase(), color: 'gray' }
              return (
                <tr key={n.id} onClick={() => setDetalhe(n)} style={{ cursor: 'pointer' }} title="Clique para abrir a nota">
                  <td>
                    <b style={{ fontSize: '.78rem' }}>{n.numero || '—'}</b>
                    <div style={{ fontSize: '.64rem', color: 'var(--muted)' }}>{(n.data_autorizacao || n.created_at || '').substring(0, 10)}</div>
                  </td>
                  <td>
                    <b style={{ fontSize: '.76rem', display: 'block' }}>{n.tomador_nome || '—'}</b>
                    <span style={{ fontSize: '.66rem', color: 'var(--muted)' }}>{n.tomador_documento || '—'}</span>
                  </td>
                  <td><span className="badge b-gray">{n.origem || '—'}</span></td>
                  <td style={{ fontSize: '.72rem' }}>{n.competencia ? labelCompetencia(n.competencia) : '—'}</td>
                  <td style={{ textAlign: 'right' }} className="num big">{fmtFull(n.valor_servicos)}</td>
                  <td style={{ textAlign: 'right' }} className="num">{fmtFull(n.valor_iss)}</td>
                  <td><Badge color={st.color}>{st.label}</Badge></td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="row-actions" style={{ justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                      <button title="Abrir nota" onClick={() => setDetalhe(n)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                      </button>
                      {['emitida', 'simulada'].includes(n.status) && (
                        <button title="Cancelar nota" className="danger" onClick={() => cancelar(n)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {detalhe && (
        <Modal
          title={`NFS-e ${detalhe.numero || '—'}`}
          subtitle={`${detalhe.origem || '—'} · ${detalhe.status || '—'}`}
          onClose={() => setDetalhe(null)}
          maxW={560}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setDetalhe(null)}>Fechar</button>
              <button className="btn btn-green" onClick={() => gerarPdfNota(detalhe)}>Baixar PDF</button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <KV k="Tomador" v={detalhe.tomador_nome || '—'} />
            <KV k="Documento" v={detalhe.tomador_documento || '—'} />
            <KV k="Competência" v={detalhe.competencia ? labelCompetencia(detalhe.competencia) : '—'} />
            <KV k="Data de autorização" v={fmtData(detalhe.data_autorizacao || detalhe.created_at)} />
            <KV k="Descrição" v={detalhe.descricao_servico || '—'} />
            <KV k="Valor dos serviços" v={fmtFull(detalhe.valor_servicos)} />
            <KV k="ISS" v={`${fmtFull(detalhe.valor_iss)} (${detalhe.aliquota_iss || 0}%)`} />
            <KV k="Valor líquido" v={fmtFull(detalhe.valor_liquido)} />
            {detalhe.codigo_verificacao && <KV k="Código de verificação" v={detalhe.codigo_verificacao} />}
            {detalhe.chave_acesso && <KV k="Chave de acesso" v={detalhe.chave_acesso} />}
            {detalhe.simulada && (
              <p style={{ fontSize: '.72rem', color: '#d97706', background: 'rgba(217,119,6,.1)', border: '1px solid rgba(217,119,6,.3)', borderRadius: 10, padding: 10 }}>
                Documento simulado — não possui validade fiscal.
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
