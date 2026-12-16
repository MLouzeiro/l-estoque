import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { criarProduto, atualizarProduto, deletarProduto } from '../../services/produtoService'
import { Modal, PageHead, Badge, Field, toast } from '../../components/v2/ui'
import EditorCardapioProduto from '../../components/cardapio/EditorCardapioProduto'
import { normalizarConfigCardapio } from '../../utils/cardapioConfig'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const emptyForm = {
  nome: '', codigo: '', categoria: 'Geral', marca: '', descricao: '',
  preco: '', custo: '', estoque: 0, estoque_minimo: 5, unidade: 'UN',
  cardapio_ativo: true, cardapio_controlar_estoque: true,
  cardapio_config: { grupos: [] },
}

export default function ProdutosV2() {
  const { empresa } = useAuth()
  const oid = empresa?.id
  const [produtos, setProdutos] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fCategoria, setFCategoria] = useState('')
  const [fStatus, setFStatus] = useState('todos')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try {
      const { data } = await supabase.from('produtos').select('*').eq('organizacao_id', oid).order('nome')
      setProdutos(data || [])
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const categorias = useMemo(() => [...new Set(produtos.map((p) => p.categoria).filter(Boolean))], [produtos])
  const marcas = useMemo(() => [...new Set(produtos.map((p) => p.marca).filter(Boolean))], [produtos])

  const filtrados = useMemo(() => produtos.filter((p) => {
    if (fCategoria && p.categoria !== fCategoria) return false
    const q = Number(p.estoque || 0)
    if (fStatus === 'zerado' && q > 0) return false
    if (fStatus === 'critico' && !(q > 0 && q <= Number(p.estoque_minimo || 5))) return false
    if (busca) {
      const t = `${p.nome} ${p.codigo || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [produtos, fCategoria, fStatus, busca])

  function abrirNovo() {
    setEditing(null)
    setForm({ ...emptyForm, cardapio_config: { grupos: [] } })
    setModalOpen(true)
  }
  function abrirEditar(p) {
    setEditing(p)
    setForm({
      nome: p.nome || '', codigo: p.codigo || '', categoria: p.categoria || 'Geral', marca: p.marca || '',
      descricao: p.descricao || '',
      preco: p.preco ?? '', custo: p.custo ?? '', estoque: p.estoque ?? 0,
      estoque_minimo: p.estoque_minimo ?? 5, unidade: p.unidade || 'UN',
      cardapio_ativo: p.cardapio_ativo !== false,
      cardapio_controlar_estoque: p.cardapio_controlar_estoque !== false,
      cardapio_config: normalizarConfigCardapio(p.cardapio_config),
    })
    setModalOpen(true)
  }

  async function salvar() {
    if (!form.nome?.trim()) { toast('Informe o nome do produto.'); return }
    setSaving(true)
    try {
      const dados = {
        nome: form.nome.trim(),
        codigo: form.codigo.trim() || null,
        categoria: form.categoria || 'Geral',
        marca: form.marca.trim() || null,
        preco: Number(form.preco) || 0,
        custo: Number(form.custo) || 0,
        estoque: Number(form.estoque) || 0,
        estoque_minimo: Number(form.estoque_minimo) || 5,
        unidade: form.unidade || 'UN',
        descricao: form.descricao.trim() || null,
        cardapio_ativo: form.cardapio_ativo !== false,
        cardapio_controlar_estoque: form.cardapio_controlar_estoque !== false,
        cardapio_config: normalizarConfigCardapio(form.cardapio_config),
      }
      if (editing) { await atualizarProduto(editing.id, dados); toast('Produto atualizado ✓') }
      else { await criarProduto(oid, dados); toast('Produto cadastrado ✓') }
      setModalOpen(false)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSaving(false) }
  }

  async function excluir(p) {
    if (!window.confirm(`Excluir "${p.nome}"? Esta ação não pode ser desfeita.`)) return
    try { await deletarProduto(p.id); toast('Produto excluído ✓'); carregar() }
    catch (e) { toast('Erro: ' + e.message) }
  }

  const statusOf = (p) => {
    const q = Number(p.estoque || 0)
    if (q <= 0) return { label: 'Zerado', color: 'red' }
    if (q <= Number(p.estoque_minimo || 5)) return { label: 'Crítico', color: 'amber' }
    return { label: 'Disponível', color: 'green' }
  }

  const totalValor = filtrados.reduce((a, p) => a + (Number(p.custo || 0)) * (Number(p.estoque || 0)), 0)

  return (
    <>
      <PageHead
        title="Produtos & Estoque"
        sub={`${filtrados.length} produtos · valor em estoque ${fmtFull(totalValor)}`}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => toast('Importação CSV disponível na tela clássica de Produtos')}>⬆ Importar</button>
            <button className="btn btn-primary" onClick={abrirNovo}>+ Novo Produto</button>
          </>
        }
      />

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input placeholder="Buscar por nome ou código…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fCategoria} onChange={(e) => setFCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="critico">Estoque crítico</option>
          <option value="zerado">Estoque zerado</option>
        </select>
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Produto</th>
              <th>Categoria</th>
              <th style={{ textAlign: 'right' }}>Estoque</th>
              <th style={{ textAlign: 'right' }}>Preço</th>
              <th style={{ textAlign: 'right' }}>Custo</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando produtos…</td></tr>}
            {!loading && filtrados.length === 0 && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum produto encontrado.</td></tr>}
            {filtrados.map((p) => {
              const st = statusOf(p)
              return (
                <tr key={p.id}>
                  <td>
                    <div className="person">
                      <div className="prod-img">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>
                      </div>
                      <div>
                        <b>{p.nome}</b>
                        <span>{p.codigo || 'sem código'} · {p.marca || '—'}{p.cardapio_ativo === false ? ' · oculto no cardápio' : ''}</span>
                      </div>
                    </div>
                  </td>
                  <td>{p.categoria || '—'}</td>
                  <td style={{ textAlign: 'right' }} className="num big">{Number(p.estoque || 0)}</td>
                  <td style={{ textAlign: 'right' }} className="num big">{fmtFull(p.preco)}</td>
                  <td style={{ textAlign: 'right' }} className="num">{fmtFull(p.custo)}</td>
                  <td><Badge color={st.color}>{st.label}</Badge></td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                      <button title="Editar" onClick={() => abrirEditar(p)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                      </button>
                      <button title="Excluir" className="danger" onClick={() => excluir(p)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <Modal
          title={editing ? 'Editar Produto' : 'Novo Produto'}
          subtitle={editing ? editing.nome : 'Cadastre um item do catálogo'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar produto'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Nome do produto">
                <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Notebook Dell i5" />
              </Field>
            </div>
            <Field label="Código / EAN">
              <input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="SKU ou código de barras" />
            </Field>
            <Field label="Categoria">
              <input value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} list="cats" />
              <datalist id="cats">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Marca">
              <input value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} list="marcas" />
              <datalist id="marcas">{marcas.map((m) => <option key={m} value={m} />)}</datalist>
            </Field>
            <Field label="Unidade">
              <select value={form.unidade} onChange={(e) => setForm({ ...form, unidade: e.target.value })}>
                {['UN', 'CX', 'KG', 'L', 'M', 'PÇ'].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </Field>
            <Field label="Preço de venda (R$)">
              <input type="number" step="0.01" min="0" value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} />
            </Field>
            <Field label="Custo (R$)">
              <input type="number" step="0.01" min="0" value={form.custo} onChange={(e) => setForm({ ...form, custo: e.target.value })} />
            </Field>
            <Field label="Estoque atual">
              <input type="number" value={form.estoque} onChange={(e) => setForm({ ...form, estoque: e.target.value })} />
            </Field>
            <Field label="Estoque mínimo (alerta)">
              <input type="number" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} />
            </Field>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Descrição no cardápio">
                <textarea
                  rows={2}
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  placeholder="Ex.: Molho artesanal, muçarela e manjericão fresco"
                />
              </Field>
            </div>
            <div style={{ gridColumn: '1 / -1' }} className="flex flex-wrap gap-5 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.cardapio_ativo}
                  onChange={(e) => setForm({ ...form, cardapio_ativo: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                Exibir no cardápio online
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.cardapio_controlar_estoque}
                  onChange={(e) => setForm({ ...form, cardapio_controlar_estoque: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                Controlar estoque no cardápio e no PDV
              </label>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="mb-2">
                <p className="text-sm font-bold text-slate-800 dark:text-white">Opções do cardápio</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Monte tamanhos, sabores, bordas e adicionais. Para preço por tamanho, deixe o preço do produto em 0 e informe o valor em cada tamanho.
                </p>
              </div>
              <EditorCardapioProduto
                value={form.cardapio_config}
                onChange={(cardapio_config) => setForm({ ...form, cardapio_config })}
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
