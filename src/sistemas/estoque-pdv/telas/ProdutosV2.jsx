import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { criarProduto, atualizarProduto, deletarProduto, listarProdutos, listarCategorias, listarMarcas } from '../produtoService'
import { buscarImagensOpenverse, uploadImagemProduto } from '../produtoImagemService'
import { Modal, PageHead, Badge, Field, toast } from '../../../components/v2/ui'
import EditorCardapioProduto from '../../../components/cardapio/EditorCardapioProduto'
import { imagemProduto, montarPayloadProduto, produtoParaForm, UNIDADES_PRODUTO } from '../produtoForm'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const emptyForm = produtoParaForm({})

function ordenarNomes(itens) {
  return [...new Set(itens.map((item) => String(item || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export default function ProdutosV2() {
  const { empresa } = useAuth()
  const oid = empresa?.id
  const [produtos, setProdutos] = useState([])
  const [categoriasBase, setCategoriasBase] = useState([])
  const [marcasBase, setMarcasBase] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fCategoria, setFCategoria] = useState('')
  const [fStatus, setFStatus] = useState('todos')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [imageQuery, setImageQuery] = useState('')
  const [imageResults, setImageResults] = useState([])
  const [imageLoading, setImageLoading] = useState(false)
  const [uploadLoading, setUploadLoading] = useState(false)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try {
      const [prods, cats, mars] = await Promise.all([
        listarProdutos(oid),
        listarCategorias(oid).catch(() => []),
        listarMarcas(oid).catch(() => []),
      ])
      setProdutos(prods)
      setCategoriasBase(cats)
      setMarcasBase(mars)
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid])

  const categorias = useMemo(
    () => ordenarNomes([...categoriasBase.map((c) => c.nome), ...produtos.map((p) => p.categoria)]),
    [categoriasBase, produtos],
  )
  const marcas = useMemo(
    () => ordenarNomes([...marcasBase.map((m) => m.nome), ...produtos.map((p) => p.marca)]),
    [marcasBase, produtos],
  )
  const unidadesDisponiveis = useMemo(
    () => (UNIDADES_PRODUTO.includes(form.sigla) ? UNIDADES_PRODUTO : ordenarNomes([...UNIDADES_PRODUTO, form.sigla])),
    [form.sigla],
  )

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
    setForm(produtoParaForm({}))
    setImageQuery('')
    setImageResults([])
    setModalOpen(true)
  }
  function abrirEditar(p) {
    setEditing(p)
    setForm(produtoParaForm(p))
    setImageQuery(p.nome || '')
    setImageResults([])
    setModalOpen(true)
  }

  async function enviarImagem(evento) {
    const file = evento.target.files?.[0]
    evento.target.value = ''
    if (!file) return
    setUploadLoading(true)
    try {
      const url = await uploadImagemProduto(oid, file)
      setForm((atual) => ({ ...atual, imagem_url: url }))
      toast('Imagem enviada ✓')
    } catch (e) {
      toast('Erro: ' + e.message)
    } finally {
      setUploadLoading(false)
    }
  }

  async function buscarImagem() {
    const consulta = imageQuery.trim() || form.nome.trim()
    if (!consulta) { toast('Informe o nome do produto ou termo de busca.'); return }
    setImageLoading(true)
    try {
      const resultados = await buscarImagensOpenverse(consulta)
      setImageResults(resultados)
      if (!resultados.length) toast('Nenhuma imagem encontrada.')
    } catch (e) {
      toast('Erro: ' + e.message)
    } finally {
      setImageLoading(false)
    }
  }

  async function salvar() {
    let dados
    try { dados = montarPayloadProduto(form) } catch (e) { toast(e.message); return }
    if (!dados.nome) { toast('Informe o nome do produto.'); return }
    setSaving(true)
    try {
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
                      <div className="prod-img" style={{ overflow: 'hidden' }}>
                        {imagemProduto(p) ? (
                          <img src={imagemProduto(p)} alt={p.nome} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>
                        )}
                      </div>
                      <div>
                        <b>{p.nome}</b>
                        <span>{p.codigo || 'sem código'} · {p.marca || '—'}{p.cardapio_ativo === false ? ' · oculto no cardápio' : ''}</span>
                      </div>
                    </div>
                  </td>
                  <td>{p.categoria || '—'}</td>
                  <td style={{ textAlign: 'right' }} className="num big">{Number(p.estoque || 0)} <small>{p.sigla || 'UN'}</small></td>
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
          maxW={780}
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
            <Field label="Unidade (sigla)">
              <select value={form.sigla} onChange={(e) => setForm({ ...form, sigla: e.target.value })}>
                {unidadesDisponiveis.map((u) => <option key={u} value={u}>{u}</option>)}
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
            <details style={{ gridColumn: '1 / -1' }} id="produto-fiscal">
              <summary style={{ cursor: 'pointer', fontSize: '.78rem', fontWeight: 700 }}>Dados fiscais da NFC-e (opcional)</summary>
              <p style={{ margin: '6px 0', fontSize: '.72rem', color: 'var(--muted)' }}>
                Em branco, vale o padrão de Notas → NFC-e. Confirme os códigos com seu contador.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                <Field label="NCM (8 dígitos)">
                  <input id="produto-ncm" inputMode="numeric" value={form.ncm || ''} onChange={(e) => setForm({ ...form, ncm: e.target.value })} placeholder="ex.: 19059090" />
                </Field>
                <Field label="CFOP">
                  <input id="produto-cfop" inputMode="numeric" value={form.cfop || ''} onChange={(e) => setForm({ ...form, cfop: e.target.value })} placeholder="padrão" />
                </Field>
                <Field label="CSOSN">
                  <select id="produto-csosn" value={form.csosn || ''} onChange={(e) => setForm({ ...form, csosn: e.target.value })}>
                    <option value="">Padrão</option>
                    <option value="102">102</option>
                    <option value="103">103</option>
                    <option value="300">300</option>
                    <option value="400">400</option>
                    <option value="500">500 (ST)</option>
                  </select>
                </Field>
              </div>
            </details>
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
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Imagem do produto">
                <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-900/60">
                    {form.imagem_url ? (
                      <img src={form.imagem_url} alt={form.nome || 'Produto'} className="h-full w-full object-cover" />
                    ) : (
                      <span className="px-3 text-center text-xs text-slate-400 dark:text-slate-500">Sem imagem</span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <label className="btn btn-ghost cursor-pointer">
                        {uploadLoading ? 'Enviando…' : 'Enviar imagem'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={enviarImagem}
                          disabled={uploadLoading}
                        />
                      </label>
                      {form.imagem_url && (
                        <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...form, imagem_url: '' })}>
                          Remover
                        </button>
                      )}
                    </div>
                    <input
                      value={form.imagem_url}
                      onChange={(e) => setForm({ ...form, imagem_url: e.target.value })}
                      placeholder="https://... URL da imagem"
                    />
                    <div className="flex gap-2">
                      <input
                        value={imageQuery}
                        onChange={(e) => setImageQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            buscarImagem()
                          }
                        }}
                        placeholder="Buscar imagem online: pizza calabresa"
                      />
                      <button type="button" className="btn btn-ghost" onClick={buscarImagem} disabled={imageLoading}>
                        {imageLoading ? 'Buscando…' : 'Buscar online'}
                      </button>
                    </div>
                    {imageResults.length > 0 && (
                      <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto pr-1">
                        {imageResults.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            title={`${img.titulo}${img.autor ? ` · ${img.autor}` : ''}`}
                            onClick={() => {
                              setForm({ ...form, imagem_url: img.url })
                              setImageResults([])
                            }}
                            className={`overflow-hidden rounded-lg border ${
                              form.imagem_url === img.url
                                ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <img src={img.thumbnail} alt={img.titulo} className="aspect-square h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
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
