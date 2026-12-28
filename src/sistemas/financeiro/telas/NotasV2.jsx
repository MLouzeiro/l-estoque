import { useEffect, useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useAuth } from '../../../contexts/AuthContext'
import { listarNotas, cancelarNota, atualizarNota } from '../notaService'
import { PageHead, Badge, toast, Modal, KV, Field } from '../../../components/v2/ui'
import ModalEmitirNfse from '../ModalEmitirNfse'
import NfcePainel from './NfcePainel'
import { gerarPdfNota } from '../notaPdf'
import {
  calcularValoresNota,
  competenciaParaData,
  labelCompetencia,
  normalizarCompetencia,
} from '../notaContrato'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const EMISSOR_NACIONAL_URL = 'https://www.nfse.gov.br/EmissorNacional'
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
  const [aba, setAba] = useState(() => (typeof window !== 'undefined' && window.location.hash === '#nfce' ? 'nfce' : 'nfse'))
  const [notas, setNotas] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fOrigem, setFOrigem] = useState('')
  const [detalhe, setDetalhe] = useState(null)
  const [emitirModal, setEmitirModal] = useState(null)
  const [editModal, setEditModal] = useState(null)
  const [editForm, setEditForm] = useState({
    tomadorNome: '',
    tomadorDocumento: '',
    tipoPessoa: 'juridica',
    competencia: '',
    descricao: '',
    valor: '',
  })
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)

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

  function podeEditar(n) {
    return !!n && (n.simulada || ['erro', 'pendente'].includes(n.status)) && n.status !== 'cancelada'
  }

  function abrirEdicao(n) {
    setEditModal(n)
    setEditForm({
      tomadorNome: n.tomador_nome || '',
      tomadorDocumento: n.tomador_documento || '',
      tipoPessoa: n.tipo_tomador === 'fisica' ? 'fisica' : 'juridica',
      competencia: normalizarCompetencia(n.competencia) || '',
      descricao: n.descricao_servico || '',
      valor: n.valor_servicos ?? '',
    })
  }

  function abrirBaseada(n) {
    setEmitirModal({
      tomadorInicial: {
        nome: n.tomador_nome || '',
        documento: n.tomador_documento || '',
        tipoPessoa: n.tipo_tomador === 'fisica' ? 'fisica' : 'juridica',
        email: n.tomador_email || '',
      },
      servicoInicial: {
        descricao: n.descricao_servico || '',
        valor: n.valor_servicos ?? '',
        codigo: n.codigo_servico || '',
      },
    })
  }

  async function salvarEdicao() {
    if (!editModal) return
    const valorNum = Number(editForm.valor)
    if (!editForm.tomadorNome.trim() || !editForm.descricao.trim() || !Number.isFinite(valorNum) || valorNum <= 0) {
      toast('Preencha tomador, descrição e valor maior que zero.')
      return
    }
    setSalvandoEdicao(true)
    try {
      const atualizada = await atualizarNota(editModal, {
        tomador: {
          nome: editForm.tomadorNome.trim(),
          documento: editForm.tomadorDocumento.trim(),
          tipoPessoa: editForm.tipoPessoa,
        },
        servico: {
          descricao: editForm.descricao.trim(),
          valor: valorNum,
        },
        competencia: editForm.competencia ? competenciaParaData(editForm.competencia) : editModal.competencia,
      })
      toast('Nota atualizada ✓')
      setEditModal(null)
      if (detalhe?.id === atualizada.id) setDetalhe(atualizada)
      carregar()
    } catch (e) {
      toast('Erro: ' + e.message)
    } finally {
      setSalvandoEdicao(false)
    }
  }

  const previewEdicao = useMemo(() => {
    if (!editModal) return null
    return calcularValoresNota({
      valorServicos: editForm.valor,
      aliquotaIss: editModal.aliquota_iss || 0,
      valorDeducoes: editModal.valor_deducoes || 0,
    })
  }, [editModal, editForm.valor])

  const abas = (
    <div role="tablist" aria-label="Tipo de nota" style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
      {[['nfse', 'NFS-e · serviços'], ['nfce', 'NFC-e · cupom fiscal']].map(([id, rotulo]) => (
        <button key={id} id={`aba-${id}`} role="tab" aria-selected={aba === id} className={`btn btn-sm ${aba === id ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setAba(id)}>
          {rotulo}
        </button>
      ))}
    </div>
  )

  if (aba === 'nfce') {
    return (
      <>
        <PageHead title="Notas Fiscais (NFC-e)" sub="Cupom fiscal eletrônico das vendas do caixa" />
        {abas}
        <NfcePainel organizacaoId={oid} />
      </>
    )
  }

  return (
    <>
      <PageHead
        title="Notas Fiscais (NFS-e)"
        sub={`${resumo.qtd} notas válidas · ${fmtFull(resumo.valor)} em serviços · ISS ${fmtFull(resumo.iss)}`}
        actions={
          <button
            className="btn btn-primary"
            disabled={!oid}
            onClick={() => setEmitirModal({ tomadorInicial: {}, servicoInicial: {} })}
          >
            + Emitir NFS-e
          </button>
        }
      />
      {abas}

      <div
        className="card"
        style={{
          padding: '14px 16px',
          marginBottom: 14,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div style={{ flex: '1 1 380px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span className="badge b-green">GRÁTIS</span>
            <b style={{ fontSize: '.8rem' }}>Emitir manualmente pelo gov.br</b>
          </div>
          <p style={{ margin: 0, fontSize: '.72rem', color: 'var(--muted)', lineHeight: 1.45 }}>
            Pessoa física autônoma pode emitir no Emissor Nacional com conta gov.br Prata/Ouro, conforme a legislação municipal, sem comprar certificado. A emissão automática pelo L-Sistema é opcional e exige certificado A1 válido e modo real habilitado; sem isso, a nota gerada aqui é apenas uma prévia simulada, sem validade fiscal.
          </p>
        </div>
        <a
          href={EMISSOR_NACIONAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost"
        >
          Abrir Emissor Nacional <ExternalLink size={14} />
        </a>
      </div>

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
          <option value="contrato">Contratos (mensal)</option>
          <option value="financeiro">Financeiro (parcelas)</option>
          <option value="manual">Avulsa (manual)</option>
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
                      {podeEditar(n) && (
                        <button title="Editar nota simulada" onClick={() => abrirEdicao(n)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                        </button>
                      )}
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
              {podeEditar(detalhe) ? (
                <button className="btn btn-ghost" onClick={() => abrirEdicao(detalhe)}>Editar nota</button>
              ) : (
                <button className="btn btn-ghost" onClick={() => { const n = detalhe; setDetalhe(null); abrirBaseada(n) }}>
                  Emitir complementar / nova
                </button>
              )}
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
              <p style={{ fontSize: '.72rem', color: 'var(--amber)', background: 'var(--amber-soft)', border: '1px solid rgba(217,119,6,.3)', borderRadius: 10, padding: 10 }}>
                Documento simulado — não possui validade fiscal. Você pode editar os valores ou cancelar.
              </p>
            )}
          </div>
        </Modal>
      )}

      {editModal && (
        <Modal
          title={`Editar NFS-e ${editModal.numero || '—'}`}
          subtitle="Disponível para notas simuladas ou com erro"
          onClose={() => setEditModal(null)}
          maxW={520}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setEditModal(null)} disabled={salvandoEdicao}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvarEdicao} disabled={salvandoEdicao}>
                {salvandoEdicao ? 'Salvando…' : 'Salvar alterações'}
              </button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Tomador (cliente)">
                <input value={editForm.tomadorNome} onChange={(e) => setEditForm({ ...editForm, tomadorNome: e.target.value })} />
              </Field>
            </div>
            <Field label="CPF / CNPJ">
              <input value={editForm.tomadorDocumento} onChange={(e) => setEditForm({ ...editForm, tomadorDocumento: e.target.value })} />
            </Field>
            <Field label="Tipo de pessoa">
              <select value={editForm.tipoPessoa} onChange={(e) => setEditForm({ ...editForm, tipoPessoa: e.target.value })}>
                <option value="juridica">PJ (CNPJ)</option>
                <option value="fisica">PF (CPF)</option>
              </select>
            </Field>
            <Field label="Competência (mês)">
              <input type="month" value={editForm.competencia} onChange={(e) => setEditForm({ ...editForm, competencia: e.target.value })} />
            </Field>
            <Field label="Valor dos serviços (R$)">
              <input type="number" step="0.01" min="0.01" value={editForm.valor} onChange={(e) => setEditForm({ ...editForm, valor: e.target.value })} />
            </Field>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Descrição do serviço">
                <textarea rows={2} value={editForm.descricao} onChange={(e) => setEditForm({ ...editForm, descricao: e.target.value })} />
              </Field>
            </div>
            {previewEdicao && (
              <div style={{ gridColumn: '1 / -1', background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 10, padding: 12, fontSize: '.76rem', display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Valor dos serviços</span>
                  <b>{fmtFull(previewEdicao.valorServicos)}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>ISS ({previewEdicao.aliquotaIss}%)</span>
                  <b>{fmtFull(previewEdicao.valorIss)}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Valor líquido</span>
                  <b>{fmtFull(previewEdicao.valorLiquido)}</b>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {emitirModal && oid && (
        <ModalEmitirNfse
          organizacaoId={oid}
          origem="manual"
          origemId={null}
          tomadorInicial={emitirModal.tomadorInicial}
          servicoInicial={emitirModal.servicoInicial}
          onEmitido={() => carregar()}
          onClose={() => setEmitirModal(null)}
        />
      )}
    </>
  )
}
