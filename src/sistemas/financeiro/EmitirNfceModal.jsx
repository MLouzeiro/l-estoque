import { useState } from 'react'
import { emitirNfce } from './nfceService'
import { imprimirDanfeNfce } from './nfceDanfe'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/**
 * Pergunta o CPF (opcional), emite a NFC-e e imprime o cupom.
 * props: { venda: { ids: [], total, titulo }, ambiente, onFechar, onEmitida }
 */
export default function EmitirNfceModal({ venda, ambiente, onFechar, onEmitida }) {
  const [cpf, setCpf] = useState('')
  const [estado, setEstado] = useState({ fase: 'pergunta' })

  if (!venda?.ids?.length) return null

  async function emitir() {
    setEstado({ fase: 'enviando' })
    try {
      const r = await emitirNfce({ vendaIds: venda.ids, cpf })
      if (r.status === 'autorizada') {
        setEstado({ fase: 'ok', r })
        onEmitida?.(r)
        imprimirDanfeNfce(r.xml).catch(() => {})
      } else {
        setEstado({ fase: 'erro', mensagem: r.erro || r.motivo || 'A Sefaz recusou a NFC-e.' })
      }
    } catch (erro) {
      setEstado({ fase: 'erro', mensagem: erro.message })
    }
  }

  const enviando = estado.fase === 'enviando'

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label="Emitir NFC-e" id="nfce-emitir-modal">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">Cupom fiscal</p>
            <h2 className="text-lg font-black">Emitir NFC-e</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{venda.titulo || 'Venda'} · {fmt(venda.total)}</p>
          </div>
          {ambiente !== 'producao' && (
            <span className="rounded bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">TESTE</span>
          )}
        </div>

        {estado.fase === 'ok' ? (
          <div className="mt-4 space-y-2 text-sm">
            <p className="font-bold text-emerald-700 dark:text-emerald-300">NFC-e nº {estado.r.numero} autorizada.</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Protocolo {estado.r.protocolo}. O cupom foi enviado para a impressora.</p>
            <div className="flex gap-2 pt-2">
              <button className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-600" onClick={() => imprimirDanfeNfce(estado.r.xml).catch(() => {})}>Imprimir de novo</button>
              <button className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white" onClick={onFechar}>Concluir</button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="font-bold">CPF ou CNPJ na nota (opcional)</span>
              <input
                id="nfce-cpf"
                inputMode="numeric"
                autoFocus
                value={cpf}
                onChange={(e) => setCpf(e.target.value.replace(/[^\d./-]/g, '').slice(0, 18))}
                onKeyDown={(e) => { if (e.key === 'Enter' && !enviando) emitir() }}
                placeholder="Deixe vazio se o cliente não quiser"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            {estado.fase === 'erro' && (
              <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700 dark:bg-red-900/30 dark:text-red-200" role="alert">{estado.mensagem}</p>
            )}
            <div className="flex gap-2">
              <button className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold dark:border-slate-600" onClick={onFechar} disabled={enviando}>Agora não</button>
              <button className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-60" onClick={emitir} disabled={enviando}>
                {enviando ? 'Enviando à Sefaz…' : estado.fase === 'erro' ? 'Tentar de novo' : 'Emitir e imprimir'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
