import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react'
import { SISTEMAS_VITRINE, sistemaDoHash, sistemaVitrine } from '../vitrineSistemas'
import { PLANOS_VENDA } from '../cobranca'

const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Vitrine da página inicial: escolha o sistema e veja tudo o que ele faz, tela por tela.
export default function VitrineSistemas({ planos = PLANOS_VENDA }) {
  const [ativo, setAtivo] = useState(() => (typeof window !== 'undefined' && sistemaDoHash(window.location.hash)) || SISTEMAS_VITRINE[0].id)
  const [tela, setTela] = useState(0)
  const [ampliada, setAmpliada] = useState(false)
  const sistema = sistemaVitrine(ativo)
  const atual = sistema.telas[tela] || sistema.telas[0]
  const plano = planos.find((p) => p.slug === sistema.plano)
  const total = sistema.telas.length

  useEffect(() => {
    const aoMudarHash = () => { const id = sistemaDoHash(window.location.hash); if (id) { setAtivo(id); setTela(0) } }
    window.addEventListener('hashchange', aoMudarHash)
    return () => window.removeEventListener('hashchange', aoMudarHash)
  }, [])

  useEffect(() => {
    if (!ampliada) return undefined
    const tecla = (e) => {
      if (e.key === 'Escape') setAmpliada(false)
      else if (e.key === 'ArrowRight') setTela((t) => (t + 1) % total)
      else if (e.key === 'ArrowLeft') setTela((t) => (t - 1 + total) % total)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [ampliada, total])

  function escolher(id) {
    setAtivo(id)
    setTela(0)
    if (typeof window !== 'undefined') window.history.replaceState(null, '', `#sistema-${id}`)
  }
  const passo = (n) => setTela((t) => (t + n + total) % total)

  return (
    <section id="sistemas" style={{ padding: '40px max(4vw,16px)', maxWidth: 1240, margin: '0 auto' }}>
      <h2 style={{ fontSize: 32, margin: '0 0 6px' }}>Veja cada sistema por dentro</h2>
      <p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>Escolha o seu tipo de negócio e passe pelas telas de verdade (com dados de exemplo).</p>

      <div role="tablist" aria-label="Sistemas" id="vitrine-abas" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {SISTEMAS_VITRINE.map((s) => (
          <button key={s.id} id={`vitrine-${s.id}`} type="button" role="tab" aria-selected={s.id === ativo}
            className={`btn ${s.id === ativo ? 'btn-primary' : 'btn-ghost'}`} style={{ minHeight: 44 }} onClick={() => escolher(s.id)}>
            {s.nome}
          </button>
        ))}
      </div>

      <div className="card" role="tabpanel" aria-labelledby={`vitrine-${sistema.id}`} id="vitrine-painel"
        style={{ padding: 20, display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 12, maxWidth: 460 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.12em', color: 'var(--muted)' }}>{sistema.publico.toUpperCase()}</span>
          <h3 style={{ margin: 0, fontSize: 26, lineHeight: 1.15 }}>{sistema.nome}</h3>
          <p style={{ margin: 0, fontSize: 16 }}>{sistema.chamada}</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {sistema.recursos.map((r) => (
              <li key={r} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 14 }}>
                <Check size={18} style={{ color: 'var(--green, #10b981)', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
          {plano && (
            <div style={{ fontSize: 14, color: 'var(--muted)' }}>
              No plano <b style={{ color: 'var(--text, inherit)' }}>{plano.nome}</b> por <b style={{ color: 'var(--text, inherit)', fontSize: 18 }}>{brl(plano.valor)}</b>/mês
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link id="vitrine-assinar" className="btn btn-primary" to={`/quero-assinar?plano=${sistema.plano}`} style={{ minHeight: 48, padding: '0 20px' }}>Testar 7 dias grátis</Link>
            <a className="btn btn-ghost" href="#planos" style={{ minHeight: 48 }}>Ver todos os planos</a>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10, minWidth: 0 }}>
          <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--line)', background: '#0b0f1a' }}>
            <div aria-hidden="true" style={{ display: 'flex', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--line)' }}>
              {['#ef4444', '#f59e0b', '#10b981'].map((c) => <i key={c} style={{ width: 10, height: 10, borderRadius: 99, background: c, display: 'block' }} />)}
            </div>
            <button type="button" onClick={() => setAmpliada(true)} aria-label={`Ampliar: ${atual.titulo}`}
              style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: 'zoom-in' }}>
              <img key={atual.src} src={atual.src} alt={`${sistema.nome}: ${atual.titulo}`} width={1440} height={900} loading="lazy"
                style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '16 / 10' }} />
            </button>
            {total > 1 && (
              <>
                <button type="button" className="btn btn-ghost" onClick={() => passo(-1)} aria-label="Tela anterior"
                  style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', minWidth: 40, minHeight: 40, padding: 0, background: 'rgba(15,23,42,.8)' }}><ChevronLeft /></button>
                <button type="button" className="btn btn-ghost" onClick={() => passo(1)} aria-label="Próxima tela"
                  style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', minWidth: 40, minHeight: 40, padding: 0, background: 'rgba(15,23,42,.8)' }}><ChevronRight /></button>
              </>
            )}
            <span aria-hidden="true" style={{ position: 'absolute', right: 10, bottom: 10, background: 'rgba(15,23,42,.8)', color: '#fff', borderRadius: 8, padding: '4px 8px', fontSize: 12, display: 'flex', gap: 4, alignItems: 'center' }}>
              <Maximize2 size={14} /> ampliar
            </span>
          </div>
          <div aria-live="polite">
            <b>{tela + 1}/{total} · {atual.titulo}</b>
            <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: 14 }}>{atual.texto}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {sistema.telas.map((t, i) => (
              <button key={t.src + i} type="button" onClick={() => setTela(i)} aria-label={`Ver tela: ${t.titulo}`} aria-current={i === tela}
                style={{ flex: '0 0 120px', padding: 0, borderRadius: 8, overflow: 'hidden', cursor: 'pointer', background: 'none',
                  border: i === tela ? '2px solid #8b5cf6' : '2px solid transparent', opacity: i === tela ? 1 : 0.7 }}>
                <img src={t.src} alt="" width={120} height={75} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto' }} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {ampliada && (
        <div role="dialog" aria-modal="true" aria-label={atual.titulo} id="vitrine-ampliada" onClick={() => setAmpliada(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(2,6,23,.92)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(1440px, 100%)', display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, color: '#fff' }}>
              <b>{sistema.nome} · {tela + 1}/{total} · {atual.titulo}</b>
              <button type="button" className="btn btn-ghost" onClick={() => setAmpliada(false)} aria-label="Fechar" style={{ minWidth: 44, minHeight: 44, color: '#fff' }}><X /></button>
            </div>
            <img src={atual.src} alt={`${sistema.nome}: ${atual.titulo}`} style={{ width: '100%', height: 'auto', maxHeight: '78vh', objectFit: 'contain', borderRadius: 10 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, color: '#cbd5e1' }}>
              <button type="button" className="btn btn-ghost" onClick={() => passo(-1)} style={{ color: '#fff', minHeight: 44 }}><ChevronLeft /> Anterior</button>
              <span style={{ textAlign: 'center', fontSize: 14 }}>{atual.texto}</span>
              <button type="button" className="btn btn-ghost" onClick={() => passo(1)} style={{ color: '#fff', minHeight: 44 }}>Próxima <ChevronRight /></button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
