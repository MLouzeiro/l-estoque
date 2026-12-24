import { situacaoTeste } from '../../core/periodoTeste'

// WhatsApp comercial da M Louzeiro (mesmo da landing).
const WHATS_COMERCIAL = '5598988035646'
const diaBr = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/')

/** Faixa no topo do sistema para a empresa em teste (só administradores da empresa veem). */
export default function AvisoPeriodoTeste({ empresa, visivel }) {
  if (!visivel || !empresa) return null
  const sit = situacaoTeste(empresa)
  if (sit.status === 'sem_teste' || (sit.status === 'vencido' && sit.diasVencido > 7)) return null

  const ativo = sit.status === 'ativo'
  const msg = ativo
    ? `Olá! Estou no teste grátis do L-Sistema (${empresa.nome}) e quero continuar.`
    : `Olá! O teste grátis do L-Sistema (${empresa.nome}) terminou e quero continuar.`
  const link = `https://wa.me/${WHATS_COMERCIAL}?text=${encodeURIComponent(msg)}`
  const texto = ativo
    ? `Teste grátis: ${sit.diasRestantes === 1 ? 'hoje é o último dia' : `faltam ${sit.diasRestantes} dias`} (até ${diaBr(sit.fim)}). Todos os módulos estão liberados.`
    : 'Seu teste grátis terminou. Agora aparecem só os módulos contratados.'

  return (
    <div role="status" aria-label="Período de teste" style={{
      display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      padding: '8px 12px', marginBottom: 12, borderRadius: 10, fontSize: '.85rem',
      background: ativo ? 'color-mix(in srgb, #2cc3ec 14%, transparent)' : 'color-mix(in srgb, #f79521 16%, transparent)',
      border: `1px solid ${ativo ? 'color-mix(in srgb, #2cc3ec 45%, transparent)' : 'color-mix(in srgb, #f79521 50%, transparent)'}`,
    }}>
      <span>{texto}</span>
      <a className="btn btn-sm btn-primary" href={link} target="_blank" rel="noopener noreferrer">Quero continuar</a>
    </div>
  )
}
