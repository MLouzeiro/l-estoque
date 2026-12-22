export function normalizarTexto(valor = '') {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function codigoDoProduto(produto) {
  return String(
    produto?.codigo_barras ??
      produto?.codigoBarras ??
      produto?.ean ??
      produto?.barras ??
      produto?.codigo ??
      '',
  ).trim()
}

export function filtrarProdutos(produtos = [], busca = '') {
  const termo = normalizarTexto(busca)
  if (!termo) return produtos

  return produtos.filter((produto) => {
    const campos = [
      produto?.nome,
      produto?.codigo,
      codigoDoProduto(produto),
      produto?.categoria,
      produto?.marca,
    ]
    return campos.some((campo) => normalizarTexto(campo).includes(termo))
  })
}

export function encontrarProdutoPorCodigo(produtos = [], codigo = '') {
  const alvo = String(codigo ?? '').trim()
  if (!alvo) return null

  const alvoNormalizado = normalizarTexto(alvo)
  return (
    produtos.find((produto) => {
      const codigoProduto = codigoDoProduto(produto)
      if (!codigoProduto) return false
      return (
        codigoProduto === alvo ||
        normalizarTexto(codigoProduto) === alvoNormalizado
      )
    }) || null
  )
}

export function parseValorMonetario(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0

  const texto = String(valor ?? '').trim().replace(/\s/g, '')
  if (!texto) return 0

  const normalizado = texto.includes(',')
    ? texto.replace(/\./g, '').replace(',', '.')
    : texto
  const numero = Number(normalizado)
  return Number.isFinite(numero) ? numero : 0
}

export function arredondarMoeda(valor) {
  return Math.round((Number(valor) || 0) * 100) / 100
}

export function calcularTotais(carrinho = [], desconto = 0) {
  const subtotal = arredondarMoeda(
    carrinho.reduce(
      (acc, item) => acc + Number(item?.preco || 0) * Number(item?.qtd || 0),
      0,
    ),
  )
  const descontoAplicado = Math.min(
    Math.max(parseValorMonetario(desconto), 0),
    subtotal,
  )

  return {
    subtotal,
    desconto: arredondarMoeda(descontoAplicado),
    total: arredondarMoeda(subtotal - descontoAplicado),
  }
}

export function calcularTroco(total, valorRecebido) {
  return arredondarMoeda(
    Math.max(0, parseValorMonetario(valorRecebido) - Number(total || 0)),
  )
}

export function validarQuantidade(
  produto,
  quantidade,
  jaNoCarrinho = 0,
  controlarEstoque = produto?.cardapio_controlar_estoque !== false,
) {
  const estoque = Number(produto?.estoque || 0)
  const qtd = Math.floor(Number(quantidade))

  if (!Number.isFinite(qtd) || qtd < 1) {
    return { ok: false, mensagem: 'Informe uma quantidade válida.' }
  }
  if (!controlarEstoque) return { ok: true, quantidade: qtd }
  if (estoque <= 0) {
    return { ok: false, mensagem: 'Produto sem estoque.' }
  }
  if (qtd + Number(jaNoCarrinho || 0) > estoque) {
    return {
      ok: false,
      mensagem: `Estoque insuficiente. Disponível: ${estoque} un.`,
    }
  }

  return { ok: true, quantidade: qtd }
}

export function montarItensVenda(carrinho = [], desconto = 0) {
  if (!carrinho.length) return []

  const linhas = carrinho.map((item) => {
    const qtd = Math.max(1, Math.floor(Number(item.qtd || 1)))
    const precoCentavos = Math.round(Number(item.preco || 0) * 100)
    return { item, qtd, precoCentavos, linhaCentavos: precoCentavos * qtd }
  })

  const subtotalCentavos = linhas.reduce((acc, l) => acc + l.linhaCentavos, 0)
  const descontoCentavos = Math.min(
    subtotalCentavos,
    Math.max(0, Math.round(parseValorMonetario(desconto) * 100)),
  )

  let descontoDistribuido = 0
  const descontosPorLinha = linhas.map((linha, index) => {
    if (descontoCentavos <= 0) return 0
    if (index === linhas.length - 1) {
      return descontoCentavos - descontoDistribuido
    }
    const parte = Math.floor(
      (descontoCentavos * linha.linhaCentavos) / subtotalCentavos,
    )
    descontoDistribuido += parte
    return parte
  })

  return linhas.map((linha, index) => {
    const totalLinha = linha.linhaCentavos - descontosPorLinha[index]
    const precoUnitario = totalLinha / 100 / linha.qtd
    const item = {
      produto_id: linha.item.id,
      qtd: linha.qtd,
      preco_unitario: Number(precoUnitario.toFixed(6)),
    }
    if (linha.item.nome) item.nome_produto = linha.item.nome
    if (linha.item.opcoes !== undefined && linha.item.opcoes !== null) {
      item.opcoes = linha.item.opcoes
    }
    if (linha.item.observacoes) item.observacoes = linha.item.observacoes
    return item
  })
}

const STATUS_CANCELADOS = ['cancelada', 'cancelado'];

export function vendaCancelada(venda) {
  return (
    STATUS_CANCELADOS.includes(venda?.status) ||
    venda?.status_operacional === 'cancelado' ||
    venda?.pagamento_status === 'estornado'
  );
}

/** Venda que entra no faturamento: paga e não cancelada. */
export function vendaFaturada(venda) {
  if (!venda || vendaCancelada(venda)) return false;
  if (venda.pagamento_status) return venda.pagamento_status === 'pago';
  return venda.status === 'concluida'; // vendas antigas sem pagamento_status
}

export function somarFaturamento(vendas = []) {
  return arredondarMoeda(vendas.filter(vendaFaturada).reduce((acc, v) => acc + Number(v.total || 0), 0));
}

const ROTULO_OPERACIONAL = {
  em_preparo: 'Em preparo',
  pronto: 'Pronto',
  em_entrega: 'Em entrega',
  entregue: 'Entregue',
};

/** Rótulo e tom (ok | alerta | info | erro) do status de uma venda para listas. */
export function rotuloStatusVenda(venda) {
  if (vendaCancelada(venda)) return { label: 'Cancelada', tom: 'erro' };
  const op = venda?.status_operacional;
  if (vendaFaturada(venda)) {
    return ROTULO_OPERACIONAL[op]
      ? { label: `Paga · ${ROTULO_OPERACIONAL[op]}`, tom: 'ok' }
      : { label: 'Concluída', tom: 'ok' };
  }
  if (op === 'aguardando_confirmacao') return { label: 'Aguardando aceite', tom: 'alerta' };
  if (['mesa', 'comanda'].includes(venda?.modalidade) || venda?.mesa_ref || venda?.comanda_ref) {
    return { label: 'Conta aberta', tom: 'info' };
  }
  return { label: 'Pagamento pendente', tom: 'alerta' };
}

// --- Grade do caixa: categorias, mais vendidos e cartão sem foto ---

export const SEM_CATEGORIA = 'Sem categoria';

/** Categorias presentes nos produtos, em ordem alfabética (sem repetição). */
export function categoriasDosProdutos(produtos = []) {
  const nomes = new Map();
  produtos.forEach((p) => {
    const nome = String(p?.categoria || '').trim();
    if (!nome) return;
    const chave = normalizarTexto(nome);
    if (!nomes.has(chave)) nomes.set(chave, nome);
  });
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Filtra pela categoria escolhida ('' = todas). */
export function filtrarPorCategoria(produtos = [], categoria = '') {
  if (!categoria) return produtos;
  if (categoria === SEM_CATEGORIA) return produtos.filter((p) => !String(p?.categoria || '').trim());
  const alvo = normalizarTexto(categoria);
  return produtos.filter((p) => normalizarTexto(p?.categoria) === alvo);
}

/** Soma a quantidade vendida por produto a partir de vendas com venda_itens (canceladas ficam de fora). */
export function rankingMaisVendidos(vendas = []) {
  const ranking = {};
  vendas.forEach((venda) => {
    if (vendaCancelada(venda)) return;
    (venda?.venda_itens || []).forEach((item) => {
      if (!item?.produto_id) return;
      const qtd = Number(item.qtd ?? item.quantidade ?? 0) || 0;
      ranking[item.produto_id] = (ranking[item.produto_id] || 0) + qtd;
    });
  });
  return ranking;
}

/** Ordena a grade: 'nome' (A–Z) ou 'mais_vendidos' (empate cai no nome). Não altera o array original. */
export function ordenarProdutosPdv(produtos = [], ordem = 'nome', ranking = {}) {
  const porNome = (a, b) => String(a?.nome || '').localeCompare(String(b?.nome || ''), 'pt-BR');
  const lista = [...produtos];
  if (ordem === 'mais_vendidos') {
    return lista.sort((a, b) => (ranking[b?.id] || 0) - (ranking[a?.id] || 0) || porNome(a, b));
  }
  return lista.sort(porNome);
}

/** Até 2 iniciais do nome do produto, para o cartão sem foto. */
export function iniciaisProduto(nome = '') {
  const palavras = String(nome).trim().split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (!palavras.length) return '?';
  const letras = palavras.length === 1 ? palavras[0].slice(0, 2) : palavras[0][0] + palavras[1][0];
  return letras.toUpperCase();
}

const CORES_CATEGORIA = ['emerald', 'sky', 'amber', 'rose', 'violet', 'teal', 'orange', 'indigo'];

/** Cor estável por categoria (mesma categoria = mesma cor). */
export function corCategoria(categoria = '') {
  const texto = normalizarTexto(categoria);
  if (!texto) return 'slate';
  let hash = 0;
  for (const ch of texto) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_CATEGORIA[hash % CORES_CATEGORIA.length];
}

const NOTAS_TROCO = [5, 10, 20, 50, 100, 200]

/**
 * Valores prováveis que o cliente entrega em dinheiro para pagar `total`:
 * o valor exato e os próximos arredondamentos por nota (5, 10, 20, 50, 100, 200).
 * Ex.: 37,50 -> [37.5, 40, 50, 100]. Máximo de `limite` itens, sem repetir.
 */
export function sugestoesRecebido(total, limite = 5) {
  const valor = arredondarMoeda(Number(total || 0))
  if (!(valor > 0)) return []
  const lista = [valor]
  for (const nota of NOTAS_TROCO) {
    const proximo = Math.ceil(valor / nota) * nota
    if (proximo > valor && !lista.includes(proximo)) lista.push(proximo)
  }
  for (const nota of NOTAS_TROCO) {
    if (nota > valor && !lista.includes(nota)) lista.push(nota)
  }
  // totais altos: próximos múltiplos de 50 e 100 (ex.: 199,90 -> 250, 300)
  for (const extra of [Math.ceil(valor / 50) * 50 + 50, Math.ceil(valor / 100) * 100 + 100]) {
    if (!lista.includes(extra)) lista.push(extra)
  }
  return lista.sort((a, b) => a - b).slice(0, limite)
}

/** Quanto falta quando o valor recebido não cobre o total (0 se cobre ou se vazio). */
export function faltaReceber(total, valorRecebido) {
  if (String(valorRecebido ?? '').trim() === '') return 0
  return arredondarMoeda(
    Math.max(0, Number(total || 0) - parseValorMonetario(valorRecebido)),
  )
}
