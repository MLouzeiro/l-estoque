import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { criarContrato } from '../../services/contratoService'
import { carregarFinanceiro } from '../../sistemas/financeiro/regras';
import { indexarBaixas } from '../../sistemas/financeiro/regras';
import { Modal, PageHead, Badge, Field, toast, Card, KpiCard } from '../../components/v2/ui'
import { diaFortaleza } from '../../utils/data'
import { addMeses, rotuloMes } from '../../sistemas/financeiro/regras';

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
  const [fin, setFin] = useState(null)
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
      const [c, i, f] = await Promise.all([
        supabase.from('contratos').select('*').eq('organizacao_id', oid).order('created_at', { ascending: false }),
        supabase.from('contrato_itens').select('contrato_id, valor, valor_pago, situacao, data_execucao').eq('organizacao_id', oid),
        carregarFinanceiro(oid).catch(() => null),
      ])
      setContratos(c.data || [])
      setItens(i.data || [])
      setFin(f)
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const hoje = diaFortaleza()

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

  const titulosContrato = useMemo(
    () => (fin?.titulos || []).filter((t) => t.tipo === 'receita' && t.origem === 'contrato' && t.contratoId),
    [fin],
  )
  const indiceFin = useMemo(() => indexarBaixas(fin?.baixas || []), [fin])

  const financeiroAgregados = useMemo(() => {
    const mapa = {}
    for (const t of titulosContrato) {
      const pago = indiceFin.resumo.get(t.id)?.pago || 0
      const restante = t.status === 'cancelado' ? 0 : Math.max(0, t.valor - pago)
      const atual = mapa[t.contratoId] || { emitido: 0, recebido: 0, pendente: 0, atrasado: 0, titulos: 0 }
      atual.emitido += t.valor
      atual.recebido += pago
      atual.pendente += restante
      if (restante > 0 && t.vencimento && t.vencimento < hoje) atual.atrasado += restante
      atual.titulos += 1
      mapa[t.contratoId] = atual
    }
    return mapa
  }, [titulosContrato, indiceFin, hoje])

  const resumoFinanceiro = useMemo(() => {
    const linhas = Object.values(financeiroAgregados)
    return {
      recebido: linhas.reduce((a, r) => a + r.recebido, 0) / 100,
      pendente: linhas.reduce((a, r) => a + r.pendente, 0) / 100,
      atrasado: linhas.reduce((a, r) => a + r.atrasado, 0) / 100,
      emitido: linhas.reduce((a, r) => a + r.emitido, 0) / 100,
      titulos: linhas.reduce((a, r) => a + r.titulos, 0),
    }
  }, [financeiroAgregados])

  const serieRecebimentos = useMemo(() => {
    const base = hoje.slice(0, 7)
    const meses = Array.from({ length: 9 }, (_, i) => addMeses(base, i - 5))
    const mapa = new Map(meses.map((m) => [m, { mes: m, label: rotuloMes(m), recebido: 0, previsto: 0 }]))
    for (const t of titulosContrato) {
      for (const b of indiceFin.porTitulo.get(t.id) || []) {
        const item = mapa.get(String(b.data || '').slice(0, 7))
        if (item) item.recebido += b.valor / 100
      }
      const pago = indiceFin.resumo.get(t.id)?.pago || 0
      const restante = t.status === 'cancelado' ? 0 : Math.max(0, t.valor - pago)
      const item = mapa.get(String(t.vencimento || '').slice(0, 7))
      if (item && restante > 0) item.previsto += restante / 100
    }
    return [...mapa.values()]
  }, [titulosContrato, indiceFin, hoje])

  const topPendencias = useMemo(() => Object.entries(financeiroAgregados)
    .map(([id, r]) => ({ id, ...r, nome: contratos.find((c) => c.id === id)?.razao_social || 'Contrato' }))
    .filter((r) => r.pendente > 0)
    .sort((a, b) => b.pendente - a.pendente)
    .slice(0, 5), [financeiroAgregados, contratos])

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

  const legado = useMemo(() => Object.values(agregados).reduce(
    (a, x) => ({ pago: a.pago + x.pago, pendente: a.pendente + x.pendente, atrasado: a.atrasado + x.atrasado }),
    { pago: 0, pendente: 0, atrasado: 0 },
  ), [agregados])
  const temFinanceiro = resumoFinanceiro.titulos > 0
  const recebidoTotal = temFinanceiro ? resumoFinanceiro.recebido : legado.pago
  const pendenteTotal = temFinanceiro ? resumoFinanceiro.pendente : legado.pendente
  const atrasadoTotal = temFinanceiro ? resumoFinanceiro.atrasado : legado.atrasado
  const ativos = contratos.filter((c) => ['ativo', 'vigente'].includes((c.status || '').toLowerCase())).length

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
        sub={`${filtrados.length} contratos · recebível pendente ${fmtFull(pendenteTotal)}${atrasadoTotal > 0 ? ` · ${fmtFull(atrasadoTotal)} em atraso` : ''}`}
        actions={<button className="btn btn-primary" onClick={() => setModalOpen(true)}>+ Novo Contrato</button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
        <KpiCard label="Recebido" value={fmtFull(recebidoTotal)} deltaUp footer="baixas reais dos títulos de contrato" />
        <KpiCard label="Recebível pendente" value={fmtFull(pendenteTotal)} footer={`${resumoFinanceiro.titulos} título(s) de contrato`} />
        <KpiCard label="Em atraso" value={fmtFull(atrasadoTotal)} footer={atrasadoTotal > 0 ? 'vencido e ainda em aberto' : 'nada vencido em aberto'} />
        <KpiCard label="Contratos ativos" value={String(ativos)} footer={`${contratos.length} no total`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 12, marginBottom: 12 }}>
        <Card style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <b>Recebimentos de contratos</b>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Baixas realizadas x saldo em aberto pelo vencimento.</div>
            </div>
            {!fin && !loading && <Badge color="amber">Financeiro indisponível — usando itens legados</Badge>}
          </div>
          <div style={{ height: 260, marginTop: 8 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serieRecebimentos} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,.18)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)} tickLine={false} axisLine={false} fontSize={11} />
                <Tooltip formatter={(v) => fmtFull(v)} />
                <Legend />
                <Bar dataKey="recebido" name="Recebido" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="previsto" name="Em aberto" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card style={{ padding: 14 }}>
          <b>Maiores pendências</b>
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>Títulos de contrato em aberto, por cliente.</div>
          {topPendencias.length === 0 && <p style={{ opacity: 0.65 }}>Nenhuma pendência de contrato.</p>}
          {topPendencias.map((r) => (
            <div key={r.id} style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nome}</b>
                <b style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{fmtFull(r.pendente / 100)}</b>
              </div>
              {r.atrasado > 0 && (
                <div style={{ fontSize: 11, color: 'var(--red)' }}>{fmtFull(r.atrasado / 100)} em atraso</div>
              )}
            </div>
          ))}
        </Card>
      </div>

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
              const finAg = financeiroAgregados[c.id]
              const recebido = finAg ? finAg.recebido / 100 : ag.pago
              const pendente = finAg ? finAg.pendente / 100 : ag.pendente
              const atrasado = finAg ? finAg.atrasado / 100 : ag.atrasado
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
                  <td style={{ textAlign: 'right', color: 'var(--green)' }} className="num">{fmtFull(recebido)}</td>
                  <td style={{ textAlign: 'right', color: atrasado > 0 ? 'var(--red)' : 'var(--text-dim)' }} className="num">
                    {fmtFull(pendente)}{atrasado > 0 && <span style={{ fontSize: '.62rem', display: 'block', color: 'var(--red)' }}>▲ atrasado</span>}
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
