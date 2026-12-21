import { useCallback, useEffect, useMemo, useState } from 'react'
import QRCode from 'react-qr-code'
import {
  Copy,
  ExternalLink,
  Loader,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import {
  atualizarMesa,
  criarMesa,
  listarMesas,
  MESA_STATUS_LABEL,
  montarLinkMesa,
  regenerarTokenMesa,
  removerMesa,
} from '../../services/mesaService'
import { Badge, Card, Field, Modal, PageHead, toast } from '../../components/v2/ui'

const FORM_VAZIO = { nome: '', status: 'livre', ativa: true, observacao: '' }

const STATUS_BADGE = {
  livre: 'green',
  ocupada: 'amber',
  reservada: 'blue',
}

function linkDaMesa(empresaId, mesa) {
  if (!empresaId || !mesa?.token) return ''
  return montarLinkMesa(window.location.origin, empresaId, mesa.token)
}

export default function MesasV2() {
  const { empresa } = useAuth()
  const [mesas, setMesas] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [modalForm, setModalForm] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [mesaQr, setMesaQr] = useState(null)
  const [acaoId, setAcaoId] = useState(null)

  const empresaId = empresa?.id

  const carregar = useCallback(async () => {
    if (!empresaId) return
    try {
      setLoading(true)
      const dados = await listarMesas(empresaId)
      setMesas(dados)
    } catch (error) {
      console.error('Erro ao carregar mesas:', error)
      toast(error?.message || 'Não foi possível carregar as mesas.')
    } finally {
      setLoading(false)
    }
  }, [empresaId])

  useEffect(() => {
    carregar()
  }, [carregar])

  const mesasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return mesas
    return mesas.filter((mesa) =>
      [mesa.nome, MESA_STATUS_LABEL[mesa.status], mesa.observacao]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termo))
    )
  }, [mesas, busca])

  const resumo = useMemo(() => ({
    total: mesas.length,
    livres: mesas.filter((m) => m.ativa && m.status === 'livre').length,
    ocupadas: mesas.filter((m) => m.ativa && m.status === 'ocupada').length,
    inativas: mesas.filter((m) => !m.ativa).length,
  }), [mesas])

  function abrirNova() {
    setEditando(null)
    setForm(FORM_VAZIO)
    setModalForm(true)
  }

  function abrirEdicao(mesa) {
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
      setModalForm(false)
      setEditando(null)
      setForm(FORM_VAZIO)
    } catch (error) {
      console.error('Erro ao salvar mesa:', error)
      toast(error?.message || 'Não foi possível salvar a mesa.')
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
      console.error('Erro ao alterar mesa:', error)
      toast(error?.message || 'Não foi possível alterar a mesa.')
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
      console.error('Erro ao regenerar QR:', error)
      toast(error?.message || 'Não foi possível regenerar o QR.')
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
      console.error('Erro ao excluir mesa:', error)
      toast(error?.message || 'Não foi possível excluir a mesa.')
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

  return (
    <>
      <PageHead
        title="Mesas & QR Code"
        sub="Crie mesas, imprima o QR de cada uma e receba pedidos pelo catálogo online."
        actions={(
          <button type="button" className="btn btn-primary" onClick={abrirNova}>
            <Plus size={16} /> Nova mesa
          </button>
        )}
      />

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

      <Card className="p-4 mb-4">
        <div className="relative max-w-md">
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
            {mesas.length === 0 ? 'Nenhuma mesa cadastrada' : 'Nenhuma mesa encontrada'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {mesas.length === 0
              ? 'Cadastre a primeira mesa para gerar o QR Code e receber pedidos direto do catálogo.'
              : 'Tente outro termo de busca.'}
          </p>
          {mesas.length === 0 && (
            <button type="button" className="btn btn-primary mx-auto mt-4" onClick={abrirNova}>
              <Plus size={16} /> Nova mesa
            </button>
          )}
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {mesasFiltradas.map((mesa) => {
            const ocupada = acaoId === mesa.id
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

                <p className="truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  {`?mesa=${mesa.token}`}
                </p>

                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setMesaQr(mesa)}
                    disabled={ocupada}
                  >
                    <QrCode size={15} /> Ver QR
                  </button>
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
          onClose={() => { if (!salvando) { setModalForm(false); setEditando(null) } }}
          footer={(
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { setModalForm(false); setEditando(null) }}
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
                onChange={(event) => setForm((prev) => ({ ...prev, nome: event.target.value }))}
                placeholder="Ex.: Mesa 1, Varanda 3"
                maxLength={80}
                required
              />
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
    </>
  )
}
