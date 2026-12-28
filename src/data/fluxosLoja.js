// Fluxo da loja por tipo de negócio: quem faz o quê e em que tela.
// Usado no cartão "Como funciona sua loja" (Dashboard) e na Apresentação pública.
// Mesmo conteúdo do manual interativo; mantenha os nomes de botões iguais às telas.

export const PAPEIS = Object.freeze({
  Cliente: '#7b4bd6',
  Garçom: '#d97706',
  Caixa: '#11804f',
  Cozinha: '#d7264a',
  Atendimento: '#2563eb',
})

const CONTA_IMPRESSA = ['Caixa', 'PDV → Contas abertas', 'O cliente pediu a conta: ícone da impressora → "Dividir por" N pessoas → Imprimir. A conferência leva todos os itens e o total.']
const FECHAR_CONTA = ['Caixa', 'PDV → Contas abertas → Fechar conta', 'Escolha a forma, digite o recebido e veja o troco. Com "Imprimir comprovante" marcado, sai o comprovante para o cliente.']

export const NEGOCIOS = Object.freeze([
  {
    id: 'pizzaria',
    nome: 'Pizzaria e restaurante',
    sub: 'Salão com mesas, balcão e entrega',
    canais: [
      {
        id: 'qr', nome: 'Mesa com QR', sub: 'O cliente pede pelo celular',
        passos: [
          ['Cliente', 'Celular na mesa', 'Escaneia o QR da mesa, monta a pizza (tamanho, até 4 sabores, borda), informa o nome e envia. A conta da mesa paga no fim.'],
          ['Atendimento', 'Catálogo & Pedidos', 'O painel toca o alerta e mostra a etiqueta roxa com o nome da mesa. Toque em "Aceitar pedido". A mesa vira Ocupada em Mesas & QR.'],
          ['Cozinha', 'Tela da cozinha', '"Aceitar e preparar" e depois "Pronto". Com a impressora ligada, sai o cupom do pedido.'],
          ['Garçom', 'Salão', 'Leva o pedido e toca "Servido" na cozinha. A conta continua aberta.'],
          ['Cliente', 'Página do pedido', 'Quer mais uma rodada? Em "Pedir mais itens", o novo pedido entra na mesma mesa.'],
          CONTA_IMPRESSA,
          [...FECHAR_CONTA.slice(0, 2), `${FECHAR_CONTA[2]} A mesa volta para Livre.`],
        ],
      },
      {
        id: 'garcom', nome: 'Garçom na mesa', sub: 'Mesa ou comanda lançada no PDV',
        passos: [
          ['Garçom', 'PDV → Caixa', 'Em "Como o cliente vai receber", escolha Mesa (ou Comanda e digite o número do cartão). Lance os itens.'],
          ['Cozinha', 'Tela da cozinha', 'O pedido chega com "Mesa 5" ou "Comanda 12". "Aceitar e preparar" e depois "Pronto".'],
          ['Garçom', 'Salão', 'Serve e toca "Servido". Nova rodada: lance de novo na mesma mesa; tudo soma na conta.'],
          CONTA_IMPRESSA,
          FECHAR_CONTA,
        ],
      },
      {
        id: 'balcao', nome: 'Balcão e viagem', sub: 'Cliente pede no caixa',
        passos: [
          ['Caixa', 'PDV → Caixa', 'Escolha Balcão ou Para viagem, lance os itens e informe nome e telefone no bloco Cliente.'],
          ['Caixa', 'PDV → Caixa', 'Cobre na hora com "Enviar para a cozinha e cobrar" ou use "pagar na retirada".'],
          ['Caixa', 'Tela da senha', 'Sai a senha (001, 002…; recomeça todo dia).'],
          ['Cozinha', 'Tela da cozinha', 'O pedido aparece com a senha e o nome. "Aceitar e preparar" e depois "Pronto".'],
          ['Atendimento', 'Balcão', 'Chame pela senha. Se ficou para pagar na retirada: Contas abertas → "Balcão · nome · senha" → Fechar conta.'],
        ],
      },
      {
        id: 'delivery', nome: 'Delivery', sub: 'Pedido pelo catálogo online',
        passos: [
          ['Cliente', 'Link do catálogo', 'Monta o pedido, escolhe entrega, informa o endereço e paga por Pix, dinheiro (com "troco para") ou cartão.'],
          ['Atendimento', 'Catálogo & Pedidos', 'O painel toca o alerta. No Pix, confira no banco e toque em "Confirmar Pix recebido". Aceite o pedido.'],
          ['Cozinha', 'Tela da cozinha', '"Aceitar e preparar", "Pronto" e "Saiu para entrega".'],
          ['Cliente', 'Página do pedido', 'Acompanha cada etapa atualizando sozinha.'],
          ['Atendimento', 'Catálogo & Pedidos', 'Na volta do motoboy, marque Entregue e confirme o pagamento recebido na porta.'],
        ],
      },
    ],
  },
  {
    id: 'lanchonete',
    nome: 'Lanchonete',
    sub: 'Balcão com senha, comanda e entrega',
    canais: [
      {
        id: 'senha', nome: 'Balcão com senha', sub: 'Paga no caixa e espera',
        passos: [
          ['Caixa', 'PDV → Caixa', 'Escolha Balcão (comer aqui) ou Para viagem e lance os lanches. O nome do cliente é opcional.'],
          ['Caixa', 'PDV → Caixa', 'Receba e toque em "Enviar para a cozinha e cobrar". Sai a senha.'],
          ['Cozinha', 'Tela da cozinha', 'O pedido aparece com a senha. "Aceitar e preparar" e depois "Pronto".'],
          ['Atendimento', 'Balcão', 'Chame pela senha e toque em "Entregue".'],
        ],
      },
      {
        id: 'retirada', nome: 'Pagar na retirada', sub: 'Pede agora, paga quando buscar',
        passos: [
          ['Caixa', 'PDV → Caixa', 'Em Balcão ou Para viagem, informe o nome do cliente e toque em "Enviar para a cozinha · pagar na retirada".'],
          ['Cozinha', 'Tela da cozinha', 'O pedido aparece com a senha, o nome e "paga na retirada".'],
          ['Caixa', 'PDV → Contas abertas', 'Quando o cliente buscar: "Balcão · nome · senha" → Fechar conta, com troco.'],
        ],
      },
      {
        id: 'comanda', nome: 'Comanda', sub: 'Consome e paga no fim',
        passos: [
          ['Atendimento', 'PDV → Caixa', 'Escolha Comanda, digite o número do cartão do cliente e lance os itens. Repita a cada pedido.'],
          ['Cozinha', 'Tela da cozinha', 'Cada lançamento chega com "Comanda 12". Prepare e toque em "Servido".'],
          CONTA_IMPRESSA,
          FECHAR_CONTA,
        ],
      },
      {
        id: 'delivery', nome: 'Delivery', sub: 'Pedido pelo catálogo online',
        passos: [
          ['Cliente', 'Link do catálogo', 'Escolhe os lanches, informa o endereço e a forma de pagamento.'],
          ['Atendimento', 'Catálogo & Pedidos', 'Confirme o Pix depois de ver no banco e aceite o pedido.'],
          ['Cozinha', 'Tela da cozinha', '"Aceitar e preparar", "Pronto" e "Saiu para entrega".'],
          ['Atendimento', 'Catálogo & Pedidos', 'Marque Entregue e confirme o pagamento recebido na porta.'],
        ],
      },
    ],
  },
  {
    id: 'confeitaria',
    nome: 'Confeitaria',
    sub: 'Vitrine, encomendas e catálogo',
    canais: [
      {
        id: 'vitrine', nome: 'Pote pronto na vitrine', sub: 'Vende até acabar',
        passos: [
          ['Caixa', 'Produtos', 'De manhã, lance a produção do dia no estoque de cada sabor (um produto por sabor, estoque ligado).'],
          ['Caixa', 'PDV → Caixa', 'Venda direta: toque nos potes, escolha a forma e veja o troco. Finalize.'],
          ['Caixa', 'Sino de notificações', 'Sabor abaixo do estoque mínimo aparece destacado: hora de produzir mais.'],
        ],
      },
      {
        id: 'encomenda', nome: 'Encomenda pelo catálogo', sub: 'Com data de retirada e sinal',
        passos: [
          ['Cliente', 'Link do catálogo', 'Monta o bolo (tamanho, massa, recheio), escolhe o dia e a hora da retirada e paga o sinal pelo Pix.'],
          ['Atendimento', 'Catálogo & Pedidos', 'O pedido mostra "Retirada: dia e hora" e "Sinal aguardando". Confira no banco e toque em "Confirmar sinal".'],
          ['Atendimento', 'Catálogo & Pedidos', 'Aceite o pedido: entra só o restante. A data pode ser alterada pela equipe.'],
          ['Cozinha', 'Tela da cozinha', 'No dia, prepare e toque em "Pronto".'],
          ['Caixa', 'Catálogo & Pedidos', 'Na retirada, receba o restante e marque Entregue.'],
        ],
      },
      {
        id: 'balcao', nome: 'Encomenda no balcão', sub: 'Cliente paga quando buscar',
        passos: [
          ['Caixa', 'PDV → Caixa', 'Escolha Para viagem, lance o pedido, informe nome, telefone e observação (ex.: retirar às 17h).'],
          ['Caixa', 'PDV → Caixa', 'Toque em "Enviar para a cozinha · pagar na retirada".'],
          ['Caixa', 'PDV → Contas abertas', 'Quando o cliente buscar: "Para viagem · nome · senha" → Fechar conta.'],
        ],
      },
    ],
  },
])

export const CHAVE_NEGOCIO = 'lsys_fluxo_negocio'

export function obterNegocio(id) {
  return NEGOCIOS.find((n) => n.id === id) || NEGOCIOS[0]
}

export function obterCanal(negocio, canalId) {
  const canais = negocio?.canais || []
  return canais.find((c) => c.id === canalId) || canais[0] || null
}

/** Próximo passo dentro dos limites (delta 0 = recomeçar). */
export function moverPasso(atual, delta, total) {
  if (!total) return 0
  if (delta === 0) return 0
  return Math.max(0, Math.min(total - 1, (Number(atual) || 0) + delta))
}
