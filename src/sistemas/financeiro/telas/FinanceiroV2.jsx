import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { criarDespesa, atualizarDespesa, deletarDespesa, listarDespesas, registrarBaixaTitulo, garantirCategoriaFinanceira, enviarComprovanteFinanceiro, urlComprovanteFinanceiro } from '../financeiroService'
import { resumoCompleto, hojeStr, centsToBRL } from '../financeiroResumo'
import { indicadoresEmpresa } from '../financeiroIndicadores'
import { Modal, PageHead, Badge, Field, KV, toast } from '../../../components/v2/ui'
import AnalistaFinanceiro from './AnalistaFinanceiro'
import ConciliacaoBancaria from './ConciliacaoBancaria'
import ImportarDebitos from './ImportarDebitos'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtFullC = (centavos) => centsToBRL(Number(centavos) || 0)

const CATEGORIAS_SAIDA = ['geral', 'aluguel', 'energia', 'agua', 'internet', 'telefone', 'marketing', 'salarios', 'insumos', 'impostos', 'transporte', 'ferramentas', 'outros']
const CATEGORIAS_ENTRADA = ['extra', 'corrida', 'vendas', 'servicos', 'aluguel', 'juros', 'reembolso', 'outros']
const FORMAS = ['pix', 'dinheiro', 'debito', 'credito', 'boleto', 'transferencia']

const emptyForm = { descricao: '', valor: '', tipo: 'saida', categoria: 'geral', data_vencimento: hojeStr(), forma_pagamento: 'pix', pago: false }

export default function FinanceiroV2() {
  const { empresa } = useAuth()
  const oid = empresa?.id
  const [aba, setAba] = useState('lancamentos')
  const [movs, setMovs] = useState([])
  const [fin, setFin] = useState(null)
  const [erros, setErros] = useState(null)
  const [loading, setLoading] = useState(true)
  const [fTipo, setFTipo] = useState('')
  const [fPago, setFPago] = useState('')
  const [fMes, setFMes] = useState(hojeStr().substring(0, 7))
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [categoriaCustom, setCategoriaCustom] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pagModal, setPagModal] = useState(null)
  const [valorPagamento, setValorPagamento] = useState('')
  const [atrasadosOpen, setAtrasadosOpen] = useState(false)
  const [baixaModal, setBaixaModal] = useState(null)
  const [baixaForm, setBaixaForm] = useState({ valor: '', data: hojeStr(), conta_id: '', forma_pagamento: 'pix' })
  const [baixando, setBaixando] = useState(false)
  const [anexo, setAnexo] = useState(null)
  const anexoRef = useRef(null)

  async function carregar() {
    if (!oid) return
    setLoading(true)
    try {
      const [finData, despesas] = await Promise.all([
        resumoCompleto(oid),
        listarDespesas(oid),
      ])
      setFin(finData)
      setMovs(despesas)
      setErros(null)
    } catch (e) {
      setErros({ geral: e.message })
      console.error('Erro financeiro:', e)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { carregar() }, [oid])

  const resumo = fin?.resumo || null
  const indicadores = useMemo(() => {
    if (!fin) return null
    const hoje = hojeStr()
    return indicadoresEmpresa(fin, { de: `${hoje.slice(0, 7)}-01`, ate: hoje })
  }, [fin])
  const atrasados = useMemo(
    () => (resumo?.atrasadosPagar || []).filter((a) => a.restante > 0),
    [resumo],
  )
  const recebiveis = useMemo(() => {
    if (!fin) return { total: 0, recebido: 0, pendentes: 0, atrasado: 0 }
    const pagoPorTitulo = new Map()
    for (const b of fin.baixas) {
      if (b.estornada) continue
      pagoPorTitulo.set(b.tituloId, (pagoPorTitulo.get(b.tituloId) || 0) + b.valor)
    }
    let total = 0, recebido = 0, pendentes = 0, atrasado = 0
    for (const t of fin.titulos) {
      if (t.tipo !== 'receita' || t.origem !== 'contrato' || t.status === 'cancelado') continue
      const pago = pagoPorTitulo.get(t.id) || 0
      total += t.valor
      recebido += pago
      if (t.valor - pago > 0) {
        pendentes++
        if (t.vencimento && t.vencimento < hojeStr()) atrasado += t.valor - pago
      }
    }
    return { total, recebido, pendentes, atrasado }
  }, [fin])

  const dadosGrafico = useMemo(() => {
    if (!fin) return []
    return (fin.fluxo || []).map((d) => {
      const [ano, mes] = d.mes.split('-')
      return { name: `${new Date(Number(ano), Number(mes) - 1, 2).toLocaleString('pt-BR', { month: 'short' })}/${ano.substring(2)}`, Entradas: d.entradas, Saídas: d.saidas }
    })
  }, [fin])

  const mesAtual = hojeStr().substring(0, 7)
  const categoriasMes = useMemo(() => {
    if (!fin) return { totalGeral: 0, itens: [] }
    const pagoPorTitulo = new Map()
    for (const b of fin.baixas) {
      if (b.estornada) continue
      pagoPorTitulo.set(b.tituloId, (pagoPorTitulo.get(b.tituloId) || 0) + b.valor)
    }
    let totalGeral = 0
    const tot = {}
    fin.titulos.forEach((t) => {
      if (t.tipo !== 'despesa' || t.status === 'cancelado') return
      if (!(t.vencimento || '').startsWith(mesAtual)) return
      const v = Math.min(pagoPorTitulo.get(t.id) || 0, t.valor)
      if (v <= 0) return
      const cat = t.categoriaNome || t.centroCusto || 'Não classificado'
      tot[cat] = (tot[cat] || 0) + v
      totalGeral += v
    })
    const itens = Object.entries(tot)
      .map(([slug, valor]) => ({ slug, valor, pct: totalGeral > 0 ? (valor / totalGeral) * 100 : 0 }))
      .sort((a, b) => b.valor - a.valor)
    return { totalGeral, itens }
  }, [fin, mesAtual])

  const filtradas = useMemo(() => movs.filter((l) => {
    if (fTipo && l.tipo !== fTipo) return false
    if (fPago === 'pago' && !(l.pago || l.valor_pago >= l.valor)) return false
    if (fPago === 'pendente' && (l.pago || l.valor_pago >= l.valor)) return false
    if (fMes && !(l.data_vencimento || '').startsWith(fMes)) return false
    return true
  }), [movs, fTipo, fPago, fMes])

  function verContasAtrasadas() {
    setAtrasadosOpen(true)
  }

  const categoriasDisponiveis = useMemo(() => {
    const porChave = new Map()
    const registrar = (chave, valor) => {
      const k = String(chave || '').trim().toLowerCase()
      const v = String(valor || '').trim()
      if (!k || !v || porChave.has(k)) return
      porChave.set(k, v)
    }
    for (const c of fin?.categorias || []) {
      if (form.tipo === 'entrada' && c.grupo_dre && c.grupo_dre !== 'receita_bruta') continue
      if (form.tipo === 'saida' && c.grupo_dre === 'receita_bruta') continue
      if (c.nome) registrar(c.nome, c.nome)
      if (c.slug && c.nome) registrar(c.slug, c.nome)
    }
    const padrao = form.tipo === 'entrada' ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA
    padrao.forEach((c) => registrar(c, c))
    if (form.categoria) registrar(form.categoria, form.categoria)
    return [...new Set(porChave.values())]
  }, [fin, form.tipo, form.categoria])

  const categoriaAtual = useMemo(() => {
    const atual = String(form.categoria || '').trim()
    if (!atual) return ''
    const chave = atual.toLowerCase()
    const cat = (fin?.categorias || []).find(
      (c) => String(c.nome || '').toLowerCase() === chave || String(c.slug || '').toLowerCase() === chave,
    )
    return cat?.nome || atual
  }, [fin, form.categoria])

  function limparAnexo() {
    setAnexo((atual) => {
      if (atual?.previewUrl) URL.revokeObjectURL(atual.previewUrl)
      return null
    })
  }
  function fecharModal() { limparAnexo(); setModalOpen(false) }
  function abrirNovo() { setEditing(null); setForm(emptyForm); setCategoriaCustom(false); limparAnexo(); setModalOpen(true) }
  // Conciliação: abre o lançamento já preenchido com a linha do extrato (pago na data do banco)
  function lancarDoExtrato(l) {
    setEditing(null)
    setForm({
      ...emptyForm,
      descricao: l.descricao,
      valor: (l.valorCents / 100).toFixed(2),
      tipo: l.tipo === 'receita' ? 'entrada' : 'saida',
      categoria: l.tipo === 'receita' ? 'extra' : 'geral',
      data_vencimento: l.data,
      data_pagamento: l.data,
      forma_pagamento: 'pix',
      pago: true,
    })
    setCategoriaCustom(false); limparAnexo(); setModalOpen(true)
  }
  function abrirEditar(d) {
    setEditing(d)
    setForm({
      descricao: d.descricao || '', valor: d.valor ?? '', tipo: d.tipo || 'saida',
      categoria: d.categoria || (d.tipo === 'entrada' ? 'extra' : 'geral'), data_vencimento: d.data_vencimento || hojeStr(),
      forma_pagamento: d.forma_pagamento || 'pix', pago: !!d.pago,
    })
    setCategoriaCustom(false)
    limparAnexo()
    setModalOpen(true)
  }
  function mudarTipo(tipo) {
    setCategoriaCustom(false)
    setForm((f) => ({ ...f, tipo, categoria: tipo === 'entrada' ? 'extra' : 'geral' }))
  }
  function escolherAnexo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const tipo = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'image/jpeg')
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(tipo)) {
      toast('Envie uma imagem JPG/PNG/WebP ou um PDF.')
      return
    }
    if (file.size > 10 * 1024 * 1024) { toast('O comprovante deve ter até 10 MB.'); return }
    limparAnexo()
    setAnexo({ file, nome: file.name, pdf: tipo === 'application/pdf', previewUrl: tipo === 'application/pdf' ? null : URL.createObjectURL(file) })
  }
  async function abrirComprovante(caminho) {
    const janela = window.open('', '_blank')
    try {
      const url = await urlComprovanteFinanceiro(caminho)
      if (!url) { janela?.close(); return }
      if (janela) janela.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (e) { janela?.close(); toast('Erro: ' + e.message) }
  }

  async function salvar() {
    if (!form.descricao?.trim() || !form.valor) { toast('Preencha descrição e valor.'); return }
    setSaving(true)
    try {
      const categoria = String(form.categoria || (form.tipo === 'entrada' ? 'extra' : 'geral')).trim().toLowerCase()
      let comprovante_path = editing?.comprovante_path || null
      if (anexo?.file) comprovante_path = await enviarComprovanteFinanceiro(oid, anexo.file)
      await garantirCategoriaFinanceira(oid, categoria, form.tipo)
      const dados = {
        descricao: form.descricao.trim(),
        valor: Number(form.valor) || 0,
        tipo: form.tipo,
        categoria: categoria || 'outros',
        data_vencimento: form.data_vencimento,
        forma_pagamento: form.forma_pagamento,
        pago: form.pago,
        valor_pago: form.pago
          ? Number(form.valor) || 0
          : editing
            ? (editing.pago ? 0 : (editing.valor_pago || 0))
            : 0,
        data_pagamento: form.pago ? (form.data_pagamento || hojeStr()) : (editing?.pago ? null : editing?.data_pagamento || null),
      }
      if (comprovante_path) dados.comprovante_path = comprovante_path
      if (editing) { await atualizarDespesa(editing.id, dados); toast('Lançamento atualizado ✓') }
      else { await criarDespesa(oid, dados); toast('Lançamento criado ✓') }
      fecharModal()
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSaving(false) }
  }

  async function togglePago(l) {
    try {
      const ficouPago = !l.pago
      await atualizarDespesa(l.id, {
        pago: ficouPago,
        valor_pago: ficouPago ? l.valor : 0,
        data_pagamento: ficouPago ? hojeStr() : null,
      })
      toast(ficouPago ? 'Marcado como pago ✓' : 'Desmarcado ✓')
      carregar()
    } catch (e) { toast('Erro: ' + e.message) }
  }

  function abrirPagamento(l) {
    setPagModal(l)
    setValorPagamento(String(Math.max(0, l.valor - l.valor_pago).toFixed(2)))
  }

  async function registrarPagamento() {
    const adicional = Number(valorPagamento)
    if (!adicional || adicional <= 0) { toast('Informe um valor maior que zero.'); return }
    try {
      const novoValorPago = (pagModal.valor_pago || 0) + adicional
      const estaPago = novoValorPago >= pagModal.valor
      await atualizarDespesa(pagModal.id, {
        valor_pago: novoValorPago,
        pago: estaPago,
        data_pagamento: estaPago ? hojeStr() : (pagModal.data_pagamento || null),
      })
      toast('Pagamento registrado ✓')
      setPagModal(null)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) }
  }

  function abrirBaixa(titulo, restante) {
    if (!restante || restante <= 0) { toast('Título sem saldo em aberto.'); return }
    setBaixaModal({ titulo, restante })
    setBaixaForm({
      valor: (restante / 100).toFixed(2),
      data: hojeStr(),
      conta_id: titulo.contaId || fin?.contas?.[0]?.id || '',
      forma_pagamento: 'pix',
    })
  }

  async function registrarBaixa() {
    if (!baixaModal) return
    const valor = Number(baixaForm.valor)
    const restanteReais = baixaModal.restante / 100
    if (!Number.isFinite(valor) || valor <= 0) { toast('Informe um valor maior que zero.'); return }
    if (valor > restanteReais + 0.001) { toast('O valor não pode ser maior que o restante.'); return }
    if (!baixaForm.conta_id) { toast('Selecione a conta de destino.'); return }
    setBaixando(true)
    try {
      await registrarBaixaTitulo({
        organizacao_id: oid,
        titulo_id: baixaModal.titulo.id,
        valor,
        data: baixaForm.data || hojeStr(),
        forma_pagamento: baixaForm.forma_pagamento,
        conta_id: baixaForm.conta_id,
      })
      toast('Baixa registrada ✓')
      setBaixaModal(null)
      setAtrasadosOpen(false)
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setBaixando(false) }
  }

  async function excluir(l) {
    if (!window.confirm(`Excluir lançamento "${l.descricao}"?`)) return
    try { await deletarDespesa(l.id); toast('Excluído ✓'); carregar() } catch (e) { toast('Erro: ' + e.message) }
  }

  return (
    <>
      <PageHead
        title="Financeiro"
        sub={indicadores ? `Realizado no mês ${fmtFullC(indicadores.resultado)} · ${indicadores.lancamentos} lançamentos no caixa` : 'Carregando…'}
        actions={<button className="btn btn-primary" onClick={abrirNovo}>+ Novo Lançamento</button>}
      />

      {erros && (
        <div className="card" style={{ borderColor: 'var(--red)', padding: '12px 16px', marginBottom: 16, fontSize: '.78rem', color: 'var(--red)' }}>
          ⚠ Erro ao carregar financeiro: {erros.geral}
        </div>
      )}

      <div role="tablist" aria-label="Seções do financeiro" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
        {[['lancamentos', 'Lançamentos'], ['analista', 'Saúde e alertas (analista)'], ['conciliacao', 'Conciliação bancária'], ['debitos', 'Importar débitos']].map(([v, r]) => (
          <button key={v} role="tab" aria-selected={aba === v} className={`btn btn-sm ${aba === v ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setAba(v)}>{r}</button>
        ))}
      </div>

      {aba === 'analista' && <AnalistaFinanceiro fin={fin} loading={loading} onIrConciliacao={() => setAba('conciliacao')} />}
      {aba === 'conciliacao' && <ConciliacaoBancaria fin={fin} organizacaoId={oid} onLancar={lancarDoExtrato} onSalvo={carregar} />}

      {aba === 'debitos' && <ImportarDebitos organizacaoId={oid} despesas={movs} onSalvo={carregar} />}

      {aba === 'lancamentos' && (<>
      <div className="kpi-grid">
        <div className="card kpi">
          <div className="k-top"><span className="k-label">Saldo em contas (hoje)</span></div>
          <div className="k-value" style={{ color: !indicadores || indicadores.saldoContas >= 0 ? 'var(--green)' : 'var(--red)' }}>{indicadores ? fmtFullC(indicadores.saldoContas) : '…'}</div>
          <div className="k-delta up">▲ {indicadores ? fmtFullC(indicadores.recebido) : '…'} entradas pagas (todas as origens)</div>
          <div className="k-delta down">▼ {indicadores ? fmtFullC(indicadores.pago) : '…'} saídas pagas</div>
        </div>
        <div className="card kpi">
          <div className="k-top"><span className="k-label">Vou receber (contratos)</span></div>
          <div className="k-value">{indicadores ? fmtFullC(indicadores.aReceberTotal) : '…'}</div>
          <div className="k-delta up">▲ {indicadores ? fmtFullC(indicadores.aReceberMes) : '…'} previsto no mês</div>
        </div>
        <div className="card kpi">
          <div className="k-top"><span className="k-label">Contas a pagar do mês</span></div>
          <div className="k-value">{indicadores ? fmtFullC(indicadores.aPagarMes) : '…'}</div>
        </div>
        <div
          className="card kpi"
          role="button"
          tabIndex={0}
          title="Ver os títulos vencidos em aberto"
          onClick={verContasAtrasadas}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); verContasAtrasadas() } }}
          style={{ cursor: 'pointer' }}
        >
          <div className="k-top"><span className="k-label">Contas atrasadas (meses passados)</span></div>
          <div className="k-value" style={{ color: indicadores?.aPagarAtrasado > 0 ? 'var(--red)' : undefined }}>{indicadores ? fmtFullC(indicadores.aPagarAtrasado) : '…'}</div>
          {indicadores?.aPagarAtrasado > 0 && <div className="k-delta down">▼ pagar o quanto antes</div>}
          <div className="k-delta">clique para ver os títulos →</div>
        </div>
      </div>

      <div className="card panel" style={{ marginBottom: 20 }}>
        <div className="panel-head">
          <h3>Contratos · recebíveis</h3>
          <span className="tag">{recebiveis.pendentes} parcelas pendentes · detalhes em Contratos</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          <div className="field" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 14 }}>
            <label>Total dos contratos</label>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>{fmtFullC(recebiveis.total)}</b>
          </div>
          <div className="field" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 14 }}>
            <label>Já recebido</label>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: 'var(--green)' }}>{fmtFullC(recebiveis.recebido)}</b>
          </div>
          <div className="field" style={{ background: 'var(--accent-soft)', border: '1px solid rgba(139,92,246,.4)', borderRadius: 12, padding: 14 }}>
            <label>A receber (total)</label>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem' }}>{fmtFullC(recebiveis.total - recebiveis.recebido)}</b>
          </div>
          <div className="field" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 14 }}>
            <label>Previsto no mês atual</label>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: 'var(--accent-2)' }}>{fmtFullC(indicadores?.aReceberMes || 0)}</b>
          </div>
          <div className="field" style={{ background: 'var(--red-soft)', border: '1px solid rgba(248,113,113,.35)', borderRadius: 12, padding: 14 }}>
            <label>Em atraso</label>
            <b style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: 'var(--red)' }}>{fmtFullC(recebiveis.atrasado)}</b>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 20 }}>
        <div className="card panel">
          <div className="panel-head"><h3>Entradas × Saídas (últimos 6 meses)</h3></div>
          {dadosGrafico.length === 0 ? (
            <p style={{ fontSize: '.8rem', color: 'var(--muted)', padding: '12px 0' }}>Sem movimentação de caixa registrada.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={dadosGrafico} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={60} tickFormatter={(v) => {
                  const reais = (Number(v) || 0) / 100
                  return Math.abs(reais) >= 1000 ? `${(reais / 1000).toFixed(0)}k` : String(Math.round(reais))
                }} />
                <Tooltip
                  contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 10, fontSize: '.72rem', color: 'var(--text)' }}
                  formatter={(v) => fmtFullC(v)}
                />
                <Legend wrapperStyle={{ fontSize: '.68rem' }} />
                <Bar dataKey="Entradas" fill="var(--green)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Saídas" fill="var(--red)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card panel">
          <div className="panel-head">
            <h3>Despesas por categoria · mês atual</h3>
            <span className="tag">{fmtFullC(categoriasMes.totalGeral)}</span>
          </div>
          {categoriasMes.itens.length === 0 ? (
            <p style={{ fontSize: '.8rem', color: 'var(--muted)', padding: '12px 0' }}>Nenhuma despesa paga neste mês.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0' }}>
              {categoriasMes.itens.map((c) => (
                <div key={c.slug}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.7rem', color: 'var(--text-dim)', marginBottom: 4 }}>
                    <span>{c.slug}</span>
                    <span>{fmtFullC(c.valor)} · {c.pct.toFixed(0)}%</span>
                  </div>
                  <div style={{ height: 7, background: 'var(--surface-2)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${c.pct}%`, background: 'linear-gradient(90deg, var(--accent), var(--accent-2))', borderRadius: 99 }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="filter-bar">
        <select className="select-mini" value={fTipo} onChange={(e) => setFTipo(e.target.value)}>
          <option value="">Entradas e saídas</option>
          <option value="entrada">Só entradas</option>
          <option value="saida">Só saídas</option>
        </select>
        <select className="select-mini" value={fPago} onChange={(e) => setFPago(e.target.value)}>
          <option value="">Pagos e pendentes</option>
          <option value="pago">Só pagos</option>
          <option value="pendente">Só pendentes</option>
        </select>
        <input type="month" className="select-mini" value={fMes} onChange={(e) => setFMes(e.target.value)} style={{ width: 170 }} />
        {fMes && <button className="btn btn-ghost btn-sm" onClick={() => setFMes('')}>✕ ver todos os meses</button>}
        <div className="spacer" />
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Descrição</th>
              <th>Tipo</th>
              <th>Categoria</th>
              <th style={{ textAlign: 'right' }}>Valor</th>
              <th>Vencimento</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando lançamentos…</td></tr>}
            {!loading && filtradas.length === 0 && (
              <tr>
                <td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>
                  {erros?.despesas
                    ? 'Não foi possível carregar os lançamentos — veja o aviso de erro acima.'
                    : movs.length === 0
                      ? 'Nenhum lançamento de caixa encontrado para esta organização.'
                      : 'Nenhum lançamento neste filtro.'}
                </td>
              </tr>
            )}
            {filtradas.map((l) => {
              const quitado = l.pago || l.valor_pago >= l.valor
              const parcial = !quitado && l.valor_pago > 0
              const vencida = !quitado && (l.data_vencimento || '') < hojeStr()
              return (
                <tr key={l.id}>
                  <td>
                    <b style={{ fontSize: '.78rem' }}>{l.descricao}</b>
                    <div style={{ fontSize: '.66rem', color: 'var(--muted)' }}>
                      {l.forma_pagamento || '—'}
                      {parcial && <span> · pago {fmtFull(l.valor_pago)}</span>}
                    </div>
                    {l.comprovante_path && (
                      <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 4, padding: '2px 7px', fontSize: '.6rem' }} onClick={() => abrirComprovante(l.comprovante_path)}>
                        Ver comprovante
                      </button>
                    )}
                  </td>
                  <td><Badge color={l.tipo === 'entrada' ? 'green' : 'red'}>{l.tipo === 'entrada' ? 'Entrada' : 'Saída'}</Badge></td>
                  <td style={{ fontSize: '.74rem', color: 'var(--text-dim)' }}>{l.categoria || 'geral'}</td>
                  <td className="num big" style={{ textAlign: 'right', color: l.tipo === 'entrada' ? 'var(--green)' : 'var(--red)', fontWeight: 600, fontSize: '.8rem' }}>{fmtFull(l.valor)}</td>
                  <td className="num">{l.data_vencimento}{l.data_pagamento && <div style={{ fontSize: '.62rem', color: 'var(--green)' }}>pg: {l.data_pagamento}</div>}</td>
                  <td>
                    {quitado ? <Badge color="green">PAGO</Badge> : vencida ? <Badge color="red">VENCIDA</Badge> : parcial ? <Badge color="amber">PARCIAL</Badge> : <Badge color="amber">PENDENTE</Badge>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                      {!quitado && (
                        <button title="Registrar pagamento" onClick={() => abrirPagamento(l)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg>
                        </button>
                      )}
                      <button title={l.pago ? 'Marcar como não pago' : 'Marcar como pago'} onClick={() => togglePago(l)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5" /></svg>
                      </button>
                      <button title="Editar" onClick={() => abrirEditar(l)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                      </button>
                      <button title="Excluir" className="danger" onClick={() => excluir(l)}>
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

      {modalOpen && (
        <Modal
          title={editing ? 'Editar Lançamento' : 'Novo Lançamento'}
          subtitle="Entradas e saídas do caixa"
          onClose={fecharModal}
          footer={
            <>
              <button className="btn btn-ghost" onClick={fecharModal}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Descrição">
                <input value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Ex.: Salário equipe / Aluguel do depósito" />
              </Field>
            </div>
            <Field label="Tipo">
              <select value={form.tipo} onChange={(e) => mudarTipo(e.target.value)}>
                <option value="saida">Saída (despesa)</option>
                <option value="entrada">Entrada (receita)</option>
              </select>
            </Field>
            <Field label="Valor (R$)">
              <input type="number" step="0.01" min="0" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
            </Field>
            <Field label="Categoria">
              <select
                value={categoriaCustom ? '__outra__' : categoriaAtual}
                onChange={(e) => {
                  const valor = e.target.value
                  if (valor === '__outra__') {
                    setCategoriaCustom(true)
                    setForm((f) => ({ ...f, categoria: '' }))
                  } else {
                    setCategoriaCustom(false)
                    setForm((f) => ({ ...f, categoria: valor }))
                  }
                }}
              >
                {categoriasDisponiveis.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value="__outra__">+ Outra categoria...</option>
              </select>
              {categoriaCustom && (
                <input
                  autoFocus
                  value={form.categoria || ''}
                  onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
                  placeholder={form.tipo === 'entrada' ? 'Ex.: parceria' : 'Ex.: manutenção'}
                  style={{ marginTop: 8 }}
                />
              )}
            </Field>
            <Field label="Data de vencimento">
              <input type="date" value={form.data_vencimento} onChange={(e) => setForm({ ...form, data_vencimento: e.target.value })} />
            </Field>
            <Field label="Forma de pagamento">
              <select value={form.forma_pagamento} onChange={(e) => setForm({ ...form, forma_pagamento: e.target.value })}>
                {FORMAS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </Field>
            <div style={{ gridColumn: '1 / -1' }}>
              <Field label="Comprovante / nota (foto ou PDF)">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => anexoRef.current?.click()}>
                    {anexo || editing?.comprovante_path ? 'Trocar comprovante' : 'Anexar comprovante'}
                  </button>
                  <input ref={anexoRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={escolherAnexo} />
                  {anexo?.previewUrl && <img src={anexo.previewUrl} alt="Prévia do comprovante" style={{ height: 56, borderRadius: 8, border: '1px solid var(--border)' }} />}
                  {anexo && !anexo.previewUrl && <small style={{ color: 'var(--text-dim)' }}>{anexo.nome}</small>}
                  {!anexo && editing?.comprovante_path && (
                    <>
                      <small style={{ color: 'var(--text-dim)' }}>Comprovante já anexado</small>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => abrirComprovante(editing.comprovante_path)}>Ver comprovante</button>
                    </>
                  )}
                </div>
              </Field>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '.78rem', color: 'var(--text-dim)', cursor: 'pointer', paddingBottom: 8 }}>
              <input type="checkbox" checked={form.pago} onChange={(e) => setForm({ ...form, pago: e.target.checked })} style={{ accentColor: 'var(--accent)' }} />
              Já está pago
            </label>
          </div>
        </Modal>
      )}

      {pagModal && (
        <Modal
          title="Registrar Pagamento"
          subtitle={pagModal.descricao}
          onClose={() => { setPagModal(null); setValorPagamento('') }}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => { setPagModal(null); setValorPagamento('') }}>Cancelar</button>
              <button className="btn btn-primary" onClick={registrarPagamento}>Confirmar Pagamento</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
            <KV k="Valor total" v={fmtFull(pagModal.valor)} />
            <KV k="Já pago" v={fmtFull(pagModal.valor_pago)} />
            <KV k="Restante" v={fmtFull(pagModal.valor - pagModal.valor_pago)} />
          </div>
          <Field label="Valor a pagar agora (R$)">
            <input type="number" step="0.01" min="0" value={valorPagamento} onChange={(e) => setValorPagamento(e.target.value)} />
          </Field>
        </Modal>
      )}

      {atrasadosOpen && (
        <Modal
          title="Contas atrasadas"
          subtitle={`${atrasados.length} título(s) vencido(s) • total ${fmtFullC(indicadores?.aPagarAtrasado || 0)}`}
          onClose={() => setAtrasadosOpen(false)}
          maxW={820}
          footer={<button className="btn btn-ghost" onClick={() => setAtrasadosOpen(false)}>Fechar</button>}
        >
          {!atrasados.length ? (
            <p style={{ color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum título vencido em aberto.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Vencimento</th>
                  <th style={{ textAlign: 'right' }}>Dias em atraso</th>
                  <th style={{ textAlign: 'right' }}>Restante</th>
                  <th style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {atrasados.map(({ titulo, restante, diasAtraso }) => (
                  <tr key={titulo.id} style={{ cursor: 'pointer' }} onClick={() => abrirBaixa(titulo, restante)}>
                    <td>
                      <b style={{ fontSize: '.78rem' }}>{titulo.descricao || titulo.contraparte || 'Sem descrição'}</b>
                      <div style={{ fontSize: '.66rem', color: 'var(--muted)' }}>
                        {[titulo.contraparte, titulo.origem].filter(Boolean).join(' • ') || '—'}
                      </div>
                    </td>
                    <td>{(titulo.vencimento || '').split('-').reverse().join('/') || '—'}</td>
                    <td style={{ textAlign: 'right' }}>{diasAtraso}</td>
                    <td style={{ textAlign: 'right' }}><b>{fmtFullC(restante)}</b></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); abrirBaixa(titulo, restante) }}>Dar baixa</button>
                      {titulo.origem === 'contrato' && (
                        <a className="btn btn-ghost btn-sm" style={{ marginLeft: 6 }}
                          href={titulo.contratoId ? `/contratos/${titulo.contratoId}` : '/contratos'}
                          target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Ver no contrato</a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}

      {baixaModal && (
        <Modal
          title="Registrar Pagamento"
          subtitle={baixaModal.titulo.descricao || baixaModal.titulo.contraparte || 'Título em atraso'}
          onClose={() => setBaixaModal(null)}
          footer={
            <>
              <button className="btn btn-ghost" disabled={baixando} onClick={() => setBaixaModal(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={baixando} onClick={registrarBaixa}>{baixando ? 'Registrando…' : 'Confirmar Pagamento'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
            <KV k="Valor do título" v={fmtFullC(baixaModal.titulo.valor)} />
            <KV k="Já pago" v={fmtFullC(baixaModal.titulo.valor - baixaModal.restante)} />
            <KV k="Restante" v={fmtFullC(baixaModal.restante)} />
          </div>
          <Field label="Valor da baixa (R$)">
            <input type="number" step="0.01" min="0" max={(baixaModal.restante / 100).toFixed(2)} value={baixaForm.valor} onChange={(e) => setBaixaForm({ ...baixaForm, valor: e.target.value })} />
          </Field>
          <Field label="Data da baixa">
            <input type="date" value={baixaForm.data} max={hojeStr()} onChange={(e) => setBaixaForm({ ...baixaForm, data: e.target.value })} />
          </Field>
          <Field label="Conta de destino">
            <select value={baixaForm.conta_id} onChange={(e) => setBaixaForm({ ...baixaForm, conta_id: e.target.value })}>
              <option value="">Selecione…</option>
              {(fin?.contas || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Field>
          <Field label="Forma de pagamento">
            <select value={baixaForm.forma_pagamento} onChange={(e) => setBaixaForm({ ...baixaForm, forma_pagamento: e.target.value })}>
              {FORMAS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </Field>
        </Modal>
      )}
    </>
  )
}
