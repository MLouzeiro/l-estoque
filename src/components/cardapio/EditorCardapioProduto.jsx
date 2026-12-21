import { Plus, Trash2 } from 'lucide-react'
import { normalizarConfigCardapio } from '../../utils/cardapioConfig'

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

function novoId(prefixo) {
  const aleatorio =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  return `${prefixo}-${aleatorio}`
}

const PRESETS = [
  {
    chave: 'tamanho',
    rotulo: 'Tamanho',
    grupo: {
      nome: 'Tamanho',
      tipo: 'unico',
      min: 1,
      max: 1,
      regra_preco: 'maior',
      opcoes: [
        { nome: 'Pequena', preco: 0 },
        { nome: 'Média', preco: 0 },
        { nome: 'Grande', preco: 0 },
      ],
    },
  },
  {
    chave: 'sabores',
    rotulo: 'Sabores',
    grupo: {
      nome: 'Sabores',
      tipo: 'multiplo',
      min: 1,
      max: 4,
      regra_preco: 'somar',
      opcoes: [
        { nome: 'Sabor 1', preco: 0 },
        { nome: 'Sabor 2', preco: 0 },
      ],
    },
  },
  {
    chave: 'borda',
    rotulo: 'Borda',
    grupo: {
      nome: 'Borda',
      tipo: 'unico',
      min: 0,
      max: 1,
      regra_preco: 'somar',
      opcoes: [
        { nome: 'Sem borda', preco: 0 },
        { nome: 'Catupiry', preco: 0 },
        { nome: 'Cheddar', preco: 0 },
      ],
    },
  },
  {
    chave: 'adicionais',
    rotulo: 'Adicionais',
    grupo: {
      nome: 'Adicionais',
      tipo: 'multiplo',
      min: 0,
      max: 8,
      regra_preco: 'somar',
      opcoes: [
        { nome: 'Bacon', preco: 0 },
        { nome: 'Azeitona', preco: 0 },
        { nome: 'Ovo', preco: 0 },
      ],
    },
  },
]

function montarGrupo(base) {
  return {
    id: novoId('grupo'),
    ativo: true,
    min: 0,
    max: 1,
    tipo: 'unico',
    regra_preco: 'somar',
    ...base,
    opcoes: (base.opcoes || []).map((opcao) => ({
      id: novoId('opcao'),
      ativo: true,
      preco: 0,
      ...opcao,
    })),
  }
}

export default function EditorCardapioProduto({ value, onChange }) {
  const config = normalizarConfigCardapio(value)
  const grupos = config.grupos

  function atualizarGrupos(novosGrupos) {
    onChange({ grupos: novosGrupos })
  }

  function adicionarGrupo(preset) {
    atualizarGrupos([
      ...grupos,
      montarGrupo(
        preset?.grupo || {
          nome: `Grupo ${grupos.length + 1}`,
          tipo: 'unico',
          min: 1,
          max: 1,
          regra_preco: 'somar',
          opcoes: [{ nome: 'Opção 1', preco: 0 }],
        },
      ),
    ])
  }

  function adicionarPizza() {
    const gruposPizza = ['Tamanho', 'Sabores', 'Borda', 'Adicionais']
    const existentes = new Set(grupos.map((grupo) => String(grupo.nome || '').trim().toLowerCase()))
    const novos = PRESETS
      .filter((preset) => gruposPizza.includes(preset.grupo.nome) && !existentes.has(preset.grupo.nome.toLowerCase()))
      .map((preset) => montarGrupo(preset.grupo))
    if (!novos.length) return
    atualizarGrupos([...grupos, ...novos])
  }

  function atualizarGrupo(id, patch) {
    atualizarGrupos(
      grupos.map((grupo) => {
        if (grupo.id !== id) return grupo
        const atualizado = { ...grupo, ...patch }
        if (atualizado.tipo === 'unico') {
          atualizado.max = 1
          atualizado.min = Math.min(1, Math.max(0, Number(atualizado.min) || 0))
        } else {
          atualizado.min = Math.max(0, Math.floor(Number(atualizado.min) || 0))
          atualizado.max = Math.max(1, Math.floor(Number(atualizado.max) || 1))
          if (atualizado.max < atualizado.min) atualizado.max = atualizado.min
        }
        return atualizado
      }),
    )
  }

  function removerGrupo(id) {
    atualizarGrupos(grupos.filter((grupo) => grupo.id !== id))
  }

  function adicionarOpcao(grupoId) {
    atualizarGrupos(
      grupos.map((grupo) =>
        grupo.id === grupoId
          ? {
              ...grupo,
              opcoes: [
                ...grupo.opcoes,
                {
                  id: novoId('opcao'),
                  nome: `Opção ${grupo.opcoes.length + 1}`,
                  preco: 0,
                  ativo: true,
                },
              ],
            }
          : grupo,
      ),
    )
  }

  function atualizarOpcao(grupoId, opcaoId, patch) {
    atualizarGrupos(
      grupos.map((grupo) =>
        grupo.id === grupoId
          ? {
              ...grupo,
              opcoes: grupo.opcoes.map((opcao) =>
                opcao.id === opcaoId ? { ...opcao, ...patch } : opcao,
              ),
            }
          : grupo,
      ),
    )
  }

  function removerOpcao(grupoId, opcaoId) {
    atualizarGrupos(
      grupos.map((grupo) =>
        grupo.id === grupoId
          ? {
              ...grupo,
              opcoes: grupo.opcoes.filter((opcao) => opcao.id !== opcaoId),
            }
          : grupo,
      ),
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={adicionarPizza}
          className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:border-emerald-500 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          + Pizza completa
        </button>
        {PRESETS.map((preset) => (
          <button
            key={preset.chave}
            type="button"
            onClick={() => adicionarGrupo(preset)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition-colors hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            + {preset.rotulo}
          </button>
        ))}
        <button
          type="button"
          onClick={() => adicionarGrupo(null)}
          className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-600 dark:text-slate-400"
        >
          + Grupo personalizado
        </button>
      </div>

      {grupos.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
          Sem opções: o produto continua sendo vendido como item simples, sem etapas de
          personalização.
        </div>
      )}

      {grupos.map((grupo) => (
        <div
          key={grupo.id}
          className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50"
        >
          <div className="grid gap-2 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Nome do grupo
              </label>
              <input
                value={grupo.nome}
                onChange={(evento) =>
                  atualizarGrupo(grupo.id, { nome: evento.target.value })
                }
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Escolha
              </label>
              <select
                value={grupo.tipo}
                onChange={(evento) =>
                  atualizarGrupo(grupo.id, {
                    tipo: evento.target.value,
                    min: evento.target.value === 'unico' ? 1 : 0,
                    max: evento.target.value === 'unico' ? 1 : 4,
                  })
                }
                className={inputCls}
              >
                <option value="unico">Uma opção</option>
                <option value="multiplo">Várias opções</option>
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Preço
              </label>
              <select
                value={grupo.regra_preco}
                onChange={(evento) =>
                  atualizarGrupo(grupo.id, { regra_preco: evento.target.value })
                }
                className={inputCls}
              >
                <option value="somar">Somar adicionais</option>
                <option value="maior">Cobrar o maior valor</option>
              </select>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {grupo.tipo === 'unico' ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={grupo.min >= 1}
                  onChange={(evento) =>
                    atualizarGrupo(grupo.id, {
                      min: evento.target.checked ? 1 : 0,
                      max: 1,
                    })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
                Escolha obrigatória
              </label>
            ) : (
              <>
                <label className="flex items-center gap-1.5">
                  Mínimo
                  <input
                    type="number"
                    min="0"
                    value={grupo.min}
                    onChange={(evento) =>
                      atualizarGrupo(grupo.id, { min: evento.target.value })
                    }
                    className={`${inputCls} !w-16`}
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  Máximo
                  <input
                    type="number"
                    min="1"
                    value={grupo.max}
                    onChange={(evento) =>
                      atualizarGrupo(grupo.id, { max: evento.target.value })
                    }
                    className={`${inputCls} !w-16`}
                  />
                </label>
              </>
            )}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={grupo.ativo}
                onChange={(evento) =>
                  atualizarGrupo(grupo.id, { ativo: evento.target.checked })
                }
                className="h-4 w-4 accent-emerald-600"
              />
              Ativo
            </label>
            <button
              type="button"
              onClick={() => removerGrupo(grupo.id)}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 size={13} /> Remover grupo
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {grupo.opcoes.map((opcao) => (
              <div
                key={opcao.id}
                className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
              >
                <label className="col-span-1 flex justify-center" title="Opção ativa">
                  <input
                    type="checkbox"
                    checked={opcao.ativo}
                    onChange={(evento) =>
                      atualizarOpcao(grupo.id, opcao.id, {
                        ativo: evento.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
                <input
                  value={opcao.nome}
                  onChange={(evento) =>
                    atualizarOpcao(grupo.id, opcao.id, {
                      nome: evento.target.value,
                    })
                  }
                  placeholder="Nome da opção"
                  className={`${inputCls} col-span-6`}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={opcao.preco}
                  onChange={(evento) =>
                    atualizarOpcao(grupo.id, opcao.id, {
                      preco: evento.target.value,
                    })
                  }
                  placeholder="0,00"
                  className={`${inputCls} col-span-4 text-right`}
                />
                <button
                  type="button"
                  onClick={() => removerOpcao(grupo.id, opcao.id)}
                  className="col-span-1 flex justify-center rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
                  aria-label={`Remover ${opcao.nome}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => adicionarOpcao(grupo.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <Plus size={13} /> Adicionar opção
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
