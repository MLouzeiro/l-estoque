// Aba Dashboard — visão geral do espaço (pessoal/familiar)
import { KpiCard, Badge, Card } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { saldoContas, resumoPeriodo, resumoDividas, comprometimentoRenda } from '../../../utils/saudeCalculos'
import { calcularScore } from '../../../utils/saudeConsultor'

const fmt = (c) => centsToBRL(c)

export default function SaudeDashboard({ espaco, dados, ctx, pronto, onIr }) {
  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>
  if (dados.erro) return <div className="card warn" style={{ padding: 16 }}>Erro: {dados.erro}</div>

  const hoje = new Date()
  const mesStr = hoje.toISOString().slice(0, 7)
  const resumo = resumoPeriodo(dados.transacoes, mesStr + '-01', mesStr + '-31')
  const dividas = resumoDividas(dados.dividas)
  const saldos = saldoContas(dados.contas, dados.transacoes)
  const saldoTotal = saldos.reduce((a, c) => a + c.saldo, 0)
  const renda = (espaco?.renda_referencia || 0)
  const compromet = comprometimentoRenda(Math.round(renda * 100), dividas.parcelaMensal, resumo.fixas)
  const score = ctx ? calcularScore(ctx).score : null

  const proxVenc = (dados.dividas || [])
    .filter((d) => d.situacao === 'ativa' && d.dia_vencimento)
    .sort((a, b) => a.dia_vencimento - b.dia_vencimento)
    .slice(0, 4)

  const nivel = score == null ? null : score >= 80 ? ['saudavel', 'green'] : score >= 60 ? ['atenção', 'yellow'] : score >= 40 ? ['frágil', 'orange'] : ['crítico', 'red']

  return (
    <div>
      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <KpiCard label="Saldo em contas" value={fmt(saldoTotal)} footer={`${saldos.length} conta(s)`} />
        <KpiCard label="Receitas do mês" value={fmt(resumo.receitas)} deltaUp />
        <KpiCard label="Despesas do mês" value={fmt(resumo.despesas)} />
        <KpiCard label="Resultado do mês" value={fmt(resumo.resultado)} delta={resumo.resultado >= 0} deltaUp={resumo.resultado >= 0}
          footer={resumo.resultado >= 0 ? 'positivo' : 'negativo'} />
        <KpiCard label="Dívidas ativas" value={fmt(dividas.saldoDevedor)} footer={`parcela: ${fmt(dividas.parcelaMensal)}/mês`} />
        <KpiCard label="Comprometimento" value={compromet == null ? '—' : `${compromet}%`} footer={compromet == null ? 'configure a renda' : compromet > 50 ? 'acima do saudável' : 'dentro do alvo'} />
        {score != null && (
          <Card style={{ padding: 14 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>Score de saúde</div>
            <div style={{ fontSize: 26, fontWeight: 800 }}>{score}<span style={{ fontSize: 14, opacity: 0.6 }}>/100</span></div>
            {nivel && <Badge color={nivel[1]}>{nivel[0]}</Badge>}
            <div><button className="btn btn-ghost btn-sm" onClick={() => onIr?.('diagnostico')}>Ver diagnóstico →</button></div>
          </Card>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        <Card>
          <b>Próximos vencimentos de dívidas</b>
          {proxVenc.length === 0 && <p>Nenhuma dívida ativa com dia de vencimento definido.</p>}
          {proxVenc.map((d) => (
            <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>dia {d.dia_vencimento} · {d.instituicao}</span>
              <b>{fmt(Math.round((d.valor_parcela || 0) * 100))}</b>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => onIr?.('dividas')}>Minhas Dívidas →</button>
        </Card>

        <Card>
          <b>Onde o dinheiro sai (mês)</b>
          {resumo.porCategoria.length === 0 && <p>Nenhuma despesa registrada neste mês.</p>}
          {resumo.porCategoria.slice(0, 6).map(({ cat, cents }) => (
            <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{cat}</span>
              <b>{fmt(cents)}</b>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => onIr?.('dinheiro')}>Meu Dinheiro →</button>
        </Card>
      </div>
    </div>
  )
}
