import { useState } from 'react'
import { ExternalLink, ZoomIn, X, HelpCircle, CheckCircle2 } from 'lucide-react'

export function PrintLightbox({ print, onClose }) {
  if (!print) return null
  return (
    <div
      className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl max-w-5xl w-full overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div>
            <p className="text-sm font-bold text-white">{print.titulo}</p>
            {print.legenda && <p className="text-xs text-slate-400">{print.legenda}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Fechar imagem"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-3 bg-slate-950 flex items-center justify-center max-h-[82vh] overflow-auto">
          <img
            src={print.src}
            alt={print.titulo}
            className="max-w-full max-h-[76vh] rounded-lg border border-slate-800 object-contain"
          />
        </div>
      </div>
    </div>
  )
}

export function GuiaAutoajudaView({ guia, onNavegar, compacto = false }) {
  const [zoom, setZoom] = useState(null)

  if (!guia) return null

  return (
    <div className="space-y-5 text-slate-800 dark:text-slate-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className={`${compacto ? 'text-lg' : 'text-xl'} font-extrabold text-slate-900 dark:text-white`}>
            {guia.titulo}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{guia.subtitulo}</p>
        </div>
        {onNavegar && guia.rota && (
          <button
            type="button"
            onClick={() => onNavegar(guia.rota)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shrink-0"
          >
            Ir para esta tela <ExternalLink size={13} />
          </button>
        )}
      </div>

      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3.5">
        {guia.resumo}
      </p>

      {guia.prints?.length > 0 && (
        <div className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Prints da tela (clique para ampliar)
          </p>
          <div className={`grid gap-3 ${!compacto && guia.prints.length > 1 ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
            {guia.prints.map((p, idx) => (
              <div
                key={idx}
                className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950/90"
              >
                <button
                  type="button"
                  onClick={() => setZoom(p)}
                  className="relative w-full block text-left focus:outline-none"
                >
                  <img
                    src={p.src}
                    alt={p.titulo}
                    loading="lazy"
                    className="w-full h-auto max-h-64 object-cover object-top transition-transform duration-200 group-hover:scale-[1.01]"
                  />
                  <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 text-white text-[11px] font-semibold">
                    <ZoomIn size={12} /> Ampliar
                  </span>
                </button>
                <div className="px-3 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{p.titulo}</p>
                  {p.legenda && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{p.legenda}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {guia.passos?.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Passo a passo na prática
          </p>
          <div className="space-y-2">
            {guia.passos.map((passo, i) => (
              <div
                key={i}
                className="flex gap-3 items-start rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {passo.titulo}
                    <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {passo.detalhe}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {guia.duvidas?.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Dúvidas frequentes
          </p>
          <div className="space-y-2">
            {guia.duvidas.map((d, i) => (
              <div
                key={i}
                className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/20 p-3"
              >
                <p className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <HelpCircle size={13} className="shrink-0" /> {d.pergunta}
                </p>
                <p className="text-xs text-amber-900/85 dark:text-amber-200/80 mt-1 leading-relaxed">
                  {d.resposta}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <PrintLightbox print={zoom} onClose={() => setZoom(null)} />
    </div>
  )
}
