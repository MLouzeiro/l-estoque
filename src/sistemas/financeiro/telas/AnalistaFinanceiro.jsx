import { useMemo, useState } from 'react'
import { centsToBRL } from '../financeiroResumo'
import { analisarEmpresa, responderAnalista, SUGESTOES_ANALISTA, ROTULO_NIVEL } from '../analistaFinanceiro'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))
const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(1).replace('.', ',')}%`)
const num2 = (v) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(2).replace('.', ','))

const COR_NIVEL = { critico: 'var(--red)', atencao: 'var(--amber)', info: 'var(--blue)', ok: 'var(--green)' }
const FUNDO_NIVEL = { critico: 'var(--red-soft)', atencao: 'var(--amber-soft)', info: 'var(--blue-soft)', ok: 'var(--green-soft)' }
const corScore = (s) => (s == null ? 'var(--muted)' : s >= 80 ? 'var(--green)' : s >= 60 ? 'var(--blue)' : s >= 40 ? 'var(--amber)' : 'var(--red)')

function Indicador({ rotulo, valor, dica, cor }) {
  return (
    <div className="card" style={{ padding: '12px 14px' }} title={dica}>
      <div style={{ fontSize: '.7rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{rotulo}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 700, color: cor || 'var(--text)' }}>{valor}</div>
      {dica && <div style={{ fontSize: '.7rem', color: 'var(--muted-2)' }}>{dica}</div>}
    </div>
  )
}

export default function AnalistaFinanceiro({ fin, loading, onIrConciliacao }) {
  const [filtro, setFiltro] = useState('todos')
  const [pergunta, setPergunta] = useState('')
  const [conversa, setConversa] = useState([])

  const analise = useMemo(() => {
    if (!fin) return null
    try { return analisarEmpresa(fin, new Date()) } catch (e) { return { erro: e.message } }
  }, [fin])

  if (loading && !fin) return <div className="card" style={{ padding: 20 }}>Carregando análise…</div>
  if (!analise) return <div className="card" style={{ padding: 20 }}>Sem dados do financeiro.</div>
  if (analise.erro) return <div className="card" style={{ padding: 20, color: 'var(--red)' }}>Não consegui analisar: {analise.erro}</div>

  const { indicadores: i, score, alertas } = analise
  const contagem = alertas.reduce((a, x) => ({ ...a, [x.nivel]: (a[x.nivel] || 0) + 1 }), {})
  const visiveis = filtro === 'todos' ? alertas : alertas.filter((x) => x.nivel === filtro)
  const d = i.dre

  function perguntar(texto) {
    const q = String(texto || '').trim()
    if (!q) return
    setConversa((c) => [...c, { q, r: responderAnalista(q, analise) }].slice(-6))
    setPergunta('')
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Score */}
      <div className="card panel" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', alignItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '.72rem', color: 'var(--muted)', textTransform: 'uppercase' }}>Saúde financeira da empresa</div>
          <div aria-label="Nota da saúde financeira" style={{ fontFamily: 'var(--font-display)', fontSize: '3.2rem', fontWeight: 700, lineHeight: 1, color: corScore(score.score) }}>
            {score.score ?? '—'}<span style={{ fontSize: '1.1rem', color: 'var(--muted)' }}>/100</span>
          </div>
          <div style={{ fontWeight: 600, color: corScore(score.score) }}>{score.faixa}</div>
          {score.limitadoPor && <div style={{ fontSize: '.72rem', color: 'var(--red)' }}>{score.limitadoPor}</div>}
          <div style={{ fontSize: '.72rem', color: 'var(--muted-2)', marginTop: 4 }}>
            Competência {i.competencia}{i.usouMesAnterior ? ' (mês anterior fechado)' : ''}
          </div>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {score.pilares.map((p) => (
            <div key={p.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.78rem' }}>
                <span>{p.nome} <span style={{ color: 'var(--muted-2)' }}>· peso {p.peso}%</span></span>
                <b>{p.pontos ?? 'sem dados'}</b>
              </div>
              <div style={{ height: 6, background: 'var(--gray-soft)', borderRadius: 4 }}>
                <div style={{ width: `${p.pontos || 0}%`, height: '100%', borderRadius: 4, background: corScore(p.pontos) }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Indicadores */}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))' }}>
        <Indicador rotulo="Receita (competência)" valor={fmt(i.receita)} />
        <Indicador rotulo="Resultado" valor={fmt(d.resultado)} cor={d.resultado < 0 ? 'var(--red)' : 'var(--green)'} dica={`Margem líquida ${pct(i.margemLiquida)}`} />
        <Indicador rotulo="Margem bruta" valor={pct(i.margemBruta)} dica="Receita − deduções − CMV" />
        <Indicador rotulo="Margem de contribuição" valor={pct(i.pcMargemContrib)} dica={fmt(i.margemContribuicao)} />
        <Indicador rotulo="Ponto de equilíbrio" valor={i.pontoEquilibrio == null ? '—' : fmt(i.pontoEquilibrio)} dica={i.dre.despesasFixas ? `Margem de segurança ${pct(i.margemSeguranca)}` : 'Lance as despesas fixas para calcular'} />
        <Indicador rotulo="Saldo em contas" valor={fmt(i.saldo)} cor={i.saldo < 0 ? 'var(--red)' : undefined} />
        <Indicador rotulo="Reserva de caixa" valor={i.coberturaDias == null ? '—' : `${i.coberturaDias} dias`} dica={`Saídas médias ${fmt(i.mediaSaidas)}/mês`} />
        <Indicador rotulo="Liquidez 30 dias" valor={num2(i.liquidezCorrente)} dica="(Saldo + a receber) ÷ a pagar" cor={i.liquidezCorrente != null && i.liquidezCorrente < 1 ? 'var(--red)' : undefined} />
        <Indicador rotulo="Liquidez imediata" valor={num2(i.liquidezImediata)} dica="Saldo ÷ a pagar em 30 dias" />
        <Indicador rotulo="Inadimplência" valor={pct(i.inadimplencia)} dica={`${fmt(i.aReceberAtrasado)} vencidos`} />
        <Indicador rotulo="Atraso médio clientes" valor={i.atrasoMedioRecebimento == null ? '—' : `${i.atrasoMedioRecebimento} dias`} dica="Últimos 90 dias" />
        <Indicador rotulo="CMV / receita" valor={pct(i.pesoCmv)} dica="Ref. alimentação 25–35%" />
        <Indicador rotulo="Fixas / receita" valor={pct(i.pesoFixas)} />
        <Indicador rotulo="Impostos / receita" valor={pct(i.pesoImpostos)} />
      </div>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        {/* Alertas */}
        <div className="card panel">
          <div className="panel-head"><h3>Alertas do analista</h3></div>
          <div role="group" aria-label="Filtrar alertas" style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
            {[['todos', `Todos (${alertas.length})`], ['critico', `Críticos (${contagem.critico || 0})`], ['atencao', `Atenção (${contagem.atencao || 0})`], ['info', `Info (${contagem.info || 0})`]].map(([v, r]) => (
              <button key={v} aria-pressed={filtro === v} className={`btn btn-sm ${filtro === v ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setFiltro(v)}>{r}</button>
            ))}
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {visiveis.map((x) => (
              <li key={x.id} style={{ borderLeft: `4px solid ${COR_NIVEL[x.nivel]}`, background: FUNDO_NIVEL[x.nivel], borderRadius: 8, padding: '8px 12px' }}>
                <div style={{ fontSize: '.68rem', fontWeight: 700, color: COR_NIVEL[x.nivel], textTransform: 'uppercase' }}>{ROTULO_NIVEL[x.nivel]} · {x.area}</div>
                <div style={{ fontWeight: 600 }}>{x.titulo}</div>
                <div style={{ fontSize: '.8rem', color: 'var(--text-dim)' }}>{x.detalhe}</div>
                <div style={{ fontSize: '.8rem', marginTop: 2 }}>→ {x.acao}</div>
              </li>
            ))}
            {!visiveis.length && <li style={{ color: 'var(--muted)' }}>Nenhum alerta neste filtro.</li>}
          </ul>
        </div>

        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          {/* DRE */}
          <div className="card panel">
            <div className="panel-head"><h3>DRE gerencial · {i.competencia}</h3></div>
            <table className="tbl" style={{ fontSize: '.82rem' }}>
              <tbody>
                {[
                  ['Receita bruta', d.receitaBruta, true],
                  ['(−) Deduções', -d.deducoes],
                  ['(−) CMV', -d.cmv],
                  ['= Lucro bruto', d.lucroBruto, true],
                  ['(−) Despesas fixas', -d.despesasFixas],
                  ['(−) Despesas variáveis', -d.despesasVariaveis],
                  ['(−) Despesas financeiras / taxas', -d.despesasFinanceiras],
                  ['(−) Impostos', -d.impostos],
                  ['= Resultado', d.resultado, true],
                ].map(([r, v, forte]) => (
                  <tr key={r}><td style={{ fontWeight: forte ? 700 : 400 }}>{r}</td><td style={{ textAlign: 'right', fontWeight: forte ? 700 : 400, color: v < 0 && forte ? 'var(--red)' : undefined }}>{fmt(v)}</td></tr>
                ))}
              </tbody>
            </table>
            <div style={{ fontSize: '.72rem', color: 'var(--muted-2)', marginTop: 6 }}>
              Mês anterior: receita {fmt(i.dreAnterior.receitaBruta)} · resultado {fmt(i.dreAnterior.resultado)}
            </div>
          </div>

          {/* Projeção */}
          {i.projecao.length > 0 && (
            <div className="card panel">
              <div className="panel-head"><h3>Projeção de saldo</h3></div>
              <table className="tbl" style={{ fontSize: '.82rem' }}>
                <thead><tr><th>Mês</th><th style={{ textAlign: 'right' }}>Entra</th><th style={{ textAlign: 'right' }}>Sai</th><th style={{ textAlign: 'right' }}>Saldo</th></tr></thead>
                <tbody>
                  {i.projecao.map((p) => (
                    <tr key={p.mes}><td>{p.mes.split('-').reverse().join('/')}</td><td style={{ textAlign: 'right' }}>{fmt(p.receita)}</td><td style={{ textAlign: 'right' }}>{fmt(p.despesa)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: p.saldo < 0 ? 'var(--red)' : undefined }}>{fmt(p.saldo)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Conversa */}
          <div className="card panel">
            <div className="panel-head"><h3>Pergunte ao analista contábil</h3></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {SUGESTOES_ANALISTA.map((s) => (
                <button key={s} className="btn btn-ghost btn-sm" onClick={() => perguntar(s)}>{s}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); perguntar(pergunta) }} style={{ display: 'flex', gap: 6 }}>
              <input aria-label="Pergunta ao analista" value={pergunta} onChange={(e) => setPergunta(e.target.value)} placeholder="Ex.: quanto preciso faturar?" style={{ flex: 1 }} />
              <button className="btn btn-primary btn-sm" type="submit">Perguntar</button>
            </form>
            <div aria-live="polite" style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {conversa.map((c, k) => (
                <div key={k} style={{ fontSize: '.82rem' }}>
                  <div style={{ fontWeight: 600 }}>Você: {c.q}</div>
                  <div style={{ whiteSpace: 'pre-line', background: 'var(--surface-2)', borderRadius: 8, padding: '8px 10px', marginTop: 4 }}>{c.r}</div>
                </div>
              ))}
            </div>
            {onIrConciliacao && (
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={onIrConciliacao}>Ir para a conciliação bancária →</button>
            )}
          </div>
        </div>
      </div>

      <div style={{ fontSize: '.72rem', color: 'var(--muted-2)' }}>
        Análise gerencial automática com base nos lançamentos do sistema. Não substitui o contador responsável pela empresa.
      </div>
    </div>
  )
}
