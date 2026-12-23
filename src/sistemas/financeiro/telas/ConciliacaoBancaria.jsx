import { useCallback, useEffect, useMemo, useState } from 'react'
import { centsToBRL } from '../financeiroResumo'
import { parseExtrato } from '../extratoImport'
import { listarConciliacoes, salvarConciliacao, desfazerConciliacao } from '../financeiroService'
import {
  movimentosDaConta, conciliar, saldoSistemaAte, diagnosticoConciliacao, exportarConciliacaoCsv, saldoFinalOfx, TOLERANCIA_DIAS,
  baixasParaSalvar, resumoParaSalvar,
} from '../conciliacaoBancaria'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))
const dataBr = (d) => (d ? d.split('-').reverse().join('/') : '')
const assinado = (x) => (x.tipo === 'receita' ? x.valorCents : -x.valorCents)
const COR = { critico: 'var(--red)', atencao: 'var(--amber)', info: 'var(--blue)', ok: 'var(--green)' }

function contaPadrao(contas) {
  return (contas.find((c) => /banco|pix/i.test(c.nome)) || contas.find((c) => !/caixa/i.test(c.nome)) || contas[0])?.id || ''
}

function paraCentavos(txt) {
  const s = String(txt || '').trim().replace(/\s|R\$/g, '')
  if (!s) return null
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? Math.round(n * 100) : null
}

function Valor({ c }) {
  return <span style={{ color: c < 0 ? 'var(--red)' : 'var(--green)', fontVariantNumeric: 'tabular-nums' }}>{fmt(c)}</span>
}

const ROTULO_STATUS = { conciliada: 'Conciliada', com_pendencias: 'Com pendências' }

export default function ConciliacaoBancaria({ fin, organizacaoId, onLancar, onSalvo }) {
  const contas = fin?.contas || []
  const [contaId, setContaId] = useState(() => contaPadrao(contas))
  const [extrato, setExtrato] = useState(null) // { nome, transacoes }
  const [erro, setErro] = useState('')
  const [saldoExtratoTxt, setSaldoExtratoTxt] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [lancadas, setLancadas] = useState(() => new Set())
  const [confirmadas, setConfirmadas] = useState(() => new Set())
  const [historico, setHistorico] = useState({ disponivel: true, itens: [], carregado: false })
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')

  const conta = contas.find((c) => c.id === (contaId || contaPadrao(contas)))

  const carregarHistorico = useCallback(async () => {
    if (!organizacaoId || !conta?.id) return
    try {
      const r = await listarConciliacoes(organizacaoId, conta.id)
      setHistorico({ ...r, carregado: true })
    } catch (e) {
      setHistorico({ disponivel: true, itens: [], carregado: true, erro: e.message })
    }
  }, [organizacaoId, conta?.id])

  useEffect(() => { carregarHistorico() }, [carregarHistorico])

  async function lerArquivo(file) {
    setErro('')
    if (!file) return
    try {
      const texto = await file.text()
      const { transacoes } = parseExtrato(texto)
      if (!transacoes.length) throw new Error('Não encontrei lançamentos no arquivo. Use o OFX ou CSV exportado pelo banco.')
      const datas = transacoes.map((t) => t.data).sort()
      setDe(datas[0]); setAte(datas[datas.length - 1])
      const saldoOfx = saldoFinalOfx(texto)
      setSaldoExtratoTxt(saldoOfx == null ? '' : (saldoOfx / 100).toFixed(2).replace('.', ','))
      setExtrato({ nome: file.name, transacoes })
      setLancadas(new Set())
      setConfirmadas(new Set())
      setMsg('')
    } catch (e) {
      setExtrato(null)
      setErro(e.message)
    }
  }

  const calc = useMemo(() => {
    if (!extrato || !conta) return null
    const movimentos = movimentosDaConta({ titulos: fin.titulos || [], baixas: fin.baixas || [], contaId: conta.id })
    const resultado = conciliar({ extrato: extrato.transacoes, movimentos, de: de || undefined, ate: ate || undefined })
    const saldoSistema = saldoSistemaAte({ conta, movimentos, ate: resultado.ate })
    const saldoExtrato = paraCentavos(saldoExtratoTxt)
    const diag = diagnosticoConciliacao({ resultado, saldoSistema, saldoExtrato })
    return { resultado, saldoSistema, saldoExtrato, diag }
  }, [extrato, conta, fin, de, ate, saldoExtratoTxt])

  function exportar() {
    if (!calc) return
    const csv = exportarConciliacaoCsv({ resultado: calc.resultado, conta, saldoSistema: calc.saldoSistema, saldoExtrato: calc.saldoExtrato })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `conciliacao-${(conta?.nome || 'conta').replace(/\W+/g, '-').toLowerCase()}-${calc.resultado.de || ''}-a-${calc.resultado.ate || ''}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function salvar() {
    if (!calc || !conta) return
    setSalvando(true); setMsg('')
    try {
      const r = await salvarConciliacao({
        organizacaoId, contaId: conta.id, de: calc.resultado.de, ate: calc.resultado.ate,
        saldoExtrato: calc.saldoExtrato, saldoSistema: calc.saldoSistema, arquivo: extrato?.nome,
        resumo: resumoParaSalvar(calc.resultado, confirmadas),
        baixaIds: baixasParaSalvar(calc.resultado, confirmadas),
      })
      setMsg(`Conciliação salva (${ROTULO_STATUS[r?.status] || 'ok'}): ${r?.baixas ?? 0} baixa(s) marcada(s).`)
      await carregarHistorico()
      onSalvo?.()
    } catch (e) {
      setMsg(e.message)
    } finally { setSalvando(false) }
  }

  async function desfazer(item) {
    if (!window.confirm(`Desfazer a conciliação de ${dataBr(item.periodo_de)} a ${dataBr(item.periodo_ate)}? As baixas voltam a ficar pendentes.`)) return
    try {
      await desfazerConciliacao(item.id)
      setMsg('Conciliação desfeita.')
      await carregarHistorico()
      onSalvo?.()
    } catch (e) { setMsg(e.message) }
  }

  function alternarConfirmada(id) {
    setConfirmadas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  function lancar(linha) {
    setLancadas((s) => new Set(s).add(linha.idx))
    onLancar?.(linha)
  }

  const t = calc?.resultado.totais

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card panel">
        <div className="panel-head"><h3>Conciliação bancária</h3></div>
        <ol style={{ margin: '0 0 12px 18px', fontSize: '.82rem', color: 'var(--text-dim)' }}>
          <li>Escolha a conta e envie o extrato do banco (OFX ou CSV) do período.</li>
          <li>Confira o saldo final do extrato (o OFX já traz).</li>
          <li>Lance o que está só no banco e corrija o que está só no sistema. Exporte o relatório para o contador.</li>
        </ol>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="conc-conta">Conta financeira</label>
            <select id="conc-conta" value={conta?.id || ''} onChange={(e) => setContaId(e.target.value)}>
              {!contas.length && <option value="">Nenhuma conta cadastrada</option>}
              {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="conc-arquivo">Extrato do banco (OFX ou CSV)</label>
            <input id="conc-arquivo" type="file" accept=".ofx,.csv,.txt,text/csv" onChange={(e) => lerArquivo(e.target.files?.[0])} />
          </div>
          <div className="field">
            <label htmlFor="conc-saldo">Saldo final do extrato (R$)</label>
            <input id="conc-saldo" inputMode="decimal" placeholder="Ex.: 1.234,56" value={saldoExtratoTxt} onChange={(e) => setSaldoExtratoTxt(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="conc-de">Período</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input id="conc-de" aria-label="Data inicial" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
              <input aria-label="Data final" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
          </div>
        </div>
        {erro && <div role="alert" style={{ color: 'var(--red)', fontSize: '.82rem', marginTop: 8 }}>{erro}</div>}
        {extrato && <div style={{ fontSize: '.75rem', color: 'var(--muted)', marginTop: 8 }}>Arquivo: {extrato.nome} · {extrato.transacoes.length} linha(s) · tolerância de {TOLERANCIA_DIAS} dias entre as datas</div>}
      </div>

      {calc && (
        <>
          <div className="kpi-grid">
            <div className="card kpi"><div className="k-top"><span className="k-label">Conciliado</span></div><div className="k-value">{t.percentual}%</div><div className="k-delta">{t.conciliados} de {t.linhasExtrato} linha(s){t.jaConciliados ? ` · ${t.jaConciliados} já salva(s)` : ''}</div></div>
            <div className="card kpi"><div className="k-top"><span className="k-label">Saldo no sistema</span></div><div className="k-value">{fmt(calc.saldoSistema)}</div><div className="k-delta">até {dataBr(calc.resultado.ate)}</div></div>
            <div className="card kpi"><div className="k-top"><span className="k-label">Saldo no extrato</span></div><div className="k-value">{calc.saldoExtrato == null ? '—' : fmt(calc.saldoExtrato)}</div></div>
            <div className="card kpi"><div className="k-top"><span className="k-label">Diferença</span></div>
              <div className="k-value" style={{ color: calc.diag.diferenca ? 'var(--red)' : 'var(--green)' }}>{calc.diag.diferenca == null ? '—' : fmt(calc.diag.diferenca)}</div>
              <div className="k-delta">{calc.diag.status === 'conciliado' ? 'Conta conciliada' : 'Pendências abertas'}</div></div>
          </div>

          <div className="card panel">
            <div className="panel-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Diagnóstico</h3>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button className="btn btn-ghost btn-sm" onClick={exportar}>Exportar relatório (CSV)</button>
                <button className="btn btn-primary btn-sm" onClick={salvar} disabled={salvando || !historico.disponivel}
                  title={historico.disponivel ? 'Marca as baixas conciliadas e guarda o resumo' : 'Requer a migration 036 no banco'}>
                  {salvando ? 'Salvando…' : 'Salvar conciliação'}
                </button>
              </div>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '.84rem' }}>
              {calc.diag.avisos.map((a, k) => <li key={k} style={{ color: COR[a.nivel] }}><span style={{ color: 'var(--text)' }}>{a.texto}</span></li>)}
            </ul>
            {msg && <div role="status" style={{ marginTop: 8, fontSize: '.82rem', fontWeight: 600 }}>{msg}</div>}
            {!historico.disponivel && <div style={{ marginTop: 8, fontSize: '.75rem', color: 'var(--muted)' }}>Para salvar a conciliação e marcar as baixas, aplique a migration 036 no banco.</div>}
          </div>

          <Grupo titulo={`Só no extrato (${t.soNoExtrato})`} vazio="Tudo que está no banco foi encontrado no sistema.">
            {calc.resultado.soNoExtrato.map((l) => (
              <tr key={`e${l.idx}`}><td>{dataBr(l.data)}</td><td>{l.descricao}</td><td style={{ textAlign: 'right' }}><Valor c={assinado(l)} /></td>
                <td style={{ textAlign: 'right' }}>
                  {onLancar && (lancadas.has(l.idx)
                    ? <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>aberto no lançamento</span>
                    : <button className="btn btn-ghost btn-sm" onClick={() => lancar(l)}>Lançar no sistema</button>)}
                </td></tr>
            ))}
          </Grupo>

          <Grupo titulo={`Só no sistema (${t.soNoSistema})`} vazio="Todas as baixas da conta aparecem no extrato.">
            {calc.resultado.soNoSistema.map((m) => (
              <tr key={`s${m.id}`}><td>{dataBr(m.data)}</td><td>{m.descricao}{m.forma ? <span style={{ color: 'var(--muted-2)' }}> · {m.forma}</span> : ''}</td><td style={{ textAlign: 'right' }}><Valor c={assinado(m)} /></td><td style={{ fontSize: '.75rem', color: 'var(--muted)', textAlign: 'right' }}>conferir conta ou data</td></tr>
            ))}
          </Grupo>

          <Grupo titulo={`Sugestões para conferir (${t.sugeridos})`} vazio="Nenhuma sugestão pendente.">
            {calc.resultado.sugeridos.map((c, k) => (
              <tr key={`g${k}`}><td>{dataBr(c.extrato.data)} × {dataBr(c.sistema.data)}</td><td>{c.extrato.descricao} ↔ {c.sistema.descricao}</td>
                <td style={{ textAlign: 'right' }}><Valor c={assinado(c.extrato)} /> / <Valor c={assinado(c.sistema)} /></td><td style={{ fontSize: '.75rem', color: 'var(--amber)', textAlign: 'right' }}>{c.motivo}{' '}
                  <button className={`btn btn-sm ${confirmadas.has(c.sistema.id) ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={confirmadas.has(c.sistema.id)} onClick={() => alternarConfirmada(c.sistema.id)}>
                    {confirmadas.has(c.sistema.id) ? 'Confirmada ✓' : 'Confirmar'}
                  </button></td></tr>
            ))}
          </Grupo>

          <Grupo titulo={`Conciliados (${t.conciliados})`} vazio="Nenhum lançamento conciliado ainda." fechado>
            {calc.resultado.conciliados.map((c, k) => (
              <tr key={`c${k}`}><td>{dataBr(c.extrato.data)}</td><td>{c.extrato.descricao} ↔ {c.sistema.descricao}</td><td style={{ textAlign: 'right' }}><Valor c={assinado(c.extrato)} /></td><td style={{ fontSize: '.75rem', color: 'var(--green)', textAlign: 'right' }}>✓{c.dias ? ` ${c.dias} dia(s)` : ''}{c.sistema.conciliacaoId ? ' · já salva' : ''}</td></tr>
            ))}
          </Grupo>
        </>
      )}

      {historico.disponivel && historico.carregado && (
        <div className="card panel">
          <div className="panel-head"><h3>Conciliações salvas · {conta?.nome}</h3></div>
          {historico.erro && <div style={{ color: 'var(--red)', fontSize: '.8rem' }}>{historico.erro}</div>}
          {!historico.itens.length ? (
            <div style={{ fontSize: '.8rem', color: 'var(--muted)' }}>Nenhuma conciliação salva para esta conta.</div>
          ) : (
            <table className="tbl" style={{ fontSize: '.82rem' }}>
              <thead><tr><th>Período</th><th>Situação</th><th style={{ textAlign: 'right' }}>Diferença</th><th style={{ textAlign: 'right' }}>Baixas</th><th /></tr></thead>
              <tbody>
                {historico.itens.map((h) => (
                  <tr key={h.id}>
                    <td>{dataBr(h.periodo_de)} a {dataBr(h.periodo_ate)}</td>
                    <td style={{ color: h.status === 'conciliada' ? 'var(--green)' : 'var(--amber)' }}>{ROTULO_STATUS[h.status] || h.status}</td>
                    <td style={{ textAlign: 'right' }}>{h.diferenca == null ? '—' : fmt(Math.round(Number(h.diferenca) * 100))}</td>
                    <td style={{ textAlign: 'right' }}>{h.qtd_baixas}</td>
                    <td style={{ textAlign: 'right' }}><button className="btn btn-ghost btn-sm" onClick={() => desfazer(h)}>Desfazer</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}

function Grupo({ titulo, vazio, children, fechado = false }) {
  const itens = Array.isArray(children) ? children : [children]
  return (
    <details className="card panel" open={!fechado}>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{titulo}</summary>
      {itens.length ? (
        <table className="tbl" style={{ fontSize: '.82rem', marginTop: 8 }}><tbody>{children}</tbody></table>
      ) : <div style={{ fontSize: '.8rem', color: 'var(--muted)', marginTop: 6 }}>{vazio}</div>}
    </details>
  )
}
