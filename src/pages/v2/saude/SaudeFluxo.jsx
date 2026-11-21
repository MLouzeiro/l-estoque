// Aba Fluxo Financeiro — caixa realizado, projeção, vencimentos, cartões,
// investimentos e comparação orçamento x realizado. Tudo derivado dos dados
// existentes; nenhuma movimentação é criada ou alterada automaticamente.
import { useEffect, useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  AreaChart, Area, ReferenceLine,
} from 'recharts'
import { Badge, Card, toast } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { serieRealizada, rotuloMes, orcamentoVsRealizado } from '../../../utils/saudeInteligencia'
import * as saudeService from '../../../services/saudeService'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))
const fmtData = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v)
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
const reais = (cents) => (Math.round(Number(cents) || 0) / 100).toFixed(2)

const CORES = {
  receita: 'var(--ok, #059669)',
  despesa: 'var(--danger, #e11d48)',
  saldo: 'var(--accent, #6366f1)',
}

export default function SaudeFluxo({ espaco, dados, ctx, analise, reload, pronto, inteligencia, ambiente }) {
  const [orcamento, setOrcamento] = useState({})
  const [salvando, setSalvando] = useState(null)
  const empresa = ambiente === 'empresarial'
  const podeSalvarOrcamento = !!espaco && espaco.tipo !== 'empresarial' && !!inteligencia?.orcamentos

  const mes = analise?.mes || new Date().toISOString().slice(0, 7)

  useEffect(() => {
    if (!analise) return
    const proximo = {}
    for (const r of analise.orcamento.rows) proximo[r.categoria] = reais(r.planejado)
    setOrcamento(proximo)
  }, [analise])

  const serie = useMemo(() => serieRealizada(dados.transacoes, mes, 6), [dados.transacoes, mes])
  const cartoes = analise?.cartoes || []
  const invest = analise?.investimentos

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando fluxo…</div>
  if (dados.erro) return <div className="card warn" style={{ padding: 16 }}>Erro: {dados.erro}</div>
  if (!analise) return <div className="card" style={{ padding: 24 }}>Sem dados para analisar.</div>

  const fluxo = analise.fluxo
  const futuras = analise.futuras
  const orc = orcamentoVsRealizado(dados.transacoes, dados.orcamentos, mes)

  async function salvarCategoria(categoria) {
    if (empresa) {
      toast('No ambiente Empresa, o orçamento é gerenciado no Financeiro. Este módulo não grava tetos por categoria.')
      return
    }
    if (!inteligencia?.orcamentos) {
      toast('Orçamento disponível após aplicar a migration 012_saude_inteligencia.sql.')
      return
    }
    setSalvando(categoria)
    try {
      await saudeService.salvarOrcamento(espaco.id, mes, categoria, Number(orcamento[categoria] || 0))
      await reload()
      toast(`Orçamento de ${categoria} salvo`)
    } catch (e) { toast('Erro: ' + e.message) } finally { setSalvando(null) }
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="kpi-grid">
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Saldo em contas</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: ctx?.saldoTotal < 0 ? CORES.despesa : undefined }}>{fmt(ctx?.saldoTotal || 0)}</div>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Receita média ({fluxo.baseMeses}m)</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: CORES.receita }}>{fmt(fluxo.mediaReceitas)}</div>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Despesa média ({fluxo.baseMeses}m)</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(fluxo.mediaDespesas)}</div>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Menor saldo projetado</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: fluxo.menorSaldo < 0 ? CORES.despesa : CORES.receita }}>{fmt(fluxo.menorSaldo)}</div>
          <small style={{ opacity: 0.65 }}>{fluxo.primeiroSaldoNegativo ? `negativo em ${rotuloMes(fluxo.primeiroSaldoNegativo.mes)}` : 'sem saldo negativo na janela'}</small>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Previstos vencidos</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: futuras.vencidas.length ? CORES.despesa : undefined }}>{fmt(futuras.vencidasDespesa)}</div>
          <small style={{ opacity: 0.65 }}>{futuras.vencidas.length} lançamento(s)</small>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Fatura de cartões</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(cartoes.reduce((a, c) => a + c.usado, 0))}</div>
          <small style={{ opacity: 0.65 }}>{cartoes.length} cartão(ões)</small>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Investimentos</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(invest?.total || 0)}</div>
          <small style={{ opacity: 0.65 }}>RF {fmt(invest?.rendaFixa || 0)} · RV {fmt(invest?.rendaVariavel || 0)}</small>
        </Card>
        <Card style={{ padding: 14 }}>
          <div style={{ opacity: 0.7, fontSize: 12 }}>Orçamentos em estouro</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: orc.estouros ? CORES.despesa : undefined }}>{orc.estouros}</div>
          <small style={{ opacity: 0.65 }}>de {orc.rows.filter((r) => r.planejado > 0).length} com meta</small>
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
        <Card>
          <b>Fluxo realizado — últimos 6 meses</b>
          <div style={{ height: 230, marginTop: 8 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serie} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={58}
                  tickFormatter={(v) => (Math.abs(v) >= 100000 ? `${(v / 100000).toFixed(0)}k` : v)} />
                <Tooltip contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 10, fontSize: '.72rem', color: 'var(--text)' }} formatter={(v) => fmt(v)} />
                <Legend wrapperStyle={{ fontSize: '.68rem' }} />
                <Bar dataKey="receitas" name="Receitas" fill={CORES.receita} radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill={CORES.despesa} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <b>Projeção de saldo — próximos 6 meses</b>
          <div style={{ height: 230, marginTop: 8 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={fluxo.rows} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="saldoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={CORES.saldo} stopOpacity={0.5} />
                    <stop offset="95%" stopColor={CORES.saldo} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={58}
                  tickFormatter={(v) => (Math.abs(v) >= 100000 ? `${(v / 100000).toFixed(0)}k` : v)} />
                <Tooltip contentStyle={{ background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: 10, fontSize: '.72rem', color: 'var(--text)' }} formatter={(v) => fmt(v)} />
                <ReferenceLine y={0} stroke={CORES.despesa} strokeDasharray="4 4" />
                <Area type="monotone" dataKey="saldoProjetado" name="Saldo projetado" stroke={CORES.saldo} fill="url(#saldoGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <small style={{ opacity: 0.65 }}>
            Base: média dos últimos {fluxo.baseMeses} mês(es) com dados. Parcelas de dívidas cadastradas são somadas;
            se você já lança a parcela como despesa, evite duplicar o cadastro. Projeção não é garantia.
          </small>
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
        <Card>
          <b>Contas futuras ({futuras.janelaDias} dias)</b>
          {futuras.futuras.length === 0 && <p style={{ opacity: 0.65 }}>Nenhum lançamento previsto no período.</p>}
          {futuras.futuras.slice(0, 8).map((t) => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{t.data} · {t.descricao || t.categoria} <Badge color="gray">{t.tipo}</Badge></span>
              <b style={{ color: t.tipo === 'despesa' ? CORES.despesa : CORES.receita }}>{t.tipo === 'despesa' ? '−' : '+'}{fmt(t.valorCents)}</b>
            </div>
          ))}
          <div style={{ marginTop: 8, fontSize: 12, opacity: 0.8 }}>
            Previsto no período: <b style={{ color: CORES.receita }}>{fmt(futuras.futurasReceita)}</b> de entradas e <b style={{ color: CORES.despesa }}>{fmt(futuras.futurasDespesa)}</b> de saídas.
          </div>
        </Card>

        <Card>
          <b>Vencidas (previstas)</b>
          {futuras.vencidas.length === 0 && <p style={{ opacity: 0.65 }}>Nenhuma conta prevista vencida. </p>}
          {futuras.vencidas.slice(0, 8).map((t) => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{t.data} · {t.descricao || t.categoria}</span>
              <b style={{ color: CORES.despesa }}>{fmt(t.valorCents)}</b>
            </div>
          ))}
          {futuras.vencidas.length > 0 && (
            <Badge color="red">Regularize ou ajuste a data/efetivação em Meu Dinheiro.</Badge>
          )}
        </Card>

        <Card>
          <b>Cartões de crédito</b>
          {cartoes.length === 0 && <p style={{ opacity: 0.65 }}>Nenhum cartão cadastrado.</p>}
          {cartoes.map((c) => (
            <div key={c.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>{c.nome}</span><b>{fmt(c.usado)}</b>
              </div>
              <div style={{ height: 6, background: 'var(--line)', borderRadius: 3, marginTop: 4 }}>
                <div style={{ width: `${Math.min(100, c.usoPct || 0)}%`, height: '100%', borderRadius: 3, background: (c.usoPct || 0) > 80 ? CORES.despesa : CORES.saldo }} />
              </div>
              <small style={{ opacity: 0.65 }}>Limite {fmt(c.limite)} · uso {c.usoPct == null ? '—' : `${c.usoPct}%`} · disponível {fmt(c.disponivel)}</small>
            </div>
          ))}
        </Card>

        <Card>
          <b>Investimentos por classe</b>
          {!invest || invest.contas.length === 0 ? <p style={{ opacity: 0.65 }}>Cadastre contas do tipo investimento/reserva em Meu Dinheiro.</p> : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>Renda fixa / reserva</span><b>{fmt(invest.rendaFixa)}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>Renda variável</span><b>{fmt(invest.rendaVariavel)}</b></div>
              {invest.semClasse > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>Sem classe</span><b>{fmt(invest.semClasse)}</b></div>}
              <small style={{ opacity: 0.65 }}>Valores de saldo/transações — este módulo não estima rendimentos futuros.</small>
            </>
          )}
        </Card>
      </div>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <b>Orçamento x realizado — {mes}</b>
          {empresa && <Badge color="gray">Somente leitura no ambiente Empresa</Badge>}
          {!empresa && !inteligencia?.orcamentos && <Badge color="amber">Orçamentos após migration 012</Badge>}
        </div>
        {empresa && (
          <p style={{ fontSize: 12, opacity: 0.7 }}>
            O realizado abaixo vem das baixas do Financeiro. Tetos de despesa por categoria não são duplicados neste módulo.
          </p>
        )}
        {!empresa && !inteligencia?.orcamentos && (
          <p style={{ fontSize: 12, opacity: 0.7 }}>
            O comparativo abaixo já mostra o realizado por categoria. Para gravar metas mensais, aplique a migration aditiva
            <code> 012_saude_inteligencia.sql</code> com autorização.
          </p>
        )}
        <table className="tbl" style={{ marginTop: 8 }}>
          <thead><tr><th>Categoria</th><th style={{ textAlign: 'right' }}>Planejado</th><th style={{ textAlign: 'right' }}>Realizado</th><th>Uso</th><th>Status</th><th /></tr></thead>
          <tbody>
            {orc.rows.length === 0 && <tr><td colSpan={6} style={{ opacity: 0.6 }}>Sem despesas ou orçamento neste mês.</td></tr>}
            {orc.rows.map((r) => (
              <tr key={r.categoria}>
                <td>{r.categoria}</td>
                <td style={{ textAlign: 'right', minWidth: 120 }}>
                  <input className="inp" type="number" step="0.01" min="0" value={orcamento[r.categoria] ?? ''}
                    onChange={(e) => setOrcamento({ ...orcamento, [r.categoria]: e.target.value })}
                    disabled={!podeSalvarOrcamento} style={{ textAlign: 'right' }} />
                </td>
                <td style={{ textAlign: 'right' }}>{fmt(r.realizado)}</td>
                <td style={{ minWidth: 120 }}>
                  <div style={{ height: 6, background: 'var(--line)', borderRadius: 3 }}>
                    <div style={{
                      width: `${Math.min(100, r.uso || 0)}%`, height: '100%', borderRadius: 3,
                      background: r.status === 'estouro' ? CORES.despesa : r.status === 'atencao' ? 'var(--amber, #d97706)' : CORES.receita,
                    }} />
                  </div>
                  <small style={{ opacity: 0.65 }}>{r.uso == null ? 'sem meta' : `${r.uso}%`}</small>
                </td>
                <td><Badge color={r.status === 'estouro' ? 'red' : r.status === 'atencao' ? 'amber' : r.status === 'ok' ? 'green' : 'gray'}>{r.status.replace('_', ' ')}</Badge></td>
                <td className="row-actions">
                  {podeSalvarOrcamento && (
                    <button className="btn btn-ghost btn-sm" onClick={() => salvarCategoria(r.categoria)} disabled={salvando === r.categoria}>
                      {salvando === r.categoria ? '…' : 'Salvar'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 8 }}>
          Total planejado: <b>{fmt(orc.totalPlanejado)}</b> · total realizado: <b>{fmt(orc.totalRealizado)}</b>.
        </div>
      </Card>

      <Card>
        <b>Origem e atualização dos dados</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 8, fontSize: 13 }}>
          <div><span style={{ opacity: 0.6 }}>Última atualização: </span><b>{fmtData(analise.proveniencia.ultimaAtualizacao)}</b></div>
          <div><span style={{ opacity: 0.6 }}>Última movimentação: </span><b>{analise.proveniencia.ultimaMovimentacao || '—'}</b></div>
          <div><span style={{ opacity: 0.6 }}>Origens: </span><b>{analise.proveniencia.origens.map((o) => `${o.origem} (${o.total})`).join(', ') || '—'}</b></div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
          <button className="btn btn-ghost btn-sm" onClick={reload}>Atualizar análises</button>
          <small style={{ opacity: 0.65 }}>As análises são recalculadas após cada lançamento salvo nesta tela.</small>
        </div>
      </Card>
    </div>
  )
}
