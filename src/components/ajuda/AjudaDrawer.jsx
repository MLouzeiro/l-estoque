import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, Search, X } from 'lucide-react'
import { GUIAS_AUTOAJUDA, buscarGuias, resolverGuiaDaRota } from '../../data/autoajudaGuias'
import { GuiaAutoajudaView } from './GuiaAutoajudaView'

export default function AjudaDrawer({ open, onClose }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const guiaContextual = useMemo(
    () => resolverGuiaDaRota(location.pathname, location.search),
    [location.pathname, location.search],
  )
  const [guiaId, setGuiaId] = useState(guiaContextual?.id || GUIAS_AUTOAJUDA[0].id)

  useEffect(() => {
    if (open && guiaContextual?.id) {
      setGuiaId(guiaContextual.id)
      setBusca('')
    }
  }, [open, guiaContextual?.id])

  useEffect(() => {
    if (!open) return undefined
    const h = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  if (!open) return null

  const guiasFiltrados = buscarGuias(busca, 'todas')
  const guiaAtivo =
    GUIAS_AUTOAJUDA.find((g) => g.id === guiaId) || guiaContextual || GUIAS_AUTOAJUDA[0]

  function irPara(rota) {
    onClose?.()
    navigate(rota)
  }

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl bg-white dark:bg-slate-950 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <BookOpen size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Autoajuda do Sistema
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Guia rápido da tela atual ou busque qualquer função
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => irPara('/ajuda')}
              className="px-3 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              Central completa
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
              aria-label="Fechar autoajuda"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-white dark:bg-slate-950">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar dúvida ou tela (ex: nota, uber, pix, parcela, estoque)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {guiasFiltrados.map((g) => {
              const ativo = g.id === guiaAtivo.id
              const daTela = g.id === guiaContextual?.id
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGuiaId(g.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                    ativo
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {daTela ? '★ ' : ''}
                  {g.titulo.split(' (')[0]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {guiasFiltrados.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-500">
              Nenhum guia encontrado para "{busca}". Tente outra palavra como "nota", "uber", "pix" ou "estoque".
            </div>
          ) : (
            <GuiaAutoajudaView guia={guiaAtivo} onNavegar={irPara} compacto />
          )}
        </div>
      </aside>
    </div>
  )
}
