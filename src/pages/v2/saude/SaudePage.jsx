// Módulo Saúde Financeira & Estratégias — shell com ambientes e abas
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../contexts/AuthContext'
import { PageHead, Badge, Modal, Field, toast } from '../../../components/v2/ui'
import * as saudeService from '../../../services/saudeService'
import { useSaudeDados, useSaudeContexto, useSaudeEmpresa } from '../../../hooks/useSaudeDados'
import SaudeDashboard from './SaudeDashboard'
import SaudeDinheiro from './SaudeDinheiro'
import SaudeDividas from './SaudeDividas'
import SaudeDiagnostico from './SaudeDiagnostico'
import SaudeConsultor from './SaudeConsultor'
import SaudeMetas from './SaudeMetas'
import SaudeFluxo from './SaudeFluxo'
import SaudeAlertas from './SaudeAlertas'
import { construirAnalise, gerarRecomendacoes } from '../../../utils/saudeInteligencia'
import { indicadoresEmpresa } from '../../../services/financeiroIndicadores'
import { diaFortaleza } from '../../../utils/data'

const ABAS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'fluxo', label: 'Fluxo Financeiro' },
  { id: 'alertas', label: 'Alertas' },
  { id: 'dinheiro', label: 'Meu Dinheiro' },
  { id: 'dividas', label: 'Minhas Dívidas' },
  { id: 'diagnostico', label: 'Diagnóstico' },
  { id: 'consultor', label: 'Consultor' },
  { id: 'metas', label: 'Objetivos' },
]
const AMBIENTES = [
  { id: 'pessoal', label: 'Pessoal' },
  { id: 'familiar', label: 'Familiar' },
  { id: 'empresarial', label: 'Empresa (Louzeiro TI)' },
]
const LS_KEY = 'saude_espaco_ativo'

export default function SaudePage() {
  const { user, empresa: organizacao } = useAuth()
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') || 'dashboard'
  const ambiente = params.get('ambiente') || 'empresarial'
  const isEmpresa = ambiente === 'empresarial'
  const [status, setStatus] = useState(null) // { pronto }
  const [espacos, setEspacos] = useState([])
  const [espacoId, setEspacoId] = useState(() => localStorage.getItem(LS_KEY) || '')
  const [novoFamiliar, setNovoFamiliar] = useState(false)
  const [formEsp, setFormEsp] = useState({ nome: '', renda_referencia: 0 })

  useEffect(() => { saudeService.statusModulo().then(setStatus) }, [])

  useEffect(() => {
    if (!status?.pronto || !user) return
    saudeService.listarEspacos(user.id).then((lista) => {
      setEspacos(lista || [])
      const ativos = lista.filter((e) => e.tipo === ambiente)
      if (ambiente === 'pessoal' && !lista.some((e) => e.tipo === 'pessoal' && e.dono_id === user.id)) {
        // auto-cria espaço pessoal do usuário
        saudeService.criarEspaco(user, { tipo: 'pessoal', nome: 'Meu dinheiro', renda_referencia: 0 })
          .then((novo) => { setEspacos((p) => [...p, novo]); setEspacoId(novo.id) })
          .catch((e) => toast('Erro ao criar espaço pessoal: ' + e.message))
      } else if (ativos.length) {
        const mantido = ativos.find((e) => e.id === espacoId) || ativos[0]
        setEspacoId(mantido.id)
      } else {
        setEspacoId('')
      }
    }).catch((e) => toast('Erro ao listar espaços: ' + e.message))
  }, [status?.pronto, user, ambiente]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (espacoId) localStorage.setItem(LS_KEY, espacoId) }, [espacoId])

  const pronto = !!status?.pronto
  const espaco = useMemo(() => espacos.find((e) => e.id === espacoId) || null, [espacos, espacoId])
  const dadosPessoal = useSaudeDados(espacoId, pronto && !isEmpresa)
  const dadosEmpresa = useSaudeEmpresa(organizacao?.id, isEmpresa)
  const dados = isEmpresa ? dadosEmpresa : dadosPessoal
  const espacoAtivo = isEmpresa ? dadosEmpresa.espaco : espaco
  const ctx = useSaudeContexto(espacoAtivo, dados, diaFortaleza().slice(0, 7))
  const { transacoes, contas, dividas, metas, orcamentos } = dados
  const abasVisiveis = useMemo(
    () => (isEmpresa ? ABAS.filter((t) => t.id !== 'dinheiro' && t.id !== 'dividas') : ABAS),
    [isEmpresa],
  )
  const abaAtiva = abasVisiveis.some((t) => t.id === aba) ? aba : 'dashboard'

  // Análise derivada: recalcula quando qualquer fonte muda; nunca grava nada.
  const analise = useMemo(() => {
    if (!ctx) return null
    const base = construirAnalise({
      transacoes, contas, dividas, metas, orcamentos, ctx, hoje: diaFortaleza(),
    })
    return { ...base, recomendacoes: gerarRecomendacoes({ ctx, analise: base, metas }) }
  }, [ctx, transacoes, contas, dividas, metas, orcamentos])

  const go = (id) => {
    const destino = isEmpresa && (id === 'dinheiro' || id === 'dividas') ? 'fluxo' : id
    setParams({ aba: destino, ambiente })
  }
  const propsTab = {
    espaco: espacoAtivo, dados, ctx, analise, reload: dados.reload,
    pronto: isEmpresa ? true : pronto, ambiente, espacos,
    inteligencia: status, irPara: go,
  }

  const setAmb = (id) => setParams({ aba, ambiente: id })

  async function criarFamiliar() {
    try {
      const novo = await saudeService.criarEspaco(user, { tipo: 'familiar', nome: formEsp.nome || 'Família', renda_referencia: Number(formEsp.renda_referencia) || 0 })
      setEspacos((p) => [...p, novo]); setEspacoId(novo.id); setNovoFamiliar(false)
      toast('Espaço familiar criado')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function salvarRenda(v) {
    try {
      const up = await saudeService.atualizarEspaco(espaco.id, { renda_referencia: Number(v) || 0 })
      setEspacos((p) => p.map((e) => (e.id === up.id ? up : e)))
      toast('Renda atualizada')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  const disabled = !pronto && !isEmpresa

  return (
    <div>
      <PageHead
        title="Saúde Financeira"
        sub="Sua vida financeira pessoal, familiar e empresarial em um só lugar"
        actions={espaco && !isEmpresa && (
          <button className="btn btn-ghost btn-sm"
            onClick={() => {
              const v = prompt('Renda de referência do espaço (R$):', espaco.renda_referencia || 0)
              if (v != null) salvarRenda(v)
            }}>
            Renda: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(espaco.renda_referencia || 0)}
          </button>
        )}
      />

      {status && !pronto && !isEmpresa && (
        <div className="card warn" style={{ marginBottom: 12 }}>
          <b>Módulo não configurado neste banco.</b> Os ambientes Pessoal e Familiar dependem da migration
          <code> 009_saude_financeiro.sql</code> (apenas tabelas novas, aditiva). O ambiente <b>Empresarial</b> já funciona com os dados do Financeiro atual.
        </div>
      )}

      <div className="tabs" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        {AMBIENTES.map((a) => (
          <button key={a.id} className={`btn btn-sm ${ambiente === a.id ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setAmb(a.id)}>{a.label}</button>
        ))}
      </div>

      {ambiente === 'familiar' && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {espacos.filter((e) => e.tipo === 'familiar').map((e) => (
            <button key={e.id} className={`btn btn-sm ${e.id === espacoId ? 'btn-ghost sel' : 'btn-ghost'}`}
              onClick={() => setEspacoId(e.id)}>{e.nome}</button>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => setNovoFamiliar(true)} disabled={disabled}>+ Novo espaço familiar</button>
        </div>
      )}

      <div className="tabs" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14, borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
        {abasVisiveis.map((t) => (
          <button key={t.id} className={`btn btn-sm ${abaAtiva === t.id ? 'btn-primary' : 'btn-ghost'}`}
            disabled={disabled}
            onClick={() => go(t.id)}>{t.label}</button>
        ))}
      </div>

      {!isEmpresa && abaAtiva === 'dashboard' && !dados.loading && !dados.transacoes.length && !dados.contas.length ? (
        <SaudeFinanceiroFonte pessoal />
      ) : !espacoAtivo ? (
        <div className="card" style={{ padding: 24 }}>Carregando espaço…</div>
      ) : abaAtiva === 'dashboard' ? <SaudeDashboard {...propsTab} />
        : abaAtiva === 'fluxo' ? <SaudeFluxo {...propsTab} />
        : abaAtiva === 'alertas' ? <SaudeAlertas {...propsTab} />
        : abaAtiva === 'dinheiro' ? <SaudeDinheiro {...propsTab} />
        : abaAtiva === 'dividas' ? <SaudeDividas {...propsTab} />
        : abaAtiva === 'diagnostico' ? <SaudeDiagnostico {...propsTab} />
        : abaAtiva === 'consultor' ? <SaudeConsultor {...propsTab} />
        : abaAtiva === 'metas' ? <SaudeMetas {...propsTab} />
        : null}

      {novoFamiliar && (
      <Modal id="saude-novo-familiar" title="Novo espaço familiar" subtitle="Compartilhe a visão financeira com membros da família"
        onClose={() => setNovoFamiliar(false)}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setNovoFamiliar(false)}>Cancelar</button>
          <button className="btn btn-primary" onClick={criarFamiliar}>Criar</button>
        </>}>
        <Field label="Nome do espaço"><input className="inp" value={formEsp.nome} onChange={(e) => setFormEsp({ ...formEsp, nome: e.target.value })} placeholder="Ex.: Família Silva" /></Field>
        <Field label="Renda de referência do grupo (R$)">
          <input className="inp" type="number" min="0" step="0.01" value={formEsp.renda_referencia} onChange={(e) => setFormEsp({ ...formEsp, renda_referencia: e.target.value })} />
        </Field>
        <Badge color="gray">Depois, convide membros por e-mail na aba Meu Dinheiro.</Badge>
      </Modal>
      )}
    </div>
  )
}

// ---- Fonte Financeiro: fallback do Pessoal sem dados próprios ----
function SaudeFinanceiroFonte({ pessoal = false }) {
  const { empresa } = useAuth()
  const [resumo, setResumo] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => {
    if (!empresa?.id) return
    let alive = true
    import('../../../services/financeiroResumo').then(async (m) => {
      try {
        const r = await m.resumoCompleto(empresa.id)
        if (alive) setResumo(r)
      } catch (e) { if (alive) setErro(e.message) }
    })
    return () => { alive = false }
  }, [empresa?.id])

  return (
    <>
      {pessoal && (
        <div className="card warn" style={{ padding: 12, marginBottom: 12 }}>
          O ambiente <b>Pessoal</b> ainda não tem dados próprios. Estes números vêm do <b>Financeiro</b>.
        </div>
      )}
      <SaudeFinanceiroDash resumo={resumo} erro={erro} pessoal={pessoal} />
    </>
  )
}

function SaudeFinanceiroDash({ resumo: dados, erro, pessoal = false }) {
  const hoje = diaFortaleza()
  const inicioMes = `${hoje.slice(0, 7)}-01`
  const [de, setDe] = useState(inicioMes)
  const [ate, setAte] = useState(hoje)
  const indicadores = useMemo(() => dados ? indicadoresEmpresa(dados, { de, ate }) : null, [dados, de, ate])

  if (erro) return <div className="card warn" style={{ padding: 16 }}>Erro ao carregar: {erro}</div>
  if (!dados || !indicadores) return <div className="card" style={{ padding: 24 }}>Carregando resumo…</div>
  const r = dados.resumo || {}
  const i = indicadores
  const saldoInicial = (r.saldoPorConta || []).reduce((a, c) => a + (c.saldoInicial || 0), 0)
  const saldoAtual = i.saldoContas
  const fmt = (c) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((c || 0) / 100)
  return (
    <div>
      <div className="card" style={{ padding: 12, marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 12, opacity: 0.75 }}>
            De
            <input className="inp" type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} style={{ maxWidth: 160 }} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 12, opacity: 0.75 }}>
            Até
            <input className="inp" type="date" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} style={{ maxWidth: 160 }} />
          </label>
          <button className="btn btn-ghost btn-sm" onClick={() => { setDe(inicioMes); setAte(hoje) }}>Mês atual</button>
          <div style={{ flex: 1 }} />
          <small style={{ opacity: 0.65, maxWidth: 380 }}>
            Recebido e pago usam a data da baixa no período. A receber, a pagar e saldo em contas são posições atuais.
          </small>
        </div>
      </div>

      <div className="kpi-grid">
        {[
          ['A receber (total)', i.aReceberTotal], ['A pagar do mês', i.aPagarMes],
          ['A pagar (total)', i.aPagarTotal],
          ['Recebido no período', i.recebido], ['Pago no período', i.pago],
          ['Resultado do período', i.resultado],
          ['Em atraso (receber)', i.aReceberAtrasado], ['Em atraso (pagar)', i.aPagarAtrasado],
          ['Saldo em contas', i.saldoContas],
        ].map(([label, v]) => (
          <div key={label} className="card" style={{ padding: 14 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>{label}</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{fmt(v)}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 14, marginTop: 12 }}>
        <b>Como o {pessoal ? 'pessoal' : 'empresarial'} funciona aqui</b>
        <p>Ambiente {pessoal ? 'Pessoal' : 'Empresarial'} reaproveita <code>financeiroResumo.resumoCompleto</code> — nenhuma tabela nova é criada, respeitando isolamento por organização (RLS).</p>
        <p>O saldo em contas agora considera o saldo inicial cadastrado em cada conta mais as baixas realizadas, igual ao Financeiro.</p>
        <p>Composição atual: saldo inicial {fmt(saldoInicial)} + baixas {fmt(saldoAtual - saldoInicial)} = {fmt(saldoAtual)}.</p>
        <p>Para lançamentos, baixas e títulos detalhados, use a tela <a href="/financeiro">Financeiro</a> — este módulo não duplica tabelas nem regras.</p>
      </div>
    </div>
  )
}
