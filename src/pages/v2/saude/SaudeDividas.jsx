// Aba Minhas Dívidas — lista, cadastro, quitação de parcela e simulador
import { useState } from 'react'
import { Modal, Field, Badge, toast, Card } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { simularQuitacao, ordemQuitacao } from '../../../utils/saudeCalculos'
import * as saudeService from '../../../services/saudeService'

const fmt = (c) => centsToBRL(c)
const MODS = [
  ['consignado', 'Crédito consignado'], ['pessoal', 'Empréstimo pessoal'], ['financiamento', 'Financiamento'],
  ['cartao', 'Cartão de crédito'], ['bancaria', 'Dívida bancária'], ['comercial', 'Dívida comercial'],
  ['antiga', 'Dívida antiga'], ['acordo', 'Acordo renegociado'],
]

const FORM_BASE = { instituicao: '', modalidade: 'pessoal', valor_original: 0, juros_mensal: 0, parcelas_total: 1, parcelas_pagas: 0, valor_parcela: 0, dia_vencimento: 5, saldo_devedor: '' }

export default function SaudeDividas({ espaco, dados, reload, pronto }) {
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState(null)
  const [form, setForm] = useState(FORM_BASE)
  const [sim, setSim] = useState(null) // dívida em simulação
  const [reserva, setReserva] = useState('0')

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>

  const abrir = (d) => {
    if (d) {
      setEdit(d)
      setForm({
        ...d,
        valor_original: String(d.valor_original ?? ''),
        valor_parcela: String(d.valor_parcela ?? ''),
        saldo_devedor: d.saldo_devedor != null ? String(d.saldo_devedor) : '',
      })
    } else { setEdit(null); setForm(FORM_BASE) }
    setModal(true)
  }

  async function salvar() {
    try {
      const patch = {
        instituicao: form.instituicao, modalidade: form.modalidade,
        valor_original: Number(form.valor_original || 0),
        juros_mensal: Number(form.juros_mensal || 0),
        parcelas_total: Math.max(1, Number(form.parcelas_total || 1)),
        parcelas_pagas: Math.max(0, Number(form.parcelas_pagas || 0)),
        valor_parcela: Number(form.valor_parcela || 0),
        dia_vencimento: form.dia_vencimento ? Number(form.dia_vencimento) : null,
        saldo_devedor: form.saldo_devedor === '' ? null : Number(form.saldo_devedor),
        situacao: form.situacao || 'ativa',
        acordo_observacao: form.acordo_observacao || null,
      }
      if (edit) await saudeService.atualizarDivida(edit.id, patch)
      else await saudeService.criarDivida(espaco.id, patch)
      setModal(false); await reload(); toast('Dívida salva')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function pagarParcela(d) {
    try {
      const pagas = (d.parcelas_pagas || 0) + 1
      const total = Math.max(1, d.parcelas_total || 1)
      const patch = {
        parcelas_pagas: Math.min(pagas, total),
        saldo_devedor: pagas >= total ? 0 : Math.round((Number(d.saldo_devedor ?? d.valor_original)) * (1 - Math.min(pagas, total) / total)),
        situacao: pagas >= total ? 'quitada' : d.situacao,
      }
      await saudeService.atualizarDivida(d.id, patch)
      await reload(); toast(pagas >= total ? 'Dívida quitada!' : 'Parcela registrada')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function quitar(d) {
    if (!confirm(`Marcar ${d.instituicao} como quitada?`)) return
    try { await saudeService.atualizarDivida(d.id, { situacao: 'quitada', saldo_devedor: 0 }); await reload(); toast('Quitada') } catch (e) { toast('Erro: ' + e.message) }
  }

  const ativas = (dados.dividas || []).filter((d) => d.situacao === 'ativa' || d.situacao === 'inadimplente')
  const historicas = (dados.dividas || []).filter((d) => d.situacao === 'quitada' || d.situacao === 'renegociada')
  const simRes = sim ? simularQuitacao(sim) : null
  const planoReserva = ordemQuitacao(ativas, reserva)

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button className="btn btn-primary" onClick={() => abrir(null)}>+ Nova dívida</button>
      </div>

      <table className="tbl">
        <thead><tr><th>Instituição</th><th>Modalidade</th><th style={{ textAlign: 'right' }}>Saldo</th><th style={{ textAlign: 'right' }}>Juros</th><th style={{ textAlign: 'right' }}>Parcela</th><th>Situação</th><th></th></tr></thead>
        <tbody>
          {ativas.length === 0 && <tr><td colSpan={7} style={{ opacity: 0.6 }}>Nenhuma dívida ativa. 🎉</td></tr>}
          {ativas.map((d) => {
            const s = simularQuitacao(d)
            return (
              <tr key={d.id}>
                <td><b>{d.instituicao}</b><br /><small style={{ opacity: 0.6 }}>{(d.parcelas_pagas || 0)}/{d.parcelas_total} parcelas</small></td>
                <td>{MODS.find(([k]) => k === d.modalidade)?.[1] || d.modalidade}</td>
                <td style={{ textAlign: 'right' }}>{fmt(s.saldo)}</td>
                <td style={{ textAlign: 'right' }}>{Number(d.juros_mensal || 0).toFixed(2)}%/mês</td>
                <td style={{ textAlign: 'right' }}>{fmt(Math.round((d.valor_parcela || 0) * 100))}</td>
                <td><Badge color={d.situacao === 'inadimplente' ? 'red' : 'yellow'}>{d.situacao}</Badge></td>
                <td className="row-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => pagarParcela(d)}>Pagar parcela</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setSim(d)}>Simular</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => abrir(d)}>Editar</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => quitar(d)}>Quitar</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {historicas.length > 0 && (
        <>
          <h4 style={{ margin: '16px 0 6px' }}>Quitadas / renegociadas</h4>
          <table className="tbl">
            <tbody>
              {historicas.map((d) => (
                <tr key={d.id}>
                  <td>{d.instituicao}</td><td>{MODS.find(([k]) => k === d.modalidade)?.[1]}</td>
                  <td><Badge color="green">{d.situacao}</Badge></td>
                  <td className="row-actions"><button className="btn btn-ghost btn-sm" onClick={() => abrir(d)}>Ver/editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {sim && simRes && (
        <Modal id="saude-sim" title={`Simulador · ${sim.instituicao}`} onClose={() => setSim(null)}
          footer={<button className="btn btn-ghost" onClick={() => setSim(null)}>Fechar</button>}>
          <Card>
            <p>Continuando como está: <b>{simRes.restantes} parcelas</b> de <b>{fmt(simRes.parcelaAtual)}</b> = total <b>{fmt(simRes.custoContinuando)}</b>, com <b>{fmt(simRes.jurosFuturos)}</b> de juros pela frente.</p>
            <p>Quitando hoje: <b>{fmt(simRes.quitarAntecipado)}</b> → economia de <b style={{ color: 'var(--ok, #059669)' }}>{fmt(simRes.economia)}</b>.</p>
            {(Number(sim.juros_mensal) || 0) === 0 && <Badge color="gray">Sem juros informados — simulação sem juros.</Badge>}
          </Card>
          <p style={{ marginTop: 10 }}><b>Plano com reserva de {fmt(Math.round(Number(reserva || 0) * 100))}:</b></p>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input className="inp" type="number" step="0.01" placeholder="Reserva disponível (R$)" value={reserva} onChange={(e) => setReserva(e.target.value)} />
          </div>
          {planoReserva.ordem.map((o, i) => (
            <div key={o.id} style={{ padding: '4px 0' }}>
              {i + 1}. <b>{o.instituicao}</b> — {o.podeQuitar ? <Badge color="green">quita com a reserva</Badge> : <Badge color="gray">{fmt(o.saldo)} pendente</Badge>}
            </div>
          ))}
          {planoReserva.reservaSobra > 0 && <p>Sobra de reserva após plano: {fmt(planoReserva.reservaSobra)}.</p>}
        </Modal>
      )}

      {modal && (
        <Modal id="saude-divida" title={edit ? 'Editar dívida' : 'Nova dívida'} onClose={() => setModal(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvar}>Salvar</button>
          </>}>
          <Field label="Instituição / credor"><input className="inp" value={form.instituicao || ''} onChange={(e) => setForm({ ...form, instituicao: e.target.value })} /></Field>
          <Field label="Modalidade"><select className="inp" value={form.modalidade} onChange={(e) => setForm({ ...form, modalidade: e.target.value })}>{MODS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Valor original (R$)"><input className="inp" type="number" step="0.01" value={form.valor_original ?? ''} onChange={(e) => setForm({ ...form, valor_original: e.target.value })} /></Field>
          <Field label="Juros mensais (%)"><input className="inp" type="number" step="0.01" value={form.juros_mensal ?? 0} onChange={(e) => setForm({ ...form, juros_mensal: e.target.value })} /></Field>
          <Field label="Parcelas total"><input className="inp" type="number" min="1" value={form.parcelas_total ?? 1} onChange={(e) => setForm({ ...form, parcelas_total: e.target.value })} /></Field>
          <Field label="Parcelas pagas"><input className="inp" type="number" min="0" value={form.parcelas_pagas ?? 0} onChange={(e) => setForm({ ...form, parcelas_pagas: e.target.value })} /></Field>
          <Field label="Valor da parcela (R$)"><input className="inp" type="number" step="0.01" value={form.valor_parcela ?? ''} onChange={(e) => setForm({ ...form, valor_parcela: e.target.value })} /></Field>
          <Field label="Dia de vencimento"><input className="inp" type="number" min="1" max="31" value={form.dia_vencimento ?? 5} onChange={(e) => setForm({ ...form, dia_vencimento: e.target.value })} /></Field>
          <Field label="Saldo devedor atual (R$, opcional)"><input className="inp" type="number" step="0.01" value={form.saldo_devedor ?? ''} onChange={(e) => setForm({ ...form, saldo_devedor: e.target.value })} /></Field>
          <Field label="Situação"><select className="inp" value={form.situacao || 'ativa'} onChange={(e) => setForm({ ...form, situacao: e.target.value })}>
            <option value="ativa">Ativa</option><option value="inadimplente">Inadimplente</option><option value="renegociada">Renegociada</option><option value="quitada">Quitada</option>
          </select></Field>
          <Field label="Observação do acordo"><textarea className="inp" rows={2} value={form.acordo_observacao || ''} onChange={(e) => setForm({ ...form, acordo_observacao: e.target.value })} /></Field>
        </Modal>
      )}
    </div>
  )
}
