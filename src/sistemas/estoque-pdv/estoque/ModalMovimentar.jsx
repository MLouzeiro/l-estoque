import { useMemo, useState } from 'react'
import { Modal, Field, toast } from '../../../components/v2/ui'
import { TIPOS_MOVIMENTO, NATUREZAS, previaMovimento, montarPayloadMovimento } from '../estoqueCalculos'
import { movimentarEstoque } from '../movimentacaoService'
import { criarDespesa } from '../../financeiro/regras'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const hojeIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

/** Entrada, saída, perda ou ajuste de um produto, com prévia do saldo e do custo médio. */
export default function ModalMovimentar({ organizacaoId, produtos = [], fornecedores = [], produtoInicial = null, tipoInicial = 'entrada', podeAjustar = false, podeSaida = true, temFinanceiro = false, onClose, onSalvo }) {
  const [form, setForm] = useState(() => ({
    tipo: (tipoInicial === 'saida' || tipoInicial === 'perda') && !podeSaida ? 'entrada' : tipoInicial, produto_id: produtoInicial?.id || '', quantidade: '', natureza: NATUREZAS[tipoInicial]?.[0]?.[0] || tipoInicial,
    custo_unitario: produtoInicial?.custo ?? '', fornecedor_id: produtoInicial?.fornecedor_id || '', documento: '', lote: '', validade: '', observacao: '',
  }))
  const [busca, setBusca] = useState(produtoInicial?.nome || '')
  const [lancarFinanceiro, setLancarFinanceiro] = useState(false)
  const [salvando, setSalvando] = useState(false)

  const produto = produtos.find((p) => p.id === form.produto_id) || null
  const sugestoes = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t || (produto && produto.nome.toLowerCase() === t)) return []
    return produtos.filter((p) => `${p.nome} ${p.codigo || ''}`.toLowerCase().includes(t)).slice(0, 8)
  }, [busca, produtos, produto])

  const previa = produto ? previaMovimento({ tipo: form.tipo, saldo: produto.estoque, quantidade: form.quantidade, custoAtual: produto.custo, custoUnitario: form.custo_unitario }) : null
  const sigla = produto?.sigla || 'UN'
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  function escolherTipo(tipo) {
    if (tipo === 'ajuste' && !podeAjustar) { toast('Só o administrador ou gestor pode ajustar o saldo.'); return }
    if ((tipo === 'saida' || tipo === 'perda') && !podeSaida) { toast('Você não tem autorização para lançar saídas. Peça ao administrador em Equipe.'); return }
    setForm((f) => ({ ...f, tipo, natureza: NATUREZAS[tipo]?.[0]?.[0] || tipo }))
  }

  function escolherProduto(p) {
    setBusca(p.nome)
    setForm((f) => ({ ...f, produto_id: p.id, custo_unitario: p.custo ?? '', fornecedor_id: p.fornecedor_id || f.fornecedor_id }))
  }

  function lerCodigo(e) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const t = busca.trim()
    const achado = produtos.find((p) => p.codigo && String(p.codigo) === t) || (sugestoes.length === 1 ? sugestoes[0] : null)
    if (achado) escolherProduto(achado)
  }

  async function registrar(continuar) {
    if (!produto) { toast('Escolha o produto.'); return }
    if (!previa?.ok) { toast(previa?.erro || 'Confira os dados.'); return }
    setSalvando(true)
    try {
      const r = await movimentarEstoque(montarPayloadMovimento(organizacaoId, form))
      if (lancarFinanceiro && form.tipo === 'entrada' && previa.total > 0) {
        const forn = fornecedores.find((f) => f.id === form.fornecedor_id)
        try {
          await criarDespesa(organizacaoId, {
            descricao: `Compra ${produto.nome}${forn ? ' · ' + forn.nome : ''}${form.documento ? ' · ' + form.documento : ''}`.slice(0, 120),
            valor: previa.total, tipo: 'saida', categoria: 'fornecedores', data_vencimento: hojeIso(),
            forma_pagamento: 'boleto', pago: false, valor_pago: 0, data_pagamento: null,
          })
        } catch (e) { toast('Estoque ok, mas a conta a pagar falhou: ' + e.message) }
      }
      toast(`${produto.nome}: ${r?.saldo_anterior ?? previa.saldoAnterior} → ${r?.saldo_posterior ?? previa.saldoNovo} ${sigla} ✓`)
      onSalvo?.()
      if (continuar) {
        setBusca('')
        setForm((f) => ({ ...f, produto_id: '', quantidade: '', documento: f.documento, lote: '', validade: '', observacao: '' }))
      } else onClose?.()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSalvando(false) }
  }

  const botao = { entrada: 'Registrar entrada', saida: 'Registrar saída', perda: 'Registrar perda', ajuste: 'Ajustar saldo' }[form.tipo]

  return (
    <Modal
      id="modal-movimentar"
      title="Entrada e saída de estoque"
      subtitle="Tudo fica no histórico com quem fez e o motivo"
      onClose={onClose}
      maxW={720}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-ghost" onClick={() => registrar(true)} disabled={salvando}>Registrar e lançar outro</button>
          <button id="mov-registrar" className="btn btn-primary" onClick={() => registrar(false)} disabled={salvando}>{salvando ? 'Salvando…' : botao}</button>
        </>
      }
    >
      <div role="radiogroup" aria-label="O que aconteceu?" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 14 }}>
        {TIPOS_MOVIMENTO.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={form.tipo === t.id} data-tipo={t.id}
            className={`btn ${form.tipo === t.id ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flexDirection: 'column', alignItems: 'flex-start', minHeight: 56, opacity: (t.id === 'ajuste' && !podeAjustar) || ((t.id === 'saida' || t.id === 'perda') && !podeSaida) ? 0.6 : 1 }}
            onClick={() => escolherTipo(t.id)}>
            <b>{t.label}</b><small style={{ fontWeight: 400 }}>{t.dica}</small>
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <div style={{ gridColumn: '1 / -1', position: 'relative' }}>
          <Field label="Produto (nome ou código de barras)">
            <input id="mov-produto" value={busca} autoFocus={!produtoInicial} onKeyDown={lerCodigo}
              onChange={(e) => { setBusca(e.target.value); if (form.produto_id) set('produto_id', '') }} placeholder="Digite ou bipe o código" />
          </Field>
          {sugestoes.length > 0 && (
            <ul role="listbox" className="card" style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, margin: 0, padding: 4, listStyle: 'none', maxHeight: 240, overflow: 'auto' }}>
              {sugestoes.map((p) => (
                <li key={p.id}>
                  <button type="button" className="btn btn-ghost" style={{ width: '100%', justifyContent: 'space-between' }} onClick={() => escolherProduto(p)}>
                    <span>{p.nome}</span><small>{Number(p.estoque) || 0} {p.sigla || 'UN'}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {produto && <p style={{ margin: '4px 0 0', fontSize: '.74rem', color: 'var(--muted)' }}>No sistema: <b>{Number(produto.estoque) || 0} {sigla}</b> · custo {fmt(produto.custo)}</p>}
        </div>

        <Field label={form.tipo === 'ajuste' ? `Saldo correto (${sigla})` : `Quantidade (${sigla})`}>
          <input id="mov-quantidade" type="number" min="0" step="any" inputMode="decimal" value={form.quantidade} onChange={(e) => set('quantidade', e.target.value)} />
        </Field>
        <Field label="Motivo">
          <select id="mov-natureza" value={form.natureza} onChange={(e) => set('natureza', e.target.value)}>
            {(NATUREZAS[form.tipo] || []).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Field>

        {form.tipo === 'entrada' && (<>
          <Field label="Custo unitário (R$)">
            <input id="mov-custo" type="number" min="0" step="0.01" inputMode="decimal" value={form.custo_unitario} onChange={(e) => set('custo_unitario', e.target.value)} />
          </Field>
          <Field label="Fornecedor">
            <select id="mov-fornecedor" value={form.fornecedor_id} onChange={(e) => set('fornecedor_id', e.target.value)}>
              <option value="">Sem fornecedor</option>
              {fornecedores.filter((f) => f.ativo !== false).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </Field>
          <Field label="Lote (opcional)">
            <input value={form.lote} onChange={(e) => set('lote', e.target.value)} maxLength={40} />
          </Field>
          <Field label="Validade (opcional)">
            <input id="mov-validade" type="date" value={form.validade} onChange={(e) => set('validade', e.target.value)} />
          </Field>
        </>)}
        <Field label="Nota / documento">
          <input value={form.documento} onChange={(e) => set('documento', e.target.value)} maxLength={60} placeholder="Ex.: NF 18.552" />
        </Field>
        <Field label="Observação">
          <input value={form.observacao} onChange={(e) => set('observacao', e.target.value)} maxLength={300} />
        </Field>
      </div>

      {produto && previa && (
        <div id="mov-previa" role="status" className="card" style={{ marginTop: 14, padding: '12px 14px', display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', fontSize: '.84rem', borderColor: previa.ok ? 'var(--green)' : 'var(--amber)' }}>
          {previa.ok ? (<>
            <span>Estoque passa de <b>{previa.saldoAnterior} {sigla}</b> para <b>{previa.saldoNovo} {sigla}</b></span>
            {form.tipo === 'entrada' && Number(produto.custo) !== previa.custoNovo && <span>Custo médio: {fmt(produto.custo)} → <b>{fmt(previa.custoNovo)}</b></span>}
            {previa.total > 0 && <span>{form.tipo === 'entrada' ? 'Total da compra' : 'Valor (custo)'}: <b>{fmt(previa.total)}</b></span>}
          </>) : <span>{previa.erro}</span>}
        </div>
      )}

      {temFinanceiro && form.tipo === 'entrada' && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, fontSize: '.84rem' }}>
          <input id="mov-financeiro" type="checkbox" checked={lancarFinanceiro} onChange={(e) => setLancarFinanceiro(e.target.checked)} />
          Lançar {previa?.total > 0 ? fmt(previa.total) : 'o total'} como conta a pagar no Financeiro
        </label>
      )}
    </Modal>
  )
}
