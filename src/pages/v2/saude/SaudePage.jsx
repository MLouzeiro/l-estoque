// Módulo Saúde Financeira & Estratégias — shell com ambientes e abas
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../contexts/AuthContext'
import { PageHead, Badge, Modal, Field, toast } from '../../../components/v2/ui'
import * as saudeService from '../../../services/saudeService'
import { useSaudeDados, useSaudeContexto } from '../../../hooks/useSaudeDados'
import SaudeDashboard from './SaudeDashboard'
import SaudeDinheiro from './SaudeDinheiro'
import SaudeDividas from './SaudeDividas'
import SaudeDiagnostico from './SaudeDiagnostico'
import SaudeConsultor from './SaudeConsultor'
import SaudeMetas from './SaudeMetas'

const ABAS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'dinheiro', label: 'Meu Dinheiro' },
  { id: 'dividas', label: 'Minhas Dívidas' },
  { id: 'diagnostico', label: 'Diagnóstico' },
  { id: 'consultor', label: 'Consultor IA' },
  { id: 'metas', label: 'Metas & Estratégias' },
]
const AMBIENTES = [
  { id: 'pessoal', label: 'Pessoal' },
  { id: 'familiar', label: 'Familiar' },
  { id: 'empresarial', label: 'Empresarial' },
]
const LS_KEY = 'saude_espaco_ativo'

export default function SaudePage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') || 'dashboard'
  const ambiente = params.get('ambiente') || 'pessoal'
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
  const dados = useSaudeDados(espacoId, pronto && ambiente !== 'empresarial')
  const ctx = useSaudeContexto(ambiente === 'empresarial' ? null : espaco, dados, new Date().toISOString().slice(0, 7))
  const propsTab = { espaco, dados, ctx, reload: dados.reload, pronto, ambiente, espacos }

  const go = (id) => setParams({ aba: id, ambiente })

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

  const disabled = !pronto

  return (
    <div>
      <PageHead
        title="Saúde Financeira"
        sub="Sua vida financeira pessoal, familiar e empresarial em um só lugar"
        actions={espaco && ambiente !== 'empresarial' && (
          <button className="btn btn-ghost btn-sm"
            onClick={() => {
              const v = prompt('Renda de referência do espaço (R$):', espaco.renda_referencia || 0)
              if (v != null) salvarRenda(v)
            }}>
            Renda: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(espaco.renda_referencia || 0)}
          </button>
        )}
      />

      {status && !pronto && (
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
        {ABAS.map((t) => (
          <button key={t.id} className={`btn btn-sm ${aba === t.id ? 'btn-primary' : 'btn-ghost'}`}
            disabled={disabled && ambiente !== 'empresarial'}
            onClick={() => go(t.id)}>{t.label}</button>
        ))}
      </div>

      {ambiente === 'empresarial' ? (
        <SaudeEmpresarial aba={aba} />
      ) : !espaco ? (
        <div className="card" style={{ padding: 24 }}>Carregando espaço…</div>
      ) : aba === 'dashboard' ? <SaudeDashboard {...propsTab} />
        : aba === 'dinheiro' ? <SaudeDinheiro {...propsTab} />
        : aba === 'dividas' ? <SaudeDividas {...propsTab} />
        : aba === 'diagnostico' ? <SaudeDiagnostico {...propsTab} />
        : aba === 'consultor' ? <SaudeConsultor {...propsTab} />
        : aba === 'metas' ? <SaudeMetas {...propsTab} />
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

// ---- Ambiente empresarial: reutiliza o financeiro existente -------------------
function SaudeEmpresarial({ aba }) {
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

  if (aba === 'dashboard') return <SaudeEmpresarialDash resumo={resumo} erro={erro} />
  return (
    <div className="card" style={{ padding: 20 }}>
      <b>Visão detalhada disponível no Financeiro da empresa</b>
      <p>Para dados empresariais detalhados (títulos, baixas, contratos), use a tela <a href="/financeiro">Financeiro</a> — este módulo não duplica tabelas nem regras.</p>
    </div>
  )
}

function SaudeEmpresarialDash({ resumo, erro }) {
  if (erro) return <div className="card warn" style={{ padding: 16 }}>Erro ao carregar: {erro}</div>
  if (!resumo) return <div className="card" style={{ padding: 24 }}>Carregando resumo…</div>
  const r = resumo.resumo || {}
  const fmt = (c) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((c || 0) / 100)
  return (
    <div>
      <div className="kpi-grid">
        {[
          ['A Receber', r.aReceberTotal], ['A Pagar', r.aPagarTotal],
          ['Recebido no mês', r.realizadoMes?.receita], ['Pago no mês', r.realizadoMes?.despesa],
          ['Em atraso (receber)', r.aReceberAtrasado], ['Em atraso (pagar)', r.aPagarAtrasado],
          ['Saldo em contas', r.saldoTotal],
        ].map(([label, v]) => (
          <div key={label} className="card" style={{ padding: 14 }}>
            <div style={{ opacity: 0.7, fontSize: 12 }}>{label}</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{fmt(v)}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 14, marginTop: 12 }}>
        <b>Como o empresarial funciona aqui</b>
        <p>Ambiente Empresarial reaproveita <code>financeiroResumo.resumoCompleto</code> — nenhuma tabela nova é criada, respeitando isolamento por organização (RLS).</p>
        <p>Para lançamentos, baixas e títulos detalhados, use a tela <a href="/financeiro">Financeiro</a> — este módulo não duplica tabelas nem regras.</p>
      </div>
    </div>
  )
}
