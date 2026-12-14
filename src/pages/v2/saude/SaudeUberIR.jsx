import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { Modal, Field, Badge, toast } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { diaFortaleza } from '../../../utils/data'
import {
  agregarCorridas, agregarOutrasRendas, calcularCarneLeaoAgregado, calcularIrAnual, calcularMei, diagnosticarIr,
  dataVencimentoCarneLeao, rotuloMes, tabelaDoAno,
} from '../../../utils/irCalculos'
import { parseExtrato, ehCorridaUber, plataformaDe } from '../../../utils/extratoImport'
import * as svc from '../../../services/saudeUberIrService'

const fmt = (c) => centsToBRL(c)
const reaisEmCents = (v) => Math.round(Number(v || 0) * 100)
const numero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const hoje = () => diaFortaleza()
const anoAtual = () => Number(hoje().slice(0, 4))

const CONFIG_VAZIA = {
  regime: 'autonomo', dependentes: 0, renda_clt_anual: 0, irrf_clt_anual: 0,
  previdencia_anual: 0, instrucao_anual: 0, saude_anual: 0, pensao_anual: 0,
  outras_deducoes_anual: 0, outras_deducoes_mensais: 0, aplicar_reducao_mensal: true,
  das_mensal: 0,
}

const PLATAFORMAS = { uber: 'Uber', '99': '99', cabify: 'Cabify', indrive: 'inDrive', outra: 'Outra' }
const CORES = { critico: 'red', alerta: 'amber', oportunidade: 'violet', ok: 'green', info: 'blue' }

const paraForm = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)]))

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

export default function SaudeUberIR({ espaco, dados, reload, pronto, inteligencia, contasPessoais }) {
  const { user } = useAuth()
  const [ano, setAno] = useState(anoAtual)
  const [config, setConfig] = useState(CONFIG_VAZIA)
  const [formConfig, setFormConfig] = useState(() => paraForm(CONFIG_VAZIA))
  const [guias, setGuias] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [modalConfig, setModalConfig] = useState(false)
  const [modalCorrida, setModalCorrida] = useState(false)
  const [modalImport, setModalImport] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState({})
  const [salvando, setSalvando] = useState(false)
  const [texto, setTexto] = useState('')
  const [linhas, setLinhas] = useState(null)
  const [apenasCorridas, setApenasCorridas] = useState(true)
  const [importando, setImportando] = useState(false)

  const disponivel = inteligencia?.uberIr !== false

  useEffect(() => {
    if (!espaco?.id || !pronto) return undefined
    let vivo = true
    setCarregando(true)
    Promise.all([svc.listarConfigIr(espaco.id, ano), svc.listarGuias(espaco.id, ano)])
      .then(([c, g]) => {
        if (!vivo) return
        const base = { ...CONFIG_VAZIA, ...(c || {}) }
        setConfig(base)
        setFormConfig(paraForm(base))
        setGuias(g || [])
      })
      .catch((e) => toast('Erro ao carregar IR: ' + e.message))
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [espaco?.id, ano, pronto])

  const corridasAno = useMemo(
    () => (dados.corridas || []).filter((c) => c.data && String(c.data).slice(0, 4) === String(ano)),
    [dados.corridas, ano],
  )
  const agregado = useMemo(() => agregarCorridas(corridasAno), [corridasAno])
  const outrasRendas = useMemo(
    () => agregarOutrasRendas(dados.transacoes || [], { ano }),
    [dados.transacoes, ano],
  )
  const tabela = useMemo(() => tabelaDoAno(ano), [ano])
  const guiasPorMes = useMemo(() => Object.fromEntries(guias.map((g) => [g.mes, g])), [guias])
  const ehMei = config.regime === 'mei'
  const mei = useMemo(() => calcularMei({
    faturamentoBruto: agregado.total.bruto + agregado.total.gorjeta,
    dasMensalCents: reaisEmCents(config.das_mensal),
    mesesDas: 12,
  }), [agregado, config.das_mensal])

  const meses = useMemo(() => {
    const chaves = new Set(agregado.porMes.keys())
    for (const g of guias) chaves.add(`${ano}-${String(g.mes).padStart(2, '0')}`)
    for (const mes of outrasRendas.porMes.keys()) chaves.add(mes)
    const vazio = { corridas: 0, bruto: 0, gorjeta: 0, taxa: 0, custos: 0, liquido: 0 }
    return [...chaves].sort().map((mes) => {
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
      return {
        mes, mesNum, agg, carneLeao, extraMes,
        guia: guiasPorMes[mesNum] || null,
        vencimento: dataVencimentoCarneLeao(mes),
      }
    }).filter((m) => m.agg.corridas > 0 || m.extraMes > 0 || m.carneLeao.imposto > 0 || m.guia)
  }, [agregado, outrasRendas, guias, guiasPorMes, ano, tabela, config])

  const totalMensal = useMemo(() => meses.reduce((acc, m) => ({
    rendimento: acc.rendimento + m.carneLeao.rendimento,
    despesas: acc.despesas + m.carneLeao.despesas,
    base: acc.base + m.carneLeao.base,
    imposto: acc.imposto + m.carneLeao.imposto,
  }), { rendimento: 0, despesas: 0, base: 0, imposto: 0 }), [meses])

  const anual = useMemo(() => {
    const t = agregado.total
    const pago = ehMei ? 0 : guias.filter((g) => g.pago_em).reduce((s, g) => s + numero(g.valor_pago), 0)
    return calcularIrAnual({
      rendaClt: config.renda_clt_anual,
      irrfClt: config.irrf_clt_anual,
      previdencia: config.previdencia_anual,
      dependentes: config.dependentes,
      instrucao: config.instrucao_anual,
      saude: config.saude_anual,
      pensao: config.pensao_anual,
      outrasDeducoes: config.outras_deducoes_anual,
      uberBruto: ehMei ? 0 : (t.bruto + t.gorjeta) / 100,
      uberDespesas: ehMei ? 0 : (t.taxa + t.custos) / 100,
      outrasRendasBruto: outrasRendas.total / 100,
      carneLeaoPago: pago,
      tabela: tabela.anual,
    })
  }, [agregado, outrasRendas, config, guias, tabela, ehMei])

  const diagnosticos = useMemo(
    () => diagnosticarIr({ agregado, meses, anual, tabela, guias: guiasPorMes, mei: ehMei ? mei : null, outrasRendas: outrasRendas.total }),
    [agregado, meses, anual, tabela, guiasPorMes, mei, ehMei, outrasRendas],
  )

  const linhasEfetivas = useMemo(() => {
    if (!linhas) return []
    return apenasCorridas ? linhas.filter((l) => l.tipo === 'receita' && ehCorridaUber(l.descricao)) : linhas
  }, [linhas, apenasCorridas])

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>

  function novaCorrida() {
    setEditando(null)
    setForm({
      data: hoje(), plataforma: 'uber', valor_bruto: '', gorjeta: '', taxa_plataforma: '',
      combustivel: '', manutencao: '', outros_custos: '', km: '', horas: '', conta_id: '', observacao: '',
    })
    setModalCorrida(true)
  }

  function editarCorrida(c) {
    setEditando(c)
    setForm({ ...c, observacao: c.observacao || '', conta_id: c.conta_id || '' })
    setModalCorrida(true)
  }

  async function salvarCorrida() {
    if (!form.data) { toast('Informe a data da corrida.'); return }
    if (numero(form.valor_bruto) <= 0) { toast('Informe um valor bruto maior que zero.'); return }
    setSalvando(true)
    try {
      if (editando) await svc.atualizarCorrida(editando, form)
      else await svc.criarCorrida(espaco.id, user?.id, form)
      setModalCorrida(false)
      await reload()
      toast(editando ? 'Corrida atualizada' : 'Corrida registrada e receita lançada')
    } catch (e) { toast('Erro: ' + e.message) } finally { setSalvando(false) }
  }

  async function excluirCorrida(c) {
    if (!confirm(`Excluir a corrida de ${c.data}? A receita vinculada também será removida.`)) return
    try {
      await svc.excluirCorrida(c.id)
      await reload()
      toast('Corrida excluída')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function salvarConfig() {
    setSalvando(true)
    try {
      const patch = {
        regime: formConfig.regime || 'autonomo',
        dependentes: Math.max(0, Math.floor(numero(formConfig.dependentes))),
        renda_clt_anual: numero(formConfig.renda_clt_anual),
        irrf_clt_anual: numero(formConfig.irrf_clt_anual),
        previdencia_anual: numero(formConfig.previdencia_anual),
        instrucao_anual: numero(formConfig.instrucao_anual),
        saude_anual: numero(formConfig.saude_anual),
        pensao_anual: numero(formConfig.pensao_anual),
        outras_deducoes_anual: numero(formConfig.outras_deducoes_anual),
        outras_deducoes_mensais: numero(formConfig.outras_deducoes_mensais),
        das_mensal: numero(formConfig.das_mensal),
        aplicar_reducao_mensal: formConfig.aplicar_reducao_mensal !== false,
      }
      const salvo = await svc.salvarConfigIr(espaco.id, ano, patch)
      setConfig({ ...CONFIG_VAZIA, ...salvo })
      setFormConfig(paraForm({ ...CONFIG_VAZIA, ...salvo }))
      setModalConfig(false)
      toast('Configuração de IR salva')
    } catch (e) { toast('Erro: ' + e.message) } finally { setSalvando(false) }
  }

  async function alternarGuia(m, guia) {
    const paga = Boolean(guia?.pago_em)
    try {
      const salva = await svc.salvarGuia(espaco.id, ano, m.mesNum, {
        pago: !paga,
        valor_pago: paga ? 0 : m.carneLeao.imposto / 100,
      })
      setGuias((prev) => [...prev.filter((g) => g.mes !== m.mesNum), salva].sort((a, b) => a.mes - b.mes))
      toast(paga ? 'Guia reaberta' : 'Guia marcada como paga')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  function analisarExtrato() {
    if (!texto.trim()) { toast('Cole o conteúdo do extrato ou selecione um arquivo.'); return }
    const r = parseExtrato(texto)
    if (!r.transacoes.length) { toast('Nenhum lançamento reconhecido no arquivo.'); return }
    setLinhas(r.transacoes)
  }

  async function lerArquivo(e) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    setTexto(await arquivo.text())
    setLinhas(null)
  }

  async function importar() {
    if (!linhasEfetivas.length) { toast('Nada para importar com os filtros atuais.'); return }
    setImportando(true)
    try {
      const r = await svc.importarLinhas(espaco.id, user?.id, linhasEfetivas)
      await reload()
      setModalImport(false)
      setTexto('')
      setLinhas(null)
      toast(`Importados ${r.importados} (${r.corridas} corridas). ${r.ignorados} já existiam.`)
    } catch (e) { toast('Erro: ' + e.message) } finally { setImportando(false) }
  }

  const anos = [anoAtual() - 1, anoAtual(), anoAtual() + 1]
  const t = agregado.total
  const liquido = (t.bruto + t.gorjeta - t.taxa)

  if (!disponivel) {
    return (
      <div className="card warn" style={{ padding: 20 }}>
        <b>Uber &amp; IR indisponível neste banco.</b> Aplique a migration
        <code> 014_saude_uber_ir.sql</code> para criar as tabelas de corridas, configuração e guias do carnê-leão.
        Nenhum dado existente é alterado.
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        <button className="btn btn-primary" onClick={novaCorrida}>+ Corrida</button>
        <button className="btn btn-ghost" onClick={() => setModalImport(true)}>Importar extrato</button>
        <button className="btn btn-ghost" onClick={() => setModalConfig(true)}>Configurar IR</button>
        <select className="inp" style={{ maxWidth: 110 }} value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          {anos.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        {carregando && <small style={{ opacity: 0.6 }}>carregando…</small>}
      </div>

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
            <Kpi label="Receita bruta" value={fmt(t.bruto + t.gorjeta)} hint={`${t.corridas} corrida(s)`} />
            {outrasRendas.total > 0 && <Kpi label="Outras rendas" value={fmt(outrasRendas.total)} hint="freelas e extras tributáveis" />}
        <Kpi label="Taxa + custos" value={fmt(t.taxa + t.custos)} hint="redutores da base" />
        <Kpi label="Receita líquida" value={fmt(liquido)} tone="ok" hint="entra no caixa" />
        {ehMei ? (
          <>
            <Kpi label="Faturamento MEI" value={fmt(mei.faturamento)} hint={`limite ${fmt(mei.limite)}`} />
            <Kpi label="DAS anual estimado" value={fmt(mei.dasAnual)} hint={`${mei.mesesDas} × ${fmt(mei.dasMensal)}`} />
            <Kpi label="IR sobre o faturamento" value={fmt(0)} tone="ok" hint="MEI não paga carnê-leão" />
            <Kpi label={anual.saldo >= 0 ? 'Saldo a pagar (CLT)' : 'Restituição (CLT)'} value={fmt(Math.abs(anual.saldo))} tone={anual.saldo > 0 ? 'danger' : 'ok'} hint="apenas rendimentos tributáveis" />
          </>
        ) : (
          <>
            <Kpi label="Base do carnê-leão" value={fmt(totalMensal.base)} hint="após deduções" />
            <Kpi label="IR mensal estimado" value={fmt(totalMensal.imposto)} tone={totalMensal.imposto ? 'danger' : undefined} hint="soma dos meses" />
            <Kpi label="IR anual estimado" value={fmt(anual.impostoDevido)} hint={`efetiva ${anual.efetivaPct.toFixed(2)}%`} />
            <Kpi label={anual.saldo >= 0 ? 'Saldo a pagar' : 'Restituição'} value={fmt(Math.abs(anual.saldo))} tone={anual.saldo > 0 ? 'danger' : 'ok'} hint="após IRRF + guias pagas" />
          </>
        )}
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Badge color={ehMei ? 'violet' : 'blue'}>{ehMei ? 'MEI' : 'Autônomo (carnê-leão)'}</Badge>
          <span>Renda CLT anual: <b>{fmt(reaisEmCents(config.renda_clt_anual))}</b></span>
          <span>IRRF CLT: <b>{fmt(reaisEmCents(config.irrf_clt_anual))}</b></span>
          {ehMei ? (
            <>
              <span>DAS mensal: <b>{fmt(reaisEmCents(config.das_mensal))}</b></span>
              <span>Limite MEI: <b>{fmt(mei.limite)}</b></span>
            </>
          ) : (
            <>
              <span>Dependentes: <b>{config.dependentes}</b></span>
              <span>Deduções anuais: <b>{fmt(anual.deducoesCompletas)}</b></span>
              <Badge color={anual.usarSimplificado ? 'amber' : 'green'}>
                {anual.usarSimplificado ? 'simplificado mais vantajoso' : 'deduções legais mais vantajosas'}
              </Badge>
            </>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => setModalConfig(true)}>Editar</button>
        </div>
        <small style={{ opacity: 0.65 }}>
          A receita da corrida entra no caixa pelo líquido (bruto + gorjeta − taxa).{' '}
          {ehMei
            ? 'No MEI, o faturamento é tributado pelo DAS e não pelo carnê-leão; os custos não reduzem o DAS.'
            : 'Combustível, manutenção e outros custos reduzem apenas a base do IR; registre-os também como despesa no Fluxo se quiser refletir no caixa. No cálculo mensal, o app compara o desconto simplificado (R$ 607,20) com as deduções legais e usa o mais vantajoso.'}
        </small>
      </div>

      {ehMei && (
        <div className="card" style={{ padding: 14, marginBottom: 14 }}>
          <b>Regime MEI.</b> O faturamento do aplicativo entra no limite anual do MEI ({fmt(mei.limite)}) e é tributado pelo DAS, não pelo carnê-leão. O IRPF considera apenas os rendimentos tributáveis (ex.: CLT); a renda do MEI é declarada como isenta dentro dos limites legais. Confirme com um contador.
        </div>
      )}

      <div className="card" style={{ padding: 0, marginBottom: 14, overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Mês</th><th>Corridas</th><th style={{ textAlign: 'right' }}>Bruto</th>
              <th style={{ textAlign: 'right' }}>Custos</th>
              {ehMei ? (
                <th style={{ textAlign: 'right' }}>Líquido</th>
              ) : (
                <>
                  <th style={{ textAlign: 'right' }}>Base</th>
                  <th style={{ textAlign: 'right' }}>IR</th><th>Vencimento</th><th>Guia</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {meses.length === 0 && (
              <tr><td colSpan={ehMei ? 5 : 8} style={{ opacity: 0.6 }}>Nenhuma corrida em {ano}. Registre uma corrida ou importe o extrato.</td></tr>
            )}
            {meses.map((m) => (
              <tr key={m.mes}>
                <td>{rotuloMes(m.mes)}</td>
                <td>{m.agg.corridas}</td>
                <td style={{ textAlign: 'right' }}>{fmt(m.agg.bruto + m.agg.gorjeta)}</td>
                <td style={{ textAlign: 'right' }}>{fmt(m.agg.taxa + m.agg.custos)}</td>
                {ehMei ? (
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(m.agg.liquido)}</td>
                ) : (
                  <>
                    <td style={{ textAlign: 'right' }} title={m.carneLeao.usarSimplificado ? 'Base com desconto simplificado de R$ 607,20' : 'Base com deduções legais'}>
                      {fmt(m.carneLeao.base)}
                      {m.carneLeao.usarSimplificado && <small style={{ opacity: 0.6 }}> simpl.</small>}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: m.carneLeao.imposto ? 'var(--danger, #e11d48)' : undefined }}>
                      {fmt(m.carneLeao.imposto)}
                    </td>
                    <td>{m.vencimento}</td>
                    <td>
                      {m.carneLeao.imposto > 0 || m.guia ? (
                        <button className="btn btn-ghost btn-sm" onClick={() => alternarGuia(m, m.guia)}>
                          {m.guia?.pago_em ? <Badge color="green">paga</Badge> : <Badge color="amber">marcar paga</Badge>}
                        </button>
                      ) : <small style={{ opacity: 0.5 }}>—</small>}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ padding: 0, marginBottom: 14, overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Data</th><th>Plataforma</th><th style={{ textAlign: 'right' }}>Bruto</th>
              <th style={{ textAlign: 'right' }}>Gorjeta</th><th style={{ textAlign: 'right' }}>Taxa</th>
              <th style={{ textAlign: 'right' }}>Custos</th><th style={{ textAlign: 'right' }}>Líquido</th>
              <th>Km</th><th></th>
            </tr>
          </thead>
          <tbody>
            {corridasAno.length === 0 && <tr><td colSpan={9} style={{ opacity: 0.6 }}>Nenhuma corrida registrada.</td></tr>}
            {corridasAno.slice(0, 40).map((c) => {
              const bruto = numero(c.valor_bruto) + numero(c.gorjeta)
              const custos = numero(c.combustivel) + numero(c.manutencao) + numero(c.outros_custos)
              return (
                <tr key={c.id}>
                  <td>{String(c.data).slice(0, 10)}</td>
                  <td>{PLATAFORMAS[c.plataforma] || c.plataforma}{c.observacao ? ` — ${c.observacao}` : ''}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(reaisEmCents(bruto))}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(reaisEmCents(c.gorjeta))}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(reaisEmCents(c.taxa_plataforma))}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(reaisEmCents(custos))}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(reaisEmCents(bruto - numero(c.taxa_plataforma)))}</td>
                  <td>{c.km != null ? `${numero(c.km)} km` : '—'}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => editarCorrida(c)}>Editar</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => excluirCorrida(c)}>Excluir</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {corridasAno.length > 40 && <small style={{ padding: 10, display: 'block', opacity: 0.6 }}>Exibindo as 40 mais recentes de {corridasAno.length}.</small>}
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h3 style={{ marginTop: 0 }}>Diagnóstico do IR</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {diagnosticos.map((d, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <Badge color={CORES[d.severidade] || 'gray'}>{d.severidade}</Badge>
              <div>
                <b>{d.titulo}</b>
                <div style={{ opacity: 0.75, fontSize: 13 }}>{d.detalhe}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalCorrida && (
        <Modal id="saude-corrida" title={editando ? 'Editar corrida' : 'Nova corrida'} maxW={640}
          subtitle="A receita líquida é lançada automaticamente no Fluxo Financeiro"
          onClose={() => setModalCorrida(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModalCorrida(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvarCorrida} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          </>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label="Data"><input className="inp" type="date" value={form.data || ''} onChange={(e) => setForm({ ...form, data: e.target.value })} /></Field>
            <Field label="Plataforma">
              <select className="inp" value={form.plataforma || 'uber'} onChange={(e) => setForm({ ...form, plataforma: e.target.value })}>
                {Object.entries(PLATAFORMAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Valor bruto (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.valor_bruto ?? ''} onChange={(e) => setForm({ ...form, valor_bruto: e.target.value })} /></Field>
            <Field label="Gorjeta (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.gorjeta ?? ''} onChange={(e) => setForm({ ...form, gorjeta: e.target.value })} /></Field>
            <Field label="Taxa da plataforma (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.taxa_plataforma ?? ''} onChange={(e) => setForm({ ...form, taxa_plataforma: e.target.value })} /></Field>
            <Field label="Conta de recebimento">
              <select className="inp" value={form.conta_id || ''} onChange={(e) => setForm({ ...form, conta_id: e.target.value })}>
                <option value="">— sem conta —</option>
                {(contasPessoais || dados.contas || []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Field>
            <Field label="Combustível (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.combustivel ?? ''} onChange={(e) => setForm({ ...form, combustivel: e.target.value })} /></Field>
            <Field label="Manutenção (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.manutencao ?? ''} onChange={(e) => setForm({ ...form, manutencao: e.target.value })} /></Field>
            <Field label="Outros custos (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.outros_custos ?? ''} onChange={(e) => setForm({ ...form, outros_custos: e.target.value })} /></Field>
            <Field label="Distância (km)"><input className="inp" type="number" min="0" step="0.1" value={form.km ?? ''} onChange={(e) => setForm({ ...form, km: e.target.value })} /></Field>
            <Field label="Horas trabalhadas"><input className="inp" type="number" min="0" step="0.1" value={form.horas ?? ''} onChange={(e) => setForm({ ...form, horas: e.target.value })} /></Field>
          </div>
          <Field label="Observação"><input className="inp" value={form.observacao || ''} onChange={(e) => setForm({ ...form, observacao: e.target.value })} placeholder="Ex.: corrida do aeroporto" /></Field>
          <small style={{ opacity: 0.65 }}>
            {ehMei
              ? 'No MEI, estes custos não reduzem o DAS; servem apenas para acompanhar o lucro real da atividade.'
              : 'Custos informados aqui não saem do caixa; reduzem a base do carnê-leão.'}
          </small>
        </Modal>
      )}

      {modalConfig && (
        <Modal id="saude-ir-config" title={`Configuração do IR ${ano}`} maxW={640}
          subtitle="Dados anuais para o ajuste e parâmetros do carnê-leão ou DAS"
          onClose={() => setModalConfig(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModalConfig(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvarConfig} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          </>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label="Regime">
              <select className="inp" value={formConfig.regime || 'autonomo'} onChange={(e) => setFormConfig({ ...formConfig, regime: e.target.value })}>
                <option value="autonomo">Autônomo (carnê-leão)</option>
                <option value="mei">MEI</option>
              </select>
            </Field>
            <Field label="DAS mensal (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.das_mensal ?? ''} onChange={(e) => setFormConfig({ ...formConfig, das_mensal: e.target.value })} placeholder="Ex.: 82,00" /></Field>
            <Field label="Dependentes"><input className="inp" type="number" min="0" step="1" value={formConfig.dependentes ?? ''} onChange={(e) => setFormConfig({ ...formConfig, dependentes: e.target.value })} /></Field>
            <Field label="Renda CLT anual (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.renda_clt_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, renda_clt_anual: e.target.value })} /></Field>
            <Field label="IRRF retido na CLT (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.irrf_clt_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, irrf_clt_anual: e.target.value })} /></Field>
            <Field label="Previdência oficial (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.previdencia_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, previdencia_anual: e.target.value })} /></Field>
            <Field label="Instrução (R$)" ><input className="inp" type="number" min="0" step="0.01" value={formConfig.instrucao_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, instrucao_anual: e.target.value })} /></Field>
            <Field label="Saúde (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.saude_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, saude_anual: e.target.value })} /></Field>
            <Field label="Pensão alimentícia (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.pensao_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, pensao_anual: e.target.value })} /></Field>
            <Field label="Outras deduções (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.outras_deducoes_anual ?? ''} onChange={(e) => setFormConfig({ ...formConfig, outras_deducoes_anual: e.target.value })} /></Field>
            <Field label="Outras deduções mensais (R$)"><input className="inp" type="number" min="0" step="0.01" value={formConfig.outras_deducoes_mensais ?? ''} onChange={(e) => setFormConfig({ ...formConfig, outras_deducoes_mensais: e.target.value })} placeholder="INSS, pensão etc." /></Field>
          </div>
          {formConfig.regime !== 'mei' && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <input type="checkbox" checked={formConfig.aplicar_reducao_mensal !== false} onChange={(e) => setFormConfig({ ...formConfig, aplicar_reducao_mensal: e.target.checked })} />
              Aplicar a redução mensal da Lei 15.270/2025 no carnê-leão
            </label>
          )}
          <small style={{ opacity: 0.65 }}>
            {formConfig.regime === 'mei'
              ? 'No MEI, o faturamento é tributado pelo DAS; informe o valor mensal do seu DAS para a estimativa anual.'
              : `Dependentes: R$ ${((tabela.mensal.deducaoDependente || 0) / 100).toFixed(2)}/mês e R$ ${((tabela.anual.deducaoDependente || 0) / 100).toFixed(2)}/ano. Instrução limitada a R$ ${((tabela.anual.limiteEducacao || 0) / 100).toFixed(2)}.`}
          </small>
        </Modal>
      )}

      {modalImport && (
        <Modal id="saude-importar-extrato" title="Importar extrato bancário" maxW={820}
          subtitle="Aceita OFX ou CSV. A conexão Open Finance direta não está disponível; use o arquivo do seu banco."
          onClose={() => setModalImport(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModalImport(false)}>Cancelar</button>
            <button className="btn btn-ghost" onClick={analisarExtrato}>Analisar</button>
            <button className="btn btn-primary" onClick={importar} disabled={importando || !linhasEfetivas.length}>
              {importando ? 'Importando…' : `Importar ${linhasEfetivas.length}`}
            </button>
          </>}>
          <Field label="Arquivo (OFX ou CSV)">
            <input className="inp" type="file" accept=".ofx,.csv,.txt" onChange={lerArquivo} />
          </Field>
          <Field label="Ou cole o conteúdo">
            <textarea className="inp" rows={6} value={texto} onChange={(e) => { setTexto(e.target.value); setLinhas(null) }}
              placeholder="Data;Descrição;Valor&#10;01/03/2026;UBER *TRIP;150,00" />
          </Field>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0' }}>
            <input type="checkbox" checked={apenasCorridas} onChange={(e) => setApenasCorridas(e.target.checked)} />
            Importar apenas créditos de aplicativo (Uber, 99, Cabify, inDrive)
          </label>
          {linhas && (
            <>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '8px 0' }}>
                <Badge color="blue">{linhas.length} lançamento(s) lido(s)</Badge>
                <Badge color="green">{linhasEfetivas.length} selecionado(s)</Badge>
                <Badge color="gray">{linhas.filter((l) => ehCorridaUber(l.descricao)).length} corrida(s) reconhecida(s)</Badge>
              </div>
              <div style={{ maxHeight: 260, overflow: 'auto' }}>
                <table className="tbl">
                  <thead><tr><th>Data</th><th>Descrição</th><th>Tipo</th><th style={{ textAlign: 'right' }}>Valor</th><th>Plataforma</th></tr></thead>
                  <tbody>
                    {linhasEfetivas.slice(0, 60).map((l, i) => (
                      <tr key={i}>
                        <td>{l.data}</td>
                        <td>{l.descricao}</td>
                        <td><Badge color={l.tipo === 'receita' ? 'green' : 'red'}>{l.tipo}</Badge></td>
                        <td style={{ textAlign: 'right' }}>{fmt(l.valorCents)}</td>
                        <td>{ehCorridaUber(l.descricao) ? PLATAFORMAS[plataformaDe(l.descricao)] : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
