import { useEffect, useState } from 'react'
import { NEGOCIOS, PAPEIS, CHAVE_NEGOCIO, obterNegocio, obterCanal, moverPasso } from '../../data/fluxosLoja'

function negocioSalvo() {
  try { return window.localStorage.getItem(CHAVE_NEGOCIO) || '' } catch { return '' }
}

const botaoEscolha = (ativo) => ({
  minHeight: 76, textAlign: 'left', padding: '12px 14px', borderRadius: 14, cursor: 'pointer',
  border: `2px solid ${ativo ? 'var(--accent)' : 'var(--border)'}`,
  background: ativo ? 'var(--accent-soft)' : 'var(--surface-2)', color: 'var(--text)',
})

/**
 * Cartão "Como funciona sua loja": escolha o negócio e o jeito de atender
 * e avance passo a passo (quem faz o quê e em que tela).
 */
export default function FluxoLoja({ titulo = 'Como funciona sua loja', subtitulo, onFechar, id = 'fluxo-loja' }) {
  const [negocioId, setNegocioId] = useState(() => obterNegocio(negocioSalvo()).id)
  const negocio = obterNegocio(negocioId)
  const [canalId, setCanalId] = useState(negocio.canais[0].id)
  const canal = obterCanal(negocio, canalId)
  const [passo, setPasso] = useState(0)
  const total = canal?.passos.length || 0

  useEffect(() => { try { window.localStorage.setItem(CHAVE_NEGOCIO, negocioId) } catch { /* sem localStorage */ } }, [negocioId])

  const escolherNegocio = (n) => { setNegocioId(n); setCanalId(obterNegocio(n).canais[0].id); setPasso(0) }
  const escolherCanal = (c) => { setCanalId(c); setPasso(0) }

  return (
    <section className="card" aria-labelledby={`${id}-titulo`} style={{ padding: 'clamp(16px,3vw,24px)', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <h2 id={`${id}-titulo`} style={{ margin: 0, fontSize: 'clamp(20px,2.4vw,26px)' }}>{titulo}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '.9rem' }}>
            {subtitulo || 'Escolha seu tipo de negócio e como o pedido chega. Avance passo a passo para ver quem faz o quê e em que tela.'}
          </p>
        </div>
        {onFechar && <button type="button" className="btn btn-ghost btn-sm" onClick={onFechar}>Esconder</button>}
      </div>

      <div role="group" aria-label="Tipo de negócio" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10, marginTop: 16 }}>
        {NEGOCIOS.map((n) => (
          <button key={n.id} type="button" aria-pressed={n.id === negocioId} onClick={() => escolherNegocio(n.id)} style={botaoEscolha(n.id === negocioId)}>
            <b style={{ display: 'block', fontSize: 17 }}>{n.nome}</b>
            <span style={{ color: 'var(--muted)', fontSize: 13 }}>{n.sub}</span>
          </button>
        ))}
      </div>

      <div role="group" aria-label="Como o pedido chega" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 8, marginTop: 10 }}>
        {negocio.canais.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === canal?.id} onClick={() => escolherCanal(c.id)}
            style={{ ...botaoEscolha(c.id === canal?.id), minHeight: 60, padding: '8px 12px', background: c.id === canal?.id ? 'var(--accent-soft)' : 'transparent' }}>
            <b style={{ display: 'block', fontSize: 14 }}>{c.nome}</b>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>{c.sub}</span>
          </button>
        ))}
      </div>

      {canal && (
        <div aria-live="polite" style={{ marginTop: 14 }}>
          <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {canal.passos.map(([quem, onde, texto], i) => {
              const atual = i === passo
              const feito = i < passo
              return (
                <li key={`${canal.id}-${i}`} aria-current={atual ? 'step' : undefined}
                  style={{ display: 'grid', gridTemplateColumns: '36px minmax(0,1fr)', gap: 12, alignItems: 'start', padding: '10px 12px', borderRadius: 12,
                    border: `2px solid ${atual ? 'var(--accent)' : 'var(--border)'}`, background: atual ? 'var(--accent-soft)' : 'transparent', opacity: atual || feito ? 1 : 0.6 }}>
                  <span aria-hidden="true" style={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800,
                    background: feito ? 'var(--green)' : atual ? 'var(--accent)' : 'var(--surface-3)', color: feito || atual ? '#fff' : 'var(--text)' }}>{feito ? '✓' : i + 1}</span>
                  <div>
                    <span style={{ display: 'inline-block', fontSize: 12, fontWeight: 800, padding: '2px 8px', borderRadius: 6, marginRight: 6, color: '#fff', background: PAPEIS[quem] || 'var(--accent)' }}>{quem}</span>
                    <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>{onde}</span>
                    <p style={{ margin: '4px 0 0', fontSize: '.9rem' }}>{texto}</p>
                  </div>
                </li>
              )
            })}
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' }}>
            <button type="button" className="btn btn-ghost" disabled={passo === 0} onClick={() => setPasso((p) => moverPasso(p, -1, total))}>← Anterior</button>
            <button type="button" className="btn btn-primary" disabled={passo >= total - 1} onClick={() => setPasso((p) => moverPasso(p, 1, total))}>Próximo passo →</button>
            <button type="button" className="btn btn-ghost" onClick={() => setPasso(0)}>Recomeçar</button>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>Passo {passo + 1} de {total}</span>
          </div>
        </div>
      )}
    </section>
  )
}
