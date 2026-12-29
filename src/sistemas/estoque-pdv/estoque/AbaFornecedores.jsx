import { useState } from 'react'
import { Modal, Field, Badge, toast } from '../../../components/v2/ui'
import { salvarFornecedor, excluirFornecedor } from '../movimentacaoService'

const vazio = { nome: '', documento: '', telefone: '', email: '', observacao: '', ativo: true }

/** Cadastro de fornecedores da empresa (usado na entrada de estoque e no produto). */
export default function AbaFornecedores({ organizacaoId, fornecedores = [], produtos = [], podeExcluir = false, onMudou }) {
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(vazio)
  const [salvando, setSalvando] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const qtdProdutos = (id) => produtos.filter((p) => p.fornecedor_id === id).length

  function abrir(f = null) {
    setEditando(f || {})
    setForm(f ? { ...vazio, ...f, documento: f.documento || '', telefone: f.telefone || '', email: f.email || '', observacao: f.observacao || '' } : vazio)
  }

  async function salvar() {
    setSalvando(true)
    try {
      await salvarFornecedor(organizacaoId, form, editando?.id || null)
      toast('Fornecedor salvo ✓')
      setEditando(null)
      onMudou?.()
    } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  async function excluir(f) {
    if (!window.confirm(`Excluir o fornecedor "${f.nome}"? Os produtos e o histórico continuam, só sem o vínculo.`)) return
    try { await excluirFornecedor(organizacaoId, f.id); toast('Fornecedor excluído.'); onMudou?.() }
    catch (e) { toast(e.message) }
  }

  return (
    <div id="aba-fornecedores">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '.84rem' }}>De quem você compra. Aparece na entrada de estoque e no histórico.</p>
        <button id="forn-novo" className="btn btn-primary" onClick={() => abrir()}>+ Novo fornecedor</button>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ minWidth: 560 }}>
          <thead><tr><th>Fornecedor</th><th>Contato</th><th style={{ textAlign: 'right' }}>Produtos</th><th>Situação</th><th style={{ textAlign: 'right' }}>Ações</th></tr></thead>
          <tbody>
            {!fornecedores.length && <tr><td colSpan={5} style={{ padding: 20, color: 'var(--muted)' }}>Nenhum fornecedor cadastrado.</td></tr>}
            {fornecedores.map((f) => (
              <tr key={f.id}>
                <td><b>{f.nome}</b>{f.documento ? <><br /><small style={{ color: 'var(--muted)' }}>{f.documento}</small></> : null}</td>
                <td style={{ fontSize: '.8rem' }}>{[f.telefone, f.email].filter(Boolean).join(' · ') || '—'}</td>
                <td style={{ textAlign: 'right' }}>{qtdProdutos(f.id)}</td>
                <td><Badge color={f.ativo !== false ? 'green' : 'gray'}>{f.ativo !== false ? 'Ativo' : 'Inativo'}</Badge></td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => abrir(f)}>Editar</button>
                  {podeExcluir && <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => excluir(f)}>Excluir</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editando && (
        <Modal id="modal-fornecedor" title={editando.id ? 'Editar fornecedor' : 'Novo fornecedor'} onClose={() => setEditando(null)} maxW={560}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setEditando(null)}>Cancelar</button>
            <button id="forn-salvar" className="btn btn-primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          </>}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div style={{ gridColumn: '1 / -1' }}><Field label="Nome"><input id="forn-nome" value={form.nome} onChange={(e) => set('nome', e.target.value)} maxLength={120} /></Field></div>
            <Field label="CNPJ / CPF"><input value={form.documento} onChange={(e) => set('documento', e.target.value)} maxLength={20} /></Field>
            <Field label="Telefone / WhatsApp"><input value={form.telefone} onChange={(e) => set('telefone', e.target.value)} maxLength={30} /></Field>
            <Field label="E-mail"><input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={120} /></Field>
            <Field label="Situação">
              <select value={form.ativo ? '1' : '0'} onChange={(e) => set('ativo', e.target.value === '1')}><option value="1">Ativo</option><option value="0">Inativo</option></select>
            </Field>
            <div style={{ gridColumn: '1 / -1' }}><Field label="Observação"><input value={form.observacao} onChange={(e) => set('observacao', e.target.value)} maxLength={500} placeholder="Ex.: entrega às terças" /></Field></div>
          </div>
        </Modal>
      )}
    </div>
  )
}
