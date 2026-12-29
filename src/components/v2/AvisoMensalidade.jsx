import { useState } from 'react'
import { avisoMensalidade, formatarData } from '../../sistemas/portal/regras'
import PagamentoMensalidade from './PagamentoMensalidade'

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const CORES = {
  aviso: { fundo: '#2563eb', borda: '#1d4ed8' },
  hoje: { fundo: '#d97706', borda: '#b45309' },
  atraso: { fundo: '#dc2626', borda: '#b91c1c' },
}

/**
 * Faixa no topo para o dono/administrador: mensalidade vencendo (azul), vence hoje (amarelo)
 * ou em atraso (vermelho, não some). Dados de minha_cobranca() (046).
 */
export default function AvisoMensalidade({ cobranca, empresa }) {
  const aviso = avisoMensalidade(cobranca)
  const chave = aviso?.mensalidade ? `lsys_aviso_mens:${aviso.mensalidade.id}:${aviso.nivel}` : ''
  const [dispensado, setDispensado] = useState(() => {
    try { return !!chave && sessionStorage.getItem(chave) === '1' } catch { return false }
  })
  const [pagar, setPagar] = useState(false)
  if (!aviso || aviso.nivel === 'bloqueio' || (aviso.dispensavel && dispensado)) return null

  const c = CORES[aviso.nivel]
  const m = aviso.mensalidade
  const titulo = aviso.nivel === 'atraso'
    ? `Mensalidade em atraso há ${aviso.dias} ${aviso.dias === 1 ? 'dia' : 'dias'}`
    : aviso.nivel === 'hoje'
      ? 'Sua mensalidade vence hoje'
      : `Sua mensalidade vence em ${aviso.dias} ${aviso.dias === 1 ? 'dia' : 'dias'} (${formatarData(m.vencimento)})`
  const detalhe = aviso.nivel === 'atraso'
    ? `${brl(aviso.total)} · ${aviso.diasParaBloqueio > 0 ? `o acesso será suspenso em ${aviso.diasParaBloqueio} ${aviso.diasParaBloqueio === 1 ? 'dia' : 'dias'} se não houver pagamento` : 'o acesso pode ser suspenso a qualquer momento'}`
    : `${brl(aviso.total)} · ${m.descricao || 'L-Sistema'}`

  function dispensar() {
    try { sessionStorage.setItem(chave, '1') } catch { /* sem storage */ }
    setDispensado(true)
  }

  return (
    <>
      <div id="aviso-mensalidade" role={aviso.nivel === 'atraso' ? 'alert' : 'status'} style={{
        display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
        padding: '10px 14px', marginBottom: 12, borderRadius: 12, fontSize: '.88rem',
        background: `color-mix(in srgb, ${c.fundo} 16%, transparent)`, border: `1px solid color-mix(in srgb, ${c.borda} 60%, transparent)`,
      }}>
        <span style={{ display: 'grid', gap: 2 }}><b>{titulo}</b><span style={{ opacity: 0.85 }}>{detalhe}</span></span>
        <span style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setPagar(true)}>
            {aviso.nivel === 'atraso' ? 'Pagar e evitar a suspensão' : 'Pagar com Pix'}
          </button>
          {aviso.dispensavel && <button type="button" className="btn btn-sm btn-ghost" onClick={dispensar}>Depois</button>}
        </span>
      </div>
      {pagar && <PagamentoMensalidade cobranca={cobranca} empresa={empresa} onFechar={() => setPagar(false)} />}
    </>
  )
}
