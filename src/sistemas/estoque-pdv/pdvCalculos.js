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
