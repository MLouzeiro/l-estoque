// Aba Objetivos — metas com progresso, simulação de aporte/prazo, marcos,
// histórico de aportes e distribuição simulada de renda extra.
// Nenhuma movimentação é criada sem confirmação explícita do usuário.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Modal, Drawer, Field, Badge, toast, Card } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { rentabilidadeHora } from '../../../utils/saudeCalculos'
import {
  simularObjetivo, estrategiaObjetivo, distribuirRendaExtra,
  CATEGORIAS_OBJETIVO, rotuloMes,
} from '../../../utils/saudeInteligencia'
import * as saudeService from '../../../services/saudeService'
import { useAuth } from '../../../contexts/AuthContext'

const fmt = (c) => centsToBRL(Math.round(Number(c) || 0))
const fmtData = (v) => {
  if (!v) return '—'
  const d = new Date(String(v).length <= 10 ? `${v}T12:00:00` : v)
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('pt-BR')
}
const catLabel = (v) => (CATEGORIAS_OBJETIVO.find(([k]) => k === v)?.[1]) || v || 'Outro'
const COR_PRIORIDADE = { alta: 'red', media: 'amber', baixa: 'gray' }
const BASE = {
  nome: '', descricao: '', categoria: 'outro', prioridade: 'media',
  valor_alvo: 0, valor_atual: 0, aporte_mensal: 0, prazo: '', data_inicial: '', status: 'ativa',
}
const BASE_APORTE = { valor: '', data: '', observacao: '', origem: 'manual' }

export default function SaudeMetas({ espaco, dados, ctx, analise, reload, pronto, inteligencia }) {
  const { user } = useAuth()
  const empresa = espaco?.tipo === 'empresarial'
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState(null)
  const [form, setForm] = useState(BASE)
  const [extra, setExtra] = useState({ bruto: '', custos: '', horas: '' })
  const [rendaExtra, setRendaExtra] = useState('')
  const [dist, setDist] = useState(null)
  const [aplicandoDist, setAplicandoDist] = useState(false)

  const [detalheId, setDetalheId] = useState(null)
  const [aportes, setAportes] = useState([])
  const [marcos, setMarcos] = useState([])
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [aporteModal, setAporteModal] = useState(null) // { meta, aporte? }
  const [aporteForm, setAporteForm] = useState(BASE_APORTE)
  const [novoMarco, setNovoMarco] = useState({ nome: '', valor_alvo: '' })
  const [simAporte, setSimAporte] = useState('')
  const [simPrazo, setSimPrazo] = useState('')

  const metas = useMemo(() => dados.metas || [], [dados.metas])
  const metaDetalhe = useMemo(() => metas.find((m) => m.id === detalheId) || null, [metas, detalheId])

  const carregarDetalhe = useCallback(async () => {
    if (!metaDetalhe) { setAportes([]); setMarcos([]); return }
    setCarregandoDetalhe(true)
    try {
      const [a, m] = await Promise.all([
        saudeService.listarAportes(metaDetalhe.id),
        saudeService.listarMarcos(metaDetalhe.id),
      ])
      setAportes(a); setMarcos(m)
    } catch (e) { toast('Erro ao carregar detalhes: ' + e.message) } finally { setCarregandoDetalhe(false) }
  }, [metaDetalhe])

  useEffect(() => { carregarDetalhe() }, [carregarDetalhe])

  useEffect(() => {
    if (!metaDetalhe) return
    setSimAporte(metaDetalhe.aporte_mensal != null ? String(metaDetalhe.aporte_mensal) : '')
    const hoje = analise?.hoje || new Date().toISOString().slice(0, 10)
    if (metaDetalhe.prazo) {
      const meses = Math.max(0, Math.ceil((new Date(`${metaDetalhe.prazo}T12:00:00`) - new Date(`${hoje}T12:00:00`)) / (86400000 * 30.44)))
      setSimPrazo(String(meses))
    } else setSimPrazo('')
  }, [metaDetalhe?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>
  if (dados.erro) return <div className="card warn" style={{ padding: 16 }}>Erro: {dados.erro}</div>

  const resumo = ctx?.resumo || { fixas: 0, variaveis: 0, resultado: 0 }
  const ativas = metas.filter((m) => m.status === 'ativa')
  const outras = metas.filter((m) => m.status !== 'ativa')
  const hora = rentabilidadeHora(Number(extra.bruto || 0), Number(extra.custos || 0), extra.horas)
  const alvoReserva = resumo.fixas * 3
  const mesesReserva = (ctx?.livreMensal || 0) > 0 ? Math.ceil(alvoReserva / Math.max(1, ctx.livreMensal)) : null

  const totalAlvo = ativas.reduce((a, m) => a + Math.round(Number(m.valor_alvo || 0) * 100), 0)
  const totalAtual = ativas.reduce((a, m) => a + Math.round(Number(m.valor_atual || 0) * 100), 0)
  const totalAporte = ativas.reduce((a, m) => a + Math.round(Number(m.aporte_mensal || 0) * 100), 0)

  function abrir(m) {
    if (empresa) {
      toast('Objetivos empresariais exigem um espaço do tipo empresarial, ainda não suportado pela constraint atual.')
      return
    }
    if (m) {
      setEdit(m)
      setForm({
        ...BASE, ...m,
        valor_alvo: String(m.valor_alvo ?? ''), valor_atual: String(m.valor_atual ?? ''),
        aporte_mensal: String(m.aporte_mensal ?? ''), prazo: m.prazo || '',
        data_inicial: m.data_inicial || '', descricao: m.descricao || '',
        categoria: m.categoria || 'outro', prioridade: m.prioridade || 'media',
        status: m.status || 'ativa',
      })
    } else {
      setEdit(null)
      setForm({ ...BASE, data_inicial: (analise?.hoje || new Date().toISOString().slice(0, 10)) })
    }
    setModal(true)
  }

  async function salvar() {
    if (empresa) { toast('Gravação de objetivos indisponível no ambiente Empresa.'); return }
    if (!form.nome.trim()) { toast('Informe o nome do objetivo.'); return }
    if (!(Number(form.valor_alvo) > 0)) { toast('Informe um valor-alvo maior que zero.'); return }
    try {
      const patch = {
        nome: form.nome.trim(),
        valor_alvo: Number(form.valor_alvo || 0),
        valor_atual: Number(form.valor_atual || 0),
        prazo: form.prazo || null,
        status: form.status || 'ativa',
      }
      if (inteligencia?.estendido) {
        patch.descricao = form.descricao || null
        patch.categoria = form.categoria || 'outro'
        patch.prioridade = form.prioridade || 'media'
        patch.aporte_mensal = Number(form.aporte_mensal || 0)
        patch.data_inicial = form.data_inicial || null
      }
      if (edit) await saudeService.atualizarMeta(edit.id, patch)
      else await saudeService.criarMeta(espaco.id, patch)
      setModal(false); await reload(); toast('Objetivo salvo')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  function abrirAporte(meta, aporte = null) {
    setAporteModal({ meta, aporte })
    setAporteForm(aporte
      ? { valor: String(aporte.valor ?? ''), data: aporte.data || '', observacao: aporte.observacao || '', origem: aporte.origem || 'manual' }
      : { ...BASE_APORTE, data: analise?.hoje || new Date().toISOString().slice(0, 10) })
  }

  async function salvarAporte() {
    const { meta, aporte } = aporteModal || {}
    if (!meta) return
    const valor = Number(aporteForm.valor)
    if (!(valor > 0)) { toast('Informe um valor de aporte maior que zero.'); return }
    try {
      if (inteligencia?.aportes) {
        if (aporte) {
          await saudeService.atualizarAporte(aporte, meta, {
            valor, data: aporteForm.data || aporte.data, observacao: aporteForm.observacao, origem: aporteForm.origem,
          })
        } else {
          await saudeService.registrarAporte(meta, user?.id, {
            valor, data: aporteForm.data, observacao: aporteForm.observacao, origem: aporteForm.origem,
          })
        }
      } else {
        if (aporte) { toast('Editar aportes requer a migration 012.'); return }
        await saudeService.atualizarMeta(meta.id, { valor_atual: (Number(meta.valor_atual) || 0) + valor })
        toast('Valor atual atualizado (histórico de aportes requer migration 012).')
      }
      setAporteModal(null)
      await reload(); await carregarDetalhe()
      toast(aporte ? 'Aporte atualizado' : 'Aporte registrado')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function excluirAporte(aporte, meta) {
    if (!confirm('Excluir este aporte? O valor será subtraído do objetivo.')) return
    try {
      await saudeService.excluirAporte(aporte, meta)
      await reload(); await carregarDetalhe(); toast('Aporte excluído')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function concluir(m) {
    try {
      if (m.status === 'concluida') {
        await saudeService.atualizarMeta(m.id, { status: 'ativa' })
      } else {
        await saudeService.atualizarMeta(m.id, { status: 'concluida', valor_atual: m.valor_alvo })
      }
      await reload(); toast('Objetivo atualizado')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function adicionarMarco() {
    if (!metaDetalhe) return
    if (!novoMarco.nome.trim()) { toast('Informe o nome do marco.'); return }
    if (!inteligencia?.marcos) { toast('Marcos requerem a migration 012.'); return }
    try {
      await saudeService.criarMarco(metaDetalhe.id, {
        nome: novoMarco.nome.trim(),
        valor_alvo: novoMarco.valor_alvo === '' ? null : Number(novoMarco.valor_alvo),
        ordem: marcos.length,
      })
      setNovoMarco({ nome: '', valor_alvo: '' })
      await carregarDetalhe(); toast('Marco adicionado')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function alternarMarco(m) {
    try {
      await saudeService.atualizarMarco(m.id, {
        concluido: !m.concluido,
        concluido_em: !m.concluido ? (analise?.hoje || new Date().toISOString().slice(0, 10)) : null,
      })
      await carregarDetalhe()
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function excluirMarco(m) {
    if (!confirm('Excluir este marco?')) return
    try { await saudeService.excluirMarco(m.id); await carregarDetalhe(); toast('Marco excluído') } catch (e) { toast('Erro: ' + e.message) }
  }

  function simularDistribuicao() {
    const valor = Number(rendaExtra)
    if (!(valor > 0)) { toast('Informe o valor da renda extra.'); return }
    setDist(distribuirRendaExtra({ valor, ctx, analise, metas }))
  }

  async function aplicarDistribuicao() {
    if (empresa) { toast('Distribuição de renda extra não grava aportes no ambiente Empresa.'); return }
    if (!dist || !espaco) return
    if (!inteligencia?.aportes) { toast('Registrar aportes requer a migration 012.'); return }
    const alvos = dist.alocacoes.filter((a) => a.destino.startsWith('Objetivo: '))
    if (!alvos.length) { toast('Nenhuma alocação para objetivos nesta distribuição.'); return }
    if (!confirm(`Registrar ${alvos.length} aporte(s) nos objetivos? Isso atualiza o valor atual das metas.`)) return
    setAplicandoDist(true)
    try {
      for (const a of alvos) {
        const nome = a.destino.slice('Objetivo: '.length)
        const meta = metas.find((m) => m.nome === nome && m.status === 'ativa')
        if (meta) {
          await saudeService.registrarAporte(meta, user?.id, {
            valor: a.valor / 100, data: analise?.hoje, origem: 'renda_extra',
            observacao: 'Distribuição confirmada de renda extra',
          })
        }
      }
      await reload(); await carregarDetalhe()
      toast('Aportes registrados. Nenhuma movimentação bancária foi criada.')
    } catch (e) { toast('Erro: ' + e.message) } finally { setAplicandoDist(false) }
  }

  const hoje = analise?.hoje || new Date().toISOString().slice(0, 10)
  const simDetalhe = metaDetalhe ? simularObjetivo(metaDetalhe, ctx, {
    hoje,
    aporteMensal: simAporte === '' ? undefined : Number(simAporte),
    prazoMeses: simPrazo === '' ? undefined : Number(simPrazo),
    livre: ctx?.livreMensal,
  }) : null
  const estrategia = metaDetalhe && simDetalhe ? estrategiaObjetivo(metaDetalhe, ctx, simDetalhe) : null

  return (
    <div>
      {empresa && (
        <div className="card warn" style={{ padding: 14, marginBottom: 12 }}>
          <b>Objetivos da empresa: simulação somente leitura.</b>
          <p style={{ margin: '6px 0 0', fontSize: 13 }}>
            O módulo Saúde usa espaços pessoais/familiares; a constraint atual de <code>saude_espacos</code> não aceita o tipo
            <code> empresarial</code>. Nenhum objetivo será gravado e nenhuma migration será criada sem sua autorização.
          </p>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={() => abrir(null)} disabled={empresa}>+ Novo objetivo</button>
        {empresa && <Badge color="gray">Gravação indisponível no ambiente Empresa</Badge>}
        {!empresa && !inteligencia?.estendido && <Badge color="amber">Campos avançados após migration 012</Badge>}
      </div>

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Objetivos ativos</div><div style={{ fontSize: 22, fontWeight: 800 }}>{ativas.length}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Somatório das metas</div><div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(totalAlvo)}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Já acumulado</div><div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ok, #059669)' }}>{fmt(totalAtual)}</div></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Aportes planejados/mês</div><div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(totalAporte)}</div><small style={{ opacity: 0.65 }}>fluxo livre {fmt(ctx?.livreMensal || 0)}</small></Card>
        <Card style={{ padding: 14 }}><div style={{ opacity: 0.7, fontSize: 12 }}>Reserva de referência (3× fixas)</div><div style={{ fontSize: 20, fontWeight: 800 }}>{fmt(alvoReserva)}</div><small style={{ opacity: 0.65 }}>{mesesReserva ? `~${mesesReserva} mês(es) no ritmo livre` : 'sem fluxo livre estimado'}</small></Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12, marginBottom: 14 }}>
        {ativas.map((m) => {
          const sim = simularObjetivo(m, ctx, { hoje })
          const prio = m.prioridade || 'media'
          return (
            <Card key={m.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <b>{m.nome}</b>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    <Badge color="gray">{catLabel(m.categoria)}</Badge>
                    <Badge color={COR_PRIORIDADE[prio] || 'gray'}>{prio}</Badge>
                    {m.prazo && <Badge color="gray">até {fmtData(m.prazo)}</Badge>}
                  </div>
                </div>
                <b style={{ fontSize: 13 }}>{sim.progresso}%</b>
              </div>
              {m.descricao && <p style={{ fontSize: 12, opacity: 0.75, margin: '6px 0 0' }}>{m.descricao}</p>}
              <div style={{ height: 8, background: 'var(--line, #e5e7eb)', borderRadius: 4, margin: '8px 0' }}>
                <div style={{ width: `${Math.min(100, sim.progresso)}%`, height: '100%', borderRadius: 4, background: 'var(--ok, #059669)' }} />
              </div>
              <small style={{ opacity: 0.7 }}>{fmt(sim.atual)} de {fmt(sim.alvo)} · faltam {fmt(sim.falta)}</small>
              <div style={{ fontSize: 12, marginTop: 6, display: 'grid', gap: 2 }}>
                <div>Necessário/mês: <b>{sim.necessario == null ? 'defina prazo' : fmt(sim.necessario)}</b></div>
                <div>Aporte planejado: <b>{fmt(sim.aportePlanejado)}</b> · conclusão em <b>{sim.mesesNoPlano ?? '—'} mês(es)</b>{sim.mesConclusao ? ` (${rotuloMes(sim.mesConclusao)})` : ''}</div>
                {sim.prazoMeses != null && <div><Badge color={sim.cabeNoPrazo ? 'green' : 'amber'}>{sim.cabeNoPrazo ? 'cabe no prazo' : 'não cabe no prazo'}</Badge></div>}
              </div>
              <div className="row-actions" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => abrirAporte(m)}>Aporte</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setDetalheId(m.id)}>Detalhes</button>
                <button className="btn btn-ghost btn-sm" onClick={() => abrir(m)}>Editar</button>
                <button className="btn btn-ghost btn-sm" onClick={() => concluir(m)}>Concluir</button>
              </div>
            </Card>
          )
        })}
        {ativas.length === 0 && <Card>Nenhum objetivo ativo. Crie um: reserva, viagem, quitar dívida, entrada de imóvel.</Card>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
        <Card>
          <b>Estratégia · Reserva de emergência</b>
          <p style={{ fontSize: 13, opacity: 0.85 }}>
            Referência mínima: {fmt(alvoReserva)} (3× despesas fixas de {fmt(resumo.fixas)}). A reserva de 6× ({fmt(resumo.fixas * 6)}) é uma meta mais conservadora.
          </p>
          <p style={{ fontSize: 13 }}>
            Fluxo livre mensal estimado: <b>{fmt(ctx?.livreMensal || 0)}</b>. {mesesReserva ? `No ritmo atual, o mínimo leva ~${mesesReserva} mês(es).` : 'Sem fluxo livre positivo hoje; corte variáveis ou gere renda extra.'}
          </p>
          <button className="btn btn-ghost btn-sm" onClick={() => abrir(null)}>Criar objetivo de reserva</button>
        </Card>

        <Card>
          <b>Distribuição de renda extra</b>
          <p style={{ fontSize: 12, opacity: 0.75 }}>
            Simulação determinística: caixa → reserva → dívidas mais caras → objetivos por prioridade. Nada é movimentado sem confirmação.
          </p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <Field label="Renda extra líquida (R$)">
              <input className="inp" type="number" min="0" step="0.01" value={rendaExtra} onChange={(e) => { setRendaExtra(e.target.value); setDist(null) }} />
            </Field>
            <button className="btn btn-primary" onClick={simularDistribuicao} style={{ marginBottom: 12 }}>Simular</button>
          </div>
          {dist && (
            <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
              {dist.alocacoes.map((a, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderBottom: '1px solid var(--line)', padding: '4px 0' }}>
                  <div><b>{a.destino}</b><div style={{ fontSize: 11, opacity: 0.7 }}>{a.motivo}</div></div>
                  <b>{fmt(a.valor)}</b>
                </div>
              ))}
              {dist.sobra > 0 && <div style={{ opacity: 0.7 }}>Sobra não alocada: {fmt(dist.sobra)}</div>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                <button className="btn btn-primary btn-sm" onClick={aplicarDistribuicao} disabled={aplicandoDist}>
                  {aplicandoDist ? 'Registrando…' : 'Registrar aportes nos objetivos'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setDist(null)}>Limpar</button>
              </div>
              <small style={{ opacity: 0.65 }}>Apenas alocações “Objetivo: …” são registradas como aporte. Cobertura de caixa e reserva ficam como orientação.</small>
            </div>
          )}
        </Card>

        <Card>
          <b>Estratégia · Renda extra por hora</b>
          <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
            <Field label="Bruto do trabalho extra (R$)"><input className="inp" type="number" step="0.01" value={extra.bruto} onChange={(e) => setExtra({ ...extra, bruto: e.target.value })} /></Field>
            <Field label="Custos envolvidos (R$)"><input className="inp" type="number" step="0.01" value={extra.custos} onChange={(e) => setExtra({ ...extra, custos: e.target.value })} /></Field>
            <Field label="Horas estimadas"><input className="inp" type="number" step="0.5" value={extra.horas} onChange={(e) => setExtra({ ...extra, horas: e.target.value })} /></Field>
            <Badge color={hora > 0 ? 'green' : 'gray'}>Rentabilidade por hora: {hora > 0 ? fmt(hora) : '—'}</Badge>
            <small style={{ opacity: 0.65 }}>Compare com o valor da sua hora no trabalho principal antes de aceitar.</small>
          </div>
        </Card>
      </div>

      {outras.length > 0 && (
        <>
          <h4 style={{ margin: '14px 0 6px' }}>Concluídos / cancelados</h4>
          <table className="tbl"><tbody>
            {outras.map((m) => (
              <tr key={m.id}>
                <td>{m.nome}</td>
                <td><Badge color={m.status === 'concluida' ? 'green' : 'gray'}>{m.status}</Badge></td>
                <td className="row-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => setDetalheId(m.id)}>Detalhes</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => abrir(m)}>Editar</button>
                </td>
              </tr>
            ))}
          </tbody></table>
        </>
      )}

      {modal && (
        <Modal id="saude-meta" title={edit ? 'Editar objetivo' : 'Novo objetivo'} onClose={() => setModal(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvar}>Salvar</button>
          </>}>
          <Field label="Nome"><input className="inp" value={form.nome || ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Reserva de emergência" /></Field>
          {inteligencia?.estendido && (
            <>
              <Field label="Descrição (opcional)"><input className="inp" value={form.descricao || ''} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Para que serve este objetivo" /></Field>
              <Field label="Categoria">
                <select className="inp" value={form.categoria || 'outro'} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
                  {CATEGORIAS_OBJETIVO.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="Prioridade">
                <select className="inp" value={form.prioridade || 'media'} onChange={(e) => setForm({ ...form, prioridade: e.target.value })}>
                  <option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option>
                </select>
              </Field>
            </>
          )}
          <Field label="Valor alvo (R$)"><input className="inp" type="number" min="0.01" step="0.01" value={form.valor_alvo ?? ''} onChange={(e) => setForm({ ...form, valor_alvo: e.target.value })} /></Field>
          <Field label="Valor atual (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.valor_atual ?? ''} onChange={(e) => setForm({ ...form, valor_atual: e.target.value })} /></Field>
          <Field label="Prazo (opcional)"><input className="inp" type="date" value={form.prazo || ''} onChange={(e) => setForm({ ...form, prazo: e.target.value })} /></Field>
          {inteligencia?.estendido && (
            <>
              <Field label="Aporte mensal planejado (R$)"><input className="inp" type="number" min="0" step="0.01" value={form.aporte_mensal ?? ''} onChange={(e) => setForm({ ...form, aporte_mensal: e.target.value })} /></Field>
              <Field label="Data inicial"><input className="inp" type="date" value={form.data_inicial || ''} onChange={(e) => setForm({ ...form, data_inicial: e.target.value })} /></Field>
            </>
          )}
          {edit && (
            <Field label="Status"><select className="inp" value={form.status || 'ativa'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ativa">Ativa</option><option value="concluida">Concluída</option><option value="cancelada">Cancelada</option>
            </select></Field>
          )}
          {!inteligencia?.estendido && <small style={{ opacity: 0.65 }}>Descrição, categoria, prioridade e aporte planejado ficam disponíveis após a migration 012.</small>}
        </Modal>
      )}

      {aporteModal && (
        <Modal id="saude-aporte" title={aporteModal.aporte ? 'Editar aporte' : 'Novo aporte'}
          subtitle={aporteModal.meta.nome} onClose={() => setAporteModal(null)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setAporteModal(null)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvarAporte}>Salvar</button>
          </>}>
          <Field label="Valor (R$)"><input className="inp" type="number" min="0.01" step="0.01" value={aporteForm.valor} onChange={(e) => setAporteForm({ ...aporteForm, valor: e.target.value })} /></Field>
          <Field label="Data"><input className="inp" type="date" value={aporteForm.data} onChange={(e) => setAporteForm({ ...aporteForm, data: e.target.value })} /></Field>
          <Field label="Origem">
            <select className="inp" value={aporteForm.origem} onChange={(e) => setAporteForm({ ...aporteForm, origem: e.target.value })}>
              <option value="manual">Aporte manual</option>
              <option value="renda_extra">Renda extra</option>
              <option value="reserva">Reserva</option>
            </select>
          </Field>
          <Field label="Observação"><input className="inp" value={aporteForm.observacao} onChange={(e) => setAporteForm({ ...aporteForm, observacao: e.target.value })} /></Field>
          {!inteligencia?.aportes && <Badge color="amber">Sem migration 012, apenas o valor atual do objetivo será ajustado.</Badge>}
          <small style={{ opacity: 0.65 }}>O aporte atualiza o valor atual do objetivo. Ele não cria nem altera lançamentos bancários.</small>
        </Modal>
      )}

      {metaDetalhe && (
        <Drawer title={metaDetalhe.nome} subtitle={`${catLabel(metaDetalhe.categoria)} · prioridade ${metaDetalhe.prioridade || 'média'}`}
          onClose={() => setDetalheId(null)} maxW={760}
          footer={<><button className="btn btn-ghost" onClick={() => setDetalheId(null)}>Fechar</button><button className="btn btn-primary" onClick={() => abrirAporte(metaDetalhe)}>Novo aporte</button></>}>
          <div style={{ padding: '0 16px 16px', display: 'grid', gap: 12 }}>
            <Card style={{ padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div><b>{fmt(simDetalhe.atual)}</b> de <b>{fmt(simDetalhe.alvo)}</b> ({simDetalhe.progresso}%)</div>
                <Badge color={simDetalhe.viavel ? 'green' : 'amber'}>{simDetalhe.viavel ? 'compatível com o fluxo' : 'exige ajuste'}</Badge>
              </div>
              <div style={{ height: 8, background: 'var(--line)', borderRadius: 4, margin: '8px 0' }}>
                <div style={{ width: `${Math.min(100, simDetalhe.progresso)}%`, height: '100%', borderRadius: 4, background: 'var(--ok, #059669)' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 6, fontSize: 12 }}>
                <div>Falta: <b>{fmt(simDetalhe.falta)}</b></div>
                <div>Fluxo livre: <b>{fmt(simDetalhe.livre)}</b></div>
                <div>Necessário/mês: <b>{simDetalhe.necessario == null ? '—' : fmt(simDetalhe.necessario)}</b></div>
                <div>Aporte no plano: <b>{fmt(simDetalhe.aportePlanejado)}</b></div>
                <div>Meses no plano: <b>{simDetalhe.mesesNoPlano ?? '—'}</b></div>
                <div>Compromete: <b>{simDetalhe.comprometePct == null ? '—' : `${simDetalhe.comprometePct}%`}</b></div>
              </div>
            </Card>

            <Card style={{ padding: 12 }}>
              <b>Simular outro cenário</b>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <Field label="Aporte mensal (R$)"><input className="inp" type="number" min="0" step="0.01" value={simAporte} onChange={(e) => setSimAporte(e.target.value)} /></Field>
                <Field label="Prazo (meses)"><input className="inp" type="number" min="0" step="1" value={simPrazo} onChange={(e) => setSimPrazo(e.target.value)} /></Field>
              </div>
              <small style={{ opacity: 0.7 }}>{simDetalhe.aviso}</small>
              <table className="tbl" style={{ marginTop: 8 }}>
                <thead><tr><th>Cenário</th><th style={{ textAlign: 'right' }}>Aporte/mês</th><th style={{ textAlign: 'right' }}>Meses</th><th>Viável</th></tr></thead>
                <tbody>
                  {simDetalhe.cenarios.map((c) => (
                    <tr key={c.chave}>
                      <td>{c.nome}</td>
                      <td style={{ textAlign: 'right' }}>{fmt(c.aporteMensal)}</td>
                      <td style={{ textAlign: 'right' }}>{c.meses ?? '—'}</td>
                      <td><Badge color={c.viavel ? 'green' : 'red'}>{c.viavel ? 'sim' : 'não'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {estrategia && (
                <div style={{ marginTop: 8 }}>
                  <b style={{ fontSize: 13 }}>{estrategia.resumo}</b>
                  <ul style={{ margin: '4px 0 0 16px', fontSize: 12, opacity: 0.85 }}>
                    {estrategia.passos.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
            </Card>

            <Card style={{ padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <b>Aportes</b>
                <Badge color="gray">{aportes.length}</Badge>
              </div>
              {!inteligencia?.aportes && <small style={{ opacity: 0.65 }}>Histórico disponível após a migration 012.</small>}
              {carregandoDetalhe && <small style={{ opacity: 0.6 }}>Carregando…</small>}
              {!carregandoDetalhe && aportes.length === 0 && <p style={{ fontSize: 12, opacity: 0.65 }}>Nenhum aporte registrado.</p>}
              {aportes.length > 0 && (
                <table className="tbl">
                  <thead><tr><th>Data</th><th>Origem</th><th style={{ textAlign: 'right' }}>Valor</th><th>Observação</th><th /></tr></thead>
                  <tbody>
                    {aportes.map((a) => (
                      <tr key={a.id}>
                        <td>{fmtData(a.data)}</td>
                        <td>{a.origem}</td>
                        <td style={{ textAlign: 'right' }}>{fmt(Math.round(Number(a.valor) * 100))}</td>
                        <td style={{ opacity: 0.75 }}>{a.observacao || '—'}</td>
                        <td className="row-actions">
                          <button className="btn btn-ghost btn-sm" onClick={() => abrirAporte(metaDetalhe, a)}>Editar</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => excluirAporte(a, metaDetalhe)}>Excluir</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card style={{ padding: 12 }}>
              <b>Marcos</b>
              {!inteligencia?.marcos && <small style={{ opacity: 0.65 }}>Marcos disponíveis após a migration 012.</small>}
              <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
                {marcos.map((m) => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', borderBottom: '1px solid var(--line)', padding: '4px 0' }}>
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!!m.concluido} onChange={() => alternarMarco(m)} />
                      <span style={{ textDecoration: m.concluido ? 'line-through' : 'none', opacity: m.concluido ? 0.6 : 1 }}>{m.nome}</span>
                      {m.valor_alvo != null && <Badge color="gray">{fmt(Math.round(Number(m.valor_alvo) * 100))}</Badge>}
                      {m.concluido_em && <small style={{ opacity: 0.6 }}>{fmtData(m.concluido_em)}</small>}
                    </label>
                    <button className="btn btn-ghost btn-sm" onClick={() => excluirMarco(m)}>Excluir</button>
                  </div>
                ))}
                {marcos.length === 0 && <small style={{ opacity: 0.65 }}>Nenhum marco. Ex.: “1ª metade”, “documentação pronta”.</small>}
              </div>
              {inteligencia?.marcos && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <Field label="Novo marco"><input className="inp" value={novoMarco.nome} onChange={(e) => setNovoMarco({ ...novoMarco, nome: e.target.value })} placeholder="Ex.: 50% do valor" /></Field>
                  <Field label="Valor (opcional)"><input className="inp" type="number" min="0" step="0.01" value={novoMarco.valor_alvo} onChange={(e) => setNovoMarco({ ...novoMarco, valor_alvo: e.target.value })} /></Field>
                  <button className="btn btn-ghost btn-sm" onClick={adicionarMarco} style={{ marginBottom: 12 }}>Adicionar</button>
                </div>
              )}
            </Card>
          </div>
        </Drawer>
      )}
    </div>
  )
}
