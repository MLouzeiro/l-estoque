import { useEffect, useMemo, useState } from 'react'
import { Field, Badge, toast } from '../../../components/v2/ui'
import { resumoInventario } from '../estoqueCalculos'
import { obterInventarioAberto, listarInventarios, abrirInventario, salvarContagem, aplicarInventario, cancelarInventario } from '../movimentacaoService'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtQtd = (v) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
const fmtDia = (v) => (v ? new Date(v).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—')

/** Contagem do estoque: abrir → contar (digitando ou bipando) → revisar e aplicar. */
export default function AbaInventario({ organizacaoId, categorias = [], podeAplicar = false, onAplicado }) {
  const [inv, setInv] = useState(null)
  const [historico, setHistorico] = useState([])
  const [contagem, setContagem] = useState({})
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [filtro, setFiltro] = useState({ categoria: '', somenteAlerta: false })
  const [codigo, setCodigo] = useState('')
  const [busca, setBusca] = useState('')
  const [revisar, setRevisar] = useState(false)

  async function carregar() {
    setCarregando(true)
    try {
      const [aberto, lista] = await Promise.all([obterInventarioAberto(organizacaoId), listarInventarios(organizacaoId).catch(() => [])])
      setInv(aberto)
      setHistorico(lista.filter((i) => i.status !== 'aberto'))
      setContagem(Object.fromEntries((aberto?.itens || []).map((i) => [i.produto_id, i.contado === null || i.contado === undefined ? '' : String(i.contado)])))
    } catch (e) { toast(e.message) } finally { setCarregando(false) }
  }
  useEffect(() => { if (organizacaoId) carregar() }, [organizacaoId])

  const itens = useMemo(() => (inv?.itens || []).map((i) => ({ ...i, contado: contagem[i.produto_id] ?? '' })), [inv, contagem])
  const resumo = resumoInventario(itens)
  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase()
    const base = revisar ? itens.filter((i) => i.contado !== '' && Number(i.contado) !== Number(i.saldo_sistema)) : itens
    return t ? base.filter((i) => `${i.produtos?.nome || ''} ${i.produtos?.codigo || ''}`.toLowerCase().includes(t)) : base
  }, [itens, busca, revisar])

  async function abrir() {
    setOcupado(true)
    try {
      await abrirInventario(organizacaoId, { categoria: filtro.categoria || null, somenteAlerta: filtro.somenteAlerta })
      toast('Inventário aberto. Pode começar a contar.')
      await carregar()
    } catch (e) { toast(e.message) } finally { setOcupado(false) }
  }

  function bipar(e) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const c = codigo.trim()
    if (!c) return
    const item = itens.find((i) => String(i.produtos?.codigo || '') === c)
    if (!item) { toast('Código não está neste inventário.'); return }
    setContagem((m) => ({ ...m, [item.produto_id]: String((Number(m[item.produto_id]) || 0) + 1) }))
    setCodigo('')
  }

  async function salvar(silencioso = false) {
    if (!inv) return false
    setOcupado(true)
    try {
      await salvarContagem(inv.id, itens.map((i) => ({ produto_id: i.produto_id, contado: i.contado })))
      if (!silencioso) toast('Contagem salva ✓')
      return true
    } catch (e) { toast(e.message); return false } finally { setOcupado(false) }
  }

  async function aplicar() {
    if (!podeAplicar) { toast('Só o administrador ou gestor aplica o inventário.'); return }
    if (!window.confirm(`Aplicar ${resumo.comDiferenca} ajuste(s)? Os não contados ficam como estão.`)) return
    if (!(await salvar(true))) return
    setOcupado(true)
    try {
      const r = await aplicarInventario(inv.id)
      toast(`Inventário aplicado: ${r?.itens_ajustados ?? 0} produto(s) ajustado(s) ✓`)
      setRevisar(false)
      await carregar()
      onAplicado?.()
    } catch (e) { toast(e.message) } finally { setOcupado(false) }
  }

  async function cancelar() {
    if (!window.confirm('Cancelar este inventário? A contagem é descartada e o estoque não muda.')) return
    setOcupado(true)
    try { await cancelarInventario(inv.id); toast('Inventário cancelado.'); await carregar() }
    catch (e) { toast(e.message) } finally { setOcupado(false) }
  }

  if (carregando) return <div className="card" style={{ padding: 20, color: 'var(--muted)' }}>Carregando inventário…</div>

  if (!inv) {
    return (
      <div id="inventario-novo" style={{ display: 'grid', gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 4px' }}>Fazer inventário</h3>
          <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: '.84rem' }}>
            Conte o que tem na prateleira. O sistema mostra a diferença e só ajusta quando você confirmar.
            Vendas feitas durante a contagem não viram diferença.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
            <Field label="O que contar">
              <select id="inv-categoria" value={filtro.categoria} onChange={(e) => setFiltro((f) => ({ ...f, categoria: e.target.value }))}>
                <option value="">Todos os produtos</option>
                {categorias.map((c) => <option key={c} value={c}>Só a categoria {c}</option>)}
              </select>
            </Field>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.84rem', minHeight: 40 }}>
              <input type="checkbox" checked={filtro.somenteAlerta} onChange={(e) => setFiltro((f) => ({ ...f, somenteAlerta: e.target.checked }))} />
              Só os que estão no mínimo ou abaixo
            </label>
            <button id="inv-abrir" className="btn btn-primary" onClick={abrir} disabled={ocupado}>Começar contagem</button>
          </div>
        </div>
        {historico.length > 0 && (
          <div className="card" style={{ overflow: 'hidden' }}>
            <table className="tbl">
              <thead><tr><th>Inventário</th><th>Situação</th><th style={{ textAlign: 'right' }}>Ajustados</th><th style={{ textAlign: 'right' }}>Diferença</th></tr></thead>
              <tbody>
                {historico.map((h) => (
                  <tr key={h.id}>
                    <td>{h.descricao}<br /><small style={{ color: 'var(--muted)' }}>{fmtDia(h.aplicado_em || h.created_at)}</small></td>
                    <td><Badge color={h.status === 'aplicado' ? 'green' : 'gray'}>{h.status === 'aplicado' ? 'Aplicado' : 'Cancelado'}</Badge></td>
                    <td style={{ textAlign: 'right' }}>{h.itens_ajustados}</td>
                    <td style={{ textAlign: 'right', color: Number(h.valor_diferenca) < 0 ? 'var(--red)' : undefined }}>{fmt(h.valor_diferenca)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div id="inventario-aberto" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
      <div className="card" style={{ flex: '999 1 560px', minWidth: 0, overflow: 'hidden' }}>
        <div className="filter-bar" style={{ padding: '12px 14px', margin: 0, borderBottom: '1px solid var(--border)' }}>
          <div className="search-mini">
            <input id="inv-codigo" aria-label="Código de barras" placeholder="Bipe o código para somar 1" value={codigo} onChange={(e) => setCodigo(e.target.value)} onKeyDown={bipar} />
          </div>
          <div className="search-mini">
            <input aria-label="Buscar produto" placeholder="Buscar produto…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '.8rem' }}>
            <input type="checkbox" checked={revisar} onChange={(e) => setRevisar(e.target.checked)} /> Só com diferença
          </label>
          <div className="spacer" />
          <small style={{ color: 'var(--muted)' }}>{resumo.contados} de {resumo.total} contados</small>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl" style={{ minWidth: 560 }}>
            <thead><tr><th>Produto</th><th style={{ textAlign: 'right' }}>No sistema</th><th style={{ textAlign: 'right' }}>Contado</th><th style={{ textAlign: 'right' }}>Diferença</th><th style={{ textAlign: 'right' }}>Valor</th></tr></thead>
            <tbody>
              {visiveis.map((i) => {
                const contado = i.contado
                const dif = contado === '' ? null : Math.round((Number(String(contado).replace(',', '.')) - Number(i.saldo_sistema)) * 1000) / 1000
                return (
                  <tr key={i.produto_id}>
                    <td><b>{i.produtos?.nome || 'Produto'}</b><br /><small style={{ color: 'var(--muted)' }}>{i.produtos?.codigo || 'sem código'}</small></td>
                    <td style={{ textAlign: 'right' }}>{fmtQtd(i.saldo_sistema)} <small>{i.produtos?.sigla || 'UN'}</small></td>
                    <td style={{ textAlign: 'right' }}>
                      <input aria-label={`Contado ${i.produtos?.nome || ''}`} type="number" min="0" step="any" inputMode="decimal" value={contado}
                        onChange={(e) => setContagem((m) => ({ ...m, [i.produto_id]: e.target.value }))}
                        style={{ width: 90, textAlign: 'right', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', background: 'transparent', color: 'inherit', font: 'inherit' }} />
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: dif === null ? 'var(--muted)' : dif === 0 ? 'var(--green)' : dif < 0 ? 'var(--red)' : 'var(--green)' }}>
                      {dif === null ? 'não contado' : dif === 0 ? 'ok' : `${dif > 0 ? '+' : '−'}${fmtQtd(Math.abs(dif))}`}
                    </td>
                    <td style={{ textAlign: 'right', color: dif && dif < 0 ? 'var(--red)' : undefined }}>{dif ? fmt(dif * Number(i.custo || 0)) : '—'}</td>
                  </tr>
                )
              })}
              {!visiveis.length && <tr><td colSpan={5} style={{ padding: 20, color: 'var(--muted)' }}>Nada para mostrar.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="card" style={{ flex: '1 1 260px', padding: 18, display: 'grid', gap: 10 }} aria-label="Resumo do inventário">
        <h3 style={{ margin: 0 }}>{inv.descricao}</h3>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Com diferença</span><b id="inv-com-diferenca">{resumo.comDiferenca}</b></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Faltando</span><b style={{ color: 'var(--red)' }}>{fmt(resumo.faltando)}</b></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Sobrando</span><b style={{ color: 'var(--green)' }}>{fmt(resumo.sobrando)}</b></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Não contados</span><b>{resumo.naoContados}</b></div>
        <small style={{ color: 'var(--muted)' }}>Os não contados ficam como estão.</small>
        <button id="inv-salvar" className="btn btn-ghost" onClick={() => salvar()} disabled={ocupado}>Salvar e continuar depois</button>
        <button id="inv-aplicar" className="btn btn-primary" onClick={aplicar} disabled={ocupado || !podeAplicar || resumo.contados === 0}
          title={podeAplicar ? '' : 'Só o administrador ou gestor aplica'}>Aplicar ajustes</button>
        {podeAplicar && <button className="btn btn-ghost" style={{ color: 'var(--red)' }} onClick={cancelar} disabled={ocupado}>Cancelar inventário</button>}
      </aside>
    </div>
  )
}
