// Vitrine da página inicial: o que cada sistema faz, com as telas reais (prints com dados fictícios).
// Prints em public/vitrine/ — refazer com: node scripts/landing/capturar-prints-vitrine.mjs public/vitrine
const img = (nome) => `/vitrine/${nome}.png`

export const SISTEMAS_VITRINE = [
  {
    id: 'pizzaria',
    nome: 'Pizzaria',
    plano: 'food',
    chamada: 'Monte a pizza com meio a meio e borda em 3 toques, e despache o delivery sem anotar nada no papel.',
    publico: 'Pizzarias com balcão, mesas e entrega',
    recursos: [
      'Caixa no menu: balcão, para viagem, mesa e delivery, com abertura e fechamento do caixa',
      'Montador de pizza: tamanho, até 4 sabores (cobra pelo mais caro) e borda',
      'Delivery pelo telefone: digite o número e o endereço e o último pedido aparecem',
      'Taxa de entrega e "pagar na entrega" com troco',
      'Tela da cozinha ao vivo, com aviso sonoro de pedido novo',
      'Mesas com QR Code: o cliente pede do celular e a conta fica aberta',
      'Cardápio online com Pix e acompanhamento do pedido pelo cliente',
    ],
    telas: [
      { src: img('pizzaria-caixa'), titulo: 'Frente de caixa', texto: 'Abra o cardápio quando precisar, escolha como o cliente recebe e cobre na mesma tela.' },
      { src: img('pizzaria-montador'), titulo: 'Montador de pizza', texto: 'Tamanho, sabores e borda com o preço calculado na hora.' },
      { src: img('pizzaria-delivery'), titulo: 'Delivery pelo caixa', texto: 'Cliente achado pelo telefone, endereço e taxa de entrega já preenchidos.' },
      { src: img('pizzaria-cozinha'), titulo: 'Cozinha ao vivo', texto: 'Novos, em preparo e prontos — cada pedido com tempo e origem.' },
      { src: img('food-mesas'), titulo: 'Mesas e QR Code', texto: 'Veja quais mesas estão ocupadas, há quanto tempo e com quantos pedidos.' },
      { src: img('food-pedidos'), titulo: 'Painel de pedidos', texto: 'Catálogo online, balcão, mesas e delivery numa tela só.' },
      { src: img('food-pix'), titulo: 'Pix da loja', texto: 'Chave Pix e formas de pagamento aceitas no cardápio online.' },
    ],
  },
  {
    id: 'lanchonete',
    nome: 'Lanchonete e restaurante',
    plano: 'food',
    chamada: 'Caixa rápido com combos, senha de chamada, comanda e mesa — e a cozinha recebe tudo na hora.',
    publico: 'Lanchonetes, hamburguerias, açaí, restaurantes e bares',
    recursos: [
      'Combos e adicionais escolhidos na própria tela do caixa',
      'Balcão com senha de chamada, para viagem, mesa, comanda e delivery',
      '"Pagar na retirada": o pedido vai para a cozinha e cobra depois',
      'Comprovante ou cupom fiscal (NFC-e) ao finalizar',
      'Abertura e fechamento de caixa com sangria e conferência',
      'Painel do dono: vendas do dia, ticket médio e mais vendidos',
    ],
    telas: [
      { src: img('food-caixa'), titulo: 'Frente de caixa', texto: 'Combo com batata, bebida e adicionais sem abrir outra janela.' },
      { src: img('food-cozinha'), titulo: 'Tela da cozinha', texto: 'Pedido entra, vai para preparo e sai como pronto com um toque.' },
      { src: img('food-pedidos'), titulo: 'Pedidos do dia', texto: 'Filtros por status, canal e modalidade; Pix informado pelo cliente aparece em destaque.' },
      { src: img('food-mesas'), titulo: 'Mesas', texto: 'Mapa do salão com mesa livre, ocupada e reservada.' },
      { src: img('food-dashboard'), titulo: 'Como sua loja funciona', texto: 'O passo a passo de cada tipo de pedido, de quem faz o quê.' },
    ],
  },
  {
    id: 'confeitaria',
    nome: 'Confeitaria e encomendas',
    plano: 'food',
    chamada: 'Receba encomendas com data de retirada e sinal de 50% pelo Pix, sem conversa perdida no WhatsApp.',
    publico: 'Confeitarias, docerias, bolos de pote e marmitas',
    recursos: [
      'Cliente escolhe o dia e a hora da retirada ou entrega no cardápio online',
      'Sinal da encomenda (ex.: 50%) pago por Pix e confirmado por você',
      'O sinal já entra no Financeiro e é descontado no restante',
      'A data da retirada aparece na cozinha e no painel de pedidos',
      'Estoque de insumos com validade e lista de compra',
    ],
    telas: [
      { src: img('food-pedidos'), titulo: 'Encomendas com data', texto: 'A encomenda mostra o dia da retirada e o sinal pago.' },
      { src: img('food-cozinha'), titulo: 'Produção', texto: 'Cada encomenda na fila com a data de retirada em destaque.' },
      { src: img('food-pix'), titulo: 'Pix e sinal', texto: 'Defina a chave Pix e o percentual do sinal das encomendas.' },
      { src: img('estoque-inventario'), titulo: 'Insumos', texto: 'Contagem do estoque e diferença em reais antes de ajustar.' },
    ],
  },
  {
    id: 'varejo',
    nome: 'Mercado e loja',
    plano: 'varejo',
    chamada: 'Frente de caixa com leitor de código de barras, troco e Pix, e o estoque baixa sozinho a cada venda.',
    publico: 'Mercadinhos, lojas de roupa, materiais, pet shops e conveniências',
    recursos: [
      'Venda rápida por código de barras, busca ou atalhos de teclado',
      'Troco calculado e notas sugeridas; Pix, débito e crédito',
      'Estoque baixa na venda, com alerta de mínimo e de validade',
      'Abertura e fechamento de caixa com conferência por forma de pagamento',
      'Cupom fiscal NFC-e (com certificado A1)',
      'Relatórios de vendas, produtos parados e mais vendidos',
    ],
    telas: [
      { src: img('varejo-caixa'), titulo: 'Frente de caixa', texto: 'Carrinho, troco e formas de pagamento numa tela só.' },
      { src: img('estoque-produtos'), titulo: 'Produtos e estoque', texto: 'Valor em estoque, itens no mínimo e lotes vencendo.' },
      { src: img('estoque-entrada'), titulo: 'Entrada de mercadoria', texto: 'Fornecedor, custo, lote e validade; pode já lançar a conta a pagar.' },
      { src: img('estoque-relatorios'), titulo: 'Relatórios', texto: 'Vendas e despesas do período, prontos para imprimir.' },
    ],
  },
  {
    id: 'estoque',
    nome: 'Estoque',
    plano: 'estoque',
    chamada: 'Tudo o que entra e sai fica registrado com quem fez e por quê — e o inventário mostra a diferença em reais.',
    publico: 'Quem precisa controlar produtos, insumos ou almoxarifado',
    recursos: [
      'Entrada, saída, perda e ajuste com histórico e responsável',
      'Custo médio, lote e validade de cada entrada',
      'Inventário com leitor de código e diferença em reais',
      'Fornecedores e lista de compra do que está no mínimo',
      'Saída só para quem você autorizar na equipe',
      'Relatórios de movimentação, produtos parados e valor em estoque',
    ],
    telas: [
      { src: img('estoque-produtos'), titulo: 'Visão do estoque', texto: 'Valor em estoque, itens no mínimo, lotes vencendo e parados.' },
      { src: img('estoque-entrada'), titulo: 'Entrada com lote e validade', texto: 'O saldo novo aparece antes de confirmar.' },
      { src: img('estoque-inventario'), titulo: 'Inventário', texto: 'Conte, veja o que falta e o que sobra e aplique o ajuste.' },
    ],
  },
  {
    id: 'financeiro',
    nome: 'Financeiro',
    plano: 'financeiro',
    chamada: 'Contas a pagar e receber, fluxo de caixa e a saúde da empresa explicada em linguagem simples.',
    publico: 'Qualquer empresa que quer saber se está ganhando dinheiro',
    recursos: [
      'Contas a pagar e receber com baixa, parcelas e comprovante',
      'Vendas do caixa e do cardápio entram sozinhas no Financeiro',
      'Conciliação bancária: importe o extrato e confira',
      'Importar débitos do PDF do banco',
      'Saúde financeira: saldo projetado, alertas e diagnóstico',
      'Contratos recorrentes com cobrança e NFS-e',
    ],
    telas: [
      { src: img('financeiro-painel'), titulo: 'Painel do Financeiro', texto: 'Saldo em contas, a receber, a pagar e entradas x saídas dos últimos meses.' },
      { src: img('financeiro-saude'), titulo: 'Saúde financeira', texto: 'Saldo projetado em 30 dias, comprometimento e alertas.' },
      { src: img('servicos-contratos'), titulo: 'Contratos e recebíveis', texto: 'Recebido, pendente e em atraso por cliente.' },
    ],
  },
  {
    id: 'servicos',
    nome: 'Serviços (OS, CRM e contratos)',
    plano: 'completo',
    chamada: 'Da proposta à ordem de serviço assinada no celular do cliente, com cobrança recorrente no fim.',
    publico: 'Assistências técnicas, oficinas, TI, clínicas e prestadores',
    recursos: [
      'Ordens de serviço com status, prioridade e técnico',
      'Assinatura do cliente pelo celular, por link',
      'Funil de vendas (CRM) com valor e chance de fechar',
      'Contratos mensais com parcelas e atraso destacado',
      'Nota fiscal de serviço (NFS-e) a partir do contrato',
    ],
    telas: [
      { src: img('servicos-os'), titulo: 'Ordens de serviço', texto: 'Abertas, em andamento, aguardando assinatura e concluídas.' },
      { src: img('servicos-crm'), titulo: 'Funil de vendas', texto: 'Arraste a oportunidade de etapa; o valor do funil atualiza.' },
      { src: img('servicos-contratos'), titulo: 'Contratos', texto: 'Recebimentos por mês e maiores pendências.' },
    ],
  },
]

export function sistemaVitrine(id) {
  return SISTEMAS_VITRINE.find((s) => s.id === id) || SISTEMAS_VITRINE[0]
}

/** Lê "#sistema-<id>" do endereço (link direto para um sistema). */
export function sistemaDoHash(hash = '') {
  const m = String(hash).match(/^#sistema-([a-z]+)/)
  return m && SISTEMAS_VITRINE.some((s) => s.id === m[1]) ? m[1] : null
}
