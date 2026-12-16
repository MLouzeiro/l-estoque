const TIPOS_GRUPO = new Set(['unico', 'multiplo'])
const REGRAS_PRECO = new Set(['somar', 'maior'])

function texto(valor) {
  return String(valor ?? '').trim()
}

function numeroMonetario(valor) {
  const numero = Number(valor)
  if (!Number.isFinite(numero) || numero < 0) return 0
  return Math.round(numero * 100) / 100
}

function inteiroNaoNegativo(valor, padrao = 0) {
  if (valor === '' || valor === null || valor === undefined) return padrao
  const numero = Number(valor)
  if (!Number.isFinite(numero)) return padrao
  return Math.max(0, Math.floor(numero))
}

function normalizarOpcao(opcao, indice) {
  return {
    id: texto(opcao?.id) || `opcao-${indice + 1}`,
    nome: texto(opcao?.nome) || `Opção ${indice + 1}`,
    preco: numeroMonetario(opcao?.preco),
    ativo: opcao?.ativo !== false,
  }
}

function normalizarGrupo(grupo, indice) {
  const tipo = TIPOS_GRUPO.has(grupo?.tipo) ? grupo.tipo : 'unico'
  const opcoes = Array.isArray(grupo?.opcoes)
    ? grupo.opcoes.map(normalizarOpcao)
    : []

  const minPadrao = tipo === 'unico' ? 1 : 0
  const maxPadrao = tipo === 'unico' ? 1 : Math.max(1, opcoes.length)
  const min = inteiroNaoNegativo(grupo?.min, minPadrao)
  let max = inteiroNaoNegativo(grupo?.max, maxPadrao)

  if (tipo === 'unico') {
    max = 1
  } else if (max < 1) {
    max = 1
  }
  if (max < min) max = min

  return {
    id: texto(grupo?.id) || `grupo-${indice + 1}`,
    nome: texto(grupo?.nome) || `Grupo ${indice + 1}`,
    tipo,
    min: Math.min(min, max),
    max,
    regra_preco: REGRAS_PRECO.has(grupo?.regra_preco) ? grupo.regra_preco : 'somar',
    ativo: grupo?.ativo !== false,
    opcoes,
  }
}

export function normalizarConfigCardapio(config) {
  let objeto = config
  if (typeof config === 'string') {
    try {
      objeto = JSON.parse(config)
    } catch {
      objeto = null
    }
  }

  const gruposBrutos = Array.isArray(objeto)
    ? objeto
    : Array.isArray(objeto?.grupos)
      ? objeto.grupos
      : []

  return {
    grupos: gruposBrutos.map(normalizarGrupo),
  }
}

export function gruposAtivosCardapio(produto) {
  const config = normalizarConfigCardapio(produto?.cardapio_config)
  return config.grupos
    .filter((grupo) => grupo.ativo)
    .map((grupo) => ({
      ...grupo,
      opcoes: grupo.opcoes.filter((opcao) => opcao.ativo),
    }))
    .filter((grupo) => grupo.opcoes.length > 0)
}

export function produtoTemOpcoes(produto) {
  return gruposAtivosCardapio(produto).length > 0
}

export function produtoControlaEstoque(produto) {
  return produto?.cardapio_controlar_estoque !== false
}

function precoBase(produto) {
  return numeroMonetario(produto?.preco)
}

function normalizarSelecaoPorGrupos(grupos, selecao) {
  const resultado = {}
  for (const grupo of grupos) {
    const bruto = selecao?.[grupo.id]
    const ids = Array.isArray(bruto) ? bruto : bruto ? [bruto] : []
    const validos = []
    for (const id of ids) {
      const opcao = grupo.opcoes.find((item) => item.id === id)
      if (opcao && !validos.includes(opcao.id)) validos.push(opcao.id)
    }
    resultado[grupo.id] = validos
  }
  return resultado
}

export function normalizarSelecao(produto, selecao) {
  return normalizarSelecaoPorGrupos(gruposAtivosCardapio(produto), selecao)
}

export function selecaoInicial(produto) {
  const inicial = {}
  for (const grupo of gruposAtivosCardapio(produto)) {
    inicial[grupo.id] =
      grupo.tipo === 'unico' && grupo.min >= 1 && grupo.opcoes[0]
        ? [grupo.opcoes[0].id]
        : []
  }
  return inicial
}

export function validarSelecao(produto, selecao) {
  const grupos = gruposAtivosCardapio(produto)
  const normalizada = normalizarSelecaoPorGrupos(grupos, selecao)

  for (const grupo of grupos) {
    const quantidade = normalizada[grupo.id].length
    if (quantidade < grupo.min) {
      const mensagem =
        grupo.min === 1
          ? `Escolha uma opção em "${grupo.nome}".`
          : `Escolha pelo menos ${grupo.min} opção(ões) em "${grupo.nome}".`
      return { ok: false, mensagem, grupoId: grupo.id }
    }
    if (quantidade > grupo.max) {
      const mensagem =
        grupo.max === 1
          ? `Escolha apenas uma opção em "${grupo.nome}".`
          : `Escolha no máximo ${grupo.max} opção(ões) em "${grupo.nome}".`
      return { ok: false, mensagem, grupoId: grupo.id }
    }
  }

  return { ok: true }
}

function opcoesSelecionadasDoGrupo(grupo, selecaoGrupo) {
  return grupo.opcoes.filter((opcao) => selecaoGrupo.includes(opcao.id))
}

function adicionalDoGrupo(grupo, opcoesSelecionadas) {
  if (!opcoesSelecionadas.length) return 0
  if (grupo.regra_preco === 'maior') {
    return Math.max(...opcoesSelecionadas.map((opcao) => opcao.preco))
  }
  return opcoesSelecionadas.reduce((total, opcao) => total + opcao.preco, 0)
}

export function calcularPrecoSelecao(produto, selecao) {
  const grupos = gruposAtivosCardapio(produto)
  const normalizada = normalizarSelecaoPorGrupos(grupos, selecao)
  let total = precoBase(produto)

  for (const grupo of grupos) {
    const selecionadas = opcoesSelecionadasDoGrupo(
      grupo,
      normalizada[grupo.id],
    )
    total += adicionalDoGrupo(grupo, selecionadas)
  }

  return Math.round(total * 100) / 100
}

export function precoMinimoProduto(produto) {
  const grupos = gruposAtivosCardapio(produto)
  let total = precoBase(produto)

  for (const grupo of grupos) {
    if (grupo.min <= 0) continue
    const opcoesOrdenadas = [...grupo.opcoes].sort(
      (a, b) => a.preco - b.preco,
    )
    const escolhidas = opcoesOrdenadas.slice(0, grupo.min)
    total += adicionalDoGrupo(grupo, escolhidas)
  }

  return Math.round(total * 100) / 100
}

export function resumirSelecao(produto, selecao) {
  const grupos = gruposAtivosCardapio(produto)
  const normalizada = normalizarSelecaoPorGrupos(grupos, selecao)
  const partes = []

  for (const grupo of grupos) {
    const selecionadas = opcoesSelecionadasDoGrupo(
      grupo,
      normalizada[grupo.id],
    )
    if (!selecionadas.length) continue
    partes.push(
      `${grupo.nome}: ${selecionadas.map((opcao) => opcao.nome).join(', ')}`,
    )
  }

  return partes.join(' · ')
}

export function montarOpcoesSnapshot(produto, selecao) {
  const grupos = gruposAtivosCardapio(produto)
  const normalizada = normalizarSelecaoPorGrupos(grupos, selecao)

  return grupos
    .map((grupo) => {
      const selecionadas = opcoesSelecionadasDoGrupo(
        grupo,
        normalizada[grupo.id],
      )
      if (!selecionadas.length) return null
      return {
        grupo_id: grupo.id,
        grupo: grupo.nome,
        tipo: grupo.tipo,
        regra_preco: grupo.regra_preco,
        adicional: Math.round(adicionalDoGrupo(grupo, selecionadas) * 100) / 100,
        opcoes: selecionadas.map((opcao) => ({
          id: opcao.id,
          nome: opcao.nome,
          preco: opcao.preco,
        })),
      }
    })
    .filter(Boolean)
}

export function resumirOpcoesSalvas(opcoes) {
  if (!opcoes) return ''
  if (typeof opcoes === 'string') return opcoes

  const lista = Array.isArray(opcoes)
    ? opcoes
    : Array.isArray(opcoes?.grupos)
      ? opcoes.grupos
      : []

  return lista
    .map((item) => {
      const nomeGrupo = texto(item?.grupo || item?.grupo_nome)
      const nomesOpcoes = Array.isArray(item?.opcoes)
        ? item.opcoes.map((opcao) => texto(opcao?.nome || opcao)).filter(Boolean)
        : []
      if (nomeGrupo && nomesOpcoes.length) {
        return `${nomeGrupo}: ${nomesOpcoes.join(', ')}`
      }
      return nomesOpcoes.join(', ') || texto(item?.nome)
    })
    .filter(Boolean)
    .join(' · ')
}

export function chaveItemCarrinho(produtoId, selecao = {}, observacao = '') {
  const grupos = Object.keys(selecao || {})
    .sort()
    .map((grupoId) => {
      const bruto = selecao[grupoId]
      const ids = (Array.isArray(bruto) ? bruto : bruto ? [bruto] : [])
        .map(String)
        .sort()
      return ids.length ? `${grupoId}:${ids.join(',')}` : ''
    })
    .filter(Boolean)
  const obs = texto(observacao)

  if (!grupos.length && !obs) return String(produtoId)
  return `${produtoId}|${grupos.join(';')}|${obs.toLowerCase()}`
}
