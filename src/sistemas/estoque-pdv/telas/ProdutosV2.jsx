import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { criarProduto, atualizarProduto, deletarProduto, listarProdutos, listarCategorias, listarMarcas } from '../produtoService'
import { buscarImagensOpenverse, uploadImagemProduto } from '../produtoImagemService'
import { Modal, Drawer, PageHead, Badge, Field, toast } from '../../../components/v2/ui'
import { listarFornecedores, listarLotesEmpresa, resumoMovimentos, listarMovimentacoes } from '../movimentacaoService'
import { resumoEstoque, situacaoProduto, validadePorProduto } from '../estoqueCalculos'
import { listarUsuariosDaEmpresa } from '../../../services/usuarioEmpresaService'
import ModalMovimentar from '../estoque/ModalMovimentar'
import ModalImportar from '../estoque/ModalImportar'
import ListaMovimentos from '../estoque/ListaMovimentos'
import AbaInventario from '../estoque/AbaInventario'
import AbaFornecedores from '../estoque/AbaFornecedores'
import AbaRelatorios from '../estoque/AbaRelatorios'
import EditorCardapioProduto from '../../../components/cardapio/EditorCardapioProduto'
import { imagemProduto, montarPayloadProduto, produtoParaForm, UNIDADES_PRODUTO } from '../produtoForm'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const emptyForm = produtoParaForm({})
const hojeIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const DIAS_RESUMO = 90
const ABAS_ESTOQUE = [['produtos', 'Produtos'], ['movimentacoes', 'Movimentações'], ['inventario', 'Inventário'], ['fornecedores', 'Fornecedores'], ['relatorios', 'Relatórios']]

function ordenarNomes(itens) {
  return [...new Set(itens.map((item) => String(item || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export default function ProdutosV2() {
  const { empresa, isOrgAdmin, isSuperAdmin, verificarAcessoModulo, permissoes } = useAuth()
  const podeGerir = !!(isOrgAdmin || isSuperAdmin)
  // Saída e perda: administrador/gestor ou quem recebeu a permissão em Equipe (045).
  const podeSaida = podeGerir || (Array.isArray(permissoes) && permissoes.includes('estoque_saida'))
  const temFinanceiro = typeof verificarAcessoModulo === 'function' ? verificarAcessoModulo('financeiro') : false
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
  const [aba, setAba] = useState('produtos')
  const [relInicial, setRelInicial] = useState('compra')
  const [fornecedores, setFornecedores] = useState([])
  const [lotes, setLotes] = useState([])
  const [resumoMov, setResumoMov] = useState([])
  const [tem043, setTem043] = useState(true)
  const [nomesUsuarios, setNomesUsuarios] = useState({})
  const [movimentar, setMovimentar] = useState(null)
  const [importarAberto, setImportarAberto] = useState(false)
  const [historicoDe, setHistoricoDe] = useState(null)
  const [historicoItens, setHistoricoItens] = useState([])
  const [movsGerais, setMovsGerais] = useState([])
  const [fMov, setFMov] = useState({ tipo: '', dias: 30 })
  const hoje = hojeIso()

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
    carregarExtras()
  }
  async function carregarExtras() {
    if (!oid) return
    const [forn, lts, res] = await Promise.allSettled([listarFornecedores(oid), listarLotesEmpresa(oid), resumoMovimentos(oid, DIAS_RESUMO)])
    setTem043(forn.status === 'fulfilled' && res.status === 'fulfilled')
    setFornecedores(forn.status === 'fulfilled' ? forn.value : [])
    setLotes(lts.status === 'fulfilled' ? lts.value : [])
    setResumoMov(res.status === 'fulfilled' ? res.value : [])
  }
  useEffect(() => { carregar() }, [oid])
  useEffect(() => {
    if (!oid) return
    listarUsuariosDaEmpresa(oid)
      .then((us) => setNomesUsuarios(Object.fromEntries((us || []).map((u) => [u.id, u.nome || u.email || 'Equipe']))))
      .catch(() => {})
  }, [oid])
  useEffect(() => {
    if (!oid || aba !== 'movimentacoes') return
    const desde = new Date(Date.now() - fMov.dias * 86400000).toISOString()
    listarMovimentacoes(oid, { desde, tipo: fMov.tipo || null, limite: 500 }).then(setMovsGerais).catch((e) => toast(e.message))
  }, [oid, aba, fMov])
  useEffect(() => {
    if (!oid || !historicoDe) return
    listarMovimentacoes(oid, { produtoId: historicoDe.id, limite: 200 }).then(setHistoricoItens).catch((e) => toast(e.message))
  }, [oid, historicoDe])

  const validades = useMemo(() => validadePorProduto(lotes), [lotes])
  const resumo = useMemo(() => resumoEstoque(produtos, { lotes, resumo: resumoMov, hoje }), [produtos, lotes, resumoMov, hoje])
  const situacao = (p) => situacaoProduto(p, { hoje, validadeMaisProxima: validades.get(p.id) })
  function aposMovimentar() { carregar(); if (historicoDe) listarMovimentacoes(oid, { produtoId: historicoDe.id, limite: 200 }).then(setHistoricoItens).catch(() => {}) }
  function abrirRelatorio(r) { setRelInicial(r); setAba('relatorios') }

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
    if (fStatus === 'critico' && !(q > 0 && q <= Number(p.estoque_minimo || 0))) return false
    if (fStatus === 'vencendo' && !['vencendo', 'vencido'].includes(situacaoProduto(p, { hoje, validadeMaisProxima: validades.get(p.id) }).id)) return false
    if (busca) {
      const t = `${p.nome} ${p.codigo || ''} ${p.marca || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [produtos, fCategoria, fStatus, busca, hoje, validades])

  function abrirNovo() {
    setEditing(null)
    setForm(produtoParaForm({}))
    setImageQuery('')
    setImageResults([])
    setModalOpen(true)
  }
  function abrirEditar(p) {
    setEditing(p)
    setForm({ ...produtoParaForm(p), fornecedor_id: p.fornecedor_id || '' })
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
    // Com o histórico (043), a quantidade só muda por Entrada/Saída/Inventário.
    if (editing && tem043) delete dados.estoque
    if (tem043) dados.fornecedor_id = form.fornecedor_id || null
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


  return (
    <>
      <PageHead
        title="Produtos & Estoque"
        sub="Tudo o que entra e sai fica registrado com motivo e responsável."
        actions={
          <>
            <button id="estoque-importar" className="btn btn-ghost" onClick={() => setImportarAberto(true)}>⬆ Importar planilha</button>
            <button id="estoque-movimentar" className="btn btn-ghost" onClick={() => (tem043 ? setMovimentar({ tipo: 'entrada' }) : toast('Rode a migration 043 (estoque) no Supabase para usar Entrada e saída.'))}>⇅ Entrada / saída</button>
            <button className="btn btn-primary" onClick={abrirNovo}>+ Novo Produto</button>
          </>
        }
      />

      {!tem043 && !loading && (
        <div className="card" role="status" style={{ padding: '10px 14px', marginBottom: 12, borderColor: 'var(--amber)', fontSize: '.82rem' }}>
          Falta rodar a migration 043 no Supabase para liberar entrada e saída, inventário, fornecedores e relatórios.
        </div>
      )}

      <div id="estoque-resumo" className="kpi-grid">
        <div className="card kpi">
          <div className="k-top"><span className="k-label">Valor em estoque (custo)</span></div>
          <div className="k-value">{fmtFull(resumo.valorCusto)}</div>
          <div className="k-delta">{resumo.totalProdutos} produtos · venda {fmtFull(resumo.valorVenda)}</div>
        </div>
        <button type="button" className="card kpi" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', width: '100%', borderColor: resumo.abaixoMinimo ? 'var(--amber)' : undefined }} onClick={() => abrirRelatorio('compra')}>
          <div className="k-top"><span className="k-label">No mínimo ou abaixo</span></div>
          <div className="k-value" style={{ color: resumo.abaixoMinimo ? 'var(--amber)' : undefined }}>{resumo.abaixoMinimo} {resumo.abaixoMinimo === 1 ? 'item' : 'itens'}</div>
          <div className="k-delta">{resumo.semEstoque} sem estoque · ver lista de compra</div>
        </button>
        <button type="button" className="card kpi" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', width: '100%', borderColor: resumo.lotesVencendo ? 'var(--red)' : undefined }} onClick={() => abrirRelatorio('validade')}>
          <div className="k-top"><span className="k-label">Vencem em 30 dias</span></div>
          <div className="k-value" style={{ color: resumo.lotesVencendo ? 'var(--red)' : undefined }}>{resumo.lotesVencendo} {resumo.lotesVencendo === 1 ? 'lote' : 'lotes'}</div>
          <div className="k-delta">ver lotes e validade</div>
        </button>
        <button type="button" className="card kpi" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', width: '100%' }} onClick={() => abrirRelatorio('parados')}>
          <div className="k-top"><span className="k-label">Parados há 60 dias</span></div>
          <div className="k-value">{resumo.parados} {resumo.parados === 1 ? 'item' : 'itens'}</div>
          <div className="k-delta">{fmtFull(resumo.valorParado)} parado</div>
        </button>
      </div>

      <div role="tablist" aria-label="Seções do estoque" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 16px', borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        {ABAS_ESTOQUE.map(([v, r]) => (
          <button key={v} id={`aba-estoque-${v}`} role="tab" aria-selected={aba === v} className={`btn btn-sm ${aba === v ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setAba(v)}>{r}</button>
        ))}
      </div>

      {aba === 'movimentacoes' && (
        <div id="aba-movimentacoes">
          <div className="filter-bar">
            <select className="select-mini" aria-label="Tipo" value={fMov.tipo} onChange={(e) => setFMov((f) => ({ ...f, tipo: e.target.value }))}>
              <option value="">Entradas e saídas</option><option value="entrada">Só entradas</option><option value="saida">Só saídas</option>
            </select>
            <select className="select-mini" aria-label="Período" value={fMov.dias} onChange={(e) => setFMov((f) => ({ ...f, dias: Number(e.target.value) }))}>
              {[7, 30, 90].map((d) => <option key={d} value={d}>Últimos {d} dias</option>)}
            </select>
            <div className="spacer" />
          </div>
          <div className="card" style={{ padding: '4px 16px' }}>
            <ListaMovimentos itens={movsGerais} mostrarProduto nomesUsuarios={nomesUsuarios} fornecedores={fornecedores} />
          </div>
          <p style={{ fontSize: '.74rem', color: 'var(--muted)' }}>Nenhuma linha pode ser apagada. Um lançamento errado é corrigido com outra movimentação, que também fica aqui.</p>
        </div>
      )}
      {aba === 'inventario' && <AbaInventario organizacaoId={oid} categorias={categorias} podeAplicar={podeGerir} onAplicado={carregar} />}
      {aba === 'fornecedores' && <AbaFornecedores organizacaoId={oid} fornecedores={fornecedores} produtos={produtos} podeExcluir={podeGerir} onMudou={carregarExtras} />}
      {aba === 'relatorios' && <AbaRelatorios key={relInicial} produtos={produtos} lotes={lotes} resumo={resumoMov} fornecedores={fornecedores} hoje={hoje} relatorioInicial={relInicial} diasResumo={DIAS_RESUMO} />}

      {aba === 'produtos' && (<>

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input aria-label="Buscar produto" placeholder="Buscar por nome, código ou marca…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fCategoria} onChange={(e) => setFCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="critico">No mínimo ou abaixo</option>
          <option value="zerado">Sem estoque</option>
          <option value="vencendo">Lote vencendo</option>
        </select>
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ minWidth: 820 }}>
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
              const st = situacao(p)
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
                    <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      {tem043 && <>
                        <button title="Entrada" className="btn btn-ghost btn-sm" style={{ width: 'auto' }} onClick={() => setMovimentar({ produto: p, tipo: 'entrada' })}>Entrada</button>
                        {podeSaida && <button title="Saída" className="btn btn-ghost btn-sm" style={{ width: 'auto' }} onClick={() => setMovimentar({ produto: p, tipo: 'saida' })}>Saída</button>}
                        <button title="Histórico" className="btn btn-ghost btn-sm" style={{ width: 'auto' }} onClick={() => setHistoricoDe(p)}>Histórico</button>
                      </>}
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
      </>)}

      {movimentar && (
        <ModalMovimentar
          organizacaoId={oid} produtos={produtos} fornecedores={fornecedores}
          produtoInicial={movimentar.produto || null} tipoInicial={movimentar.tipo || 'entrada'}
          podeAjustar={podeGerir} podeSaida={podeSaida} temFinanceiro={temFinanceiro}
          onClose={() => setMovimentar(null)} onSalvo={aposMovimentar}
        />
      )}
      {importarAberto && <ModalImportar organizacaoId={oid} existentes={produtos} onClose={() => setImportarAberto(false)} onImportado={carregar} />}
      {historicoDe && (
        <Drawer title={`Histórico · ${historicoDe.nome}`} subtitle={`Saldo atual: ${Number(produtos.find((x) => x.id === historicoDe.id)?.estoque ?? historicoDe.estoque) || 0} ${historicoDe.sigla || 'UN'}`} onClose={() => { setHistoricoDe(null); setHistoricoItens([]) }}
          footer={<>
            {podeSaida && <button className="btn btn-ghost" onClick={() => setMovimentar({ produto: produtos.find((x) => x.id === historicoDe.id) || historicoDe, tipo: 'saida' })}>Saída</button>}
            <button className="btn btn-primary" onClick={() => setMovimentar({ produto: produtos.find((x) => x.id === historicoDe.id) || historicoDe, tipo: 'entrada' })}>Entrada</button>
          </>}>
          <ListaMovimentos itens={historicoItens} nomesUsuarios={nomesUsuarios} fornecedores={fornecedores} />
        </Drawer>
      )}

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
            {editing && tem043 ? (
              <Field label="Estoque atual">
                <input id="produto-estoque" type="number" value={form.estoque} readOnly aria-describedby="produto-estoque-dica" />
                <small id="produto-estoque-dica" style={{ color: 'var(--muted)' }}>Para mudar, use Entrada, Saída ou Inventário.</small>
              </Field>
            ) : (
              <Field label={editing ? 'Estoque atual' : 'Estoque inicial'}>
                <input id="produto-estoque" type="number" step="any" min="0" value={form.estoque} onChange={(e) => setForm({ ...form, estoque: e.target.value })} />
              </Field>
            )}
            <Field label="Estoque mínimo (alerta)">
              <input type="number" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} />
            </Field>
            {tem043 && (
              <Field label="Fornecedor principal">
                <select id="produto-fornecedor" value={form.fornecedor_id || ''} onChange={(e) => setForm({ ...form, fornecedor_id: e.target.value })}>
                  <option value="">Sem fornecedor</option>
                  {fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </Field>
            )}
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
