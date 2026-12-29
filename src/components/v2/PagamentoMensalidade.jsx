import { useState } from 'react'
import QRCode from 'react-qr-code'
import { gerarPixCopiaECola } from '../../utils/pix'
import { formatarData, linkWhatsApp, rotuloCompetencia } from '../../sistemas/portal/regras'

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
// WhatsApp comercial (mesmo da landing) quando o Super Admin ainda não configurou outro.
const WHATS_PADRAO = '5598988035646'

/** Janela "Pagar mensalidade": Pix da plataforma com o valor em aberto e "Já paguei" no WhatsApp. */
export default function PagamentoMensalidade({ cobranca, empresa, onFechar }) {
  const [copiado, setCopiado] = useState(false)
  const abertas = cobranca?.abertas || []
  const total = abertas.reduce((t, m) => t + Number(m.valor || 0), 0)
  const pix = cobranca?.pix_chave
    ? gerarPixCopiaECola({
        chave: cobranca.pix_chave,
        tipo: cobranca.pix_tipo || null,
        nome: cobranca.pix_titular || 'L-Sistema',
        cidade: cobranca.pix_cidade || 'Sao Luis',
        txid: `LSYS${String(abertas[0]?.id || '').replace(/-/g, '').slice(0, 20)}`,
        valor: total,
      })
    : ''
  const link = abertas.find((m) => m.link_pagamento)?.link_pagamento
  const whats = cobranca?.whatsapp_suporte || WHATS_PADRAO
  const msg = `Olá! Paguei a mensalidade do L-Sistema da ${empresa?.nome || 'minha empresa'} (${brl(total)}). Segue o comprovante.`

  async function copiar() {
    try { await navigator.clipboard.writeText(pix); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { /* sem área de transferência */ }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="pagar-mens-titulo" onClick={(e) => { if (e.target === e.currentTarget) onFechar?.() }}
      style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="lsys-v2 card" style={{ width: '100%', maxWidth: 460, padding: 22, display: 'grid', gap: 14, color: 'var(--text)', background: 'var(--surface, #0b111b)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <h2 id="pagar-mens-titulo" style={{ margin: 0, fontSize: 20 }}>Pagar mensalidade</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onFechar} aria-label="Fechar">✕</button>
        </div>
        <div style={{ display: 'grid', gap: 4, fontSize: 14 }}>
          {abertas.map((m) => (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>{m.descricao || `Mensalidade ${rotuloCompetencia(m.competencia)}`} · vence {formatarData(m.vencimento)}</span>
              <b>{brl(m.valor)}</b>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 28, fontWeight: 800, color: '#10b981' }}>{brl(total)}</div>
        {link && <a className="btn btn-primary" href={link} target="_blank" rel="noreferrer">Abrir boleto / Pix</a>}
        {pix ? (
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ background: '#fff', padding: 8, borderRadius: 10 }}><QRCode value={pix} size={140} /></div>
            <div style={{ display: 'grid', gap: 6, minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>Recebedor: {cobranca.pix_titular || 'L-Sistema'}</span>
              <button type="button" className="btn btn-ghost" onClick={copiar}>{copiado ? 'Copiado ✓' : 'Copiar Pix copia e cola'}</button>
            </div>
          </div>
        ) : !link && (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>Peça o Pix ou o boleto pelo WhatsApp abaixo.</p>
        )}
        <a className="btn btn-ghost" href={linkWhatsApp(whats, msg)} target="_blank" rel="noreferrer">Já paguei · enviar comprovante</a>
        <small style={{ color: 'var(--muted)' }}>O acesso fica normal assim que o pagamento é confirmado.</small>
        {(cobranca?.pagas || []).length > 0 && (
          <small style={{ color: 'var(--muted)' }}>
            Histórico: {cobranca.pagas.slice(0, 3).map((p) => `${rotuloCompetencia(p.competencia)} pago ${formatarData(p.pago_em)}`).join(' · ')}
          </small>
        )}
      </div>
    </div>
  )
}
