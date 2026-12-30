import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import QRCode from 'react-qr-code'
import {
  Copy,
  ExternalLink,
  Loader,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { useAuth } from '../../../contexts/AuthContext'
import { supabase } from '../../../lib/supabaseClient'
import { assinarPedidosCozinha, listarContasAbertas, listarPedidos, obterPedidosConta } from '../../../services/pedidoService'
import { ImprimirContaModal } from '../pdv/ContasAbertasDrawer'
import { imprimirConta, montarResumoConta } from '../pdv/contaImpressao'
import {
  assinarMesas,
  atualizarMesa,
  criarMesa,
  listarMesas,
  listarMesasSalao,
  MESA_STATUS_LABEL,
  montarLinkMesa,
  regenerarTokenMesa,
  removerMesa,
} from '../mesaService'
import { Badge, Card, Field, Modal, PageHead, toast } from '../../../components/v2/ui'

const FORM_VAZIO = { nome: '', status: 'livre', ativa: true, observacao: '' }

const STATUS_BADGE = {
  livre: 'green',
  ocupada: 'amber',
  reservada: 'blue',
}

const ATUALIZAR_MS = 20000 // sem conexão ao vivo
const ATUALIZAR_AO_VIVO_MS = 120000 // rede de segurança com ao vivo ligado
const ESPERA_REALTIME_MS = 400 // junta rajadas de eventos numa recarga só
const STATUS_ENCERRADO = ['cancelada', 'cancelado']
const OPERACIONAL_ENCERRADO = ['finalizado', 'entregue', 'cancelado']
const FILTROS = [
  { id: 'todas', label: 'Todas' },
  { id: 'livre', label: 'Livres' },
  { id: 'ocupada', label: 'Ocupadas' },
  { id: 'reservada', label: 'Reservadas' },
]
const MSG_NOME_DUPLICADO = 'Já existe uma mesa com esse nome. Use outro nome ou número (ex.: Mesa 12, Varanda 3).'
const MSG_SALVAR_GENERICO = 'Não foi possível salvar a mesa. Tente novamente.'
const AVISO_CATALOGO = 'Seu catálogo online está desligado. Os QR Codes das mesas não vão abrir o cardápio até você ativá-lo.'

// Nunca repassa texto do Postgres para a UI.
function mensagemErroMesa(error, padrao = MSG_SALVAR_GENERICO) {
  const msg = String(error?.message || '')
  if (error?.code === '23505' || /mesas_org_nome_unico|duplicate key/i.test(msg)) {
    return { texto: MSG_NOME_DUPLICADO, campoNome: true }
  }
  if (!msg || error?.code || /violates|constraint|relation|column|syntax|permission denied|jwt/i.test(msg)) {
    return { texto: padrao, campoNome: false }
  }
  return { texto: msg, campoNome: /nome/i.test(msg) }
}

function minutosDesde(iso) {
  const t = Date.parse(iso || '')
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.round((Date.now() - t) / 60000))
}

function textoTempo(min) {
  if (min == null) return ''
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return `${h}h${String(min % 60).padStart(2, '0')}`
}

function linkDaMesa(empresaId, mesa) {
  if (!empresaId || !mesa?.token) return ''
  return montarLinkMesa(window.location.origin, empresaId, mesa.token)
}

export default function MesasV2() {
  const { empresa, isOrgAdmin, isSuperAdmin, verificarAcessoModulo } = useAuth()
  // Garçom/equipe só vê, mostra o QR e imprime a conta; cadastrar, editar, desativar e excluir é do gestor.
  const podeGerenciar = Boolean(isOrgAdmin || isSuperAdmin)
  const navigate = useNavigate()
  const [mesas, setMesas] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [modalForm, setModalForm] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [mesaQr, setMesaQr] = useState(null)
  const [acaoId, setAcaoId] = useState(null)
  const [nomeErro, setNomeErro] = useState('')
  const [filtro, setFiltro] = useState('todas')
  const [catalogoAtivo, setCatalogoAtivo] = useState(empresa?.catalogo_ativo !== false)
  const [abertosPorMesa, setAbertosPorMesa] = useState({})
  const [contasPorMesa, setContasPorMesa] = useState({})
  const [contaImprimir, setContaImprimir] = useState(null)
  const [impressao, setImpressao] = useState(null) // { modo: 'uma' | 'todas', mesas: [] }
  const carregouRef = useRef(false)
  const [aoVivo, setAoVivo] = useState(false)

  const empresaId = empresa?.id

  const carregar = useCallback(async ({ silencioso = false } = {}) => {
    if (!empresaId) return
    try {
      if (!silencioso) setLoading(true)
      const orgPromise = supabase.from('organizacoes').select('catalogo_ativo').eq('id', empresaId).maybeSingle()
      // Conta aberta de cada mesa (todos os pedidos da permanência somados) para imprimir na mesa.
      const contasPromise = listarContasAbertas(empresaId).catch(() => [])
      // listar_mesas_salao (025) traz mesas + pedidos abertos numa chamada; sem ela, cai no modo antigo.
      const salao = await listarMesasSalao(empresaId).catch(() => null)
      const contagem = {}
      if (salao) {
        setMesas(salao)
        for (const m of salao) if (m.pedidos_abertos > 0) contagem[m.nome] = m.pedidos_abertos
      } else {
        const [dados, pedidos] = await Promise.all([
          listarMesas(empresaId),
          listarPedidos(empresaId, { modalidade: 'mesa', limite: 100 }).catch(() => []),
        ])
        setMesas(dados)
        for (const p of pedidos || []) {
          if (!p?.mesa_ref) continue
          if (STATUS_ENCERRADO.includes(p.status) || OPERACIONAL_ENCERRADO.includes(p.status_operacional)) continue
          contagem[p.mesa_ref] = (contagem[p.mesa_ref] || 0) + 1
        }
      }
      setAbertosPorMesa(contagem)
      const porMesa = {}
      for (const c of (await contasPromise) || []) if (c.tipo === 'mesa') porMesa[String(c.ref).trim()] = c
      setContasPorMesa(porMesa)
      const org = await orgPromise
      if (!org?.error && org?.data) setCatalogoAtivo(org.data.catalogo_ativo !== false)
    } catch (error) {
      console.error('Erro ao carregar mesas:', error)
      if (!silencioso) toast('Não foi possível carregar as mesas.')
    } finally {
      if (!silencioso) setLoading(false)
      carregouRef.current = true
    }
  }, [empresaId])

  useEffect(() => {
    carregar()
  }, [carregar])

  // Ao vivo: mudança em mesas ou em pedidos da empresa recarrega o salão (com debounce).
  useEffect(() => {
    if (!empresaId) return undefined
    let t = null
    const agendar = () => {
      clearTimeout(t)
      t = setTimeout(() => carregar({ silencioso: true }), ESPERA_REALTIME_MS)
    }
    let sairMesas = () => {}
    try { sairMesas = assinarMesas(empresaId, agendar) } catch { /* sem realtime */ }
    const sairVendas = assinarPedidosCozinha(empresaId, agendar, (status) => {
      setAoVivo(status === 'SUBSCRIBED')
    })
    return () => {
      clearTimeout(t)
      sairMesas()
      sairVendas()
      setAoVivo(false)
    }
  }, [empresaId, carregar])

  // Rede de segurança: recarrega periodicamente só com a aba visível (mais espaçado quando ao vivo).
  useEffect(() => {
    if (!empresaId) return undefined
    let timer = null
    const parar = () => { if (timer) { clearInterval(timer); timer = null } }
    const iniciar = () => {
      parar()
      if (document.visibilityState === 'visible') {
        timer = setInterval(() => carregar({ silencioso: true }), aoVivo ? ATUALIZAR_AO_VIVO_MS : ATUALIZAR_MS)
      }
    }
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === 'visible' && carregouRef.current) carregar({ silencioso: true })
      iniciar()
    }
    iniciar()
    document.addEventListener('visibilitychange', aoMudarVisibilidade)
    return () => {
      parar()
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    }
  }, [empresaId, carregar, aoVivo])

  // Dispara a impressão depois que o layout de impressão foi montado.
  useEffect(() => {
    if (!impressao) return undefined
    const limpar = () => setImpressao(null)
    window.addEventListener('afterprint', limpar)
    const t = setTimeout(() => window.print(), 150)
    return () => {
      clearTimeout(t)
      window.removeEventListener('afterprint', limpar)
    }
  }, [impressao])

  const mesasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const porStatus = filtro === 'todas' ? mesas : mesas.filter((m) => m.status === filtro)
    if (!termo) return porStatus
    return porStatus.filter((mesa) =>
      [mesa.nome, MESA_STATUS_LABEL[mesa.status], mesa.observacao]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termo))
    )
  }, [mesas, busca, filtro])

  const resumo = useMemo(() => ({
    total: mesas.length,
    livres: mesas.filter((m) => m.ativa && m.status === 'livre').length,
    ocupadas: mesas.filter((m) => m.ativa && m.status === 'ocupada').length,
    reservadas: mesas.filter((m) => m.status === 'reservada').length,
    inativas: mesas.filter((m) => !m.ativa).length,
  }), [mesas])

  async function imprimirContaMesa(conta, opcoes = {}) {
    try {
      const vendas = await obterPedidosConta(empresaId, conta.venda_ids)
      await imprimirConta(conta, montarResumoConta(vendas), { empresa: empresa?.nome || '', ...opcoes })
      return true
    } catch (error) {
      toast(error?.message || 'Não foi possível imprimir a conta.')
      return false
    }
  }

  function fecharForm() {
    setModalForm(false)
    setEditando(null)
    setNomeErro('')
  }

  function imprimirMesas(lista, modo) {
    const ativas = lista.filter((m) => m.ativa && m.token)
    if (ativas.length === 0) {
      toast('Nenhuma mesa com QR ativo para imprimir.')
      return
    }
    setImpressao({ modo, mesas: ativas })
  }

  function abrirNova() {
    setNomeErro('')
    setEditando(null)
    setForm(FORM_VAZIO)
    setModalForm(true)
  }

  function abrirEdicao(mesa) {
    setNomeErro('')
    setEditando(mesa)
    setForm({
      nome: mesa.nome || '',
      status: mesa.status || 'livre',
      ativa: mesa.ativa !== false,
      observacao: mesa.observacao || '',
    })
    setModalForm(true)
  }

  async function salvar(event) {
    event.preventDefault()
    if (!empresaId) return
    try {
      setSalvando(true)
      if (editando) {
        const atualizada = await atualizarMesa(editando.id, form)
        setMesas((prev) => prev.map((m) => (m.id === atualizada.id ? atualizada : m)))
        if (mesaQr?.id === atualizada.id) setMesaQr(atualizada)
        toast('Mesa atualizada.')
      } else {
        const criada = await criarMesa({ organizacaoId: empresaId, ...form })
        setMesas((prev) => [...prev, criada].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
        toast('Mesa criada.')
      }
      fecharForm()
      setForm(FORM_VAZIO)
    } catch (error) {
      console.error('Erro ao salvar mesa:', error?.code || error)
      const { texto, campoNome } = mensagemErroMesa(error)
      setNomeErro(campoNome ? texto : '')
      toast(texto)
    } finally {
      setSalvando(false)
    }
  }

  async function alternarAtiva(mesa) {
    try {
      setAcaoId(mesa.id)
      const atualizada = await atualizarMesa(mesa.id, { ativa: !mesa.ativa })
      setMesas((prev) => prev.map((m) => (m.id === atualizada.id ? atualizada : m)))
      if (mesaQr?.id === atualizada.id) setMesaQr(atualizada)
      toast(atualizada.ativa ? 'QR da mesa ativado.' : 'QR da mesa desativado.')
    } catch (error) {
      console.error('Erro ao alterar mesa:', error?.code || error)
      toast(mensagemErroMesa(error, 'Não foi possível alterar a mesa. Tente novamente.').texto)
    } finally {
      setAcaoId(null)
    }
  }

  async function regenerarQr(mesa) {
    if (!window.confirm(`Gerar um novo QR para "${mesa.nome}"? O QR anterior deixará de funcionar.`)) return
    try {
      setAcaoId(mesa.id)
      const atualizada = await regenerarTokenMesa(mesa.id)
      setMesas((prev) => prev.map((m) => (m.id === atualizada.id ? atualizada : m)))
      if (mesaQr?.id === atualizada.id) setMesaQr(atualizada)
      toast('Novo QR gerado.')
    } catch (error) {
      console.error('Erro ao regenerar QR:', error?.code || error)
      toast(mensagemErroMesa(error, 'Não foi possível gerar um novo QR. Tente novamente.').texto)
    } finally {
      setAcaoId(null)
    }
  }

  async function excluir(mesa) {
    if (!window.confirm(`Excluir a mesa "${mesa.nome}"?`)) return
    try {
      setAcaoId(mesa.id)
      await removerMesa(mesa.id)
      setMesas((prev) => prev.filter((m) => m.id !== mesa.id))
      if (mesaQr?.id === mesa.id) setMesaQr(null)
      toast('Mesa excluída.')
    } catch (error) {
      console.error('Erro ao excluir mesa:', error?.code || error)
      toast(mensagemErroMesa(error, 'Não foi possível excluir a mesa. Tente novamente.').texto)
    } finally {
      setAcaoId(null)
    }
  }

  async function copiarLink(mesa) {
    const link = linkDaMesa(empresaId, mesa)
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      toast('Link copiado.')
    } catch {
      toast('Não foi possível copiar o link.')
    }
  }

  const qrLink = linkDaMesa(empresaId, mesaQr)

  const avisoCatalogo = !catalogoAtivo && (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
    >
      <TriangleAlert size={20} className="shrink-0" />
      <p className="flex-1 text-sm font-semibold">{AVISO_CATALOGO}</p>
      {podeGerenciar && verificarAcessoModulo('pdv') && (<button type="button" className="btn btn-primary shrink-0" onClick={() => navigate('/pdv?config=1')}>
        Ativar catálogo
      </button>)}
    </div>
  )

  return (
    <>
      <PageHead
        title="Mesas & QR Code"
        sub={(
          <>
            Crie mesas, imprima o QR de cada uma e receba pedidos pelo catálogo online.{' '}
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold ${aoVivo ? 'text-emerald-600' : 'text-slate-400'}`}
              title={aoVivo ? 'Status das mesas atualiza sozinho' : 'Atualizando a cada 20 segundos'}
            >
              <span className={`inline-block h-2 w-2 rounded-full ${aoVivo ? 'bg-emerald-500 animate-pulse motion-reduce:animate-none' : 'bg-slate-400'}`} />
              {aoVivo ? 'Ao vivo' : 'Atualização automática'}
            </span>
          </>
        )}
        actions={(
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => imprimirMesas(mesas, 'todas')}
              disabled={loading || mesas.length === 0}
            >
              <Printer size={16} /> Imprimir todos os QR
            </button>
            {podeGerenciar && (
              <button type="button" className="btn btn-primary" onClick={abrirNova}>
                <Plus size={16} /> Nova mesa
              </button>
            )}
          </>
        )}
      />

      {avisoCatalogo && <div className="mb-4">{avisoCatalogo}</div>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Mesas</p>
          <p className="mt-1 text-2xl font-black text-slate-800 dark:text-slate-100">{resumo.total}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Livres</p>
          <p className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">{resumo.livres}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Ocupadas</p>
          <p className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">{resumo.ocupadas}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">QR desativados</p>
          <p className="mt-1 text-2xl font-black text-slate-500 dark:text-slate-400">{resumo.inativas}</p>
        </Card>
      </div>

      <Card className="p-4 mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar mesas por status">
          {FILTROS.map((f) => {
            const qtd = f.id === 'todas' ? resumo.total
              : f.id === 'livre' ? resumo.livres
                : f.id === 'ocupada' ? resumo.ocupadas
                  : resumo.reservadas
            const ativo = filtro === f.id
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={ativo}
                onClick={() => setFiltro(f.id)}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${ativo
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-violet-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
              >
                {f.label} <span className="opacity-75">({qtd})</span>
              </button>
            )
          })}
        </div>
        <div className="relative w-full max-w-md">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Buscar mesa..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </Card>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader className="animate-spin text-violet-600" size={32} />
        </div>
      ) : mesasFiltradas.length === 0 ? (
        <Card className="p-10 text-center">
          <QrCode size={40} className="mx-auto mb-3 text-slate-300 dark:text-slate-600" />
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            {mesas.length === 0 ? 'Nenhuma mesa cadastrada' : 'Nenhuma mesa neste filtro'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {mesas.length === 0
              ? 'Cadastre a primeira mesa para gerar o QR Code e receber pedidos direto do catálogo.'
              : 'Tente outro filtro ou termo de busca.'}
          </p>
          {mesas.length === 0 && podeGerenciar && (
            <button type="button" className="btn btn-primary mx-auto mt-4" onClick={abrirNova}>
              <Plus size={16} /> Nova mesa
            </button>
          )}
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {mesasFiltradas.map((mesa) => {
            const ocupada = acaoId === mesa.id
            const abertos = abertosPorMesa[mesa.nome] || 0
            const conta = contasPorMesa[String(mesa.nome).trim()]
            const minutos = mesa.status === 'ocupada' ? minutosDesde(mesa.ocupada_desde || mesa.updated_at) : null
            return (
              <Card key={mesa.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-800 dark:text-slate-100">{mesa.nome}</h3>
                    {mesa.observacao && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{mesa.observacao}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <Badge color={STATUS_BADGE[mesa.status] || 'gray'}>{MESA_STATUS_LABEL[mesa.status] || mesa.status}</Badge>
                    {!mesa.ativa && <Badge color="red">QR inativo</Badge>}
                  </div>
                </div>

                {mesa.status === 'ocupada' && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {minutos != null && (mesa.ocupada_desde ? `Ocupada há ${textoTempo(minutos)}` : `Último pedido há ${textoTempo(minutos)}`)}
                    {minutos != null && abertos > 0 && ' · '}
                    {abertos > 0 && `${abertos} ${abertos === 1 ? 'pedido aberto' : 'pedidos abertos'}`}
                  </p>
                )}

                <p className="truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  {`?mesa=${mesa.token}`}
                </p>

                {conta && (
                  <button
                    type="button"
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-sm font-black text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-200"
                    onClick={() => setContaImprimir(conta)}
                    title="Conferência da conta para levar ao cliente (não é documento fiscal)"
                  >
                    <span className="flex items-center gap-2"><Printer size={16} aria-hidden="true" /> Imprimir conta</span>
                    <span>{conta.pedidos} {conta.pedidos === 1 ? 'pedido' : 'pedidos'} · {Number(conta.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                  </button>
                )}

                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setMesaQr(mesa)}
                    disabled={ocupada}
                  >
                    <QrCode size={15} /> Ver QR
                  </button>
                  {podeGerenciar && (<>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => abrirEdicao(mesa)}
                    disabled={ocupada}
                  >
                    <Pencil size={15} /> Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => alternarAtiva(mesa)}
                    disabled={ocupada}
                  >
                    {mesa.ativa ? 'Desativar QR' : 'Ativar QR'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => regenerarQr(mesa)}
                    disabled={ocupada}
                    title="Gerar novo QR Code"
                  >
                    <RefreshCw size={15} /> Novo QR
                  </button>
                  <button
                    type="button"
                    className="btn btn-red-ghost"
                    onClick={() => excluir(mesa)}
                    disabled={ocupada}
                    aria-label={`Excluir mesa ${mesa.nome}`}
                  >
                    <Trash2 size={15} />
                  </button>
                  </>)}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {modalForm && (
        <Modal
          title={editando ? 'Editar mesa' : 'Nova mesa'}
          subtitle="O QR Code é gerado automaticamente para cada mesa."
          onClose={() => { if (!salvando) fecharForm() }}
          footer={(
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={fecharForm}
                disabled={salvando}
              >
                Cancelar
              </button>
              <button type="submit" form="form-mesa" className="btn btn-primary" disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar mesa'}
              </button>
            </>
          )}
        >
          <form id="form-mesa" onSubmit={salvar} className="flex flex-col gap-3">
            <Field label="Nome ou número">
              <input
                autoFocus
                value={form.nome}
                onChange={(event) => {
                  setNomeErro('')
                  setForm((prev) => ({ ...prev, nome: event.target.value }))
                }}
                placeholder="Ex.: Mesa 1, Varanda 3"
                maxLength={80}
                required
                aria-invalid={nomeErro ? 'true' : undefined}
                aria-describedby={nomeErro ? 'mesa-nome-erro' : undefined}
                style={nomeErro ? { borderColor: '#dc2626', boxShadow: '0 0 0 2px rgba(220,38,38,.2)' } : undefined}
              />
              {nomeErro && (
                <p id="mesa-nome-erro" className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">{nomeErro}</p>
              )}
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}
              >
                <option value="livre">Livre</option>
                <option value="ocupada">Ocupada</option>
                <option value="reservada">Reservada</option>
              </select>
            </Field>
            <Field label="Observação">
              <textarea
                rows={2}
                value={form.observacao}
                onChange={(event) => setForm((prev) => ({ ...prev, observacao: event.target.value }))}
                placeholder="Ex.: área externa, perto da janela"
                maxLength={200}
              />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={form.ativa}
                onChange={(event) => setForm((prev) => ({ ...prev, ativa: event.target.checked }))}
              />
              Permitir pedidos pelo QR Code
            </label>
          </form>
        </Modal>
      )}

      {contaImprimir && (
        <ImprimirContaModal conta={contaImprimir} onCancelar={() => setContaImprimir(null)} onImprimir={imprimirContaMesa} />
      )}
      {mesaQr && (
        <Modal
          title={`QR da ${mesaQr.nome}`}
          subtitle={mesaQr.ativa ? 'O cliente escaneia e faz o pedido direto na mesa.' : 'QR desativado para novos pedidos.'}
          onClose={() => setMesaQr(null)}
          maxW={460}
          footer={(
            <>
              <button type="button" className="btn btn-ghost" onClick={() => copiarLink(mesaQr)}>
                <Copy size={15} /> Copiar link
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => imprimirMesas([mesaQr], 'uma')}
                disabled={!mesaQr.ativa}
              >
                <Printer size={15} /> Imprimir QR
              </button>
              <a
                className="btn btn-primary"
                href={qrLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} /> Abrir catálogo
              </a>
            </>
          )}
        >
          <div className="flex flex-col items-center gap-4">
            {avisoCatalogo && <div className="w-full">{avisoCatalogo}</div>}
            {mesaQr.ativa ? (
              <div className="rounded-xl bg-white p-4 shadow-sm">
                <QRCode value={qrLink} size={240} />
              </div>
            ) : (
              <div className="flex h-56 w-56 items-center justify-center rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-400 dark:border-slate-600">
                Ative o QR para exibir o código.
              </div>
            )}
            <div className="w-full">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Link público</p>
              <input
                readOnly
                value={qrLink}
                onFocus={(event) => event.target.select()}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              />
            </div>
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Imprima este QR e coloque na mesa. Pedidos feitos por ele chegam em Catálogo & Pedidos com a modalidade Mesa.
            </p>
          </div>
        </Modal>
      )}

      {impressao && createPortal(
        <div id="mesa-print-root" aria-hidden="true">
          <style>{`
            #mesa-print-root { display: none; }
            @media print {
              @page { size: ${impressao.modo === 'uma' ? 'A6 portrait' : 'A4 portrait'}; margin: ${impressao.modo === 'uma' ? '6mm' : '8mm'}; }
              body > *:not(#mesa-print-root) { display: none; }
              #mesa-print-root { display: block; color: #0f172a; background: #fff; font-family: inherit; }
              #mesa-print-root .mp-pagina { display: grid; grid-template-columns: ${impressao.modo === 'uma' ? '1fr' : '1fr 1fr'}; gap: 6mm; page-break-after: always; break-after: page; }
              #mesa-print-root .mp-pagina:last-child { page-break-after: auto; break-after: auto; }
              #mesa-print-root .mp-cartao { border: ${impressao.modo === 'uma' ? '0' : '1px dashed #94a3b8'}; border-radius: 4mm; padding: 5mm; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2.5mm; min-height: ${impressao.modo === 'uma' ? '130mm' : '132mm'}; break-inside: avoid; }
              #mesa-print-root .mp-logo { max-height: 14mm; max-width: 40mm; object-fit: contain; }
              #mesa-print-root .mp-empresa { font-size: 11pt; font-weight: 700; color: #475569; }
              #mesa-print-root .mp-mesa { font-size: 26pt; font-weight: 900; line-height: 1.1; }
              #mesa-print-root .mp-qr { width: 6.5cm; height: 6.5cm; }
              #mesa-print-root .mp-chamada { font-size: 13pt; font-weight: 800; }
              #mesa-print-root .mp-rodape { font-size: 9pt; color: #64748b; }
            }
          `}</style>
          {Array.from({ length: Math.ceil(impressao.mesas.length / (impressao.modo === 'uma' ? 1 : 4)) }, (_, i) => {
            const porPagina = impressao.modo === 'uma' ? 1 : 4
            return (
              <div key={i} className="mp-pagina">
                {impressao.mesas.slice(i * porPagina, (i + 1) * porPagina).map((mesa) => (
                  <div key={mesa.id} className="mp-cartao">
                    {empresa?.logo_url
                      ? <img src={empresa.logo_url} alt="" className="mp-logo" />
                      : <div className="mp-empresa">{empresa?.nome}</div>}
                    {empresa?.logo_url && <div className="mp-empresa">{empresa?.nome}</div>}
                    <div className="mp-mesa">{mesa.nome}</div>
                    <QRCode value={linkDaMesa(empresaId, mesa)} size={256} className="mp-qr" />
                    <div className="mp-chamada">Aponte a câmera e faça seu pedido</div>
                    <div className="mp-rodape">Sem fila, sem espera. Peça direto do celular.</div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>,
        document.body
      )}
    </>
  )
}
