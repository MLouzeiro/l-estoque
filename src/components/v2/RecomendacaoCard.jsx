// Cartão reutilizável de recomendação estruturada.
// Mostra motivo, dados utilizados, impacto, prazo, confiança e ação sugerida.
import { Badge } from './ui'
import { centsToBRL } from '../../utils/money'

const SEV = {
  critico: ['red', 'Crítico'],
  alerta: ['amber', 'Alerta'],
  oportunidade: ['green', 'Oportunidade'],
  info: ['gray', 'Informação'],
}

const fmt = (v) => {
  if (v == null || v === '') return '—'
  if (typeof v === 'number') return centsToBRL(Math.round(v))
  return String(v)
}

export default function RecomendacaoCard({ rec, acoes, compacto = false }) {
  if (!rec) return null
  const [cor, rotulo] = SEV[rec.severidade] || SEV.info
  const confianca = rec.confianca != null ? `${Math.round(rec.confianca * 100)}%` : '—'
  return (
    <div className="card" style={{ padding: compacto ? 12 : 16, display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge color={cor} dot>{rotulo}</Badge>
            <small style={{ opacity: 0.6 }}>{rec.tipo}</small>
          </div>
          <b style={{ display: 'block', marginTop: 4 }}>{rec.titulo}</b>
        </div>
        {acoes}
      </div>

      <p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>{rec.motivo}</p>

      {!compacto && Array.isArray(rec.dados) && rec.dados.length > 0 && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 6, background: 'var(--surface-3, rgba(127,127,127,.08))', borderRadius: 8, padding: 8,
        }}>
          {rec.dados.map((d, i) => (
            <div key={i}>
              <div style={{ fontSize: 11, opacity: 0.6 }}>{d.rotulo}</div>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{fmt(d.valor)}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6, fontSize: 12 }}>
        <div><span style={{ opacity: 0.6 }}>Impacto: </span>{rec.impacto?.texto || '—'}</div>
        <div><span style={{ opacity: 0.6 }}>Prazo: </span>{rec.prazo || '—'}</div>
        <div><span style={{ opacity: 0.6 }}>Confiança estimada: </span>{confianca}</div>
      </div>

      {rec.acao && (
        <div style={{ fontSize: 12, borderLeft: '2px solid var(--accent, #6366f1)', paddingLeft: 8 }}>
          <b>Ação sugerida:</b> {rec.acao}
        </div>
      )}
    </div>
  )
}
