// Aba Diagnóstico Financeiro — score, achados e plano de ação (regras, sem IA)
import { useMemo } from 'react'
import { Badge, Card } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { calcularScore, planoDeAcao } from '../../../utils/saudeConsultor'
import { comprometimentoRenda } from '../../../utils/saudeCalculos'

const CORES = { saudavel: 'green', atencao: 'yellow', fragil: 'orange', critico: 'red' }
const ROTULOS = { saudavel: 'Saudável', atencao: 'Atenção', fragil: 'Frágil', critico: 'Crítico' }
const CORES_TIPO = { critico: 'red', alerta: 'yellow', ok: 'green', info: 'gray' }

export default function SaudeDiagnostico({ ctx, pronto }) {
  const diag = useMemo(() => (ctx ? calcularScore(ctx) : null), [ctx])
  const plano = useMemo(() => (ctx ? planoDeAcao(ctx) : []), [ctx])

  if (!pronto || !diag) return null
  const { score, nivel, achados } = diag
  const renda = ctx.renda
  const compromet = comprometimentoRenda(renda, ctx.dividas.parcelaMensal, ctx.resumo.fixas)

  return (
    <div>
      <Card style={{ marginBottom: 14, padding: 18, textAlign: 'center' }}>
        <div style={{ opacity: 0.7, fontSize: 13 }}>Score de Saúde Financeira</div>
        <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1 }}>{score}<span style={{ fontSize: 18, opacity: 0.5 }}>/100</span></div>
        <Badge color={CORES[nivel]} dot>{ROTULOS[nivel]}</Badge>
        <p style={{ opacity: 0.75, fontSize: 12, marginTop: 8 }}>
          Score calculado por regras a partir de seus dados (comprometimento, dívidas, saldo, reserva e resultado do mês). Não é uma IA e não substitui orientação profissional.
        </p>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12, marginBottom: 14 }}>
        <Card>
          <b>Achados</b>
          <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
            {achados.map((a, i) => <div key={i}><Badge color={CORES_TIPO[a.tipo]}>{a.tipo}</Badge> {a.texto}</div>)}
          </div>
        </Card>
        <Card>
          <b>Indicadores-chave</b>
          <div style={{ marginTop: 8, display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Comprometimento da renda</span><b>{compromet == null ? '—' : `${compromet}%`}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Dívidas / renda mensal</span><b>{renda > 0 ? `${Math.round(ctx.dividas.saldoDevedor / renda)}×` : '—'}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Saldo em contas</span><b>{centsToBRL(ctx.saldoTotal)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Reserva ideal (6× fixas)</span><b>{centsToBRL(ctx.reservaNecessaria)}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Resultado do mês</span><b>{centsToBRL(ctx.resumo.resultado)}</b></div>
          </div>
        </Card>
      </div>

      <Card>
        <b>Plano de ação sugerido</b>
        <ol style={{ marginTop: 8, paddingLeft: 18, display: 'grid', gap: 8 }}>
          {plano.map((p) => (
            <li key={p.titulo}>
              <b>{p.titulo}</b>
              <div style={{ opacity: 0.8, fontSize: 13 }}>{p.detalhe}</div>
            </li>
          ))}
          {plano.length === 0 && <li>Registre contas, transações e dívidas para gerar um plano.</li>}
        </ol>
      </Card>
    </div>
  )
}
