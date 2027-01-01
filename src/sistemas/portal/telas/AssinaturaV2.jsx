import { useEffect, useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { supabase } from '../../../lib/supabaseClient'
import { PageHead } from '../../../components/v2/ui'
import { PLANOS_VENDA, linkWhatsApp } from '../cobranca'
import { listarPlanosVenda } from '../cobrancaService'

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Assinatura do cliente: os mesmos planos e preços do "Quero assinar". A troca de plano é feita pelo atendimento. */
export default function AssinaturaV2() {
  const { empresa } = useAuth()
  const [planos, setPlanos] = useState(PLANOS_VENDA)
  const [whats, setWhats] = useState('')

  useEffect(() => {
    listarPlanosVenda().then(setPlanos).catch(() => {})
    supabase.from('plataforma_config').select('whatsapp_suporte').eq('id', 1).maybeSingle()
      .then(({ data }) => setWhats(data?.whatsapp_suporte || ''), () => {})
  }, [])

  const atual = planos.find((p) => p.id && p.id === empresa?.plano_id)
  const pedir = (p) => linkWhatsApp(whats, `Olá! Quero mudar a assinatura da empresa ${empresa?.nome || ''} para o plano ${p.nome} (${brl(p.valor)}/mês).`)

  return (
    <>
      <PageHead
        title="Assinatura e plano"
        sub={atual ? `Seu plano: ${atual.nome} · ${brl(atual.valor)}/mês` : 'Planos disponíveis para a sua empresa'}
      />
      <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        {planos.map((p) => {
          const meu = atual?.slug === p.slug
          return (
            <div key={p.slug} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, border: meu ? '2px solid var(--green)' : undefined }}>
              {meu && <span className="chip" style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 800 }}>SEU PLANO</span>}
              <b style={{ fontSize: 18 }}>{p.nome}</b>
              <span style={{ color: 'var(--muted)', fontSize: 13 }}>{p.publico}</span>
              <span style={{ fontSize: 26, fontWeight: 800 }}>{brl(p.valor)}<small style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>/mês</small></span>
              <small style={{ color: 'var(--muted)' }}>ou {brl(p.valorAnual ?? p.valor * 10)}/ano (2 meses grátis)</small>
              <ul style={{ margin: '4px 0 8px', paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
                {p.itens.map((i) => <li key={i}>{i}</li>)}
              </ul>
              {!meu && whats && (
                <a className="btn btn-ghost" style={{ marginTop: 'auto', minHeight: 44, justifyContent: 'center' }} href={pedir(p)} target="_blank" rel="noreferrer">
                  Pedir este plano
                </a>
              )}
            </div>
          )
        })}
      </div>
      <p style={{ marginTop: 16, color: 'var(--muted)', fontSize: 13 }}>
        {whats ? 'Para trocar de plano, toque em "Pedir este plano": o pedido vai pelo WhatsApp do atendimento.' : 'Para trocar de plano, fale com o atendimento.'}
      </p>
    </>
  )
}
