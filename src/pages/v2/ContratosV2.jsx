import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { criarContrato } from '../../services/contratoService'
import { Modal, PageHead, Badge, Field, toast } from '../../components/v2/ui'
import { diaFortaleza } from '../../utils/data'

const emptyForm = { razao_social: '', cnpj: '', valor_total: '', data_inicio: diaFortaleza(), status: 'ativo' }

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const STATUS_MAP = {
  ativo: { label: 'ATIVO', color: 'green' },
  vigente: { label: 'ATIVO', color: 'green' },
  concluido: { label: 'CONCLUÍDO', color: 'blue' },
  cancelado: { label: 'CANCELADO', color: 'red' },
  pausado: { label: 'PAUSADO', color: 'amber' },
}

export default function ContratosV2() {
  const { empresa } = useAuth()
  const navigate = useNavigate()
  const oid = empresa?.id
  const [contratos, setContratos] = useState([])
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fStatus, setFStatus] = useState('TODOS')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try {
      const [c, i] = await Promise.all([
        supabase.from('contratos').select('*').eq('organizacao_id', oid).order('created_at', { ascending: false }),
        supabase.from('contrato_itens').select('contrato_id, valor, valor_pago, situacao, data_execucao').eq('organizacao_id', oid),
      ])
      setContratos(c.data || [])
      setItens(i.data || [])
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const agregados = useMemo(() => {
    const mapa = {}
    itens.forEach((it) => {
      mapa[it.contrato_id] = mapa[it.contrato_id] || { total: 0, pago: 0, pendente: 0, atrasado: 0 }
      const valor = Number(it.valor || 0)
      const pago = Number(it.valor_pago || 0)
      mapa[it.contrato_id].total += valor
      mapa[it.contrato_id].pago += pago
      const pendente = Math.max(0, valor - pago)
      mapa[it.contrato_id].pendente += pendente
      if (pendente > 0 && it.data_execucao && it.data_execucao < diaFortaleza()) mapa[it.contrato_id].atrasado += pendente
    })
    return mapa
  }, [itens])

  const filtrados = useMemo(() => contratos.filter((c) => {
    const st = (c.status || '').toLowerCase()
    if (fStatus === 'ATIVOS' && !['ativo', 'vigente'].includes(st)) return false
    if (fStatus === 'CONCLUIDOS' && st !== 'concluido') return false
    if (fStatus === 'CANCELADOS' && st !== 'cancelado') return false
    if (busca) {
      const t = `${c.razao_social || ''} ${c.cliente || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [contratos, fStatus, busca])

  async function salvar() {
    if (!form.razao_social?.trim() || !form.valor_total) { toast('Informe o cliente e o valor total.'); return }
    setSaving(true)
    try {
      await criarContrato(oid, {
        razao_social: form.razao_social.trim(),
        cnpj: form.cnpj || null,
        valor_total: Number(form.valor_total) || 0,
        data_inicio: form.data_inicio,
        status: form.status,
      })
      toast('Contrato criado ✓ — adicione itens na tela de detalhes')
      setModalOpen(false)
      setForm(emptyForm)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSaving(false) }
  }

  return (
    <>
      <PageHead
        title="Contratos"
        sub={`${filtrados.length} contratos · recebível pendente ${fmtFull(Object.values(agregados).reduce((a, x) => a + x.pendente, 0))}`}
        actions={<button className="btn btn-primary" onClick={() => setModalOpen(true)}>+ Novo Contrato</button>}
      />

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input placeholder="Buscar cliente…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="TODOS">Todos</option>
          <option value="ATIVOS">Ativos</option>
          <option value="CONCLUIDOS">Concluídos</option>
          <option value="CANCELADOS">Cancelados</option>
        </select>
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Total</th>
              <th style={{ textAlign: 'right' }}>Recebido</th>
              <th style={{ textAlign: 'right' }}>Pendente</th>
              <th>Início</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando contratos…</td></tr>}
            {!loading && filtrados.length === 0 && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum contrato encontrado.</td></tr>}
            {filtrados.map((c) => {
              const ag = agregados[c.id] || { pago: 0, pendente: 0, atrasado: 0 }
              const st = STATUS_MAP[(c.status || '').toLowerCase()] || { label: (c.status || '—').toUpperCase(), color: 'gray' }
              return (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/contratos/${c.id}`)}>
                  <td>
                    <div className="person">
                      <div className="prod-img">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M10 13a2 2 0 104 0 2 2 0 10-4 0M8 21v-2a4 4 0 018 0v2" /></svg>
                      </div>
                      <div>
                        <b>{c.razao_social || c.cliente || '—'}</b>
                        <span>{c.cnpj || '—'}</span>
                      </div>
                    </div>
                  </td>
                  <td><Badge color={st.color}>{st.label}</Badge></td>
                  <td style={{ textAlign: 'right' }} className="num big">{fmtFull(c.valor_total)}</td>
                  <td style={{ textAlign: 'right', color: 'var(--green)' }} className="num">{fmtFull(ag.pago)}</td>
                  <td style={{ textAlign: 'right', color: ag.atrasado > 0 ? 'var(--red)' : 'var(--text-dim)' }} className="num">
                    {fmtFull(ag.pendente)}{ag.atrasado > 0 && <span style={{ fontSize: '.62rem', display: 'block', color: 'var(--red)' }}>▲ atrasado</span>}
                  </td>
                  <td className="num">{(c.data_inicio || '').substring(0, 10)}</td>
                  <td style={{ color: 'var(--muted)' }}>→</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <Modal
          title="Novo Contrato"
          subtitle="Dados básicos — itens e parcelas na tela de detalhes"
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Criando…' : 'Criar contrato'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Razão social do cliente *">
                <input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} placeholder="Empresa LTDA" />
              </Field>
            </div>
            <Field label="CNPJ">
              <input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} placeholder="00.000.000/0001-00" />
            </Field>
            <Field label="Valor total (R$) *">
              <input type="number" step="0.01" min="0" value={form.valor_total} onChange={(e) => setForm({ ...form, valor_total: e.target.value })} />
            </Field>
            <Field label="Data de início">
              <input type="date" value={form.data_inicio} onChange={(e) => setForm({ ...form, data_inicio: e.target.value })} />
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ativo">Ativo</option>
                <option value="pausado">Pausado</option>
                <option value="concluido">Concluído</option>
              </select>
            </Field>
          </div>
        </Modal>
      )}
    </>
  )
}
