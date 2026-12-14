// Aba Contador — relatório fiscal do ano, checklist de documentos, roteiro da
// declaração e agente que responde dúvidas com base nos números lançados.
import { useEffect, useMemo, useState } from 'react'
import { Badge, toast } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { diaFortaleza } from '../../../utils/data'
import {
  agregarCorridas, agregarOutrasRendas, calcularCarneLeaoAgregado, calcularIrAnual,
  calcularMei, diagnosticarIr, dataVencimentoCarneLeao, tabelaDoAno,
} from '../../../utils/irCalculos'
import { gerarRelatorioContador, responderContador, SUGESTOES_CONTADOR } from '../../../utils/contadorAgent'
import { exportarRelatorioContadorPdf } from '../../../utils/contadorPdf'
import * as svc from '../../../services/saudeUberIrService'

const fmt = (c) => centsToBRL(c)
const reaisEmCents = (v) => Math.round(Number(v || 0) * 100)
const numero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const anoAtual = () => Number(diaFortaleza().slice(0, 4))
const ANOS = [anoAtual() - 1, anoAtual(), anoAtual() + 1]

const CONFIG_VAZIA = {
  regime: 'autonomo', dependentes: 0, renda_clt_anual: 0, irrf_clt_anual: 0,
  previdencia_anual: 0, instrucao_anual: 0, saude_anual: 0, pensao_anual: 0,
  outras_deducoes_anual: 0, outras_deducoes_mensais: 0, aplicar_reducao_mensal: true,
  das_mensal: 0,
}

function Kpi({ label, value, tone, hint }) {
  const cor = tone === 'danger' ? 'var(--danger, #e11d48)' : tone === 'ok' ? 'var(--ok, #059669)' : undefined
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ opacity: 0.7, fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: cor }}>{value}</div>
      {hint && <small style={{ opacity: 0.65 }}>{hint}</small>}
    </div>
  )
}

export default function SaudeContador({ espaco, dados, pronto, inteligencia, irPara }) {
  const [ano, setAno] = useState(anoAtual)
  const [config, setConfig] = useState(CONFIG_VAZIA)
  const [guias, setGuias] = useState([])
  const [carregadoKey, setCarregadoKey] = useState('')
  const [pergunta, setPergunta] = useState('')
  const [historico, setHistorico] = useState([])
  const [feitos, setFeitos] = useState({})

  const disponivel = inteligencia?.uberIr !== false
  const chaveAno = espaco?.id && pronto ? `${espaco.id}:${ano}` : ''
  const carregando = Boolean(chaveAno) && carregadoKey !== chaveAno

  useEffect(() => {
    if (!chaveAno) return undefined
    let vivo = true
    Promise.all([svc.listarConfigIr(espaco.id, ano), svc.listarGuias(espaco.id, ano)])
      .then(([c, g]) => {
        if (!vivo) return
        setConfig({ ...CONFIG_VAZIA, ...(c || {}) })
        setGuias(g || [])
      })
      .catch((e) => toast('Erro ao carregar dados do contador: ' + e.message))
      .finally(() => { if (vivo) setCarregadoKey(chaveAno) })
    return () => { vivo = false }
  }, [chaveAno, espaco?.id, ano])

  const ctx = useMemo(() => {
    const corridasAno = (dados.corridas || []).filter((c) => c.data && String(c.data).slice(0, 4) === String(ano))
    const agregado = agregarCorridas(corridasAno)
    const outrasRendas = agregarOutrasRendas(dados.transacoes || [], { ano })
    const tabela = tabelaDoAno(ano)
    const guiasPorMes = Object.fromEntries(guias.map((g) => [g.mes, g]))
    const ehMei = config.regime === 'mei'
    const mei = calcularMei({
      faturamentoBruto: agregado.total.bruto + agregado.total.gorjeta,
      dasMensalCents: reaisEmCents(config.das_mensal),
      mesesDas: 12,
    })
    const chaves = new Set(agregado.porMes.keys())
    for (const g of guias) chaves.add(`${ano}-${String(g.mes).padStart(2, '0')}`)
    for (const mes of outrasRendas.porMes.keys()) chaves.add(mes)
    const vazio = { corridas: 0, bruto: 0, gorjeta: 0, taxa: 0, custos: 0, liquido: 0 }
    const meses = [...chaves].sort().map((mes) => {
      const mesNum = Number(mes.slice(5, 7))
      const agg = agregado.porMes.get(mes) || vazio
      const extraMes = outrasRendas.porMes.get(mes) || 0
      const carneLeao = calcularCarneLeaoAgregado(agg, {
        tabela: tabela.mensal,
        aplicarReducao: config.aplicar_reducao_mensal !== false,
        dependentes: numero(config.dependentes),
        outrasDeducoesCents: reaisEmCents(config.outras_deducoes_mensais),
        rendimentoExtraCents: extraMes,
      })
      return { mes, mesNum, agg, carneLeao, extraMes, guia: guiasPorMes[mesNum] || null, vencimento: dataVencimentoCarneLeao(mes) }
    }).filter((m) => m.agg.corridas > 0 || m.extraMes > 0 || m.carneLeao.imposto > 0 || m.guia)
    const pago = ehMei ? 0 : guias.filter((g) => g.pago_em).reduce((s, g) => s + numero(g.valor_pago), 0)
    const anual = calcularIrAnual({
      rendaClt: config.renda_clt_anual,
      irrfClt: config.irrf_clt_anual,
      previdencia: config.previdencia_anual,
      dependentes: config.dependentes,
      instrucao: config.instrucao_anual,
      saude: config.saude_anual,
      pensao: config.pensao_anual,
      outrasDeducoes: config.outras_deducoes_anual,
      uberBruto: ehMei ? 0 : (agregado.total.bruto + agregado.total.gorjeta) / 100,
      uberDespesas: ehMei ? 0 : (agregado.total.taxa + agregado.total.custos) / 100,
      outrasRendasBruto: outrasRendas.total / 100,
      carneLeaoPago: pago,
      tabela: tabela.anual,
    })
    const diagnosticos = diagnosticarIr({
      agregado, meses, anual, tabela, guias: guiasPorMes,
      mei: ehMei ? mei : null, outrasRendas: outrasRendas.total,
    })
    return { ano, config, agregado, outrasRendas, tabela, guias: guiasPorMes, meses, anual, mei, ehMei, diagnosticos }
  }, [ano, config, dados.corridas, dados.transacoes, guias])

  const relatorio = useMemo(() => gerarRelatorioContador(ctx), [ctx])
  const respostas = useMemo(
    () => historico.map((q) => ({ pergunta: q, ...responderContador(q, ctx) })),
    [historico, ctx],
  )

  if (!pronto) return null
  if (!disponivel) {
    return (
      <div className="card warn" style={{ padding: 20 }}>
        <b>Contador indisponível neste banco.</b> Aplique a migration
        <code> 014_saude_uber_ir.sql</code> para liberar os dados fiscais do ano.
      </div>
    )
  }
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>

  function perguntar(texto) {
    const q = String(texto ?? pergunta).trim()
    if (!q) return
    setHistorico((h) => [...h, q])
    setPergunta('')
  }

  const chaveFeito = (id) => `${ano}:${id}`

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        <select className="inp" style={{ maxWidth: 110 }} value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          {ANOS.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => exportarRelatorioContadorPdf(relatorio, { ano })}>Baixar PDF</button>
        <button className="btn btn-ghost" onClick={() => irPara?.('uberir')}>Abrir Uber &amp; IR</button>
        {carregando && <small style={{ opacity: 0.6 }}>carregando…</small>}
      </div>

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <Kpi label="Rendimentos tributáveis" value={fmt(ctx.anual.rendimentos)} hint={`inclui ${fmt(ctx.outrasRendas.total)} de rendas extras`} />
        <Kpi label="Carnê-leão mensal" value={fmt(ctx.meses.reduce((s, m) => s + m.carneLeao.imposto, 0))} tone="danger" hint={`${ctx.meses.filter((m) => m.carneLeao.imposto > 0).length} mês(es)`} />
        <Kpi label={ctx.anual.saldo >= 0 ? 'Saldo a pagar' : 'Restituição'} value={fmt(Math.abs(ctx.anual.saldo))} tone={ctx.anual.saldo > 0 ? 'danger' : 'ok'} hint="ajuste anual" />
        <Kpi label="Modelo" value={ctx.anual.usarSimplificado ? 'Simplificado' : 'Completo'} hint="mais vantajoso" />
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
          <b>Relatório do contador — {ano}</b>
          <Badge color={ctx.ehMei ? 'violet' : 'blue'}>{ctx.ehMei ? 'MEI' : 'Autônomo'}</Badge>
        </div>
        {relatorio.secoes.map((secao) => (
          <div key={secao.titulo} style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{secao.titulo}</div>
            {secao.linhas.map((l) => (
              <div key={l.rotulo} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '3px 0', borderBottom: '1px solid #eef1f4' }}>
                <span style={{ opacity: 0.8 }}>{l.rotulo}</span>
                <b style={{ textAlign: 'right', color: l.destaque ? 'var(--primary, #123b5c)' : undefined }}>{l.valor}</b>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <b>Documentos para separar</b>
        <div style={{ marginTop: 8 }}>
          {relatorio.checklist.map((item) => (
            <label key={item.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '4px 0', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(feitos[chaveFeito(item.id)])}
                onChange={(e) => setFeitos((f) => ({ ...f, [chaveFeito(item.id)]: e.target.checked }))}
              />
              <span>
                {item.item}
                <br /><small style={{ opacity: 0.65 }}>{item.dica}</small>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <b>Passo a passo da declaração</b>
        <ol style={{ margin: '8px 0 0 18px', padding: 0 }}>
          {relatorio.instrucoes.map((passo) => <li key={passo} style={{ marginBottom: 4 }}>{passo}</li>)}
        </ol>
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <b>Pergunte ao contador</b>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
          {SUGESTOES_CONTADOR.map((s) => (
            <button key={s} className="btn btn-ghost btn-sm" onClick={() => perguntar(s)}>{s}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            className="inp"
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') perguntar() }}
            placeholder="Ex.: preciso declarar? como funciona o carnê-leão?"
          />
          <button className="btn btn-primary" onClick={() => perguntar()}>Perguntar</button>
        </div>
        {respostas.length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {respostas.map((r, i) => (
              <div key={`${r.id}-${i}`} style={{ background: '#f6f8fa', borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 12, opacity: 0.65 }}>{r.pergunta}</div>
                <div style={{ fontWeight: 600, margin: '2px 0 4px' }}>{r.titulo}</div>
                <div style={{ whiteSpace: 'pre-line', fontSize: 14 }}>{r.resposta}</div>
              </div>
            ))}
          </div>
        )}
        <small style={{ display: 'block', marginTop: 8, opacity: 0.65 }}>{relatorio.aviso}</small>
      </div>
    </div>
  )
}
