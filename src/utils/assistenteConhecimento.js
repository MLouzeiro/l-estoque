import { GUIAS_AUTOAJUDA } from '../data/autoajudaGuias.js'

const PALAVRAS_VAZIAS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na',
  'nos', 'nas', 'por', 'para', 'pra', 'com', 'sem', 'que', 'qual', 'quais', 'como',
  'onde', 'quando', 'quem', 'porque', 'porquê', 'me', 'te', 'se', 'eu', 'voce', 'você',
  'ele', 'ela', 'nos', 'voces', 'vocês', 'e', 'ou', 'mas', 'se', 'ja', 'já', 'ainda',
  'muito', 'mais', 'menos', 'fazer', 'faz', 'faco', 'faço', 'funciona', 'funcionam',
  'sistema', 'aqui', 'ali', 'isso', 'isto', 'aquilo', 'tem', 'tenho', 'ter', 'ser',
  'sou', 'esta', 'está', 'estao', 'estão', 'foi', 'era', 'quero', 'queria', 'preciso',
  'consigo', 'posso', 'pode', 'poderia', 'ajuda', 'ajudar', 'explica', 'explicar',
  'mostra', 'mostrar', 'ensina', 'ensinar', 'duvida', 'dúvida', 'passo', 'passos',
])

const SINONIMOS = {
  nf: 'nfse',
  nota: 'nfse',
  notas: 'nfse',
  fiscal: 'nfse',
  fiscais: 'nfse',
  emitir: 'emitir',
  emissao: 'emitir',
  emissão: 'emitir',
  vendas: 'pdv',
  venda: 'pdv',
  caixa: 'pdv',
  balcao: 'pdv',
  balcão: 'pdv',
  mercadoria: 'estoque',
  mercadorias: 'estoque',
  produto: 'estoque',
  produtos: 'estoque',
  estoque: 'estoque',
  parcela: 'contrato',
  parcelas: 'contrato',
  contrato: 'contrato',
  contratos: 'contrato',
  pix: 'contrato',
  boleto: 'contrato',
  cliente: 'crm',
  clientes: 'crm',
  oportunidade: 'crm',
  oportunidades: 'crm',
  tarefa: 'crm',
  tarefas: 'crm',
  os: 'ordens',
  ordem: 'ordens',
  ordens: 'ordens',
  servico: 'ordens',
  serviço: 'ordens',
  uber: 'uber',
  ir: 'ir',
  imposto: 'ir',
  'imposto de renda': 'ir',
  mei: 'ir',
  plano: 'assinatura',
  planos: 'assinatura',
  assinatura: 'assinatura',
  modulo: 'assinatura',
  módulo: 'assinatura',
  módulos: 'assinatura',
  modulos: 'assinatura',
  empresa: 'empresa',
  cnpj: 'empresa',
  dados: 'empresa',
  usuario: 'equipe',
  usuário: 'equipe',
  usuarios: 'equipe',
  usuários: 'equipe',
  permissao: 'equipe',
  permissão: 'equipe',
  permissoes: 'equipe',
  permissões: 'equipe',
  funcionario: 'equipe',
  funcionário: 'equipe',
  relatorio: 'relatorios',
  relatório: 'relatorios',
  relatorios: 'relatorios',
  relatórios: 'relatorios',
  pedido: 'pedidos',
  pedidos: 'pedidos',
  catalogo: 'pedidos',
  catálogo: 'pedidos',
  cardapio: 'cardapio',
  cardápio: 'cardapio',
  pizzaria: 'cardapio',
  pizza: 'cardapio',
  tamanho: 'cardapio',
  tamanhos: 'cardapio',
  sabor: 'cardapio',
  sabores: 'cardapio',
  borda: 'cardapio',
  bordas: 'cardapio',
  adicional: 'cardapio',
  adicionais: 'cardapio',
  opcao: 'cardapio',
  opção: 'cardapio',
  opcoes: 'cardapio',
  opções: 'cardapio',
  saude: 'saude',
  saúde: 'saude',
  financeiro: 'financeiro',
  despesa: 'financeiro',
  despesas: 'financeiro',
  receita: 'financeiro',
  receitas: 'financeiro',
  fluxo: 'financeiro',
  dashboard: 'dashboard',
  painel: 'dashboard',
  inicio: 'dashboard',
  início: 'dashboard',
  gratis: 'gratuito',
  grátis: 'gratuito',
  gratuita: 'gratuito',
  gratuito: 'gratuito',
  graca: 'gratuito',
  graça: 'gratuito',
  emissor: 'emissor',
  nacional: 'emissor',
  autonoma: 'autonomo',
  autônoma: 'autonomo',
  fisica: 'pessoa',
  física: 'pessoa',
}

const GUIA_INDICE = GUIAS_AUTOAJUDA.map((guia) => ({
  guia,
  titulo: normalizarTexto(guia.titulo),
  subtitulo: normalizarTexto(guia.subtitulo || ''),
  resumo: normalizarTexto(guia.resumo || ''),
  palavras: (guia.palavrasChave || []).map(normalizarTexto),
  passos: (guia.passos || []).map((passo) => ({
    passo,
    texto: normalizarTexto(`${passo.titulo} ${passo.detalhe}`),
  })),
  duvidas: (guia.duvidas || []).map((duvida) => ({
    duvida,
    texto: normalizarTexto(`${duvida.pergunta} ${duvida.resposta}`),
  })),
}))

export const SUGESTOES_ASSISTENTE = [
  'Como emitir NFS-e de um contrato?',
  'Como registrar o pagamento de uma parcela?',
  'Como vender no PDV?',
  'Como voltar ao menu depois do PDV?',
  'Como cadastrar um produto no estoque?',
  'Como montar um cardápio de pizzaria?',
  'Onde lanço despesas no financeiro?',
  'Como funciona o Uber e o IR?',
  'Como criar uma ordem de serviço?',
  'Como editar os dados da empresa?',
  'Como funcionam os planos e módulos?',
]

export function normalizarTexto(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/nfs\s*-?\s*e\b/g, 'nfse')
}

function extrairTermos(texto = '') {
  return normalizarTexto(texto)
    .split(/[^a-z0-9]+/)
    .filter((termo) => termo.length > 1 && !PALAVRAS_VAZIAS.has(termo))
    .map((termo) => SINONIMOS[termo] || termo)
}

function pontuarGuia(item, consulta, termos) {
  let pontos = 0
  if (consulta.length > 2 && item.titulo.includes(consulta)) pontos += 20
  if (consulta.length > 4 && item.resumo.includes(consulta)) pontos += 6
  for (const termo of termos) {
    if (item.titulo.includes(termo)) pontos += 8
    if (item.palavras.some((palavra) => palavra.includes(termo))) pontos += 7
    if (item.subtitulo.includes(termo)) pontos += 3
    if (item.resumo.includes(termo)) pontos += 2
    if (item.passos.some((p) => p.texto.includes(termo))) pontos += 2
    if (item.duvidas.some((d) => d.texto.includes(termo))) pontos += 1.5
  }
  return pontos
}

function melhorTrecho(itens, termos) {
  let melhor = null
  let melhorPontos = 0
  for (const item of itens) {
    let pontos = 0
    for (const termo of termos) if (item.texto.includes(termo)) pontos += 1
    if (pontos > melhorPontos) {
      melhor = item
      melhorPontos = pontos
    }
  }
  return melhorPontos > 0 ? melhor : null
}

function mensagemSemResultado() {
  return {
    encontrado: false,
    guia: null,
    resposta:
      'Ainda não encontrei essa resposta. Tente palavras como "nota", "contrato", "parcela", "pix", "estoque", "uber", "ordem de serviço", "plano" ou abra a Central de Autoajuda.',
  }
}

export function responderPergunta(pergunta = '') {
  const consulta = normalizarTexto(pergunta).trim()
  const termos = extrairTermos(pergunta)
  if (!consulta && termos.length === 0) return mensagemSemResultado()

  const ranking = GUIA_INDICE
    .map((item) => ({ item, pontos: pontuarGuia(item, consulta, termos) }))
    .sort((a, b) => b.pontos - a.pontos)

  const primeiro = ranking[0]
  if (!primeiro || primeiro.pontos < 4) return mensagemSemResultado()

  const { guia, passos, duvidas } = primeiro.item
  const passo = melhorTrecho(passos, termos)
  const duvida = melhorTrecho(duvidas, termos)

  let resposta
  if (duvida) {
    resposta = `${duvida.duvida.pergunta} ${duvida.duvida.resposta}`
  } else if (passo) {
    resposta = `Em ${guia.titulo}: ${passo.passo.titulo}. ${passo.passo.detalhe}`
  } else {
    resposta = `A tela ${guia.titulo} serve para: ${guia.resumo}`
  }

  return {
    encontrado: true,
    guia,
    passo: passo?.passo || null,
    duvida: duvida?.duvida || null,
    resposta,
    pontos: primeiro.pontos,
  }
}
