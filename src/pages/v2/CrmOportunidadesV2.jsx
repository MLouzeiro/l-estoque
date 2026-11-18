import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { listarOportunidades, criarOportunidade, atualizarOportunidade, ETAPAS } from '../../services/crmOportunidadeService'
import { listarClientes } from '../../services/crmClienteService'
import { Modal, PageHead, Field, toast } from '../../components/v2/ui'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const DOT = { prospeccao: 'var(--blue)', proposta: 'var(--accent-2)', negociacao: 'var(--amber)', fechado_ganho: 'var(--green)', fechado_perdido: 'var(--red)' }

const emptyForm = { cliente_id: '', titulo: '', descricao: '', valor: '', etapa: 'prospeccao', probabilidade: 30, responsavel: '' }

export default function CrmOportunidadesV2() {
  const { empresa, user } = useAuth()
  const oid = empresa?.id
  const [opps, setOpps] = useState([])
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [dragId, setDragId] = useState(null)
  const [dropStage, setDropStage] = useState(null)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try {
      const [oppsData, clientesData] = await Promise.all([
        listarOportunidades(oid),
        listarClientes(oid),
      ])
      setOpps(oppsData)
      setClientes(clientesData)
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  async function mover(id, etapa) {
    const opp = opps.find((o) => o.id === id)
    if (!opp || opp.etapa === etapa) return
    setOpps((prev) => prev.map((o) => (o.id === id ? { ...o, etapa } : o)))
    try {
      await atualizarOportunidade(id, { etapa })
      const label = ETAPAS.find((e) => e.key === etapa)?.label
      toast(`Movida para "${label}" ✓`)
    } catch (e) {
      toast('Erro ao mover: ' + e.message)
      setOpps((prev) => prev.map((o) => (o.id === id ? { ...o, etapa: opp.etapa } : o)))
    }
  }

  async function salvar() {
    if (!form.cliente_id || !form.titulo?.trim()) { toast('Selecione o cliente e informe o título.'); return }
    setSaving(true)
    try {
      await criarOportunidade(oid, {
        ...form,
        titulo: form.titulo.trim(),
        valor: Number(form.valor) || 0,
        probabilidade: Number(form.probabilidade) || 0,
        responsavel: form.responsavel || user?.email?.split('@')[0] || '',
      })
      toast('Oportunidade criada ✓')
      setModalOpen(false)
      setForm(emptyForm)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSaving(false) }
  }

  const resumo = useMemo(() => {
    const abertas = opps.filter((o) => !['fechado_ganho', 'fechado_perdido'].includes(o.etapa))
    const ganhas = opps.filter((o) => o.etapa === 'fechado_ganho').length
    const perdidas = opps.filter((o) => o.etapa === 'fechado_perdido').length
    return {
      pipeline: abertas.reduce((a, o) => a + Number(o.valor || 0), 0),
      abertas: abertas.length,
      taxa: ganhas + perdidas > 0 ? Math.round((ganhas / (ganhas + perdidas)) * 100) : 0,
    }
  }, [opps])

  function onDragStart(e, id) { setDragId(id); e.dataTransfer.effectAllowed = 'move' }
  function onDragOver(e, stage) { e.preventDefault(); if (dragId) setDropStage(stage) }
  function onDrop(e, stage) {
    e.preventDefault()
    if (dragId) mover(dragId, stage)
    setDragId(null)
    setDropStage(null)
  }

  return (
    <>
      <PageHead
        title="CRM · Pipeline de Vendas"
        sub={`${resumo.abertas} oportunidades abertas · pipeline ${fmtFull(resumo.pipeline)} · conversão ${resumo.taxa}%`}
        actions={<button className="btn btn-primary" onClick={() => setModalOpen(true)}>+ Nova Oportunidade</button>}
      />

      {loading ? (
        <div className="card panel" style={{ fontSize: '.8rem', color: 'var(--muted)' }}>Carregando pipeline…</div>
      ) : (
        <div className="board-scroll">
          <div className="board">
            {ETAPAS.map((et) => {
              const cards = opps.filter((o) => o.etapa === et.key)
              const soma = cards.reduce((a, o) => a + Number(o.valor || 0), 0)
              const isDrop = dropStage === et.key
              return (
                <div
                  key={et.key}
                  className={`column${et.key === 'fechado_ganho' ? ' won' : et.key === 'fechado_perdido' ? ' lost' : ''}${isDrop ? ' drop' : ''}`}
                  onDragOver={(e) => onDragOver(e, et.key)}
                  onDragLeave={() => setDropStage((s) => (s === et.key ? null : s))}
                  onDrop={(e) => onDrop(e, et.key)}
                >
                  <div className="column-head">
                    <span className="c-dot" style={{ background: DOT[et.key] }} />
                    <h4>{et.label}</h4>
                    <span className="c-count">{cards.length}</span>
                  </div>
                  <div className="column-sum">Soma: {fmtFull(soma)}</div>
                  <div className="column-body">
                    {cards.length === 0 && (
                      <div style={{ fontSize: '.68rem', color: 'var(--muted-2)', padding: '14px 6px', textAlign: 'center' }}>
                        Arraste uma oportunidade aqui
                      </div>
                    )}
                    {cards.map((o) => (
                      <div
                        key={o.id}
                        className="opp-card"
                        draggable
                        onDragStart={(e) => onDragStart(e, o.id)}
                        onDragEnd={() => { setDragId(null); setDropStage(null) }}
                      >
                        <h5>{o.titulo}</h5>
                        <div className="company">{o.crm_clientes?.razao_social || o.crm_clientes?.nome_fantasia || 'Cliente'}</div>
                        <div className="oc-vals">
                          <span className="oc-value">{fmtFull(o.valor)}</span>
                          <span className="oc-prob">{Number(o.probabilidade) || 0}% prob.</span>
                        </div>
                        <div className="prob-bar"><div className="prob-fill" style={{ width: `${Number(o.probabilidade) || 0}%` }} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {modalOpen && (
        <Modal
          title="Nova Oportunidade"
          subtitle="Adicione um negócio ao pipeline"
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Criando…' : 'Criar'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Título *">
                <input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} placeholder="Ex.: Sistema de gestão — implantação" />
              </Field>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Cliente *">
                <select value={form.cliente_id} onChange={(e) => setForm({ ...form, cliente_id: e.target.value })}>
                  <option value="">Selecione o cliente…</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>{c.razao_social}{c.nome_fantasia ? ` (${c.nome_fantasia})` : ''}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Valor (R$)">
              <input type="number" step="0.01" min="0" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
            </Field>
            <Field label="Probabilidade (%)">
              <input type="number" min="0" max="100" value={form.probabilidade} onChange={(e) => setForm({ ...form, probabilidade: e.target.value })} />
            </Field>
            <Field label="Etapa inicial">
              <select value={form.etapa} onChange={(e) => setForm({ ...form, etapa: e.target.value })}>
                {ETAPAS.map((et) => <option key={et.key} value={et.key}>{et.label}</option>)}
              </select>
            </Field>
            <Field label="Responsável">
              <input value={form.responsavel} onChange={(e) => setForm({ ...form, responsavel: e.target.value })} placeholder="Opcional" />
            </Field>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Descrição">
                <textarea rows={3} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Detalhes do negócio…" />
              </Field>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
