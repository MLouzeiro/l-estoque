import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal } from './ui'
import { EVENTO_ABRIR_TOUR, marcarTourVisto, passosTour, tourJaVisto } from '../../data/tourPrimeiroAcesso'

// Tour de primeiro acesso. Reabre pelo evento EVENTO_ABRIR_TOUR (botão na Autoajuda).
export default function TourBoasVindas({ userId, podeModulo, isOrgAdmin }) {
  const navigate = useNavigate()
  // AppShell monta com key={userId}: o estado inicial é recalculado a cada usuário.
  const [aberto, setAberto] = useState(() => Boolean(userId) && !tourJaVisto(window.localStorage, userId))
  const [indice, setIndice] = useState(0)

  useEffect(() => {
    const abrir = () => { setIndice(0); setAberto(true) }
    window.addEventListener(EVENTO_ABRIR_TOUR, abrir)
    return () => window.removeEventListener(EVENTO_ABRIR_TOUR, abrir)
  }, [])

  if (!aberto) return null
  const passos = passosTour({ podeModulo, isOrgAdmin })
  const passo = passos[Math.min(indice, passos.length - 1)]
  const ultimo = indice >= passos.length - 1

  function fechar() {
    marcarTourVisto(window.localStorage, userId)
    setAberto(false)
  }

  function irPara() {
    fechar()
    if (passo.rota) navigate(passo.rota)
  }

  return (
    <Modal
      title={passo.titulo}
      subtitle={`Passo ${indice + 1} de ${passos.length}`}
      onClose={fechar}
      footer={
        <>
          <button className="btn btn-ghost btn-sm" onClick={fechar}>{ultimo ? 'Fechar' : 'Pular tour'}</button>
          <div style={{ flex: 1 }} />
          {indice > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setIndice((i) => i - 1)}>Voltar</button>}
          {passo.rota && passo.id !== 'dashboard' && (
            <button className="btn btn-sm" onClick={irPara}>Abrir esta tela</button>
          )}
          {ultimo
            ? <button className="btn btn-primary btn-sm" onClick={fechar}>Começar</button>
            : <button className="btn btn-primary btn-sm" onClick={() => setIndice((i) => i + 1)}>Próximo</button>}
        </>
      }
    >
      <p style={{ lineHeight: 1.6 }}>{passo.texto}</p>
      <div style={{ display: 'flex', gap: 6, marginTop: 16 }} aria-hidden="true">
        {passos.map((p, i) => (
          <span key={p.id} style={{ height: 6, flex: 1, borderRadius: 3, background: i <= indice ? 'var(--accent, #10b981)' : 'var(--border, #cbd5e1)' }} />
        ))}
      </div>
    </Modal>
  )
}
