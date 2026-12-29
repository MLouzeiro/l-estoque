import { rotuloMovimento, sinalMovimento } from '../estoqueCalculos'

const fmtData = (v) => new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const fmtQtd = (v) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 })

/** Linhas do histórico de estoque (usado no histórico do produto e na aba Movimentações). */
export default function ListaMovimentos({ itens = [], mostrarProduto = false, nomesUsuarios = {}, fornecedores = [] }) {
  const forn = new Map(fornecedores.map((f) => [f.id, f.nome]))
  if (!itens.length) return <p style={{ color: 'var(--muted)', fontSize: '.82rem', margin: '8px 0' }}>Nenhuma movimentação no período.</p>
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {itens.map((h) => {
        const s = sinalMovimento(h)
        const detalhes = [
          mostrarProduto ? h.produtos?.nome : null,
          h.fornecedor_id ? forn.get(h.fornecedor_id) : null,
          h.documento, h.lote ? `lote ${h.lote}` : null,
          h.observacao,
          h.saldo_anterior !== null && h.saldo_anterior !== undefined && h.saldo_posterior !== null && h.saldo_posterior !== undefined ? `${fmtQtd(h.saldo_anterior)} → ${fmtQtd(h.saldo_posterior)}` : null,
        ].filter(Boolean).join(' · ')
        return (
          <li key={h.id} style={{ display: 'flex', gap: 12, padding: '10px 0', borderTop: '1px solid var(--border)', alignItems: 'flex-start' }}>
            <b className="num" style={{ minWidth: 64, color: s >= 0 ? 'var(--green)' : 'var(--red)' }}>{s >= 0 ? '+' : '−'}{fmtQtd(Math.abs(s))}</b>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '.84rem' }}>{rotuloMovimento(h)}</div>
              {detalhes && <div style={{ fontSize: '.74rem', color: 'var(--muted)', overflowWrap: 'anywhere' }}>{detalhes}</div>}
            </div>
            <div style={{ fontSize: '.72rem', color: 'var(--muted)', textAlign: 'right', whiteSpace: 'nowrap' }}>
              {fmtData(h.created_at)}
              {h.usuario_id && nomesUsuarios[h.usuario_id] ? <><br />{nomesUsuarios[h.usuario_id]}</> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
