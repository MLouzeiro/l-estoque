import { useEffect, useState } from 'react'
import { Package, X } from 'lucide-react'
import {
  calcularPrecoSelecao,
  chaveItemCarrinho,
  gruposAtivosCardapio,
  montarOpcoesSnapshot,
  normalizarSelecao,
  resumirSelecao,
  selecaoInicial,
  validarSelecao,
} from '../../utils/cardapioConfig'

const fmtBRL = (valor) =>
  Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function textoPrecoOpcao(produto, grupo, opcao) {
  if (!opcao.preco) return 'Incluído'
  const base = Number(produto?.preco || 0)
  if (grupo.regra_preco === 'maior' && base === 0) return fmtBRL(opcao.preco)
  return `+ ${fmtBRL(opcao.preco)}`
}

function rotuloGrupo(grupo) {
  if (grupo.tipo === 'unico') {
    return grupo.min >= 1 ? 'Obrigatório · escolha 1' : 'Opcional · escolha 1'
  }
  const faixa =
    grupo.min > 0
      ? `${grupo.min} a ${grupo.max} opções`
      : `até ${grupo.max} opções`
  return `${grupo.min > 0 ? 'Obrigatório' : 'Opcional'} · ${faixa}`
}

export default function ModalOpcoesProduto({
  produto,
  onClose,
  onConfirm,
  confirmLabel = 'Adicionar ao carrinho',
}) {
  const grupos = gruposAtivosCardapio(produto)
  const [selecao, setSelecao] = useState(() => selecaoInicial(produto))
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onClose])

  const selecionadosDoGrupo = (grupo) => selecao[grupo.id] || []

  function alternarOpcao(grupo, opcao) {
    setErro('')
    setSelecao((atual) => {
      const selecionados = atual[grupo.id] || []
      if (grupo.tipo === 'unico') {
        if (selecionados.includes(opcao.id) && grupo.min === 0) {
          return { ...atual, [grupo.id]: [] }
        }
        return { ...atual, [grupo.id]: [opcao.id] }
      }
      if (selecionados.includes(opcao.id)) {
        return {
          ...atual,
          [grupo.id]: selecionados.filter((id) => id !== opcao.id),
        }
      }
      if (selecionados.length >= grupo.max) {
        setErro(`Escolha no máximo ${grupo.max} opção(ões) em "${grupo.nome}".`)
        return atual
      }
      return { ...atual, [grupo.id]: [...selecionados, opcao.id] }
    })
  }

  function confirmar() {
    const validacao = validarSelecao(produto, selecao)
    if (!validacao.ok) {
      setErro(validacao.mensagem)
      return
    }
    const selecaoNormalizada = normalizarSelecao(produto, selecao)
    const preco = calcularPrecoSelecao(produto, selecao)
    const payload = {
      produto,
      selecao: selecaoNormalizada,
      preco,
      opcoes: montarOpcoesSnapshot(produto, selecao),
      resumo: resumirSelecao(produto, selecao),
      observacao: observacao.trim(),
      chave: chaveItemCarrinho(produto.id, selecaoNormalizada, observacao),
    }
    onConfirm(payload)
  }

  const precoAtual = calcularPrecoSelecao(produto, selecao)
  const imagem = produto?.imagemurl || produto?.img_url

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onClose?.()
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
              {imagem ? (
                <img src={imagem} alt={produto?.nome} className="h-full w-full object-cover" />
              ) : (
                <Package size={22} className="text-slate-400" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-black text-slate-900 dark:text-white">
                {produto?.nome}
              </h3>
              {produto?.descricao && (
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {produto.descricao}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {grupos.map((grupo) => {
            const selecionados = selecionadosDoGrupo(grupo)
            const limiteAtingido =
              grupo.tipo === 'multiplo' && selecionados.length >= grupo.max
            return (
              <section key={grupo.id}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                  <div>
                    <h4 className="text-sm font-black text-slate-800 dark:text-slate-100">
                      {grupo.nome}
                    </h4>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      {rotuloGrupo(grupo)}
                      {grupo.regra_preco === 'maior'
                        ? ' · cobra o maior valor'
                        : ' · soma os adicionais'}
                    </p>
                  </div>
                </div>
                <div className="grid gap-2">
                  {grupo.opcoes.map((opcao) => {
                    const marcado = selecionados.includes(opcao.id)
                    const bloqueado =
                      !marcado && grupo.tipo === 'multiplo' && limiteAtingido
                    return (
                      <button
                        key={opcao.id}
                        type="button"
                        onClick={() => alternarOpcao(grupo, opcao)}
                        disabled={bloqueado}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                          marcado
                            ? 'border-emerald-500 bg-emerald-50 text-slate-900 dark:bg-emerald-950/40 dark:text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600'
                        } ${bloqueado ? 'cursor-not-allowed opacity-45' : ''}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                              grupo.tipo === 'unico' ? 'rounded-full' : 'rounded'
                            } ${
                              marcado
                                ? 'border-emerald-500 bg-emerald-500'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {marcado && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                          </span>
                          <span className="font-semibold">{opcao.nome}</span>
                        </span>
                        <span className="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {textoPrecoOpcao(produto, grupo, opcao)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}

          <section>
            <label className="mb-1.5 block text-sm font-black text-slate-800 dark:text-slate-100">
              Observação do item
            </label>
            <textarea
              value={observacao}
              onChange={(evento) => setObservacao(evento.target.value)}
              rows={2}
              maxLength={180}
              placeholder="Ex.: sem cebola, bem passado, embalagem separada"
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </section>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-700 dark:bg-slate-900">
          {erro && (
            <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300">
              {erro}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Preço do item
              </p>
              <p className="text-xl font-black text-slate-900 dark:text-white">
                {fmtBRL(precoAtual)}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmar}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-black text-white shadow-sm transition-colors hover:bg-emerald-500"
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
