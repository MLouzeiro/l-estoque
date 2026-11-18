// Aba Metas & Estratégias — metas com progresso + projeções e renda extra
import { useState } from 'react'
import { Modal, Field, Badge, toast, Card } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { rentabilidadeHora } from '../../../utils/saudeCalculos'
import * as saudeService from '../../../services/saudeService'

const fmt = (c) => centsToBRL(c)
const BASE = { nome: '', valor_alvo: 0, valor_atual: 0, prazo: '' }

export default function SaudeMetas({ espaco, dados, ctx, reload, pronto }) {
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState(null)
  const [form, setForm] = useState(BASE)
  const [extra, setExtra] = useState({ bruto: '', custos: '', horas: '' })

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>
  const resumo = ctx?.resumo || { fixas: 0, variaveis: 0, resultado: 0 }

  const abrir = (m) => {
    if (m) {
      setEdit(m); setForm({ ...m, valor_alvo: String(m.valor_alvo ?? ''), valor_atual: String(m.valor_atual ?? '') })
    } else { setEdit(null); setForm(BASE) }
    setModal(true)
  }

  async function salvar() {
    try {
      const patch = { nome: form.nome, valor_alvo: Number(form.valor_alvo || 0), valor_atual: Number(form.valor_atual || 0), prazo: form.prazo || null, status: form.status || 'ativa' }
      if (edit) await saudeService.atualizarMeta(edit.id, patch)
      else await saudeService.criarMeta(espaco.id, patch)
      setModal(false); await reload(); toast('Meta salva')
    } catch (e) { toast('Erro: ' + e.message) }
  }
  async function aporte(m) {
    const v = prompt('Valor do aporte (R$):', '0')
    if (v == null) return
    try {
      await saudeService.atualizarMeta(m.id, { valor_atual: (m.valor_atual || 0) + Number(v) })
      await reload(); toast('Aporte registrado')
    } catch (e) { toast('Erro: ' + e.message) }
  }
  async function concluir(m) {
    try { await saudeService.atualizarMeta(m.id, { status: m.status === 'concluida' ? 'ativa' : 'concluida', valor_atual: m.status === 'concluida' ? m.valor_atual : m.valor_alvo }); await reload() } catch (e) { toast('Erro: ' + e.message) }
  }

  const ativas = (dados.metas || []).filter((m) => m.status === 'ativa')
  const outras = (dados.metas || []).filter((m) => m.status !== 'ativa')
  const hora = rentabilidadeHora(Number(extra.bruto || 0), Number(extra.custos || 0), extra.horas)
  const alvoReserva = resumo.fixas * 6
  const mesesReserva = resumo.resultado > 0 ? Math.ceil(alvoReserva / Math.max(1, resumo.resultado)) : null

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button className="btn btn-primary" onClick={() => abrir(null)}>+ Nova meta</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 14 }}>
        {ativas.map((m) => {
          const pct = m.valor_alvo > 0 ? Math.min(100, Math.round(((m.valor_atual || 0) / m.valor_alvo) * 100)) : 0
          const faltam = Math.max(0, m.valor_alvo - (m.valor_atual || 0))
          const meses = resumo.resultado > 0 ? Math.ceil((faltam * 100) / resumo.resultado) : null
          return (
            <Card key={m.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{m.nome}</b>{m.prazo && <Badge color="gray">{m.prazo}</Badge>}
              </div>
              <div style={{ height: 8, background: 'var(--line, #e5e7eb)', borderRadius: 4, margin: '8px 0' }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: 'var(--ok, #059669)' }} />
              </div>
              <small style={{ opacity: 0.7 }}>{fmt(Math.round((m.valor_atual || 0) * 100))} de {fmt(Math.round(m.valor_alvo * 100))} ({pct}%)</small>
              <div className="row-actions" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => aporte(m)}>Aporte</button>
                <button className="btn btn-ghost btn-sm" onClick={() => abrir(m)}>Editar</button>
                <button className="btn btn-ghost btn-sm" onClick={() => concluir(m)}>Concluir</button>
              </div>
              {meses && <small>Com o excedente atual: {meses} mês(es) para concluir.</small>}
            </Card>
          )
        })}
        {ativas.length === 0 && <Card>Nenhuma meta ativa. Crie uma: reserva de emergência, quitar dívida X, etc.</Card>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
        <Card>
          <b>Estratégia · Reserva de emergência</b>
          <p>Alvo: {centsToBRL(alvoReserva)} (6× despesas fixas de {centsToBRL(resumo.fixas)}).</p>
          {mesesReserva != null
            ? <p>No ritmo atual (excedente {fmt(resumo.resultado)}/mês): completa em <b>{mesesReserva} meses</b>.</p>
            : <p>Sem excedente mensal hoje. Corte de variáveis ou renda extra é o caminho.</p>}
        </Card>

        <Card>
          <b>Estratégia · Renda extra</b>
          <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
            <Field label="Bruto do trabalho extra (R$)"><input className="inp" type="number" step="0.01" value={extra.bruto} onChange={(e) => setExtra({ ...extra, bruto: e.target.value })} /></Field>
            <Field label="Custos envolvidos (R$)"><input className="inp" type="number" step="0.01" value={extra.custos} onChange={(e) => setExtra({ ...extra, custos: e.target.value })} /></Field>
            <Field label="Horas estimadas"><input className="inp" type="number" step="0.5" value={extra.horas} onChange={(e) => setExtra({ ...extra, horas: e.target.value })} /></Field>
            <Badge color={hora > 0 ? 'green' : 'gray'}>Rentabilidade por hora: {hora > 0 ? fmt(hora) : '—'}</Badge>
          </div>
        </Card>
      </div>

      {outras.length > 0 && (
        <>
          <h4 style={{ margin: '14px 0 6px' }}>Concluídas / canceladas</h4>
          <table className="tbl"><tbody>
            {outras.map((m) => (
              <tr key={m.id}>
                <td>{m.nome}</td><td><Badge color={m.status === 'concluida' ? 'green' : 'gray'}>{m.status}</Badge></td>
                <td className="row-actions"><button className="btn btn-ghost btn-sm" onClick={() => abrir(m)}>Ver</button></td>
              </tr>
            ))}
          </tbody></table>
        </>
      )}

      {modal && (
        <Modal id="saude-meta" title={edit ? 'Editar meta' : 'Nova meta'} onClose={() => setModal(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvar}>Salvar</button>
          </>}>
          <Field label="Nome"><input className="inp" value={form.nome || ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Reserva de emergência" /></Field>
          <Field label="Valor alvo (R$)"><input className="inp" type="number" step="0.01" value={form.valor_alvo ?? ''} onChange={(e) => setForm({ ...form, valor_alvo: e.target.value })} /></Field>
          <Field label="Valor atual (R$)"><input className="inp" type="number" step="0.01" value={form.valor_atual ?? ''} onChange={(e) => setForm({ ...form, valor_atual: e.target.value })} /></Field>
          <Field label="Prazo (opcional)"><input className="inp" type="date" value={form.prazo || ''} onChange={(e) => setForm({ ...form, prazo: e.target.value })} /></Field>
          {edit && (
            <Field label="Status"><select className="inp" value={form.status || 'ativa'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ativa">Ativa</option><option value="concluida">Concluída</option><option value="cancelada">Cancelada</option>
            </select></Field>
          )}
        </Modal>
      )}
    </div>
  )
}
