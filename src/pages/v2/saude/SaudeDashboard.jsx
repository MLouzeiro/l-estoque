// Aba Dashboard — visão geral do espaço (pessoal/familiar)
import { useMemo, useState } from 'react'
import { KpiCard, Badge, Card } from '../../../components/v2/ui'
import RecomendacaoCard from '../../../components/v2/RecomendacaoCard'
import { centsToBRL, toCents } from '../../../utils/money'
import { saldoContas, resumoPeriodo, resumoDividas, comprometimentoRenda } from '../../../utils/saudeCalculos'
import { calcularScore } from '../../../utils/saudeConsultor'
import { diaFortaleza } from '../../../utils/data'
import { addDias, rotuloMes } from '../../../utils/saudeInteligencia'
import { indicadoresEmpresa } from '../../../services/financeiroIndicadores'

const fmt = (c) => centsToBRL(c)

export default function SaudeDashboard({ espaco, dados, ctx, analise, pronto, onIr, irPara, reload, ambiente }) {
  const nav = onIr || irPara
  const empresa = ambiente === 'empresarial'
  const fonteOficial = empresa || !!dados.financeiro
  const hoje = diaFortaleza()
  const mesAtualInicio = `${hoje.slice(0, 7)}-01`
  const [de, setDe] = useState(mesAtualInicio)
  const [ate, setAte] = useState(hoje)
  const resumo = useMemo(
    () => resumoPeriodo(dados.transacoes, de, ate),
    [dados.transacoes, de, ate],
  )
  const ind = useMemo(
    () => (dados.financeiro ? indicadoresEmpresa(dados.financeiro, { de, ate }) : null),
    [dados.financeiro, de, ate],
  )
  const lancamentos = useMemo(
    () => (empresa ? (dados.transacoes || [])
      .filter((t) => t.efetivada !== false && t.data >= de && t.data <= ate)
      .sort((a, b) => String(b.data).localeCompare(String(a.data)))
      .slice(0, 12) : []),
    [empresa, dados.transacoes, de, ate],
  )
  const previstos = useMemo(
    () => (empresa ? (dados.transacoes || [])
      .filter((t) => t.efetivada === false)
      .sort((a, b) => String(a.data).localeCompare(String(b.data)))
      .slice(0, 8) : []),
    [empresa, dados.transacoes],
  )

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>
  if (dados.erro) return <div className="card warn" style={{ padding: 16 }}>Erro: {dados.erro}</div>
  const dividas = resumoDividas(dados.dividas)
  const saldos = saldoContas(dados.contas, dados.transacoes)
  const saldoCalculado = saldos.reduce((a, c) => a + c.saldo, 0)
  const saldoTotal = fonteOficial && ind ? ind.saldoContas : saldoCalculado
  const saldoInicialTotal = fonteOficial ? saldoTotal : saldos.reduce((a, c) => a + toCents(c.saldo_inicial ?? 0), 0)
  const movimentos = fonteOficial ? 0 : saldoTotal - saldoInicialTotal
  const movimentosFuturos = fonteOficial ? 0 : (dados.transacoes || []).reduce((a, t) => {
    if (t.efetivada === false || !t.conta_id || !t.data || t.data <= hoje) return a
    return a + (t.tipo === 'receita' ? toCents(t.valor) : -toCents(t.valor))
  }, 0)
  const receitasPeriodo = fonteOficial && ind ? ind.recebido : resumo.receitas
  const despesasPeriodo = fonteOficial && ind ? ind.pago : resumo.despesas
  const resultadoPeriodo = fonteOficial && ind ? ind.resultado : resumo.resultado
  const renda = (espaco?.renda_referencia || 0)
  const compromet = comprometimentoRenda(Math.round(renda * 100), dividas.parcelaMensal, resumo.fixas)
  const score = ctx ? calcularScore(ctx).score : null
  const fluxo = analise?.fluxo
  const ultimaProjecao = fluxo?.rows?.[fluxo.rows.length - 1]
  const recs = analise?.recomendacoes || []
  const criticos = recs.filter((r) => r.severidade === 'critico').length
  const alertas = recs.filter((r) => r.severidade === 'alerta').length

  const proxVenc = (dados.dividas || [])
    .filter((d) => d.situacao === 'ativa' && d.dia_vencimento)
    .sort((a, b) => a.dia_vencimento - b.dia_vencimento)
    .slice(0, 4)

  const nivel = score == null ? null : score >= 80 ? ['saudavel', 'green'] : score >= 60 ? ['atenção', 'yellow'] : score >= 40 ? ['frágil', 'orange'] : ['crítico', 'red']

  return (
    <div>
      <Card style={{ padding: 12, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 12, opacity: 0.75 }}>
            De
            <input className="inp" type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} style={{ maxWidth: 160 }} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12, opacity: 0.75 }}>
            Até
            <input className="inp" type="date" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} style={{ maxWidth: 160 }} />
          </label>
          <button className="btn btn-ghost btn-sm" onClick={() => { setDe(mesAtualInicio); setAte(hoje) }}>Mês atual</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { setDe(addDias(hoje, -29)); setAte(hoje) }}>Últimos 30 dias</button>
          <div style={{ flex: 1 }} />
          <small style={{ opacity: 0.65, maxWidth: 360 }}>
            Receitas, despesas e resultado consideram apenas lançamentos realizados no período. O saldo em contas é a posição atual.
          </small>
        </div>
      </Card>

      {fonteOficial && ind && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <b>Conferência com o Financeiro</b>
              <div style={{ fontSize: 12, opacity: 0.7 }}>
                Mesma fonte da tela Financeiro: títulos e baixas reais da organização.
              </div>
            </div>
            <a className="btn btn-ghost btn-sm" href="/financeiro">Abrir Financeiro →</a>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginTop: 10 }}>
            {[
              ['Recebido no período', ind.recebido],
              ['Pago no período', ind.pago],
              ['Resultado do período', ind.resultado],
              ['Saldo em contas', ind.saldoContas],
              ['A receber (total)', ind.aReceberTotal],
              ['A pagar (total)', ind.aPagarTotal],
              ['A receber atrasado', ind.aReceberAtrasado],
              ['A pagar atrasado', ind.aPagarAtrasado],
              ['Baixas no período', ind.lancamentos],
            ].map(([label, v]) => (
              <div key={label} style={{ padding: 8, border: '1px solid var(--line)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, opacity: 0.65 }}>{label}</div>
                <b style={{ fontSize: 15 }}>{label.includes('Baixas') ? v : fmt(v)}</b>
              </div>
            ))}
          </div>
          <small style={{ display: 'block', marginTop: 8, opacity: 0.65 }}>
            Recebido e pago usam a data da baixa no período selecionado. A receber, a pagar e saldo são posições atuais.
          </small>
        </Card>
      )}

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <KpiCard
          label="Saldo em contas"
          value={fmt(saldoTotal)}
          footer={fonteOficial
            ? 'posição atual do Financeiro'
            : `${saldos.length} conta(s) · inicial ${fmt(saldoInicialTotal)} + mov. ${fmt(movimentos)}${movimentosFuturos ? ` · futuro ${fmt(movimentosFuturos)}` : ''}`}
        />
        <KpiCard label="Receitas do período" value={fmt(receitasPeriodo)} deltaUp />
        <KpiCard label="Despesas do período" value={fmt(despesasPeriodo)} />
        <KpiCard label="Resultado do período" value={fmt(resultadoPeriodo)} delta={resultadoPeriodo >= 0} deltaUp={resultadoPeriodo >= 0}
          footer={resultadoPeriodo >= 0 ? 'positivo' : 'negativo'} />
        {fonteOficial && ind ? (
          <KpiCard label="A receber (total)" value={fmt(ind.aReceberTotal)} footer={`atrasado ${fmt(ind.aReceberAtrasado)}`} />
        ) : (
          <KpiCard label="Dívidas ativas" value={fmt(dividas.saldoDevedor)} footer={`parcela: ${fmt(dividas.parcelaMensal)}/mês`} />
        )}
        <KpiCard label="Comprometimento" value={compromet == null ? '—' : `${compromet}%`} footer={compromet == null ? 'configure a renda' : compromet > 50 ? 'acima do saudável' : 'dentro do alvo'} />
        {fluxo && (
          <KpiCard
            label="Saldo projetado (6m)"
            value={fmt(ultimaProjecao?.saldoProjetado || 0)}
            deltaUp={(ultimaProjecao?.saldoProjetado || 0) >= 0}
            footer={fluxo.primeiroSaldoNegativo ? `atenção em ${rotuloMes(fluxo.primeiroSaldoNegativo.mes)}` : 'sem saldo negativo na projeção'}
          />
        )}
        {analise && (
          <Card style={{ padding: 14 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>Alertas ativos</div>
            <div style={{ fontSize: 26, fontWeight: 800 }}>{criticos + alertas}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {criticos > 0 && <Badge color="red">{criticos} crítico(s)</Badge>}
              {alertas > 0 && <Badge color="amber">{alertas} alerta(s)</Badge>}
              {criticos + alertas === 0 && <Badge color="green">nada urgente</Badge>}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => nav?.('alertas')} style={{ marginTop: 6 }}>Ver alertas →</button>
          </Card>
        )}
        {score != null && (
          <Card style={{ padding: 14 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>Score de saúde</div>
            <div style={{ fontSize: 26, fontWeight: 800 }}>{score}<span style={{ fontSize: 14, opacity: 0.6 }}>/100</span></div>
            {nivel && <Badge color={nivel[1]}>{nivel[0]}</Badge>}
            <div><button className="btn btn-ghost btn-sm" onClick={() => nav?.('diagnostico')}>Ver diagnóstico →</button></div>
          </Card>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {empresa ? (
          <>
            <Card>
              <b>Lançamentos realizados no período</b>
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>
                Cada linha é uma baixa real do Financeiro. Clique em “Abrir Financeiro” para editar ou baixar títulos.
              </div>
              {lancamentos.length === 0 && <p style={{ opacity: 0.65 }}>Nenhuma baixa no período selecionado.</p>}
              {lancamentos.map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 12 }}>{t.data}</b> · {t.descricao}
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.65 }}>
                      {t.categoria} · {t.origem}{t.contraparte ? ` · ${t.contraparte}` : ''}
                    </span>
                  </span>
                  <b style={{ color: t.tipo === 'despesa' ? 'var(--danger)' : 'var(--ok)', whiteSpace: 'nowrap' }}>
                    {t.tipo === 'despesa' ? '−' : '+'}{fmt(Math.round(Number(t.valor) * 100))}
                  </b>
                </div>
              ))}
              <a className="btn btn-ghost btn-sm" href="/financeiro">Abrir Financeiro →</a>
            </Card>

            <Card>
              <b>Títulos em aberto</b>
              <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>
                Previstos pelo vencimento; não entram como recebido/pago até a baixa.
              </div>
              {previstos.length === 0 && <p style={{ opacity: 0.65 }}>Nenhum título em aberto.</p>}
              {previstos.map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 12 }}>{t.data}</b> · {t.descricao}
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.65 }}>
                      {t.categoria}{t.data && t.data < hoje ? ' · vencido' : ''}
                    </span>
                  </span>
                  <b style={{ color: t.tipo === 'despesa' ? 'var(--danger)' : 'var(--ok)', whiteSpace: 'nowrap' }}>
                    {t.tipo === 'despesa' ? '−' : '+'}{fmt(Math.round(Number(t.valor) * 100))}
                  </b>
                </div>
              ))}
            </Card>
          </>
        ) : (
          <>
            <Card>
              <b>Próximos vencimentos de dívidas</b>
              {proxVenc.length === 0 && <p>Nenhuma dívida ativa com dia de vencimento definido.</p>}
              {proxVenc.map((d) => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>dia {d.dia_vencimento} · {d.instituicao}</span>
                  <b>{fmt(Math.round((d.valor_parcela || 0) * 100))}</b>
                </div>
              ))}
              <button className="btn btn-ghost btn-sm" onClick={() => nav?.('dividas')}>Minhas Dívidas →</button>
            </Card>

            <Card>
              <b>Onde o dinheiro sai (período)</b>
              {resumo.porCategoria.length === 0 && <p>Nenhuma despesa realizada neste período.</p>}
              {resumo.porCategoria.slice(0, 6).map(({ cat, cents }) => (
                <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>{cat}</span>
                  <b>{fmt(cents)}</b>
                </div>
              ))}
              <button className="btn btn-ghost btn-sm" onClick={() => nav?.('dinheiro')}>Meu Dinheiro →</button>
            </Card>
          </>
        )}
      </div>

      {empresa && resumo.porCategoria.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <b>Onde o dinheiro sai (período)</b>
          {resumo.porCategoria.slice(0, 8).map(({ cat, cents }) => (
            <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{cat}</span>
              <b>{fmt(cents)}</b>
            </div>
          ))}
        </Card>
      )}

      {analise && (
        <Card style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <b>Recomendações prioritárias</b>
              <div style={{ fontSize: 12, opacity: 0.7 }}>
                Regras determinísticas sobre os dados registrados. Não é previsão garantida nem IA generativa.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" onClick={reload}>Atualizar</button>
              <button className="btn btn-ghost btn-sm" onClick={() => nav?.('alertas')}>Ver todas →</button>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            {recs.length === 0 && <p style={{ opacity: 0.65, margin: 0 }}>Nenhuma recomendação no momento com os dados atuais.</p>}
            {recs.slice(0, 3).map((r) => (
              <RecomendacaoCard key={r.chave} rec={r} compacto acoes={(
                <button className="btn btn-ghost btn-sm" onClick={() => nav?.(r.acaoTab || 'fluxo')}>Abrir</button>
              )} />
            ))}
          </div>
          <div style={{ fontSize: 11, opacity: 0.6, marginTop: 8 }}>
            Dados até {analise.proveniencia.ultimaMovimentacao || '—'} · atualizado em {analise.proveniencia.ultimaAtualizacao
              ? new Date(analise.proveniencia.ultimaAtualizacao).toLocaleDateString('pt-BR') : '—'}.
          </div>
        </Card>
      )}
    </div>
  )
}
