// Gerado por scripts/ajuda/gerar-manual.mjs. Não edite.
window.MANUAL = {
 "doc": {
  "nome": "Manual e POPs do L-Sistema",
  "versao": "3.0",
  "data": "30/12/2026",
  "base": "52862e9",
  "migration": "047",
  "elaborado": "Claude Code",
  "aprovado": "Pendente"
 },
 "regras": [
  [
   "Muda o fluxo, a tela ou quem executa",
   "Sobe o primeiro número: 1.0 → 2.0",
   "Treinar de novo quem usa"
  ],
  [
   "Muda só o texto, o print ou um exemplo",
   "Sobe o segundo número: 1.0 → 1.1",
   "Avisar a equipe"
  ],
  [
   "O sistema muda uma tela",
   "A atualização do manual e do POP entra na mesma entrega",
   "Conferir antes do merge"
  ]
 ],
 "revisoes": [
  {
   "versao": "3.0",
   "data": "30/12/2026",
   "autor": "Claude Code",
   "itens": [
    "Caixa como tela própria, sem depender do módulo PDV.",
    "Mesas na frente de caixa, com comanda, conta e cupom fiscal.",
    "Nova tela \"Mesa no caixa\" e POPs do caixa revisados."
   ],
   "aprovado": "Pendente"
  },
  {
   "versao": "2.0",
   "data": "30/12/2026",
   "autor": "Claude Code",
   "itens": [
    "Equipe: acesso por função e por tela (POP 16).",
    "Caixa direto no menu Atendimento.",
    "PDV escondido para empresa que não contratou.",
    "Abrir o caixa pelo menu (POP 01).",
    "Prints refeitos com o menu novo."
   ],
   "aprovado": "Pendente"
  },
  {
   "versao": "1.0",
   "data": "30/12/2026",
   "autor": "Claude Code",
   "itens": [
    "Primeira edição: 54 telas percorridas no navegador, com prints de dados fictícios.",
    "18 POPs no molde de 7 campos.",
    "Histórico do sistema de 09/11 a 30/12/2026.",
    "Autoajuda: acentos corrigidos no guia de Contratos."
   ],
   "aprovado": "Pendente"
  }
 ],
 "entregas": [
  {
   "data": "30/12/2026",
   "titulo": "Caixa próprio com mesas",
   "migrations": "",
   "commits": "c01bd19, 52862e9",
   "itens": [
    "Caixa sem depender do módulo PDV",
    "Comanda no balcão, viagem e delivery",
    "Mesas na frente de caixa com comanda, conta e cupom fiscal"
   ]
  },
  {
   "data": "30/12/2026",
   "titulo": "Acesso por função e Caixa no menu",
   "migrations": "",
   "commits": "8efd882",
   "itens": [
    "Função por usuário: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente",
    "Caixa no grupo Atendimento",
    "PDV escondido sem o módulo contratado"
   ]
  },
  {
   "data": "30/12/2026",
   "titulo": "Cobrança dos assinantes e vitrine",
   "migrations": "046–047",
   "commits": "eed0518, 1799aa5, d5eca4e",
   "itens": [
    "Mensalidades, aviso no topo e bloqueio por atraso",
    "Cadastro sozinho com 7 dias grátis",
    "Página inicial mostra cada sistema por dentro"
   ]
  },
  {
   "data": "29/12/2026",
   "titulo": "Estoque profissional e caixa da lanchonete",
   "migrations": "043–045",
   "commits": "7da2e3c, bd6ef2f, 1e86f27, ec930e5",
   "itens": [
    "Entrada, saída, perda e ajuste com histórico",
    "Inventário, fornecedores e relatórios",
    "Saída só com autorização",
    "Opções na própria tela e cupom do cliente"
   ]
  },
  {
   "data": "28/12/2026",
   "titulo": "NFC-e, pizzaria e delivery",
   "migrations": "041–042",
   "commits": "dc40c27, 02dcff3, 27bdc29, 6ef048d, 69efc3e",
   "itens": [
    "Cupom fiscal para o Maranhão",
    "Montador de pizza e delivery por telefone",
    "Importar débitos do CPF ou CNPJ",
    "Conta impressa e cartão \"Como funciona sua loja\""
   ]
  },
  {
   "data": "24 e 25/12/2026",
   "titulo": "Caixa do turno e pagar na retirada",
   "migrations": "039–040",
   "commits": "3fbdbeb, 69657de, 370aee9, bd92cdb",
   "itens": [
    "Abrir, sangria, reforço e fechar o caixa",
    "Indicadores do gestor",
    "Teste grátis de 7 dias",
    "Pedido de balcão com senha"
   ]
  },
  {
   "data": "22 e 23/12/2026",
   "titulo": "Pagamentos, encomendas e conciliação",
   "migrations": "031–038",
   "commits": "1d95083, 124d138, a4e193c, 55942b4, 6578302, 8c8a5ea",
   "itens": [
    "Pix e formas de pagamento no catálogo",
    "Data de retirada e sinal da encomenda",
    "Analista financeiro e conciliação bancária",
    "Painel de uso das empresas"
   ]
  },
  {
   "data": "20 e 21/12/2026",
   "titulo": "Food service, mesas e Super Admin",
   "migrations": "022–030",
   "commits": "c4621de, 252cb12, 1212719, 72d0711, 9a0e559",
   "itens": [
    "Mesas com QR, comandas e cozinha ao vivo",
    "Planos, preço por módulo e solicitações de adesão",
    "Correções de segurança"
   ]
  },
  {
   "data": "16 a 18/12/2026",
   "titulo": "Segurança entre empresas e cardápio",
   "migrations": "016–022",
   "commits": "55e0391, bead5ed, 21aa88e",
   "itens": [
    "Cada empresa vê só o que é dela",
    "Cardápio com opções",
    "Pedidos e vendas em um painel só"
   ]
  },
  {
   "data": "11 a 15/12/2026",
   "titulo": "Notas de serviço, Uber/IR e Autoajuda",
   "migrations": null,
   "commits": "23e56a3, b4bec01, 97df606, ce2d4da, 273ef50",
   "itens": [
    "NFS-e mensal por contrato",
    "Uber, carnê-leão e agente contador",
    "Autoajuda com prints e assistente"
   ]
  },
  {
   "data": "16/11 a 01/12/2026",
   "titulo": "Financeiro v2 e saúde financeira",
   "migrations": "003–011",
   "commits": "c1550f2, 28ef765, d70e189, 8fb6582, 1b8fb3a",
   "itens": [
    "Lançamentos, baixas e contas",
    "Saúde financeira pessoal, familiar e da empresa",
    "PDV renovado"
   ]
  },
  {
   "data": "09/11/2026",
   "titulo": "Primeiro registro no git",
   "migrations": null,
   "commits": "bd01bb5",
   "itens": [
    "Ponto de partida do histórico"
   ]
  }
 ],
 "pops": [
  {
   "cod": "01",
   "nome": "Abrir o caixa",
   "area": "Atendimento",
   "tela": "pdv-abrir",
   "quem": "Operador de caixa",
   "entrada": "Começo do turno, antes da primeira venda.",
   "passos": [
    "Contar o dinheiro da gaveta.",
    "Tocar em \"Caixa\" no menu, no grupo Atendimento.",
    "Tocar em \"Abrir caixa\".",
    "Digitar o valor contado em Fundo de troco.",
    "Confirmar em \"Abrir caixa\"."
   ],
   "decisao": [
    [
     "aparece \"Já existe um caixa aberto\"",
     "fechar o caixa do turno anterior (POP 08) antes de abrir."
    ],
    [
     "a gaveta está vazia",
     "abrir com 0 e registrar um Reforço quando o troco chegar."
    ]
   ],
   "emergencia": [
    "O Caixa não abre e já há cliente esperando.",
    "Anotar cada venda em papel: itens, valor e forma de pagamento. Quando voltar, abrir o caixa e lançar todas no mesmo dia."
   ],
   "pronto": "O botão do topo está verde e mostra \"Caixa aberto desde\" com o horário.",
   "versao": "1.1",
   "data": "30/12/2026"
  },
  {
   "cod": "02",
   "nome": "Vender no caixa",
   "area": "Atendimento",
   "tela": "pdv-caixa",
   "quem": "Operador de caixa",
   "entrada": "Cliente no balcão com o pedido definido.",
   "passos": [
    "Escolher como o cliente vai receber.",
    "Adicionar os produtos pela busca, categoria ou código de barras.",
    "Conferir quantidades e total com o cliente.",
    "Escolher a forma de pagamento.",
    "Escolher o Cupom do cliente.",
    "Tocar em \"Finalizar venda\" (F5 ou F8) e revisar.",
    "Entregar o troco e o cupom."
   ],
   "decisao": [
    [
     "é dinheiro",
     "digitar o valor recebido; a venda só fecha se cobrir o total."
    ],
    [
     "é Pix",
     "mostrar o QR e conferir o recebimento no app do banco antes de finalizar."
    ],
    [
     "o produto não aparece ou está sem saldo",
     "chamar o responsável pelo estoque; não vender como outro item."
    ]
   ],
   "emergencia": [
    "A internet cai no meio da venda.",
    "Não repetir a venda. Anotar em papel e, quando voltar, conferir em Últimas vendas se ela já entrou antes de lançar."
   ],
   "pronto": "A venda aparece em Últimas vendas como Concluída, ou Paga · Em preparo.",
   "versao": "2.0",
   "data": "30/12/2026"
  },
  {
   "cod": "03",
   "nome": "Pedido de balcão pago na retirada",
   "area": "Atendimento",
   "tela": "pdv-opcoes",
   "quem": "Operador de caixa",
   "entrada": "Cliente pede e quer pagar só quando buscar.",
   "passos": [
    "Escolher Balcão ou Para viagem.",
    "Adicionar os itens e as opções.",
    "Digitar o nome do cliente.",
    "Tocar em \"Enviar para a cozinha · pagar na retirada\".",
    "Informar a senha ao cliente.",
    "Na retirada, abrir Contas abertas e escolher a conta pelo nome e pela senha.",
    "Tocar em Fechar conta e receber."
   ],
   "decisao": [
    [
     "o cliente resolve pagar na hora",
     "usar \"Enviar para a cozinha e cobrar\"."
    ],
    [
     "há dois clientes com o mesmo nome",
     "confirmar pela senha."
    ]
   ],
   "emergencia": [
    "O cliente não aparece para buscar.",
    "Avisar o gestor e cancelar o pedido com o motivo. Não fechar a conta sem receber."
   ],
   "pronto": "A conta saiu de Contas abertas e o valor entrou no caixa.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "04",
   "nome": "Atender mesa ou comanda e fechar a conta",
   "area": "Atendimento",
   "tela": "mesas",
   "quem": "Garçom e operador de caixa",
   "entrada": "Cliente sentado, ou comanda entregue.",
   "passos": [
    "No Caixa, tocar na mesa (ou escolher Comanda) e lançar os itens, ou aceitar o pedido do QR.",
    "Repetir o lançamento a cada nova rodada, na mesma mesa.",
    "Quando pedirem a conta, tocar na mesa no Caixa e em \"Imprimir conta\".",
    "Levar a conferência à mesa.",
    "Tocar em Fechar conta e receber.",
    "Entregar o comprovante."
   ],
   "decisao": [
    [
     "querem dividir",
     "usar \"Dividir por\" antes de imprimir."
    ],
    [
     "o cliente pagou pelo Pix no celular",
     "conferir no banco e usar \"Confirmar Pix recebido\"."
    ],
    [
     "a cozinha ainda está preparando",
     "fechar assim mesmo; o pedido mostra \"Conta paga\" e segue até ser servido."
    ]
   ],
   "emergencia": [
    "A mesa saiu sem pagar.",
    "Avisar o gestor na hora. Não fechar como paga; cancelar com o motivo depois da decisão dele."
   ],
   "pronto": "A mesa voltou para Livre e não há conta com o nome dela em Contas abertas.",
   "versao": "2.0",
   "data": "30/12/2026"
  },
  {
   "cod": "05",
   "nome": "Pedido online com Pix",
   "area": "Atendimento",
   "tela": "pedidos",
   "quem": "Atendimento",
   "entrada": "Alerta de pedido novo em Catálogo & Pedidos.",
   "passos": [
    "Abrir o pedido e ler os itens, a entrega e as observações.",
    "Esperar a etiqueta \"Cliente informou Pix: confira\".",
    "Abrir o app do banco e achar o valor exato.",
    "Tocar em \"Confirmar Pix recebido\".",
    "Acompanhar o preparo e tocar em \"Marcar pronto\".",
    "Avançar até \"Confirmar entrega\" ou \"Finalizar\"."
   ],
   "decisao": [
    [
     "o valor não caiu",
     "não confirmar; chamar o cliente pelo telefone do pedido."
    ],
    [
     "o valor veio diferente",
     "combinar a diferença com o cliente antes de aceitar."
    ],
    [
     "é encomenda com sinal",
     "usar \"Confirmar sinal\"; o restante fica para a retirada."
    ]
   ],
   "emergencia": [
    "O cliente manda um comprovante, mas o dinheiro não está na conta.",
    "Não liberar o pedido. Comprovante não é pagamento: vale só o extrato do banco. Avisar o gestor."
   ],
   "pronto": "O pedido está pago, saiu de Pendentes e o estoque foi baixado.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "06",
   "nome": "Delivery por telefone",
   "area": "Atendimento",
   "tela": "pdv-caixa",
   "quem": "Operador de caixa",
   "entrada": "Cliente liga ou manda mensagem para pedir.",
   "passos": [
    "Escolher Delivery na Frente de caixa.",
    "Digitar o telefone e teclar Enter.",
    "Confirmar nome e endereço com o cliente.",
    "Adicionar os itens ou \"Repetir último pedido\".",
    "Conferir a taxa de entrega e dizer o total.",
    "Escolher \"Cobrar agora e enviar\" ou \"pagar na entrega\".",
    "Quando o entregador voltar, tocar em \"Receber pagamento\" no pedido."
   ],
   "decisao": [
    [
     "vai pagar em dinheiro na entrega",
     "digitar com quanto vai pagar, para o troco ir separado."
    ],
    [
     "mudou de endereço",
     "corrigir o endereço no pedido antes de enviar."
    ]
   ],
   "emergencia": [
    "O entregador não consegue entregar.",
    "Ligar para o cliente. Sem resposta, o pedido volta para a loja e o gestor decide entre reenviar ou cancelar."
   ],
   "pronto": "O pedido está como entregue e pago.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "07",
   "nome": "Preparar pedidos na cozinha",
   "area": "Atendimento",
   "tela": "cozinha",
   "quem": "Cozinha",
   "entrada": "Pedido novo na coluna Novos.",
   "passos": [
    "No começo do turno, tocar em \"Ativar som\" e em \"Tela cheia\".",
    "Ler o pedido inteiro, com as observações em amarelo.",
    "Tocar em \"Aceitar e preparar\".",
    "Preparar na ordem da tela: o mais antigo primeiro.",
    "Conferir os itens e tocar em \"Pronto\".",
    "Chamar a senha ou o garçom e tocar em \"Entregue\" ou \"Servido\"."
   ],
   "decisao": [
    [
     "falta ingrediente",
     "avisar o caixa antes de começar o preparo."
    ],
    [
     "o cronômetro ficou vermelho (mais de 20 min)",
     "esse pedido passa na frente."
    ],
    [
     "é mesa ou comanda",
     "usar \"Servido\"; a conta continua aberta."
    ]
   ],
   "emergencia": [
    "A tela da cozinha apagou ou travou.",
    "Pedir ao caixa os pedidos pelo painel Catálogo & Pedidos e, se houver impressora, imprimir os cupons."
   ],
   "pronto": "As colunas Novos e Em preparo estão vazias, ou só com pedidos dentro do tempo.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "08",
   "nome": "Fechar o caixa",
   "area": "Atendimento",
   "tela": "pdv-fechar",
   "quem": "Operador de caixa",
   "entrada": "Fim do turno ou troca de operador.",
   "passos": [
    "Conferir se há contas abertas e resolver cada uma.",
    "Tocar em \"Caixa aberto\" e depois em \"Fechar caixa\".",
    "Contar o dinheiro e digitar em Dinheiro.",
    "Conferir Pix no extrato e cartão na maquininha, e digitar os valores.",
    "Ler a diferença mostrada.",
    "Escrever a observação se não bateu.",
    "Tocar em \"Confirmar fechamento\"."
   ],
   "decisao": [
    [
     "aparece \"Bateu\"",
     "confirmar o fechamento."
    ],
    [
     "falta ou sobra",
     "recontar uma vez; se continuar, escrever o motivo e avisar o gestor."
    ],
    [
     "houve retirada não registrada",
     "voltar e lançar a Sangria antes de fechar."
    ]
   ],
   "emergencia": [
    "O operador precisa sair antes do fim.",
    "O gestor fecha o caixa com ele presente. O próximo operador abre um caixa novo."
   ],
   "pronto": "O fechamento aparece em Últimos fechamentos com o nome de quem fechou.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "09",
   "nome": "Receber mercadoria",
   "area": "Estoque",
   "tela": "estoque-mov",
   "quem": "Responsável pelo estoque",
   "entrada": "Entrega do fornecedor na porta.",
   "passos": [
    "Conferir a mercadoria com a nota antes de assinar.",
    "Abrir Produtos & Estoque e tocar em \"Entrada\" no produto.",
    "Digitar quantidade e custo unitário.",
    "Escolher o fornecedor e informar lote e validade.",
    "Digitar o número da nota.",
    "Marcar o lançamento como conta a pagar, se for a prazo.",
    "Tocar em \"Registrar entrada\" e repetir por produto."
   ],
   "decisao": [
    [
     "o produto não está cadastrado",
     "cadastrar em \"+ Novo Produto\" com estoque inicial 0 e depois dar a entrada."
    ],
    [
     "veio menos do que a nota",
     "dar entrada só do que chegou e registrar a diferença na observação."
    ],
    [
     "a validade está curta",
     "chamar o gestor antes de aceitar."
    ]
   ],
   "emergencia": [
    "Mercadoria perecível chega e o sistema está fora do ar.",
    "Guardar primeiro. Anotar na própria nota o que entrou e lançar no mesmo dia."
   ],
   "pronto": "O Histórico do produto mostra a entrada, com o saldo antes e depois.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "10",
   "nome": "Registrar perda ou uso interno",
   "area": "Estoque",
   "tela": "estoque-mov",
   "quem": "Quem tem a permissão \"Lançar saídas do estoque\"",
   "entrada": "Produto venceu, quebrou ou foi usado na loja.",
   "passos": [
    "Separar o produto e contar.",
    "Abrir Produtos & Estoque e tocar em \"Entrada / saída\".",
    "Escolher Perda (venceu, quebrou) ou Saída (uso interno).",
    "Achar o produto e digitar a quantidade.",
    "Escolher o motivo e escrever a observação.",
    "Registrar e descartar o produto."
   ],
   "decisao": [
    [
     "o botão Saída não aparece",
     "pedir a um administrador; só ele libera a permissão em Equipe."
    ],
    [
     "o sistema diz \"Estoque insuficiente\"",
     "conferir o saldo físico e pedir um ajuste ao gestor."
    ]
   ],
   "emergencia": [
    "Suspeita de furto ou perda grande.",
    "Não lançar como perda comum. Avisar o gestor e guardar as evidências; o lançamento vem depois da decisão dele."
   ],
   "pronto": "A aba Movimentações mostra a perda, com motivo e responsável.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "11",
   "nome": "Fazer o inventário",
   "area": "Estoque",
   "tela": "inventario",
   "quem": "Responsável pelo estoque; gestor aplica",
   "entrada": "Data combinada, ou diferença encontrada no dia a dia.",
   "passos": [
    "Organizar as prateleiras.",
    "Abrir a aba Inventário e escolher o que contar.",
    "Tocar em \"Começar contagem\".",
    "Bipar ou digitar a quantidade de cada item.",
    "Marcar \"Só com diferença\" e recontar esses itens.",
    "O gestor revisa os valores e toca em \"Aplicar ajustes\"."
   ],
   "decisao": [
    [
     "não deu para terminar",
     "usar \"Salvar e continuar depois\"."
    ],
    [
     "um item não foi contado",
     "ele fica como está; contar antes de aplicar se for importante."
    ],
    [
     "já existe um inventário aberto",
     "terminar ou cancelar o anterior."
    ]
   ],
   "emergencia": [
    "A loja precisa vender durante a contagem.",
    "Pode vender. As vendas feitas durante a contagem não viram diferença."
   ],
   "pronto": "O inventário foi encerrado e os ajustes aparecem em Movimentações.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "12",
   "nome": "Lançar e pagar contas",
   "area": "Financeiro",
   "tela": "financeiro",
   "quem": "Financeiro",
   "entrada": "Chegou uma conta, ou uma conta venceu.",
   "passos": [
    "Tocar em \"+ Novo Lançamento\".",
    "Informar descrição, tipo, valor, categoria e vencimento.",
    "Anexar a nota ou o boleto.",
    "Salvar sem marcar \"Já está pago\" se ainda não pagou.",
    "No dia do pagamento, pagar no banco e tocar no check da linha.",
    "Anexar o comprovante."
   ],
   "decisao": [
    [
     "pagou só uma parte",
     "usar o cifrão ($) e informar o valor pago."
    ],
    [
     "há contas atrasadas",
     "clicar no cartão vermelho e dar baixa em cada uma já paga."
    ],
    [
     "são impostos ou dívidas do CNPJ",
     "usar a aba Importar débitos."
    ]
   ],
   "emergencia": [
    "A conta vence hoje e o sistema não abre.",
    "Pagar no banco e guardar o comprovante. Lançar a baixa assim que voltar, com a data real."
   ],
   "pronto": "A conta está paga, com comprovante, e o saldo confere com o banco.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "13",
   "nome": "Conciliar o banco",
   "area": "Financeiro",
   "tela": "conciliacao",
   "quem": "Financeiro",
   "entrada": "Fechamento da semana ou do mês.",
   "passos": [
    "Baixar o extrato OFX ou CSV no site do banco.",
    "Abrir Financeiro → Conciliação bancária.",
    "Escolher a conta e enviar o extrato.",
    "Conferir o saldo final.",
    "Confirmar as sugestões corretas.",
    "Resolver o que está só no extrato e só no sistema.",
    "Salvar a conciliação."
   ],
   "decisao": [
    [
     "está só no extrato",
     "usar \"Lançar no sistema\" (tarifas e recebimentos esquecidos)."
    ],
    [
     "está só no sistema",
     "verificar se a baixa foi feita na conta ou na data errada."
    ],
    [
     "o cartão veio com valor menor",
     "conferir se a diferença é a taxa da maquininha."
    ]
   ],
   "emergencia": [
    "Aparece um débito que ninguém reconhece.",
    "Falar com o banco na hora. A conciliação espera; o bloqueio da conta não."
   ],
   "pronto": "O saldo do sistema é igual ao do extrato e a conciliação aparece em Conciliações salvas.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "14",
   "nome": "Ordem de serviço, da abertura à assinatura",
   "area": "Serviços",
   "tela": "os-nova",
   "quem": "Técnico ou atendimento",
   "entrada": "Cliente deixa um equipamento ou contrata um serviço.",
   "passos": [
    "Tocar em \"+ Nova OS\" e preencher os dados do cliente.",
    "Descrever o serviço, a prioridade e o técnico.",
    "Incluir peças em \"+ Produto\" e mão de obra em \"+ Serviço\".",
    "Salvar e informar o número ao cliente.",
    "Abrir a OS e avançar o status durante o trabalho.",
    "Enviar o link de assinatura ou colher na tela."
   ],
   "decisao": [
    [
     "o valor mudou depois do diagnóstico",
     "pedir a aprovação do cliente antes de executar."
    ],
    [
     "o cliente não aprova",
     "registrar na OS e devolver o equipamento."
    ]
   ],
   "emergencia": [
    "O cliente leva o equipamento sem assinar.",
    "Mandar o link de assinatura no mesmo dia. A OS fica em aguardando assinatura até lá."
   ],
   "pronto": "A OS está Assinada e os valores conferem com o combinado.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "15",
   "nome": "Emitir a NFS-e do contrato",
   "area": "Financeiro",
   "tela": "contrato-detalhe",
   "quem": "Financeiro",
   "entrada": "Serviço do mês prestado, ou parcela recebida.",
   "passos": [
    "Abrir o contrato do cliente.",
    "Conferir em \"Ver Dados Completos da Empresa\" o documento e o endereço.",
    "Tocar em \"Emitir NFS-e\" e escolher o mês de competência.",
    "Escolher \"Valor do serviço\" ou \"Valor pago\".",
    "Conferir código de serviço e ISS.",
    "Emitir, baixar o PDF e enviar ao cliente."
   ],
   "decisao": [
    [
     "não há certificado A1",
     "emitir no Emissor Nacional (gov.br); essa nota não aparece no sistema."
    ],
    [
     "a nota sai como simulada",
     "ela não tem valor fiscal; falta ativar o modo real."
    ],
    [
     "já existe nota do mês e o valor mudou",
     "emitir uma complementar."
    ]
   ],
   "emergencia": [
    "A nota foi emitida com dado errado.",
    "Cancelar e emitir outra. Falar com o contador se o prazo de cancelamento da prefeitura já passou."
   ],
   "pronto": "A nota do mês está autorizada e o cliente recebeu o PDF.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "16",
   "nome": "Incluir ou desligar um funcionário",
   "area": "Gestão",
   "tela": "equipe",
   "quem": "Administrador",
   "entrada": "Contratação, mudança de função ou saída.",
   "passos": [
    "Abrir Equipe & Permissões e tocar em \"+ Adicionar Membro\".",
    "Informar nome, e-mail e senha inicial.",
    "Escolher a Função: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente.",
    "Se precisar, tocar em \"ajustar\" e marcar tela por tela.",
    "Pedir que ela entre e troque a senha em Meu Perfil.",
    "Conferir com ela quais telas aparecem no menu."
   ],
   "decisao": [
    [
     "ela vai operar o caixa",
     "escolher a função Caixa; ela entra direto na tela do Caixa."
    ],
    [
     "a função mudou e o menu não",
     "pedir que ela saia e entre de novo."
    ],
    [
     "ela está saindo da empresa",
     "tocar em \"Remover\" no mesmo dia."
    ]
   ],
   "emergencia": [
    "Saída em conflito ou suspeita de uso indevido.",
    "Remover o acesso antes da conversa. Depois conferir Movimentações e Últimos fechamentos."
   ],
   "pronto": "A pessoa entra e vê só o que precisa; quem saiu não entra mais.",
   "versao": "2.1",
   "data": "30/12/2026"
  },
  {
   "cod": "17",
   "nome": "Cobrar os assinantes",
   "area": "Plataforma",
   "tela": "admin-cobranca",
   "quem": "Dono da plataforma (Super Admin)",
   "entrada": "Começo do mês, ou número vermelho na aba Cobrança.",
   "passos": [
    "Conferir em \"Configurar cobrança\" o Pix, os prazos e o WhatsApp.",
    "Tocar em \"Gerar mensalidades\" e revisar a prévia.",
    "Filtrar por \"Vence em breve\" e \"Em atraso\".",
    "Usar \"Lembrar\" para avisar pelo WhatsApp.",
    "Conferir cada pagamento no banco.",
    "Tocar em \"Pagou\" com a data e o valor reais."
   ],
   "decisao": [
    [
     "a empresa está em teste",
     "esperar o fim dos 7 dias."
    ],
    [
     "passou do prazo de atraso",
     "o acesso é pausado sozinho e volta quando o pagamento é lançado."
    ],
    [
     "a cobrança está errada",
     "usar \"Cancelar\" com o motivo."
    ]
   ],
   "emergencia": [
    "Cliente que já pagou aparece bloqueado.",
    "Conferir o banco e lançar \"Pagou\" na hora; o acesso volta em seguida."
   ],
   "pronto": "Toda mensalidade do mês está paga, em cobrança ou cancelada com motivo.",
   "versao": "1.0",
   "data": "30/12/2026"
  },
  {
   "cod": "18",
   "nome": "Publicar uma nova versão do sistema",
   "area": "Plataforma",
   "tela": "ajuda",
   "quem": "Desenvolvedor",
   "entrada": "Mudança pronta e testada na máquina.",
   "passos": [
    "Rodar npm test, npm run build e npm run lint.",
    "Atualizar a Autoajuda e os prints da tela que mudou.",
    "Atualizar o POP afetado e a versão em docs/manual/conteudo.mjs.",
    "Rodar node scripts/ajuda/gerar-manual.mjs.",
    "Registrar a rodada em PROGRESSO.md e fazer o commit.",
    "Aplicar a migration nova no Supabase, se houver, e conferir.",
    "Publicar com a autorização do dono e testar a tela no ar."
   ],
   "decisao": [
    [
     "há migration",
     "aplicar e testar o banco antes de publicar o site."
    ],
    [
     "a migration já aplicada tem erro",
     "criar uma nova corretiva; nunca editar a antiga."
    ],
    [
     "um teste falha",
     "não publicar."
    ]
   ],
   "emergencia": [
    "A versão nova quebrou a loja.",
    "Voltar para a publicação anterior no painel da Vercel e avisar os clientes. Corrigir depois, com calma."
   ],
   "pronto": "A versão está no ar, testada, e a tabela de entregas tem a linha nova.",
   "versao": "1.0",
   "data": "30/12/2026"
  }
 ],
 "telas": [
  {
   "id": "apresentacao",
   "grupo": "Entrada e conta",
   "nome": "Página inicial",
   "rota": "/",
   "quem": "Visitante",
   "pontos": [
    {
     "x": 82.27,
     "y": 1.9,
     "w": 4.9,
     "h": 4.42,
     "titulo": "Entrar",
     "texto": "Quem já é cliente vai para o login por aqui."
    },
    {
     "x": 87.87,
     "y": 1.9,
     "w": 8.13,
     "h": 4.42,
     "titulo": "Quero assinar",
     "texto": "Abre o cadastro com 7 dias grátis."
    }
   ],
   "passos": [
    [
     "Divulgar a página inicial e cada sistema",
     "O endereço principal do sistema (sem login) é a página de vendas. Em \"Veja cada sistema por dentro\" o visitante escolhe Pizzaria, Lanchonete e restaurante, Confeitaria e encomendas, Mercado e loja, Estoque, Financeiro ou Serviços (OS, CRM e contratos) e vê o que o sistema faz, o preço do plano e as telas reais com dados de exemplo: use as setas, toque nas miniaturas ou em \"ampliar\" para ver em tela cheia. O botão \"Testar 7 dias grátis\" já abre o cadastro com o plano certo. Para mandar um sistema direto, use o link com #sistema- e o nome: por exemplo /#sistema-pizzaria, /#sistema-financeiro, /#sistema-varejo, /#sistema-servicos."
    ]
   ],
   "duvidas": [
    [
     "Como vejo os clientes que querem aderir?",
     "Em Super Admin, o cartão \"Querem assinar\" mostra quantos pedidos novos existem. A aba Solicitações de adesão lista nome, e-mail, telefone, segmento, módulos de interesse e mensagem."
    ],
    [
     "Dá para cobrar um pacote e mais alguns módulos?",
     "Sim. Escolha o pacote e marque os módulos extras na aba Módulos: cada extra soma o preço avulso definido em Planos e preços. Para um valor combinado, preencha Valor mensal fixo."
    ],
    [
     "Como sei que uma empresa parou de usar o sistema?",
     "Em Super Admin → Uso e alertas. A situação vem da última atividade registrada (vendas, pedidos, estoque, financeiro, CRM, contratos, OS): sem nada há mais de 30 dias aparece como Parou de usar, com alerta crítico e o passo a passo para reativar. Também há alertas de uso que caiu mais de 50%, módulo contratado sem uso, assinatura atrasada e só 1 usuário. A nota de engajamento (0 a 100) soma recência, volume, módulos em uso e pessoas que entraram."
    ],
    [
     "Como libero um teste de 7 dias com todos os módulos?",
     "Abra a empresa pelo lápis e, em Dados e plano, clique em \"Liberar teste de 7 dias\". O dono da empresa passa a ver um aviso no topo com os dias que faltam e o botão \"Quero continuar\", que abre o WhatsApp comercial. No fim do prazo a empresa fica só com os módulos contratados; marque-os antes na aba Módulos."
    ],
    [
     "Como vejo quantas pessoas visitaram a página?",
     "As visitas ficam no Vercel Web Analytics (painel da Vercel → projeto l-sistema → Analytics): visitantes, páginas mais vistas, origem e os parâmetros utm_ da landing. É preciso ligar o Web Analytics uma vez no painel da Vercel. O sistema não envia ids de pedido, tokens de mesa ou de assinatura. As visitas não são identificadas: para saber quem é, use as Solicitações de adesão."
    ],
    [
     "Quem está em dia e quem está atrasado?",
     "Em Super Admin → Cobrança. Cada mensalidade aparece como Vence em X dias, Vence hoje, Atrasada (com os dias), Bloqueada (passou do prazo de bloqueio), Paga (com data e forma) ou Cancelada; empresas no teste grátis aparecem como Em teste. O filtro Em atraso lista só quem deve, e o botão Lembrar manda a cobrança pelo WhatsApp."
    ],
    [
     "O cliente atrasou. Quando o sistema bloqueia?",
     "O dono vê o aviso vermelho desde o primeiro dia de atraso, com quantos dias faltam para pausar. Ao chegar no prazo de bloqueio (padrão 10 dias), a empresa vê a tela de acesso pausado com o Pix para pagar. Lance o pagamento em \"Pagou\" e o acesso volta no próximo login. O Super Admin nunca é bloqueado."
    ],
    [
     "Dá para emitir boleto?",
     "Ainda não automaticamente: a integração com a Asaas (boleto e Pix com baixa sozinha) entra quando a conta Asaas for criada e a chave ficar guardada no servidor (variável na Vercel, nunca no navegador). Hoje o cliente paga pelo Pix do aviso e você registra em \"Pagou\", podendo escolher a forma Boleto se receber assim."
    ],
    [
     "O Super Admin vê todos os módulos?",
     "Sim. O Super Admin acessa todos os módulos em qualquer empresa, mesmo os que a empresa não contratou, e pode entrar como qualquer empresa pelo botão do olho."
    ]
   ],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "login",
   "grupo": "Entrada e conta",
   "nome": "Login",
   "rota": "/login",
   "quem": "Todos",
   "pontos": [
    {
     "x": 64.31,
     "y": 44.36,
     "w": 26.39,
     "h": 4.93,
     "titulo": "E-mail",
     "texto": "O mesmo e-mail cadastrado em Equipe & Permissões."
    },
    {
     "x": 64.31,
     "y": 52.94,
     "w": 26.39,
     "h": 4.93,
     "titulo": "Senha",
     "texto": "Troque em Meu Perfil. Não compartilhe: o histórico grava quem fez cada ação."
    },
    {
     "x": 64.31,
     "y": 59.21,
     "w": 26.39,
     "h": 5.24,
     "titulo": "Entrar",
     "texto": "Abre o Dashboard da sua empresa."
    }
   ],
   "passos": [
    [
     "Digite o e-mail e a senha",
     "São os dados criados em Equipe & Permissões ou no cadastro da empresa."
    ],
    [
     "Esqueceu a senha?",
     "Toque em \"Esqueci minha senha\" para receber o link de troca por e-mail."
    ],
    [
     "Ainda não é cliente?",
     "Toque em \"Quero assinar\" para criar a empresa com 7 dias grátis."
    ]
   ],
   "duvidas": [
    [
     "Onde configuro o CNPJ e o ISS para emitir NFS-e?",
     "Na primeira emissão de NFS-e (ou clicando na engrenagem dentro do modal de NFS-e), você configura o emitente fiscal completo."
    ],
    [
     "Como sei quais módulos cada cliente contratou?",
     "No Super Admin, cada empresa mostra o plano atual e a lista completa de módulos adquiridos. O status da assinatura (Ativo, Atrasado ou Suspenso) aparece na mesma linha."
    ],
    [
     "Paguei a mensalidade e o aviso continua. O que faço?",
     "O pagamento por Pix é conferido pelo atendimento. Envie o comprovante pelo botão \"Já paguei · enviar comprovante\"; quando o pagamento é lançado, o aviso some no próximo acesso (saia e entre de novo ou recarregue a página)."
    ]
   ],
   "chaves": "perfil empresa assinatura plano senha configuracao mensalidade pagar pix boleto atraso bloqueado bloqueio vencimento comprovante"
  },
  {
   "id": "quero-assinar",
   "grupo": "Entrada e conta",
   "nome": "Quero assinar",
   "rota": "/quero-assinar",
   "quem": "Novo cliente",
   "pontos": [
    {
     "x": 77.93,
     "y": 24.18,
     "w": 13.81,
     "h": 3,
     "titulo": "Escolha do plano",
     "texto": "Marque um dos cinco planos de venda; o preço aparece no cartão."
    },
    {
     "x": 8.54,
     "y": 91.17,
     "w": 19.93,
     "h": 4.93,
     "titulo": "Seus dados",
     "texto": "Quem se cadastra vira o Administrador da empresa nova."
    }
   ],
   "passos": [
    [
     "Cliente se cadastra sozinho em /quero-assinar",
     "Divulgue o link /quero-assinar (também aparece no login como \"Ainda não é cliente? Quero assinar\"). O cliente escolhe o plano (Estoque R$ 49,90, Financeiro R$ 59,90, Varejo R$ 89,90, Food R$ 149,90 ou Completo R$ 229,90 por mês; anual = 10 mensalidades), informa nome, WhatsApp, e-mail, empresa, CPF/CNPJ opcional e senha, e entra na hora como Administrador da nova empresa, com 7 dias grátis e todos os módulos liberados. A primeira mensalidade já fica criada com vencimento no último dia do teste. Se o Supabase pedir confirmação de e-mail, a empresa é criada no primeiro login. Quem já tem conta e ainda não tem empresa vê só os campos da empresa. Pedidos antigos continuam em Solicitações de adesão. Precisa da migration 046."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "dashboard",
   "grupo": "Entrada e conta",
   "nome": "Dashboard",
   "rota": "/",
   "quem": "Todos",
   "pontos": [
    {
     "x": 69.1,
     "y": 1.92,
     "w": 8.08,
     "h": 4.42,
     "titulo": "Abrir PDV (F2)",
     "texto": "Vai direto para a frente de caixa."
    },
    {
     "x": 19.79,
     "y": 21.21,
     "w": 55.65,
     "h": 4.33,
     "titulo": "Como funciona sua loja",
     "texto": "Mostra, passo a passo, quem faz o quê no seu tipo de negócio."
    },
    {
     "x": 77.87,
     "y": 2.07,
     "w": 2.57,
     "h": 4.11,
     "titulo": "Claro ou escuro",
     "texto": "A escolha fica salva neste navegador."
    },
    {
     "x": 82.96,
     "y": 11.35,
     "w": 6.92,
     "h": 4.42,
     "titulo": "Atualizar",
     "texto": "Recarrega os números sem sair da tela."
    },
    {
     "x": 0.83,
     "y": 21.34,
     "w": 14.38,
     "h": 4.03,
     "titulo": "Menu lateral",
     "texto": "Só aparecem os módulos do plano e da sua permissão."
    },
    {
     "x": 0.83,
     "y": 70.38,
     "w": 14.38,
     "h": 4.03,
     "titulo": "Caixa",
     "texto": "Abre direto a frente de caixa (grupo Atendimento)."
    }
   ],
   "passos": [
    [
     "Veja \"Como funciona sua loja\"",
     "No topo do Dashboard, escolha o tipo de negócio (Pizzaria e restaurante, Lanchonete ou Confeitaria) e como o pedido chega (Mesa com QR, Garçom na mesa, Balcão, Delivery, Encomenda...). Toque em \"Próximo passo\" para ver, em ordem, quem faz cada etapa (Cliente, Garçom, Cozinha, Caixa, Atendimento) e em que tela. A escolha fica salva no navegador. \"Esconder\" recolhe o cartão; para ver de novo, toque em \"Como funciona sua loja\" no topo."
    ],
    [
     "Confira os indicadores do topo",
     "Veja faturamento, saldo, produtos em alerta e ordens pendentes sem precisar abrir vários relatórios."
    ],
    [
     "Use a busca rápida (Ctrl+K)",
     "Clique na barra de busca superior ou pressione Ctrl+K para ir direto a qualquer tela ou localizar um produto."
    ],
    [
     "Acompanhe o sino de notificações",
     "O ícone de sino no topo avisa sobre estoque baixo, OS aguardando assinatura e contas vencidas."
    ],
    [
     "Alterne entre modo escuro e claro",
     "Use o botão de sol/lua no topo direito para alternar o tema na hora; a preferência fica salva no navegador."
    ]
   ],
   "duvidas": [
    [
     "Não consigo sair do modo escuro. Como faço?",
     "Clique no botão de sol no topo direito para ativar o modo claro, ou no botão de lua para voltar ao modo escuro. O sistema guarda sua escolha para os próximos acessos."
    ],
    [
     "Não vejo algum módulo no menu lateral. Por quê?",
     "Os módulos exibidos dependem do plano da empresa e das permissões liberadas em Equipe & Permissões."
    ],
    [
     "Para que serve o personagem animado no canto da tela?",
     "É o Léo, assistente do sistema. Ele responde dúvidas, mostra o guia da tela e abre a rota correspondente. Passe o mouse para receber um \"Tchal!\" e clique ou toque para conversar."
    ]
   ],
   "chaves": "inicio home painel resumo kpi graficos atalhos como funciona fluxo passo a passo pizzaria lanchonete confeitaria garcom"
  },
  {
   "id": "perfil",
   "grupo": "Entrada e conta",
   "nome": "Meu Perfil",
   "rota": "/perfil",
   "quem": "Todos",
   "pontos": [
    {
     "x": 30.07,
     "y": 52.67,
     "w": 39.86,
     "h": 2.67,
     "titulo": "Alterar senha",
     "texto": "Defina a nova senha e salve."
    },
    {
     "x": 30.07,
     "y": 70.11,
     "w": 39.86,
     "h": 6.22,
     "titulo": "Salvar alterações",
     "texto": "Nada muda antes deste clique."
    }
   ],
   "passos": [
    [
     "Acesse Perfil clicando no seu nome no topo",
     "Atualize dados de contato ou senha sempre que precisar."
    ]
   ],
   "duvidas": [],
   "chaves": "perfil empresa assinatura plano senha configuracao mensalidade pagar pix boleto atraso bloqueado bloqueio vencimento comprovante"
  },
  {
   "id": "assinatura",
   "grupo": "Entrada e conta",
   "nome": "Assinatura e plano",
   "rota": "/assinatura",
   "quem": "Administrador",
   "pontos": [
    {
     "x": 84.15,
     "y": 20.54,
     "w": 12.58,
     "h": 3,
     "titulo": "Planos",
     "texto": "Os mesmos planos e preços do cadastro; o seu aparece marcado."
    },
    {
     "x": 18.06,
     "y": 56.44,
     "w": 80,
     "h": 2.17,
     "titulo": "Trocar de plano",
     "texto": "O pedido vai pelo WhatsApp do atendimento."
    }
   ],
   "passos": [
    [
     "Gerencie seu plano em Assinatura",
     "Mostra os mesmos planos e preços do cadastro, com o seu plano marcado. Para trocar, toque em \"Pedir este plano\": o pedido vai pelo WhatsApp do atendimento."
    ],
    [
     "Pague a mensalidade pelo aviso no topo",
     "O dono (Administrador) vê um aviso no topo das telas: azul alguns dias antes do vencimento, amarelo no dia e vermelho quando atrasa (o vermelho não some). Toque em \"Pagar agora\" para ver o valor, o QR Code Pix e o Pix copia e cola. Depois de pagar, use \"Já paguei · enviar comprovante\" para mandar o comprovante pelo WhatsApp; o aviso some quando o pagamento é confirmado. Funcionários não veem o aviso."
    ],
    [
     "Se o acesso foi pausado por atraso",
     "Depois do prazo de atraso (padrão 10 dias) o sistema mostra a tela de acesso pausado. O dono vê os dias de atraso, o total em aberto e o botão \"Pagar com Pix\"; os dados não são apagados e o acesso volta assim que o pagamento é confirmado."
    ]
   ],
   "duvidas": [],
   "chaves": "perfil empresa assinatura plano senha configuracao mensalidade pagar pix boleto atraso bloqueado bloqueio vencimento comprovante"
  },
  {
   "id": "ajuda",
   "grupo": "Entrada e conta",
   "nome": "Autoajuda",
   "rota": "/ajuda",
   "quem": "Todos",
   "pontos": [
    {
     "x": 85.76,
     "y": 11.35,
     "w": 12.3,
     "h": 4.42,
     "titulo": "Tour de boas-vindas",
     "texto": "Repete a apresentação do primeiro acesso."
    },
    {
     "x": 45.42,
     "y": 18.43,
     "w": 9.01,
     "h": 4.42,
     "titulo": "Filtro por assunto",
     "texto": "Reduz a lista aos guias daquela área."
    }
   ],
   "passos": [
    [
     "Encontre o Léo no canto inferior direito",
     "O personagem fica fixo em todas as telas e se movimenta o tempo todo. Ao passar o mouse, ele cumprimenta com \"Tchal!\"; ao tocar, pode dar uma volta."
    ],
    [
     "Clique ou toque no personagem para abrir o chat",
     "O Léo abre com uma saudação e sugestões de perguntas prontas. Você também pode digitar qualquer dúvida."
    ],
    [
     "Pergunte e veja o guia completo",
     "Ao responder, ele mostra o guia da tela encontrada, os prints e o botão \"Ir para a tela\"."
    ],
    [
     "Use a autoajuda como base",
     "As respostas vêm dos guias da Central de Autoajuda. Se atualizar um guia, o Léo passa a explicar a versão nova."
    ]
   ],
   "duvidas": [
    [
     "Onde revejo o tour de boas-vindas?",
     "O tour abre sozinho no primeiro acesso de cada usuário e mostra só as telas liberadas para a empresa. Para ver de novo, clique em \"Ver tour de boas-vindas\" no topo da Autoajuda ou busque \"tour\" na busca rápida (Ctrl+K)."
    ],
    [
     "O Léo sabe usar todas as telas?",
     "Ele cobre as telas e fluxos documentados na Autoajuda: Dashboard, PDV, Estoque, Ordens, Financeiro, Contratos/NFS-e, Saúde/Uber-IR, CRM, Equipe, Pedidos/Relatórios e Perfil/Assinatura."
    ],
    [
     "O que significa \"Tchal!\"?",
     "É o cumprimento do Léo quando você passa o mouse ou foca no personagem. Toque nele para ver uma reação e abrir o chat."
    ],
    [
     "O Léo funciona no celular?",
     "Sim. No celular ele aparece menor no canto da tela e o painel se ajusta à largura."
    ],
    [
     "Quem desenvolveu o sistema e o Léo?",
     "O L-Sistema, o assistente Léo e a marca M.Louzeiro foram criados por Marcio Louzeiro (M.Louzeiro)."
    ]
   ],
   "chaves": "assistente lia leo léo personagem mascote tchal chat duvida pergunta tempo real ajuda"
  },
  {
   "id": "pdv-visao",
   "grupo": "Atendimento",
   "nome": "PDV: visão geral",
   "rota": "/pdv",
   "quem": "Caixa e gestor",
   "pontos": [
    {
     "x": 0.83,
     "y": 0.83,
     "w": 6.04,
     "h": 3.56,
     "titulo": "Voltar ao sistema",
     "texto": "O PDV abre em tela cheia; este botão volta ao menu."
    },
    {
     "x": 10.42,
     "y": 28.22,
     "w": 47.21,
     "h": 3.56,
     "titulo": "Indicadores do gestor",
     "texto": "Só administradores veem: faturamento, ticket médio, tempo da cozinha."
    },
    {
     "x": 0.66,
     "y": 14.56,
     "w": 3.89,
     "h": 6.56,
     "titulo": "Caixa",
     "texto": "Abre a frente de caixa."
    }
   ],
   "passos": [
    [
     "Abra o PDV pelo botão verde ou tecla F2",
     "Em qualquer tela principal, clique em \"Abrir PDV\" ou aperte F2 no teclado."
    ],
    [
     "Feche o caixa conferindo cada forma de pagamento",
     "Toque em \"Fechar caixa\" e digite quanto você contou em Dinheiro, Pix, Cartão (débito e crédito) e Outros. Ao lado aparece o esperado pelo sistema (vendas pagas no período, sem canceladas) e a diferença em tempo real: \"Bateu\", \"Sobrou R$ ...\" ou \"Faltou R$ ...\". Escreva uma observação se houver diferença. O fechamento fica gravado com o nome de quem abriu e de quem fechou."
    ],
    [
     "Acompanhe os indicadores do gestor no Dashboard",
     "Administradores veem, no Dashboard do PDV, o bloco \"Indicadores do gestor\": faturamento de hoje comparado com o mesmo dia da semana passada, pedidos e ticket médio, últimos 7 dias contra os 7 anteriores, mês atual, tempo médio da cozinha (e quantos passaram de 20 min), pedidos em aberto, mais vendidos, horário de pico, canais (Balcão/PDV, Catálogo online, QR da mesa), jeitos de atender, formas de pagamento, cancelados e os últimos fechamentos de caixa com a diferença. Use \"Atualizar\" para recalcular."
    ]
   ],
   "duvidas": [
    [
     "Como volto ao menu principal depois de entrar no PDV?",
     "Toque em \"← Sistema\", no canto superior esquerdo, em qualquer tamanho de tela. O menu interno do PDV (Dashboard, Caixa, Pedidos, Estoque) alterna apenas entre as telas do próprio PDV. Para ir direto à frente de caixa, use \"Caixa\" no grupo Atendimento do menu principal."
    ],
    [
     "Onde vejo as mesas e comandas com conta aberta no caixa?",
     "No topo da Frente de caixa, botão \"Contas abertas\" com o número de contas. Ele aparece quando a empresa usa mesa ou comanda (ou já tem conta aberta). Se o seletor de atendimento (Balcão, Viagem, Mesa, Comanda, Delivery) não aparece no carrinho, o administrador vê o convite \"Atende mesa, viagem ou delivery?\", que abre as Configurações para ligar as formas de atendimento."
    ],
    [
     "Como faço pedido para quem chega no balcão?",
     "Na Frente de caixa, escolha Balcão em \"Como o cliente vai receber\", adicione os itens, coloque o nome do cliente (opcional) e toque em \"Enviar para a cozinha e cobrar\". O pedido vai para a cozinha com senha. Para o cliente pagar depois, use \"Enviar para a cozinha · pagar na retirada\": a conta fica em Contas abertas com o nome dele. Na cozinha, esse pedido aparece com a senha e o nome do cliente, e a observação \"paga na retirada\"."
    ],
    [
     "O cliente pediu a conta. Como imprimo para o garçom?",
     "No caixa: escolha Mesa e a mesa → botão \"Imprimir conta\". Ou Frente de caixa → Contas abertas → \"Imprimir conta\" na mesa ou comanda. O garçom pode usar Mesas & QR → \"Imprimir conta\" na mesa ocupada. Depois → (opcional) Dividir por N pessoas → Imprimir. Sai a Conferência de conta com os itens, o total e o valor por pessoa. Depois de receber, use \"Fechar conta\" com \"Imprimir comprovante para o cliente\" marcado. São cupons não fiscais; o cupom fiscal (NFC-e) é emitido ao fechar a conta quando a NFC-e está configurada em Notas Fiscais → NFC-e."
    ],
    [
     "Como imprimo o cupom para o cliente no caixa da lanchonete?",
     "Antes de cobrar, em \"Cupom do cliente\", escolha Comprovante (cupom não fiscal com itens, pagamento e troco) ou Cupom fiscal (NFC-e, quando configurada). Ao cobrar, o cupom sai na impressora térmica e a senha aparece na tela. A escolha fica salva neste computador. Sem cupom não imprime nada, mas o pedido da cozinha continua podendo ser impresso pelo botão Imprimir da senha."
    ],
    [
     "Fechei o caixa e deu diferença. O que faço?",
     "\"Faltou\" quer dizer que você contou menos do que o sistema esperava; \"Sobrou\", mais. Confira se alguma venda foi lançada na forma errada (por exemplo, Pix registrado como dinheiro), se ficou sangria sem registrar ou se há venda ainda pendente de pagamento (pendentes não entram no esperado). O fechamento não pode ser desfeito; anote a explicação na observação. Os últimos fechamentos aparecem no Dashboard do PDV para o administrador."
    ],
    [
     "O que entra no valor esperado do caixa?",
     "Vendas pagas e não canceladas cujo pagamento foi confirmado entre a abertura e o fechamento, separadas por forma (dinheiro, Pix, cartão, outros). O sinal de encomenda conta no dia em que foi confirmado, e a venda dessa encomenda entra só com o restante. No dinheiro somam-se ainda o fundo de troco e os reforços, e saem as sangrias."
    ],
    [
     "Quem vê os indicadores do gestor?",
     "Só administradores da empresa, no Dashboard do PDV. Os números consideram vendas pagas e sem canceladas; o tempo de cozinha aparece quando os pedidos passam por \"Em preparo\" e \"Pronto\" na tela da Cozinha."
    ],
    [
     "Como calculo o troco no caixa?",
     "Escolha Dinheiro e informe quanto o cliente entregou, digitando ou tocando nos valores rápidos (Exato e as notas mais prováveis para o total). O troco aparece na hora; se faltar dinheiro, aparece \"Falta R$ ...\" e a venda não é finalizada. O mesmo cálculo vale ao fechar a conta de uma mesa ou comanda."
    ],
    [
     "Onde altero a chave Pix usada no caixa?",
     "Em Gestão > Pagamentos e Pix. Cada empresa tem a sua chave, com tipo, titular e instituição; o caixa, o catálogo e o QR das mesas usam esses mesmos dados. Nas Configurações do PDV aparece só o resumo e o atalho para essa tela."
    ],
    [
     "A venda do PDV dá baixa no estoque e entra no financeiro?",
     "Sim. Ao confirmar a venda, o sistema calcula os preços no servidor, baixa o estoque global e, se você escolher uma unidade na revisão, também o estoque dessa loja, além de gerar o título no financeiro. Produtos sem controle de estoque não têm baixa automática."
    ],
    [
     "Para que serve a unidade na confirmação da venda?",
     "É opcional. Ao escolher uma unidade/loja, a baixa de estoque fica vinculada a ela; sem escolha, vale apenas o estoque global. A lista mostra somente unidades ativas da sua organização."
    ],
    [
     "Posso tentar confirmar de novo se a conexão falhar?",
     "Sim. Enquanto o carrinho, o desconto e o pagamento forem os mesmos, o PDV reaproveita a mesma chave de segurança e não duplica a venda. Se você alterar os dados, uma nova tentativa gera outra venda."
    ],
    [
     "Como vendo uma pizza meio a meio ou com borda recheada?",
     "Ao clicar no produto com opções, escolha os sabores e a borda (na pizzaria, use também o Montador de pizza no topo do caixa). O PDV calcula o preço pelas regras configuradas no cadastro do produto e guarda a observação do item."
    ]
   ],
   "chaves": "venda caixa balcao carrinho desconto f2 recibo pix opcoes observacao menu voltar navegacao responsivo notebook unidade loja categoria mais vendidos contas abertas mesa comanda atendimento abrir caixa fechar caixa fundo de troco sangria reforco fechamento diferenca de caixa indicadores ticket medio horario de pico gestor pedido de balcao nome do cliente pagar na retirada pagar depois senha cozinha imprimir conta conferencia pre-conta cupom comprovante dividir conta garcom nfc-e nfce cupom fiscal nota fiscal cpf na nota sefaz cupom do cliente sem cupom comprovante de venda adicionais sem cebola f8 lanchonete"
  },
  {
   "id": "pdv-caixa",
   "grupo": "Atendimento",
   "nome": "Frente de caixa",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 13.47,
     "y": 37.78,
     "w": 57.78,
     "h": 7.11,
     "titulo": "Buscar produto (F2)",
     "texto": "Nome, código ou leitor de código de barras."
    },
    {
     "x": 6.67,
     "y": 49,
     "w": 56.04,
     "h": 4.22,
     "titulo": "Categorias",
     "texto": "Mostra só os itens da categoria."
    },
    {
     "x": 42.42,
     "y": 7.61,
     "w": 7.97,
     "h": 4.44,
     "titulo": "Abrir ou fechar o caixa",
     "texto": "Fundo de troco, sangria, reforço e fechamento."
    },
    {
     "x": 6.94,
     "y": 24,
     "w": 64.31,
     "h": 5.78,
     "titulo": "Mesas",
     "texto": "Verde está livre; âmbar tem conta aberta. Toque para ver a conta."
    },
    {
     "x": 17.75,
     "y": 16.67,
     "w": 10.25,
     "h": 6,
     "titulo": "Como o cliente vai receber",
     "texto": "Venda direta, balcão, viagem, mesa, comanda ou delivery."
    },
    {
     "x": 73.96,
     "y": 81.44,
     "w": 25.07,
     "h": 1.5,
     "titulo": "Cupom do cliente",
     "texto": "Sem cupom, comprovante ou NFC-e."
    },
    {
     "x": 0.66,
     "y": 91.67,
     "w": 3.89,
     "h": 6.56,
     "titulo": "Ajustes",
     "texto": "O administrador liga aqui os jeitos de atender."
    }
   ],
   "passos": [
    [
     "Adicione os itens ao carrinho",
     "Use \"Buscar produto\" (nome, código ou código de barras) ou toque numa categoria acima da grade para ver só aqueles itens. A caixa ao lado ordena a grade de A a Z ou por Mais vendidos (com base nas últimas vendas, sem contar as canceladas). Produtos sem foto aparecem com as iniciais, na cor da categoria. Ajuste a quantidade e, se precisar, aplique desconto. Produtos com opções (tamanho, sabor, borda ou adicionais) pedem a escolha antes de entrar no carrinho; produtos simples entram direto. Na lanchonete, as opções aparecem na própria tela, acima da grade, em botões de toque (ex.: Batata M, Coca lata, + Bacon, Sem cebola): toque nas escolhas, escreva uma observação se quiser e toque em \"Adicionar · R$ ...\". Esc ou Cancelar fecha sem adicionar."
    ],
    [
     "Faça o pedido de quem chega no balcão",
     "No topo da Frente de caixa, em \"Como o cliente vai receber\", escolha Balcão (ou Para viagem, Mesa e Comanda, quando ligados nas Configurações). Venda direta continua como sempre: paga e entrega na hora, sem cozinha. Em Balcão aparece o bloco \"Cliente (opcional)\" no carrinho: nome para chamar, telefone e uma observação que vai para a cozinha (ex.: sem cebola). Toque em \"Enviar para a cozinha e cobrar\": o pedido sai pago, com senha de chamada e o nome do cliente na cozinha e no cupom."
    ],
    [
     "Deixe o cliente pagar na retirada",
     "Em Balcão ou Para viagem, informe o nome do cliente e toque em \"Enviar para a cozinha · pagar na retirada\". O pedido continua Balcão ou Para viagem, recebe a senha, vai para a cozinha sem cobrar e fica em Contas abertas como \"Balcão · nome · senha\"; na retirada, abra Contas abertas → essa conta → Fechar conta (com troco). Não precisa ligar a Comanda. O valor só entra no caixa quando a conta é fechada. Se já houver conta aberta com o mesmo nome, o pedido entra nela (o caixa avisa)."
    ],
    [
     "Imprima a conta para o garçom levar à mesa",
     "O cliente pode pedir várias vezes enquanto estiver na mesa: todos os pedidos somam na mesma conta. Quando ele pedir a conta, use um destes caminhos: no caixa, escolha Mesa (ou Comanda) e a mesa; aparece o botão \"Imprimir conta · Mesa X · valor\". Ou abra Contas abertas e toque em \"Imprimir conta\" ao lado da mesa, comanda ou balcão. O garçom também imprime pela tela Mesas & QR, no botão \"Imprimir conta\" da mesa ocupada. Escolha \"Dividir por\" (quantas pessoas, opcional) e toque em Imprimir: sai a Conferência de conta com todos os itens de todos os pedidos, o total e o valor por pessoa. Ao fechar a conta, deixe marcado \"Imprimir comprovante para o cliente\" para sair o comprovante com a forma de pagamento, o valor recebido e o troco. A largura do papel (80 mm ou 58 mm) é a mesma escolhida na Cozinha. Esses cupons não são documento fiscal."
    ],
    [
     "Confira variações e observações no carrinho",
     "Cada combinação de opções fica separada no carrinho com o resumo e a observação do item. Produtos marcados como sem controle de estoque continuam disponíveis mesmo com saldo zero."
    ],
    [
     "Caixa da lanchonete: cardápio, mesas e itens da conta",
     "Na lanchonete o cardápio começa fechado para a tela ficar limpa: toque em \"Abrir cardápio para adicionar itens\" (ou F2) para ver os produtos e em \"Esconder cardápio\" para fechar. O botão no canto do título esconde ou mostra o menu lateral (a escolha fica salva no aparelho). Em Mesa aparece a faixa de mesas: verde é livre e âmbar tem conta aberta, com o total; um toque escolhe a mesa. Com a mesa ou comanda escolhida, o painel \"Já na conta\" mostra, ao lado, todos os pedidos que o cliente já fez, cada um com o botão \"Comanda\" para reimprimir, e os botões \"Imprimir conta\" e \"Fechar conta\". Deixe marcado \"Imprimir comanda ao lançar\" para sair a comanda do pedido no caixa assim que lançar. A tela se ajusta ao computador, tablet e celular."
    ],
    [
     "Escolha o cupom do cliente antes de cobrar",
     "Abaixo da forma de pagamento fica \"Cupom do cliente\": Sem cupom, Comprovante ou Cupom fiscal. Comprovante imprime na térmica, logo após cobrar, os itens com as opções, o total, a forma de pagamento, o valor recebido e o troco, com a senha quando for Balcão ou Para viagem (não é documento fiscal). Cupom fiscal abre a emissão da NFC-e e só fica disponível com a NFC-e configurada em Notas Fiscais → NFC-e (precisa de CNPJ, certificado A1 e CSC). O caixa lembra a última escolha neste computador. Pedidos lançados em mesa, comanda ou \"pagar na retirada\" não imprimem aqui: o comprovante sai ao fechar a conta. Atalho: F5 ou F8 cobra."
    ]
   ],
   "duvidas": [],
   "chaves": "venda caixa balcao carrinho desconto f2 recibo pix opcoes observacao menu voltar navegacao responsivo notebook unidade loja categoria mais vendidos contas abertas mesa comanda atendimento abrir caixa fechar caixa fundo de troco sangria reforco fechamento diferenca de caixa indicadores ticket medio horario de pico gestor pedido de balcao nome do cliente pagar na retirada pagar depois senha cozinha imprimir conta conferencia pre-conta cupom comprovante dividir conta garcom nfc-e nfce cupom fiscal nota fiscal cpf na nota sefaz cupom do cliente sem cupom comprovante de venda adicionais sem cebola f8 lanchonete"
  },
  {
   "id": "caixa-mesa",
   "grupo": "Atendimento",
   "nome": "Mesa no caixa",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 6.94,
     "y": 24,
     "w": 64.31,
     "h": 6,
     "titulo": "Faixa de mesas",
     "texto": "Toque na mesa para abrir a conta dela."
    },
    {
     "x": 16.67,
     "y": 82.94,
     "w": 44.86,
     "h": 4.89,
     "titulo": "Imprimir comanda",
     "texto": "Uma via para cada pedido da mesa."
    },
    {
     "x": 16.67,
     "y": 88.72,
     "w": 22.15,
     "h": 4.89,
     "titulo": "Imprimir conta",
     "texto": "Conferência para o cliente (não é fiscal)."
    },
    {
     "x": 39.38,
     "y": 88.72,
     "w": 22.15,
     "h": 4.89,
     "titulo": "Fechar conta",
     "texto": "Recebe o pagamento; com NFC-e configurada, emite o cupom fiscal."
    }
   ],
   "passos": [
    [
     "Mesas na frente de caixa",
     "As mesas ficam no topo do caixa: verde está livre, âmbar tem conta aberta. Toque na mesa para ver \"Já na conta\", com Imprimir comanda, Imprimir conta (conferência, não fiscal) e Fechar conta. Com a NFC-e configurada em Notas Fiscais, o botão vira \"Fechar + cupom fiscal\"."
    ]
   ],
   "duvidas": [
    [
     "Preciso de uma impressora especial?",
     "Qualquer impressora térmica instalada no computador funciona (papel de 80 mm ou 58 mm). Escolha a largura do papel na tela da cozinha. O cupom sai com a senha, mesa ou comanda, os itens, as observações, o total e o número do pedido (ex.: #4EEE3133), o mesmo mostrado no PDV, na cozinha e em Catálogo & Pedidos."
    ],
    [
     "Dá para imprimir sozinho, sem clicar?",
     "Sim. Ligue \"Impressão automática\" nas configurações. Para imprimir sem a janela do navegador, abra o Chrome com a opção --kiosk-printing e deixe a térmica como impressora padrão. Sem isso, o navegador mostra a janela de impressão a cada pedido."
    ],
    [
     "A senha de chamada reinicia?",
     "Sim, todo dia a numeração volta para 1 (horário de Brasília). Ela só é gerada para Balcão e Para viagem, e pode ser desligada nas configurações."
    ],
    [
     "Como vendo pizza meio a meio?",
     "Com o Tipo de loja \"Pizzaria\", use o quadro \"Montar pizza\" no caixa: escolha \"2 sabores\" e toque nos dois sabores. Se o grupo Sabores estiver como \"cobra pelo mais caro\" no cadastro, o preço é o do sabor mais caro; senão, soma os adicionais de cada sabor."
    ],
    [
     "O pedido pago na entrega baixa o estoque?",
     "Só quando você toca em \"Receber pagamento\" em Pedidos (igual à mesa). Até lá ele vai para a cozinha e pode sair para entrega, mas não entra no caixa nem no estoque."
    ],
    [
     "Qual a diferença entre Mesa e Comanda?",
     "Na Mesa a conta fica presa à mesa cadastrada em Mesas & QR. Na Comanda você digita o número do cartão ou ficha do cliente, sem precisar cadastrar nada. As duas pagam no fim."
    ]
   ],
   "chaves": "lanchonete restaurante balcao viagem mesa comanda delivery senha cozinha impressora termica modalidade conta fechar conta food pizzaria pizza montar pizza sabores meio a meio borda tamanho taxa de entrega pagar na entrega pedido por telefone repetir pedido tipo de loja"
  },
  {
   "id": "pdv-opcoes",
   "grupo": "Atendimento",
   "nome": "Produto com opções",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 6.94,
     "y": 30.67,
     "w": 64.31,
     "h": 40.44,
     "titulo": "Painel de opções",
     "texto": "Escolha tamanho, bebida e adicionais na própria tela. Esc fecha."
    }
   ],
   "passos": [
    [
     "Emita a NFC-e (cupom fiscal) no fim da venda",
     "Com a NFC-e ativada em Notas Fiscais → NFC-e e \"Cupom fiscal\" escolhido no Cupom do cliente, ao concluir uma venda paga (ou fechar a conta de uma mesa, comanda ou balcão) abre a janela \"Emitir NFC-e\": digite o CPF ou CNPJ se o cliente quiser na nota (ou deixe vazio) e toque em \"Emitir e imprimir\". A conta inteira vira um cupom só, com todos os pedidos. Autorizada pela Sefaz, o cupom fiscal com QR Code sai na impressora. Se a Sefaz recusar, aparece o motivo e o botão \"Tentar de novo\". Em Últimas vendas há o botão NFC-e para emitir depois. Enquanto estiver em homologação, o cupom sai com \"SEM VALOR FISCAL\"."
    ],
    [
     "Venda direta",
     "O jeito de sempre: o cliente paga e a venda é finalizada na hora. Não vai para a cozinha. Ideal para bebidas e itens prontos."
    ],
    [
     "Balcão (comer aqui) e Para viagem",
     "O cliente paga na hora e o pedido vai direto para a cozinha com uma senha de chamada (ex.: #23). Quando ficar pronto, chame pela senha."
    ],
    [
     "Mesa e Comanda: paga no fim",
     "Escolha a mesa ou digite o número da comanda e lance os itens quantas vezes precisar. Cada lançamento vai para a cozinha e a mesa passa a aparecer como Ocupada em Mesas & QR. No fim, feche a conta no PDV: o sistema soma tudo, recebe o pagamento e calcula o troco. A mesa volta a Livre quando o último pedido dela é finalizado."
    ],
    [
     "Delivery",
     "Pedidos do catálogo online com entrega seguem o fluxo de Catálogo & Pedidos: aceitar, preparar, saiu para entrega e entregue."
    ],
    [
     "Delivery anotado no caixa (pedido por telefone)",
     "Na Frente de caixa, escolha Delivery. Digite o telefone e tecle Enter: se o cliente já pediu antes, o nome e o endereço aparecem e dá para \"Repetir último pedido\" (com os preços de hoje). Confira a taxa de entrega (vem da configuração e pode ser mudada no pedido). Depois: \"Cobrar agora e enviar\" (pago na hora) ou \"Enviar para a cozinha · pagar na entrega\". No pagar na entrega em dinheiro, o valor recebido vira \"troco para\" do entregador. Em Pedidos, o pedido anda até \"Saiu para entrega\" sem pagamento; na volta do entregador, toque em \"Receber pagamento\" e depois \"Confirmar entrega\"."
    ],
    [
     "Ligue só o que sua loja usa",
     "No botão \"Ajustes\" do PDV, o administrador da empresa escolhe o tipo de loja (Lanchonete/restaurante ou Pizzaria), a taxa de entrega padrão, quais jeitos de atender aparecem (ligue Delivery para anotar entrega no caixa), se usa senha de chamada e como a cozinha recebe os pedidos."
    ],
    [
     "Três opções de cozinha",
     "Tela da cozinha (TV ou tablet em /cozinha), Painel de pedidos (balcão e mesas misturados em Catálogo & Pedidos) e Impressora térmica (cupom de 80 mm ou 58 mm). Use uma, duas ou as três."
    ]
   ],
   "duvidas": [],
   "chaves": "lanchonete restaurante balcao viagem mesa comanda delivery senha cozinha impressora termica modalidade conta fechar conta food pizzaria pizza montar pizza sabores meio a meio borda tamanho taxa de entrega pagar na entrega pedido por telefone repetir pedido tipo de loja"
  },
  {
   "id": "pdv-abrir",
   "grupo": "Atendimento",
   "nome": "Abrir o caixa",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 31.39,
     "y": 42.83,
     "w": 37.22,
     "h": 5.11,
     "titulo": "Fundo de troco",
     "texto": "O dinheiro que já está na gaveta. Pode ser zero."
    },
    {
     "x": 31.39,
     "y": 57.94,
     "w": 37.22,
     "h": 4.89,
     "titulo": "Abrir",
     "texto": "Só existe um caixa aberto por empresa."
    }
   ],
   "passos": [
    [
     "Finalize o pagamento e emita nota se desejar",
     "Escolha a forma de pagamento (Pix, dinheiro, cartão) e revise a venda. No Dinheiro, digite o valor recebido ou toque num valor rápido (Exato, R$ 50, R$ 100...): o troco aparece em destaque e, se o valor não cobrir, aparece \"Falta R$ ...\". No Pix, o QR Code sai com o valor da venda e mostra o recebedor, a instituição e a chave cadastrados em Pagamentos e Pix; toque em \"Mostrar ao cliente\" para ampliar. Sem chave cadastrada, o caixa avisa e o administrador vê o link \"Configurar Pix\". Se houver unidades cadastradas, selecione opcionalmente a unidade/loja que terá o estoque baixado. Ao confirmar, a venda fica paga e finalizada; na lista de vendas você pode clicar no ícone de NFS-e."
    ]
   ],
   "duvidas": [],
   "chaves": "venda caixa balcao carrinho desconto f2 recibo pix opcoes observacao menu voltar navegacao responsivo notebook unidade loja categoria mais vendidos contas abertas mesa comanda atendimento abrir caixa fechar caixa fundo de troco sangria reforco fechamento diferenca de caixa indicadores ticket medio horario de pico gestor pedido de balcao nome do cliente pagar na retirada pagar depois senha cozinha imprimir conta conferencia pre-conta cupom comprovante dividir conta garcom nfc-e nfce cupom fiscal nota fiscal cpf na nota sefaz cupom do cliente sem cupom comprovante de venda adicionais sem cebola f8 lanchonete"
  },
  {
   "id": "pdv-turno",
   "grupo": "Atendimento",
   "nome": "Caixa do turno",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 31.39,
     "y": 65.89,
     "w": 18.33,
     "h": 4.89,
     "titulo": "Sangria",
     "texto": "Dinheiro que sai da gaveta. Não passa do valor esperado."
    },
    {
     "x": 50.28,
     "y": 65.89,
     "w": 18.33,
     "h": 4.89,
     "titulo": "Reforço",
     "texto": "Troco que entra na gaveta."
    },
    {
     "x": 50.28,
     "y": 71.67,
     "w": 18.33,
     "h": 4.89,
     "titulo": "Fechar caixa",
     "texto": "Leva à conferência por forma de pagamento."
    }
   ],
   "passos": [
    [
     "Abra o caixa no começo do turno",
     "No topo da Frente de caixa, toque em \"Abrir caixa\" e informe o fundo de troco (o dinheiro que já está na gaveta). O botão fica verde com \"Caixa aberto desde HH:MM\". Só pode haver um caixa aberto por empresa. Vender continua funcionando com o caixa fechado; abrir o caixa serve para conferir o turno."
    ]
   ],
   "duvidas": [],
   "chaves": "venda caixa balcao carrinho desconto f2 recibo pix opcoes observacao menu voltar navegacao responsivo notebook unidade loja categoria mais vendidos contas abertas mesa comanda atendimento abrir caixa fechar caixa fundo de troco sangria reforco fechamento diferenca de caixa indicadores ticket medio horario de pico gestor pedido de balcao nome do cliente pagar na retirada pagar depois senha cozinha imprimir conta conferencia pre-conta cupom comprovante dividir conta garcom nfc-e nfce cupom fiscal nota fiscal cpf na nota sefaz cupom do cliente sem cupom comprovante de venda adicionais sem cebola f8 lanchonete"
  },
  {
   "id": "pdv-fechar",
   "grupo": "Atendimento",
   "nome": "Fechar o caixa",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 47.8,
     "y": 25.44,
     "w": 19.91,
     "h": 5.11,
     "titulo": "Valor contado",
     "texto": "Digite o que você contou; a diferença aparece na hora."
    },
    {
     "x": 31.39,
     "y": 79.39,
     "w": 37.22,
     "h": 5.11,
     "titulo": "Observação",
     "texto": "Explique qualquer diferença antes de fechar."
    }
   ],
   "passos": [
    [
     "Registre sangria e reforço",
     "Com o caixa aberto, toque no botão verde e use \"Sangria\" quando tirar dinheiro da gaveta (depósito, pagamento de motoboy) ou \"Reforço\" quando colocar mais troco. Informe o valor e o motivo. A sangria não pode passar do dinheiro esperado na gaveta. O painel mostra a conta: fundo de troco + vendas em dinheiro + reforços − sangrias."
    ]
   ],
   "duvidas": [],
   "chaves": "venda caixa balcao carrinho desconto f2 recibo pix opcoes observacao menu voltar navegacao responsivo notebook unidade loja categoria mais vendidos contas abertas mesa comanda atendimento abrir caixa fechar caixa fundo de troco sangria reforco fechamento diferenca de caixa indicadores ticket medio horario de pico gestor pedido de balcao nome do cliente pagar na retirada pagar depois senha cozinha imprimir conta conferencia pre-conta cupom comprovante dividir conta garcom nfc-e nfce cupom fiscal nota fiscal cpf na nota sefaz cupom do cliente sem cupom comprovante de venda adicionais sem cebola f8 lanchonete"
  },
  {
   "id": "pizzaria",
   "grupo": "Atendimento",
   "nome": "Montador de pizza",
   "rota": "/caixa",
   "quem": "Caixa",
   "pontos": [
    {
     "x": 7.85,
     "y": 39.06,
     "w": 7.64,
     "h": 4.44,
     "titulo": "Tamanho",
     "texto": "Define o preço base."
    },
    {
     "x": 7.85,
     "y": 57.06,
     "w": 11.22,
     "h": 4.89,
     "titulo": "Sabores",
     "texto": "De 1 a 4 sabores; cada um mostra a fração."
    },
    {
     "x": 55.9,
     "y": 61.94,
     "w": 13.61,
     "h": 4.89,
     "titulo": "Adicionar ao pedido",
     "texto": "O preço é conferido de novo pelo servidor."
    }
   ],
   "passos": [
    [
     "Pizzaria: montador de pizza",
     "Em Ajustes do PDV → Lanchonete, escolha Tipo de loja \"Pizzaria\". Os produtos com as opções Tamanho e Sabores (modelo \"Pizza\" no cadastro do produto) aparecem no quadro \"Montar pizza\" no topo do caixa: escolha o tamanho, Inteira ou 2/3/4 sabores, os sabores (cada um mostra 1/2, 1/3...) e a borda, e toque em \"Adicionar ao pedido\". O preço segue a regra do cadastro (ex.: cobra pelo sabor mais caro) e é conferido de novo pelo servidor."
    ],
    [
     "Ligue só o que sua loja usa",
     "No botão \"Ajustes\" do PDV, o administrador da empresa escolhe o tipo de loja (Lanchonete/restaurante ou Pizzaria), a taxa de entrega padrão, quais jeitos de atender aparecem (ligue Delivery para anotar entrega no caixa), se usa senha de chamada e como a cozinha recebe os pedidos."
    ]
   ],
   "duvidas": [],
   "chaves": "lanchonete restaurante balcao viagem mesa comanda delivery senha cozinha impressora termica modalidade conta fechar conta food pizzaria pizza montar pizza sabores meio a meio borda tamanho taxa de entrega pagar na entrega pedido por telefone repetir pedido tipo de loja"
  },
  {
   "id": "pedidos",
   "grupo": "Atendimento",
   "nome": "Catálogo & Pedidos",
   "rota": "/pedidos",
   "quem": "Atendimento",
   "pontos": [
    {
     "x": 18.4,
     "y": 32.03,
     "w": 3.92,
     "h": 3.56,
     "titulo": "Período",
     "texto": "Hoje, 7 dias, 30 dias ou tudo."
    },
    {
     "x": 25.44,
     "y": 40.14,
     "w": 8.97,
     "h": 4,
     "titulo": "Status",
     "texto": "Cada botão mostra a quantidade daquele status."
    },
    {
     "x": 19.79,
     "y": 94.03,
     "w": 22.45,
     "h": 4,
     "titulo": "Confirmar Pix recebido",
     "texto": "Só depois de ver o valor no app do banco."
    },
    {
     "x": 46.83,
     "y": 88.92,
     "w": 22.45,
     "h": 4,
     "titulo": "Marcar pronto",
     "texto": "Avança o pedido."
    },
    {
     "x": 19.79,
     "y": 98.92,
     "w": 22.45,
     "h": 1.08,
     "titulo": "Cancelar",
     "texto": "Pede o motivo."
    }
   ],
   "passos": [
    [
     "Acompanhe pedidos em um painel único",
     "Pedidos do catálogo online, PDV, balcão, delivery, viagem, mesas e comandas aparecem juntos, atualizados em tempo real, agora dentro do menu principal do sistema. No celular, os status ficam numa linha que desliza para o lado e os demais filtros (canal, modalidade, só mesas) ficam em \"Mais filtros\". Cada pedido mostra a etiqueta do jeito de atender (Balcão, Viagem, Mesa, Comanda, Delivery) e a senha de chamada quando houver. Use os filtros de status, canal e modalidade, \"Só mesas e comandas\" e \"Mostrar balcão e mesas\" para encontrar cada atendimento. A tela abre em \"Hoje\" (pedidos de hoje e os que ainda estão em aberto, como uma mesa aberta desde ontem); troque para 7 dias, 30 dias ou Tudo para ver o histórico. Cada botão de status mostra quantos pedidos tem. No computador, a visão \"Colunas\" separa Novos, Em preparo e Prontos e entrega, como na cozinha; \"Lista\" mostra os cards um embaixo do outro."
    ],
    [
     "Abra a cozinha e imprima pedidos",
     "Com a tela da cozinha ligada, use \"Abrir tela da cozinha\" para acompanhar o preparo numa TV ou tablet. Com a impressora térmica ligada nas configurações do PDV, cada pedido ganha o botão \"Imprimir\"."
    ],
    [
     "Avance o atendimento até a conclusão",
     "Pedidos pendentes aguardam confirmação: use \"Aceitar pedido\" para confirmar pagamento e baixar estoque. Depois siga \"Marcar pronto\", \"Saiu para entrega\" (quando for delivery) e \"Confirmar entrega\", ou \"Finalizar\" para retirada e consumo local. Cancelamentos pedem o motivo."
    ],
    [
     "Escolha como o cliente paga no catálogo",
     "Em \"Pagamento no catálogo\", no topo de Catálogo & Pedidos, marque as formas aceitas: Pix, Dinheiro e Cartão (na entrega ou retirada). Depois de configurado, o bloco fica recolhido mostrando só o resumo; toque em \"Editar\" para mudar. Se o Pix estiver ligado sem chave Pix, aparece o botão \"Cadastrar chave Pix\", que abre a tela Pagamentos e Pix. O cliente escolhe uma ao finalizar o pedido. No Pix, o catálogo gera o QR Code com o valor do pedido usando a chave Pix da empresa; no Dinheiro, o cliente pode informar \"troco para\", que aparece no pedido."
    ],
    [
     "Receba encomendas com data de retirada",
     "No bloco \"Data de retirada no catálogo\", no topo de Catálogo & Pedidos, toque em \"Editar\" e escolha Não usar, Opcional ou Obrigatório, além da antecedência mínima (por exemplo, 1 dia antes). O cliente passa a escolher o dia e o horário em que vai retirar ou receber o pedido. No painel, o pedido ganha a etiqueta \"Retirada: sex, 25/12 às 15:00\" (amarela se for hoje, vermelha se já passou), que também aparece na tela da cozinha, no cupom impresso e na página de acompanhamento do cliente. Para pedidos por telefone ou WhatsApp, use \"Definir data de retirada\" no próprio pedido."
    ],
    [
     "Cobre sinal nas encomendas",
     "No mesmo bloco \"Data de retirada no catálogo\", escolha em \"Sinal da encomenda\" quanto o cliente paga antes: Sem sinal, 30%, 50% ou 100%. O sinal vale para pedidos com data de retirada. O cliente vê o valor do sinal e do restante ao pedir, e a página do pedido mostra o Pix do sinal com o botão \"Já paguei o sinal\". No painel, o pedido mostra a etiqueta \"Sinal R$ ... aguardando\" e o botão \"Confirmar sinal\". Ao confirmar, o sinal entra no Financeiro como \"Sinal de encomenda\" e, ao aceitar o pedido ou receber o pagamento, o sistema registra só o restante. Cancelar o pedido estorna o sinal no Financeiro."
    ],
    [
     "Confira o Pix quando o cliente avisar",
     "Esta é a tela do caixa para pedidos online. Quando o cliente toca em \"Já paguei\", o painel toca um alerta, mostra um aviso amarelo e o pedido ganha a etiqueta \"Cliente informou Pix: confira\". Veja no app do banco se o valor caiu e clique em \"Confirmar Pix recebido\": o pedido é pago, baixa o estoque e vai para o preparo."
    ],
    [
     "Consulte o histórico legado sem editar",
     "Pedidos antigos preservados aparecem na seção \"Histórico legado\" em modo somente leitura, separados das vendas unificadas."
    ]
   ],
   "duvidas": [
    [
     "Como compartilho meu catálogo com clientes?",
     "No painel de Pedidos, use o botão \"Ver Catálogo\" ou copie o link público exibido para a sua organização e envie aos clientes."
    ],
    [
     "Os pedidos do cardápio chegam com as opções escolhidas?",
     "Sim. O pedido enviado pelo cliente chega no painel de Pedidos com o resumo das opções e as observações de cada item. Ele permanece pendente até a confirmação e pode ser aceito no próprio painel ou no PDV."
    ],
    [
     "Qual a diferença entre os status dos pedidos?",
     "Pendente/Aguardando confirmação é um pedido ainda não aceito e sem baixa de estoque. Em preparo, Pronto, Em entrega, Entregue e Finalizado seguem o andamento operacional; Cancelado encerra o pedido e restaura o estoque quando já havia sido baixado."
    ],
    [
     "Os pedidos de balcão e mesa sumiram do painel. Por quê?",
     "Quando a opção \"Painel de pedidos\" da cozinha está desligada nas configurações, o painel começa sem os pedidos de balcão, viagem, mesa e comanda. Marque \"Mostrar balcão e mesas\" para vê-los."
    ],
    [
     "Qual é a tela do caixa para os pedidos do catálogo?",
     "É Catálogo & Pedidos (/pedidos). Deixe-a aberta no computador do caixa: pedidos novos e avisos de Pix pago chegam em tempo real, com som. Vendas no balcão continuam no PDV."
    ],
    [
     "Como recebo encomendas para outro dia (bolos, tortas)?",
     "Ligue a \"Data de retirada no catálogo\" em Catálogo & Pedidos, como Opcional ou Obrigatório, e defina a antecedência mínima. O cliente escolhe o dia e o horário ao finalizar o pedido, e o sistema recusa datas antes da antecedência. O pedido mostra a data no painel, na cozinha e no cupom; dá para alterar ou remover em \"Alterar data de retirada\"."
    ],
    [
     "Como cobro sinal de 50% na encomenda?",
     "Em Catálogo & Pedidos, no bloco \"Data de retirada no catálogo\", toque em Editar e escolha \"Sinal de 50%\" em \"Sinal da encomenda\". Pedidos com data de retirada passam a pedir o sinal por Pix. Quando o dinheiro cair, clique em \"Confirmar sinal\" no pedido: ele entra no Financeiro e a etiqueta mostra o restante. Depois, \"Aceitar pedido\" ou \"Receber pagamento\" registra só o restante."
    ],
    [
     "Como o cliente acompanha o pedido?",
     "Depois de finalizar, o cliente vai para a página \"Pedido #...\" (/pedido/...), que se atualiza sozinha: recebido, em preparo, pronto (ou saiu para entrega) e entregue, além da situação do pagamento. Ele pode guardar o link ou tocar em \"Acompanhar pedido\". O Pix é confirmado pelo caixa: o \"Já paguei\" só avisa a loja."
    ],
    [
     "O que é o Histórico legado?",
     "São pedidos antigos anteriores ao painel unificado. Eles ficam visíveis apenas para consulta, sem botões de alteração, enquanto os pedidos novos usam o fluxo unificado."
    ]
   ],
   "chaves": "catalogo cardapio pizzaria opcoes pedido relatorio exportar vendas delivery retirada status cozinha entrega balcao mesa qr comanda senha imprimir viagem pix pagamento troco dinheiro cartao caixa acompanhar ja paguei encomenda agendamento data de retirada bolo sinal entrada adiantamento 50%"
  },
  {
   "id": "cozinha",
   "grupo": "Atendimento",
   "nome": "Cozinha",
   "rota": "/cozinha",
   "quem": "Cozinha",
   "pontos": [
    {
     "x": 72.23,
     "y": 1.33,
     "w": 8.53,
     "h": 4.89,
     "titulo": "Ativar som",
     "texto": "Toque uma vez por turno, ou o aviso não toca."
    },
    {
     "x": 84.93,
     "y": 1.33,
     "w": 8.07,
     "h": 4.89,
     "titulo": "Tela cheia",
     "texto": "Para TV ou tablet."
    },
    {
     "x": 2.64,
     "y": 30,
     "w": 28.61,
     "h": 6.22,
     "titulo": "Aceitar e preparar",
     "texto": "Move o pedido para Em preparo."
    },
    {
     "x": 35.69,
     "y": 29.92,
     "w": 28.61,
     "h": 6.22,
     "titulo": "Pronto",
     "texto": "Hora de chamar a senha ou o garçom."
    },
    {
     "x": 90.86,
     "y": 30,
     "w": 6.5,
     "h": 6.22,
     "titulo": "Servido",
     "texto": "Tira da tela; a conta da mesa continua aberta."
    }
   ],
   "passos": [
    [
     "Abra a tela na TV ou tablet",
     "No menu, clique em \"Cozinha\" (ou em \"Abrir tela da cozinha\" em Catálogo & Pedidos). A tela abre sem o menu lateral para caber melhor. Use \"Tela cheia\" para ocupar o monitor todo e \"Sair\" para voltar aos pedidos."
    ],
    [
     "Ative o som",
     "Toque em \"Ativar som\" uma vez: o navegador só libera áudio depois de um toque. A cada pedido novo toca um aviso curto e o card pisca em azul."
    ],
    [
     "Avance o pedido com um toque",
     "Em Novos, toque em \"Aceitar e preparar\". Em Em preparo, toque em \"Pronto\". Em Prontos, toque em \"Entregue\" (ou \"Saiu para entrega\" no delivery)."
    ],
    [
     "Fique de olho no tempo",
     "O cronômetro de cada pedido fica amarelo depois de 10 minutos e vermelho depois de 20. Os pedidos mais antigos aparecem primeiro."
    ],
    [
     "Mesa e comanda pagam no fim",
     "Pedidos de mesa ou comanda só são finalizados depois do pagamento no caixa. Quando já foram servidos, toque em \"Servido\" para tirá-los da tela; a conta continua aberta. Se a conta for fechada com o pedido ainda em preparo, o card mostra \"Conta paga\": é só terminar e servir."
    ],
    [
     "Imprima o cupom",
     "Com a impressora térmica ligada nas configurações, cada card ganha o botão \"Imprimir\". Escolha o papel de 80 mm ou 58 mm no topo da tela."
    ]
   ],
   "duvidas": [
    [
     "Apareceu \"A tela da cozinha está desligada\". O que faço?",
     "O administrador desligou essa opção. Clique em \"Ativar nas configurações\" e ligue \"Tela da cozinha\" nas configurações do PDV."
    ],
    [
     "Os pedidos aparecem sozinhos?",
     "Sim. A tela recebe os pedidos ao vivo. Se a conexão ao vivo não estiver disponível, ela atualiza sozinha a cada 10 segundos enquanto estiver aberta."
    ],
    [
     "Tocar em \"Entregue\" deu erro de pagamento. Por quê?",
     "É um pedido de mesa ou comanda que ainda não foi pago. Feche a conta no PDV ou use \"Receber pagamento\" em Catálogo & Pedidos. Para só limpar a tela, toque em \"Servido\"."
    ],
    [
     "Como imprimir automaticamente cada pedido novo?",
     "Ligue \"Impressão automática\" nas configurações. Para sair direto na térmica sem a janela do navegador, use o Chrome com a opção --kiosk-printing e a térmica como impressora padrão."
    ]
   ],
   "chaves": "cozinha kds tv tablet preparo pronto senha impressora termica cupom som tela cheia lanchonete"
  },
  {
   "id": "mesas",
   "grupo": "Atendimento",
   "nome": "Mesas & QR",
   "rota": "/mesas",
   "quem": "Atendimento e gestor",
   "pontos": [
    {
     "x": 89.47,
     "y": 11.35,
     "w": 8.59,
     "h": 4.42,
     "titulo": "Nova mesa",
     "texto": "Cria a mesa e o QR dela."
    },
    {
     "x": 76.03,
     "y": 11.35,
     "w": 12.74,
     "h": 4.42,
     "titulo": "Imprimir todos os QR",
     "texto": "Quatro cartões por folha, só mesas com QR ativo."
    },
    {
     "x": 32.96,
     "y": 31.84,
     "w": 8.4,
     "h": 3.78,
     "titulo": "Filtro do salão",
     "texto": "Livres, ocupadas ou reservadas."
    },
    {
     "x": 19.24,
     "y": 52.09,
     "w": 6.83,
     "h": 4.42,
     "titulo": "Ver QR",
     "texto": "Abre o código para imprimir ou testar."
    },
    {
     "x": 19.24,
     "y": 57.39,
     "w": 7.56,
     "h": 4.42,
     "titulo": "Novo QR",
     "texto": "Invalida o cartão já impresso."
    }
   ],
   "passos": [
    [
     "Cadastre suas mesas",
     "Clique em \"Nova mesa\", informe um nome ou número (ex.: Mesa 1, Varanda 3) e salve. O sistema gera um token exclusivo para o QR Code."
    ],
    [
     "Imprima e posicione o QR Code",
     "Clique em \"Ver QR\" e depois em \"Imprimir QR\" para gerar um cartão com o nome da mesa e o código. Para imprimir tudo de uma vez, use \"Imprimir todos os QR\": sai uma folha com 4 cartões por página, só das mesas com QR ativo."
    ],
    [
     "Deixe o catálogo online ligado",
     "Os QR Codes abrem o catálogo online. Se ele estiver desligado, a tela de Mesas mostra um aviso amarelo. Clique em \"Ativar catálogo\" para abrir as Configurações do PDV e ligá-lo."
    ],
    [
     "Acompanhe o status e os pedidos",
     "Use os filtros Todas, Livres, Ocupadas e Reservadas para ver o salão. A tela se atualiza sozinha a cada 20 segundos enquanto estiver aberta. A mesa fica Ocupada ao receber um pedido, mostra há quanto tempo foi o último pedido e quantos estão abertos, e volta sozinha para Livre quando o último pedido aberto é finalizado ou cancelado."
    ],
    [
     "Atenda o pedido da mesa",
     "Em Catálogo & Pedidos, os pedidos de mesa têm uma etiqueta roxa com o nome da mesa e os de comanda uma etiqueta azul com o número; o filtro \"Só mesas e comandas\" mostra só eles. Clique em \"Aceitar pedido\" para mandar para o preparo (ou acompanhe na tela da Cozinha). O pagamento é feito no fim, em \"Receber pagamento\", antes de finalizar. Se o cliente pagou pelo Pix no celular, o botão aparece como \"Confirmar Pix recebido\"."
    ],
    [
     "Feche a conta da mesa ou comanda",
     "No PDV, a equipe também lança pedidos na mesa ou numa comanda (número do cartão do cliente). As contas abertas somam todos os pedidos que o cliente fez durante a permanência. Quando ele pedir a conta, o garçom toca em \"Imprimir conta\" no cartão da mesa (mostra quantos pedidos e o total), escolhe se quer dividir por pessoas e imprime a conferência para levar à mesa. Ao fechar, o sistema recebe o pagamento de tudo de uma vez, calcula o troco e libera a mesa."
    ],
    [
     "Controle a disponibilidade do QR",
     "Use \"Desativar QR\" para impedir novos pedidos por uma mesa sem excluí-la. \"Novo QR\" invalida o código anterior e gera outro token. Cadastrar, editar, desativar, gerar novo QR e excluir mesas aparece só para o dono/gestor; o garçom vê as mesas, mostra o QR e imprime a conta."
    ]
   ],
   "duvidas": [
    [
     "Como o cliente faz um pedido pela mesa?",
     "Ao escanear o QR Code, o cliente abre o catálogo da sua organização já vinculado à mesa. Ele escolhe os itens, informa o nome, escolhe a forma de pagamento (as marcadas em Pagamentos e Pix) e envia. No Pix, aparecem o QR Code, a chave, o recebedor e os botões de copiar; depois de pagar ele toca em \"Já paguei\". Em Dinheiro ou Cartão, paga ao atendente ao fechar a conta. Em seguida abre a página do pedido, com o número, a mesa, as etapas (Pedido recebido, Aguardando confirmação do pagamento quando for Pix, Em preparação, Pronto, Concluído) atualizadas sozinhas, o botão \"Copiar link do pedido\" e \"Pedir mais itens\" para pedir de novo na mesma mesa."
    ],
    [
     "Apareceu \"Já existe uma mesa com esse nome\". O que faço?",
     "Cada mesa precisa de um nome único na organização. Use outro nome ou número, como Mesa 12 ou Varanda 3."
    ],
    [
     "O cliente vê \"Este QR Code não está mais ativo\". Por quê?",
     "O QR daquela mesa foi desativado ou trocado por \"Novo QR\". Ative o QR da mesa ou imprima o código atual em \"Ver QR\"."
    ],
    [
     "O QR Code de uma mesa pode ser desativado?",
     "Sim. Desative o QR na tela de Mesas para bloquear novos pedidos daquela mesa. O histórico de pedidos já registrados permanece disponível."
    ],
    [
     "A mesa volta para Livre sozinha?",
     "Sim. Quando o último pedido aberto da mesa é finalizado ou cancelado em Catálogo & Pedidos, ela volta para Livre automaticamente. Se a mesa tiver mais de um pedido em andamento, continua Ocupada até todos terminarem. Mesas marcadas como Reservada não mudam sozinhas. Evite renomear uma mesa com pedidos abertos: o vínculo é feito pelo nome."
    ],
    [
     "Preciso atualizar a tela para ver a mesa mudar de status?",
     "Não. Com a marca verde \"Ao vivo\" no topo de Mesas & QR, a tela muda sozinha quando chega pedido, a conta é fechada ou a mesa é liberada, e cada mesa ocupada mostra há quanto tempo está assim. Se aparecer \"Atualização automática\", a conexão ao vivo caiu e a tela se atualiza a cada 20 segundos."
    ],
    [
     "Perdi o QR Code impresso. Como faço?",
     "Abra \"Ver QR\" novamente na tela de Mesas e imprima o mesmo código. Se precisar invalidar o antigo, use \"Novo QR\" e imprima o novo."
    ]
   ],
   "chaves": "mesa mesas qr qrcode salao consumo catalogo pedido garcom cozinha comanda conta fechar conta"
  },
  {
   "id": "catalogo",
   "grupo": "Atendimento",
   "nome": "Catálogo do cliente",
   "rota": "/catalogo/…",
   "quem": "Cliente final",
   "pontos": [
    {
     "x": 31.81,
     "y": 47.7,
     "w": 6.62,
     "h": 4.89,
     "titulo": "Adicionar",
     "texto": "Itens com opções abrem a escolha antes."
    }
   ],
   "passos": [
    [
     "Publique seu cardápio no catálogo online",
     "Produtos marcados para exibir no cardápio aparecem no link público. Itens com opções mostram o preço inicial e abrem a escolha de tamanhos, sabores, bordas ou adicionais antes de entrar no carrinho; o valor final é validado pelo servidor no envio do pedido."
    ]
   ],
   "duvidas": [],
   "chaves": "catalogo cardapio pizzaria opcoes pedido relatorio exportar vendas delivery retirada status cozinha entrega balcao mesa qr comanda senha imprimir viagem pix pagamento troco dinheiro cartao caixa acompanhar ja paguei encomenda agendamento data de retirada bolo sinal entrada adiantamento 50%"
  },
  {
   "id": "pedido-cliente",
   "grupo": "Atendimento",
   "nome": "Acompanhar pedido",
   "rota": "/pedido/…",
   "quem": "Cliente final",
   "pontos": [
    {
     "x": 35.35,
     "y": 61.89,
     "w": 29.31,
     "h": 4.44,
     "titulo": "Pagar com Pix",
     "texto": "Copia a chave ou lê o QR. Depois toque em \"Já paguei\", logo abaixo: isso avisa o caixa, que confere antes de confirmar."
    },
    {
     "x": 34.44,
     "y": 10.67,
     "w": 31.11,
     "h": 4.89,
     "titulo": "Situação do pedido",
     "texto": "Muda sozinha quando a loja avança o pedido."
    }
   ],
   "passos": [
    [
     "Confirme o Pix ao receber",
     "Quando o cliente paga e toca em \"Já paguei\", o pedido mostra \"Cliente informou Pix: confira\" em Catálogo & Pedidos. Confira no app do banco e clique em \"Confirmar Pix recebido\". O sistema nunca marca como pago sozinho."
    ]
   ],
   "duvidas": [],
   "chaves": "catalogo cardapio pizzaria opcoes pedido relatorio exportar vendas delivery retirada status cozinha entrega balcao mesa qr comanda senha imprimir viagem pix pagamento troco dinheiro cartao caixa acompanhar ja paguei encomenda agendamento data de retirada bolo sinal entrada adiantamento 50%"
  },
  {
   "id": "produtos",
   "grupo": "Estoque",
   "nome": "Produtos",
   "rota": "/produtos",
   "quem": "Estoque",
   "pontos": [
    {
     "x": 89.24,
     "y": 11.35,
     "w": 8.82,
     "h": 4.42,
     "titulo": "Novo produto",
     "texto": "Cadastro com preço, custo, mínimo e unidade."
    },
    {
     "x": 78.9,
     "y": 11.35,
     "w": 9.64,
     "h": 4.42,
     "titulo": "Entrada / saída",
     "texto": "Único jeito de mudar a quantidade depois de salvo."
    },
    {
     "x": 38.33,
     "y": 18.43,
     "w": 19.17,
     "h": 14.75,
     "titulo": "No mínimo ou abaixo",
     "texto": "Abre a lista de compra."
    },
    {
     "x": 86.15,
     "y": 54.77,
     "w": 6,
     "h": 3.22,
     "titulo": "Histórico",
     "texto": "Saldo antes e depois, quem fez e quando."
    },
    {
     "x": 67.87,
     "y": 11.35,
     "w": 10.33,
     "h": 4.42,
     "titulo": "Importar planilha",
     "texto": "CSV com a coluna nome; as outras são opcionais."
    }
   ],
   "passos": [
    [
     "Importe produtos de uma planilha",
     "Clique em \"Importar planilha\", baixe o modelo ou use sua planilha com a coluna nome (código, categoria, marca, unidade, preço, custo, estoque e mínimo são opcionais) salva como CSV. Produtos com o mesmo código ou nome são pulados e o estoque inicial entra no histórico."
    ],
    [
     "Filtre o que precisa de atenção",
     "Use os filtros da tabela para ver itens no mínimo ou abaixo, sem estoque ou com lote vencendo."
    ]
   ],
   "duvidas": [
    [
     "Como funciona o alerta de estoque baixo?",
     "Sempre que a quantidade ficar igual ou menor que o estoque mínimo configurado, o item aparece como \"Comprar\", entra no cartão \"No mínimo ou abaixo\" e na Lista de compra (Relatórios), que sugere quanto comprar para voltar ao dobro do mínimo."
    ],
    [
     "Por que não consigo mais digitar o estoque no cadastro do produto?",
     "Para cada mudança ficar registrada com motivo e responsável. Use Entrada, Saída, Perda ou Ajuste (botão Entrada / saída) ou faça um Inventário. No produto novo, o estoque inicial entra no histórico como Saldo inicial."
    ],
    [
     "Errei uma entrada. Como desfaço?",
     "O histórico não pode ser apagado. Registre uma Saída (ou um Ajuste, se você for administrador ou gestor) com a observação do motivo. As duas linhas ficam no histórico."
    ],
    [
     "Como funciona o custo médio?",
     "Na entrada com custo informado, o novo custo do produto é a média ponderada entre o que já havia em estoque e o que entrou. Ex.: 4 un a R$ 6,49 + 24 un a R$ 6,29 = custo médio de R$ 6,32."
    ],
    [
     "Cada empresa vê só o seu estoque?",
     "Sim. Produtos, movimentações, fornecedores e inventários são separados por empresa; ninguém de outra empresa vê ou altera os seus dados."
    ],
    [
     "Como montar um cardápio de pizzaria com tamanhos, sabores e bordas?",
     "Edite o produto, ative \"Exibir no cardápio online\" e use o botão \"Pizza completa\" para criar Tamanho (escolha única obrigatória, regra de maior valor), Sabores (múltiplo com limite de escolhas), Borda e Adicionais. Ajuste os valores de cada opção. O catálogo e o PDV passam a pedir as opções antes de adicionar o item."
    ],
    [
     "De onde vêm as categorias e marcas do produto?",
     "O formulário carrega as categorias e marcas cadastradas para a sua organização e as globais do sistema, além das que já aparecem nos produtos. Você pode digitar uma nova categoria ou marca diretamente no campo."
    ],
    [
     "Preciso controlar estoque de produtos feitos na hora?",
     "Não. Desmarque \"Controlar estoque no cardápio e no PDV\" no cadastro do produto para vender mesmo com saldo zero e não gerar baixa automática."
    ]
   ],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "produto-novo",
   "grupo": "Estoque",
   "nome": "Cadastro de produto",
   "rota": "/produtos",
   "quem": "Estoque",
   "pontos": [
    {
     "x": 24.79,
     "y": 51.65,
     "w": 24.72,
     "h": 1.65,
     "titulo": "Estoque inicial",
     "texto": "Só vale no cadastro; depois use Entrada ou Saída."
    },
    {
     "x": 50.49,
     "y": 51.65,
     "w": 24.72,
     "h": 1.65,
     "titulo": "Estoque mínimo",
     "texto": "Abaixo dele o produto entra na lista de compra."
    },
    {
     "x": 24.79,
     "y": 69.11,
     "w": 50.42,
     "h": 2.08,
     "titulo": "Dados fiscais",
     "texto": "NCM, CFOP e CSOSN. Em branco, vale o padrão da empresa."
    }
   ],
   "passos": [
    [
     "Cadastre um produto em \"+ Novo Produto\"",
     "Informe nome, código, categoria, marca, preço de venda, custo, estoque inicial, estoque mínimo, fornecedor principal e a sigla da unidade (UN, CX, KG etc.). Depois de salvo, a quantidade só muda por Entrada, Saída ou Inventário, para nada sumir sem registro. As categorias e marcas cadastradas na empresa já aparecem como sugestões."
    ],
    [
     "Adicione a imagem do produto",
     "Envie uma imagem do seu computador ou celular (até 5 MB), cole uma URL ou use \"Buscar online\" para pesquisar imagens no Openverse. A imagem escolhida aparece na lista de produtos e no catálogo público."
    ],
    [
     "Preencha descrição e disponibilidade no cardápio",
     "A descrição aparece no catálogo online. Use \"Exibir no cardápio online\" para ocultar itens sem excluir o cadastro e \"Controlar estoque\" para definir se a venda baixa o saldo."
    ],
    [
     "Monte as opções do cardápio",
     "Na seção \"Opções do cardápio\", use \"Pizza completa\" para adicionar de uma vez Tamanho, Sabores, Borda e Adicionais, ou adicione grupos individuais. Defina se o grupo é obrigatório, a quantidade mínima e máxima, e se o preço soma as escolhas ou cobra o maior valor. Para preço por tamanho, deixe o preço do produto em 0 e informe o valor em cada opção."
    ],
    [
     "Informe os dados fiscais quando for emitir NFC-e",
     "No cadastro do produto, expanda \"Dados fiscais da NFC-e (opcional)\" e informe NCM (8 dígitos), CFOP e CSOSN. Em branco, vale o padrão configurado em Notas Fiscais → NFC-e. Confirme os códigos com seu contador."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "estoque-mov",
   "grupo": "Estoque",
   "nome": "Entrada e saída",
   "rota": "/produtos",
   "quem": "Estoque",
   "pontos": [
    {
     "x": 26.88,
     "y": 45.37,
     "w": 14.86,
     "h": 4.93,
     "titulo": "Quantidade",
     "texto": "Aceita decimais, como 1,5 kg."
    },
    {
     "x": 26.88,
     "y": 53.95,
     "w": 14.86,
     "h": 4.78,
     "titulo": "Fornecedor",
     "texto": "Vem da aba Fornecedores."
    },
    {
     "x": 58.26,
     "y": 53.95,
     "w": 14.86,
     "h": 4.93,
     "titulo": "Validade",
     "texto": "Alimenta o aviso de lote vencendo."
    },
    {
     "x": 51.46,
     "y": 24.83,
     "w": 2.45,
     "h": 1.97,
     "titulo": "O que aconteceu",
     "texto": "Saída e perda exigem permissão; ajuste, só administrador ou gestor."
    }
   ],
   "passos": [
    [
     "Registre entradas e saídas",
     "Clique em \"Entrada / saída\" no topo ou em Entrada/Saída na linha do produto. Escolha o que aconteceu: Entrada (compra, produção), Saída (uso interno, venda fora do caixa), Perda (venceu, quebrou) ou Ajuste (corrigir o saldo, só administrador ou gestor). Saída e Perda ficam liberadas para administrador, gestor e para o funcionário que recebeu a permissão \"Lançar saídas do estoque\" em Equipe; entrada é para toda a equipe. Na entrada informe custo, fornecedor, lote, validade e nota; o custo médio é recalculado. Marque \"Lançar como conta a pagar\" para a compra ir para o Financeiro."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "estoque-historico",
   "grupo": "Estoque",
   "nome": "Movimentações",
   "rota": "/produtos",
   "quem": "Estoque e gestor",
   "pontos": [
    {
     "x": 24.48,
     "y": 35.32,
     "w": 8.81,
     "h": 4.42,
     "titulo": "Movimentações",
     "texto": "Todas as entradas, saídas, vendas e ajustes da empresa."
    },
    {
     "x": 18.06,
     "y": 42.82,
     "w": 9.93,
     "h": 4.03,
     "titulo": "Filtrar por tipo",
     "texto": "Use para achar perdas e ajustes."
    }
   ],
   "passos": [
    [
     "Veja o histórico de cada produto",
     "O botão Histórico mostra cada movimentação com saldo antes e depois, quem fez e quando. A aba Movimentações mostra todas as da empresa. Nenhuma linha pode ser apagada: um erro é corrigido com outra movimentação. Vendas do caixa e do catálogo baixam o estoque sozinhas e aparecem como \"Venda\"."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "inventario",
   "grupo": "Estoque",
   "nome": "Inventário",
   "rota": "/produtos",
   "quem": "Estoque e gestor",
   "pontos": [
    {
     "x": 20.14,
     "y": 45.37,
     "w": 13.89,
     "h": 2.13,
     "titulo": "Bipar ou digitar",
     "texto": "Cada leitura do código soma 1."
    },
    {
     "x": 81.3,
     "y": 70.66,
     "w": 15.44,
     "h": 4.42,
     "titulo": "Aplicar ajustes",
     "texto": "Só administrador ou gestor. Cada diferença vira um ajuste no histórico."
    }
   ],
   "passos": [
    [
     "Faça o inventário (contagem)",
     "Na aba Inventário, escolha contar tudo, uma categoria ou só os itens no mínimo e clique em \"Começar contagem\". Digite a quantidade ou bipe o código de barras (cada bipe soma 1). Dá para salvar e continuar depois. Em \"Aplicar ajustes\" (administrador ou gestor), cada diferença vira um ajuste no histórico. Vendas feitas durante a contagem não viram diferença."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "fornecedores",
   "grupo": "Estoque",
   "nome": "Fornecedores",
   "rota": "/produtos",
   "quem": "Estoque",
   "pontos": [
    {
     "x": 88.02,
     "y": 42.82,
     "w": 10.04,
     "h": 4.42,
     "titulo": "Novo fornecedor",
     "texto": "Nome, documento, telefone e e-mail."
    }
   ],
   "passos": [
    [
     "Cadastre fornecedores",
     "Na aba Fornecedores, cadastre nome, CNPJ/CPF, telefone e e-mail. Escolha o fornecedor principal no cadastro do produto e na entrada de estoque."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "estoque-relatorios",
   "grupo": "Estoque",
   "nome": "Relatórios do estoque",
   "rota": "/produtos",
   "quem": "Gestor",
   "pontos": [
    {
     "x": 18.06,
     "y": 42.82,
     "w": 9.05,
     "h": 4.42,
     "titulo": "Lista de compra",
     "texto": "O que está no mínimo e quanto comprar."
    },
    {
     "x": 46.99,
     "y": 42.82,
     "w": 13.45,
     "h": 4.42,
     "titulo": "Curva ABC",
     "texto": "O que mais vende."
    },
    {
     "x": 87.92,
     "y": 42.82,
     "w": 10.14,
     "h": 4.42,
     "titulo": "Exportar planilha",
     "texto": "Baixa o relatório aberto."
    }
   ],
   "passos": [
    [
     "Use os relatórios",
     "Na aba Relatórios: Lista de compra (o que está no mínimo e quanto comprar), Lotes e validade, Produtos parados (sem saída há 30, 60 ou 90 dias), Curva ABC (o que mais vende) e Valor por categoria. Todos exportam para planilha. Os cartões do topo também abrem esses relatórios."
    ]
   ],
   "duvidas": [],
   "chaves": "produto estoque cadastro entrada saida perda ajuste movimentacao historico inventario contagem balanco fornecedor lote validade vencimento lista de compra reposicao parado curva abc custo medio importar planilha csv excel codigo de barras preco codigo etiqueta minimo cardapio pizzaria tamanho sabor borda adicional opcional obrigatorio imagem foto openverse unidade sigla categoria marca ncm cfop csosn nfce fiscal"
  },
  {
   "id": "financeiro",
   "grupo": "Financeiro",
   "nome": "Lançamentos",
   "rota": "/financeiro",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 87.41,
     "y": 11.35,
     "w": 10.64,
     "h": 4.42,
     "titulo": "Novo lançamento",
     "texto": "Entrada ou saída, com vencimento e comprovante."
    },
    {
     "x": 80.35,
     "y": 28.18,
     "w": 16.25,
     "h": 3.31,
     "titulo": "Contas atrasadas",
     "texto": "Clique para dar baixa nos vencidos."
    },
    {
     "x": 39.58,
     "y": 18.43,
     "w": 10.98,
     "h": 4.42,
     "titulo": "Conciliação bancária",
     "texto": "Confere o extrato com o sistema."
    },
    {
     "x": 50.98,
     "y": 18.43,
     "w": 9.38,
     "h": 4.42,
     "titulo": "Importar débitos",
     "texto": "Lê PDFs do e-CAC, Registrato, Serasa e Detran."
    }
   ],
   "passos": [
    [
     "Registre pagamentos parciais ou totais",
     "Na linha do lançamento pendente, clique no ícone de cifrão ($) para dar baixa parcial ou no check para quitar."
    ],
    [
     "Resolva contas atrasadas clicando no card vermelho",
     "O card \"Contas atrasadas\" abre a lista de títulos vencidos em aberto para você dar baixa na hora."
    ]
   ],
   "duvidas": [
    [
     "Qual a diferença entre o Financeiro e a aba Saúde Financeira?",
     "O Financeiro controla o caixa oficial da empresa. A Saúde Financeira lê esses dados no modo Empresarial e também oferece os ambientes Pessoal, Familiar e Uber & IR."
    ],
    [
     "Onde ficam guardados os comprovantes e recibos?",
     "Cada comprovante fica anexado ao lançamento no armazenamento privado da organização. Use \"Anexar comprovante\" para enviar foto ou PDF e \"Ver comprovante\" para abrir. O Financeiro não substitui os documentos fiscais exigidos pela Receita."
    ],
    [
     "Como vejo todos os débitos do meu CPF no Financeiro?",
     "Não existe consulta automática e gratuita de todos os débitos. Baixe os relatórios oficiais (e-CAC/Regularize, Registrato, Serasa e Detran/Sefaz, com login gov.br) e envie os PDFs em Financeiro → \"Importar débitos\". Confira a lista e toque em \"Lançar em contas a pagar\": cada débito vira uma saída pendente (boleto) com o vencimento. PDF digitalizado (foto) ou com senha não é lido; nesse caso, abra o PDF, copie o texto e cole no campo ao lado."
    ],
    [
     "Como faço a conciliação bancária?",
     "No Financeiro, abra a aba \"Conciliação bancária\", escolha a conta, envie o extrato OFX ou CSV do banco e informe o saldo final (o OFX já preenche). Lance o que aparece só no extrato, corrija o que aparece só no sistema (conta ou data errada), confirme as sugestões e clique em \"Salvar conciliação\". As baixas conciliadas ficam marcadas e não voltam como pendência no mês seguinte. Se errar, use \"Desfazer\" na lista de conciliações salvas."
    ],
    [
     "O que significam os alertas do analista contábil?",
     "Crítico pede ação imediata (falta de caixa, prejuízo, saldo projetado negativo, faturamento abaixo do ponto de equilíbrio). Atenção indica risco (margem baixa, inadimplência, despesas sem categoria, imposto não lançado). Informativo traz observações. A análise é gerencial e não substitui o contador da empresa."
    ]
   ],
   "chaves": "caixa despesa receita conta pagar receber baixa atraso saldo categoria comprovante recibo conciliacao conciliação extrato ofx banco contador contabil dre margem ponto de equilibrio liquidez inadimplencia alertas saude financeira analista importar debitos debitos cpf e-cac receita federal divida ativa registrato serasa ipva multas detran emprestimo"
  },
  {
   "id": "financeiro-novo",
   "grupo": "Financeiro",
   "nome": "Novo lançamento",
   "rota": "/financeiro",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 33.82,
     "y": 38.63,
     "w": 15.69,
     "h": 4.78,
     "titulo": "Tipo",
     "texto": "Entrada ou saída; muda as categorias sugeridas."
    },
    {
     "x": 33.82,
     "y": 64.89,
     "w": 10.86,
     "h": 4.42,
     "titulo": "Anexar comprovante",
     "texto": "Foto ou PDF de até 10 MB."
    },
    {
     "x": 33.82,
     "y": 70.87,
     "w": 15.69,
     "h": 2.97,
     "titulo": "Já está pago",
     "texto": "Marque só se o dinheiro já entrou ou saiu."
    }
   ],
   "passos": [
    [
     "Lance entradas e saídas em \"+ Novo Lançamento\"",
     "Informe descrição, tipo (entrada ou saída), valor, categoria, vencimento e se já está pago. O campo Categoria lista as categorias cadastradas na empresa e as sugestões padrão conforme o tipo (extra, corrida, vendas, serviços ou despesas do caixa). Escolha \"+ Outra categoria...\" para digitar uma categoria personalizada."
    ],
    [
     "Anexe o comprovante ou a nota",
     "No lançamento, clique em \"Anexar comprovante\" para guardar uma foto (JPG, PNG ou WebP) ou PDF de até 10 MB. Depois use \"Ver comprovante\" na lista ou no formulário para abrir o arquivo."
    ]
   ],
   "duvidas": [],
   "chaves": "caixa despesa receita conta pagar receber baixa atraso saldo categoria comprovante recibo conciliacao conciliação extrato ofx banco contador contabil dre margem ponto de equilibrio liquidez inadimplencia alertas saude financeira analista importar debitos debitos cpf e-cac receita federal divida ativa registrato serasa ipva multas detran emprestimo"
  },
  {
   "id": "financeiro-analista",
   "grupo": "Financeiro",
   "nome": "Saúde e alertas",
   "rota": "/financeiro",
   "quem": "Gestor",
   "pontos": [
    {
     "x": 19.65,
     "y": 29.94,
     "w": 37.85,
     "h": 1.92,
     "titulo": "Nota de 0 a 100",
     "texto": "Liquidez, rentabilidade, reserva, recebíveis e organização."
    },
    {
     "x": 19.65,
     "y": 89.11,
     "w": 9.03,
     "h": 3.07,
     "titulo": "Alertas",
     "texto": "Críticos primeiro, com o que fazer."
    },
    {
     "x": 60.21,
     "y": 89.11,
     "w": 11.2,
     "h": 3.07,
     "titulo": "DRE gerencial",
     "texto": "Resultado do mês por linha."
    }
   ],
   "passos": [
    [
     "Veja a saúde da empresa na aba \"Saúde e alertas (analista)\"",
     "O analista contábil calcula uma nota de 0 a 100 (liquidez, rentabilidade, reserva de caixa, recebíveis e organização contábil), mostra DRE gerencial, margem de contribuição, ponto de equilíbrio, liquidez de 30 dias, inadimplência e projeção de saldo, e lista alertas críticos, de atenção e informativos com o que fazer. Use \"Pergunte ao analista contábil\" para tirar dúvidas."
    ]
   ],
   "duvidas": [],
   "chaves": "caixa despesa receita conta pagar receber baixa atraso saldo categoria comprovante recibo conciliacao conciliação extrato ofx banco contador contabil dre margem ponto de equilibrio liquidez inadimplencia alertas saude financeira analista importar debitos debitos cpf e-cac receita federal divida ativa registrato serasa ipva multas detran emprestimo"
  },
  {
   "id": "conciliacao",
   "grupo": "Financeiro",
   "nome": "Conciliação bancária",
   "rota": "/financeiro",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 39.06,
     "y": 43.69,
     "w": 18.58,
     "h": 4.93,
     "titulo": "Extrato do banco",
     "texto": "Envie o arquivo OFX ou CSV."
    },
    {
     "x": 58.47,
     "y": 41.37,
     "w": 18.58,
     "h": 1.65,
     "titulo": "Saldo final",
     "texto": "No OFX o valor já vem no arquivo."
    },
    {
     "x": 19.65,
     "y": 55.51,
     "w": 15.06,
     "h": 3.07,
     "titulo": "Conciliações salvas",
     "texto": "Histórico do que já foi conferido."
    }
   ],
   "passos": [
    [
     "Concilie o banco na aba \"Conciliação bancária\"",
     "Escolha a conta (ex.: Banco/Pix), envie o extrato OFX ou CSV do banco e confira o saldo final. O sistema casa cada linha do extrato com as baixas pelo valor e pela data (até 3 dias) e separa: conciliados, sugestões para conferir (data distante ou valor líquido da taxa do cartão), só no extrato e só no sistema. Use \"Lançar no sistema\" para registrar tarifas e recebimentos que faltam, \"Confirmar\" nas sugestões corretas, \"Salvar conciliação\" para marcar as baixas e guardar o resumo, e \"Exportar relatório (CSV)\" para enviar ao contador. As conciliações salvas aparecem embaixo, com \"Desfazer\"."
    ]
   ],
   "duvidas": [],
   "chaves": "caixa despesa receita conta pagar receber baixa atraso saldo categoria comprovante recibo conciliacao conciliação extrato ofx banco contador contabil dre margem ponto de equilibrio liquidez inadimplencia alertas saude financeira analista importar debitos debitos cpf e-cac receita federal divida ativa registrato serasa ipva multas detran emprestimo"
  },
  {
   "id": "debitos",
   "grupo": "Financeiro",
   "nome": "Importar débitos",
   "rota": "/financeiro",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 20,
     "y": 46.97,
     "w": 7.71,
     "h": 1.78,
     "titulo": "Site oficial",
     "texto": "Onde baixar cada relatório."
    },
    {
     "x": 19.24,
     "y": 62.36,
     "w": 38.4,
     "h": 4.93,
     "titulo": "Enviar PDF",
     "texto": "Pode enviar vários de uma vez."
    },
    {
     "x": 58.47,
     "y": 73.15,
     "w": 38.4,
     "h": 4.42,
     "titulo": "Colar o texto",
     "texto": "Alternativa quando o PDF não abre."
    }
   ],
   "passos": [
    [
     "Traga os débitos do CPF ou CNPJ na aba \"Importar débitos\"",
     "Os quatro cartões da aba mostram onde baixar cada relatório oficial: e-CAC (impostos e dívida ativa), Registrato do Banco Central (empréstimos e cartões), Serasa (nome negativado) e Detran/Sefaz (IPVA e multas). Envie os PDFs (pode ser vários) ou cole o texto. O sistema lista cada débito com origem, descrição, vencimento e valor, ignora linhas de total e não guarda o CPF. Ajuste o que precisar, desmarque o que não é débito e toque em \"Lançar em contas a pagar\". O arquivo é lido no seu navegador e não é enviado; débitos que já estão no Financeiro aparecem como \"Já lançado\"."
    ]
   ],
   "duvidas": [],
   "chaves": "caixa despesa receita conta pagar receber baixa atraso saldo categoria comprovante recibo conciliacao conciliação extrato ofx banco contador contabil dre margem ponto de equilibrio liquidez inadimplencia alertas saude financeira analista importar debitos debitos cpf e-cac receita federal divida ativa registrato serasa ipva multas detran emprestimo"
  },
  {
   "id": "saude",
   "grupo": "Financeiro",
   "nome": "Saúde Financeira",
   "rota": "/saude?ambiente=empresarial&aba=dashboard",
   "quem": "Gestor",
   "pontos": [
    {
     "x": 18.06,
     "y": 18.43,
     "w": 5.43,
     "h": 4.42,
     "titulo": "Ambiente",
     "texto": "Pessoal, familiar e empresa ficam separados."
    },
    {
     "x": 25.38,
     "y": 23.96,
     "w": 9.07,
     "h": 4.42,
     "titulo": "Fluxo financeiro",
     "texto": "Lançamentos do ambiente escolhido."
    },
    {
     "x": 40.52,
     "y": 23.96,
     "w": 7.22,
     "h": 4.42,
     "titulo": "Diagnóstico",
     "texto": "Reserva, comprometimento de renda e recomendações."
    }
   ],
   "passos": [
    [
     "Escolha o ambiente no topo",
     "Selecione \"Empresa\" para analisar o caixa empresarial ou \"Pessoal\" / \"Familiar\" para suas finanças particulares."
    ],
    [
     "Registre lançamentos no Fluxo Financeiro",
     "Adicione receitas e despesas pessoais, contas bancárias e metas de economia. Nas receitas há categorias como Extra e Corrida. Em Meu Dinheiro, lançamentos aceitam foto ou PDF do comprovante: nas imagens o OCR preenche descrição, valor, data e categoria."
    ],
    [
     "Anexe foto ou PDF do comprovante",
     "Ao lançar ou editar receitas e despesas, use \"Tirar foto / enviar\" para anexar imagem (JPG, PNG ou WebP) ou PDF de até 10 MB. Em imagens o sistema lê o cupom, sugere a categoria e guarda o arquivo; PDFs são anexados sem OCR. Depois use \"Ver nota\" na lista para abrir o comprovante."
    ],
    [
     "Consulte Diagnóstico, Alertas e Consultor",
     "O sistema calcula sua reserva, comprometimento de renda e gera recomendações práticas."
    ]
   ],
   "duvidas": [
    [
     "Os dados pessoais misturam com os da empresa?",
     "Não. Cada espaço (Pessoal/Familiar) é separado do caixa oficial da empresa."
    ],
    [
     "A foto ou PDF da nota substitui o comprovante em papel?",
     "O arquivo fica anexado ao lançamento e pode ser aberto em \"Ver nota\". Guarde também os comprovantes exigidos pela Receita por 5 anos."
    ]
   ],
   "chaves": "saude pessoal familiar empresarial fluxo metas dividas diagnostico consultor comprovante recibo extra corrida"
  },
  {
   "id": "uber-ir",
   "grupo": "Financeiro",
   "nome": "Uber & IR",
   "rota": "/saude?ambiente=pessoal&aba=uberir",
   "quem": "Motorista e autônomo",
   "pontos": [
    {
     "x": 18.06,
     "y": 31.05,
     "w": 6.23,
     "h": 4.42,
     "titulo": "Lançar corrida",
     "texto": "Bruto, gorjeta e taxa do aplicativo."
    },
    {
     "x": 24.84,
     "y": 31.05,
     "w": 9.34,
     "h": 4.42,
     "titulo": "Importar extrato",
     "texto": "OFX ou CSV; ganhos repetidos não entram duas vezes."
    },
    {
     "x": 34.74,
     "y": 31.05,
     "w": 7.98,
     "h": 4.42,
     "titulo": "Configurar IR",
     "texto": "Autônomo (carnê-leão) ou MEI."
    }
   ],
   "passos": [
    [
     "Configure seu regime em \"Configurar IR\"",
     "Escolha entre Autônomo (Carnê-Leão) ou MEI, informe dependentes, renda CLT/IRRF, deduções ou valor do DAS mensal."
    ],
    [
     "Lance corridas em \"+ Corrida\" ou importe o extrato",
     "Em \"Importar extrato\" você pode subir um arquivo OFX/CSV do banco (ou colar o texto) para reconhecer ganhos de Uber, 99, Cabify e inDrive sem duplicar."
    ],
    [
     "Acompanhe o lançamento automático e as guias",
     "A receita líquida (bruto + gorjeta − taxa) vai automaticamente para o Fluxo Financeiro Pessoal. No modo Autônomo, marque as guias do Carnê-Leão como pagas para abater do ajuste anual."
    ],
    [
     "Inclua rendas extras e abra o Contador",
     "Receitas pessoais fora do Uber (Freelance, Renda extra e Outros) entram automaticamente no Carnê-Leão e no ajuste anual. Na aba Contador você gera o relatório anual em PDF, o checklist de documentos e tira dúvidas com o agente."
    ]
   ],
   "duvidas": [
    [
     "Que receitas entram como \"outras rendas\" no IR?",
     "Receitas lançadas em Meu Dinheiro/Fluxo Pessoal classificadas como Freelance, Renda extra ou Outros. Salário, Dividendos e Presente ficam de fora porque têm tratamento próprio."
    ],
    [
     "A corrida da Uber entra no Financeiro da Empresa ou no Fluxo Pessoal?",
     "Entra automaticamente no Fluxo Financeiro do ambiente Pessoal/Familiar (em Saúde Financeira), sem misturar com o caixa empresarial."
    ],
    [
     "Os custos de combustível e manutenção saem do caixa automaticamente?",
     "Não. Na corrida eles reduzem a base do Carnê-Leão e mostram seu lucro real; para abater do saldo de caixa pessoal, lance também como despesa no Fluxo Financeiro."
    ]
   ],
   "chaves": "uber 99 corrida ir imposto renda carne leao mei das extrato ofx csv"
  },
  {
   "id": "contador",
   "grupo": "Financeiro",
   "nome": "Contador",
   "rota": "/saude?ambiente=pessoal&aba=contador",
   "quem": "Pessoa física",
   "pontos": [
    {
     "x": 22.15,
     "y": 31.05,
     "w": 7,
     "h": 4.42,
     "titulo": "Baixar PDF",
     "texto": "Relatório anual para guardar ou enviar ao contador."
    }
   ],
   "passos": [
    [
     "Confira os dados do ano",
     "Escolha o ano no seletor. Os números vêm de Uber & IR (corridas, regime, deduções e guias) e de Meu Dinheiro/Fluxo Pessoal (rendas extras)."
    ],
    [
     "Revise o relatório e o checklist",
     "O agente resume rendimentos, custos, carnê-leão mensal, ajuste anual e MEI, e lista os documentos que você deve separar e guardar por 5 anos."
    ],
    [
     "Siga o passo a passo e baixe o PDF",
     "Use o roteiro para preencher a declaração no programa oficial da Receita e clique em \"Baixar PDF\" para guardar ou enviar ao seu contador."
    ],
    [
     "Tire dúvidas com o agente",
     "Digite ou clique em uma sugestão (obrigatoriedade, carnê-leão, MEI, deduções, prazo, restituição). As respostas usam os valores lançados como base."
    ]
   ],
   "duvidas": [
    [
     "O agente substitui um contador?",
     "Não. Ele gera orientação educativa a partir dos seus lançamentos e aponta os pontos de atenção. Confirme valores e situação fiscal com a Receita Federal ou um contador."
    ],
    [
     "De onde vêm as rendas extras consideradas?",
     "Das receitas do Meu Dinheiro/Fluxo Pessoal classificadas como Freelance, Renda extra ou Outros, sem vínculo com corrida. Salário, Dividendos e Presente são ignorados nesse total."
    ],
    [
     "Preciso registrar os pagamentos do carnê-leão?",
     "Sim. Ao marcar as guias como pagas na aba Uber & IR, o valor entra como imposto já pago e reduz o saldo do ajuste anual no relatório do Contador."
    ]
   ],
   "chaves": "contador declaracao irpf relatorio documentos darf carne leao mei restituicao deducao pdf"
  },
  {
   "id": "notas",
   "grupo": "Financeiro",
   "nome": "Notas de serviço (NFS-e)",
   "rota": "/notas-fiscais",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 89.7,
     "y": 11.35,
     "w": 8.36,
     "h": 4.42,
     "titulo": "Emitir NFS-e",
     "texto": "Nota avulsa; contratos e OS também emitem."
    },
    {
     "x": 27.45,
     "y": 18.43,
     "w": 10.73,
     "h": 4.42,
     "titulo": "NFC-e",
     "texto": "Troca para o cupom fiscal do caixa."
    }
   ],
   "passos": [
    [
     "Escolha entre emissão manual gratuita no gov.br ou automática",
     "Para emitir sem comprar certificado, use o Emissor Nacional da NFS-e em nfse.gov.br/EmissorNacional com conta gov.br Prata/Ouro, conforme a legislação municipal. Pessoas físicas autônomas podem usar o serviço gratuitamente. O modal de emissão e a Central de Notas têm o botão \"Abrir Emissor Nacional\"; a nota emitida manualmente lá não é enviada nem registrada automaticamente no L-Sistema."
    ],
    [
     "Gere o PDF em uma folha A4",
     "Na Central de Notas Fiscais, clique no ícone de PDF da nota. O DANFSe é gerado em uma única folha A4, com emitente, tomador, discriminação, tributos e informações complementares."
    ],
    [
     "Edite, baixe o PDF ou cancele quando necessário",
     "Notas simuladas podem ser editadas pelo ícone de lápis. Em notas reais já autorizadas na prefeitura, use \"Emitir complementar / nova\" ou cancele para reemitir."
    ]
   ],
   "duvidas": [
    [
     "Quando devo emitir a NFS-e?",
     "O momento fiscal é o da prestação do serviço, na competência do mês em que ele foi realizado. Em contratos mensais, emita uma nota por mês. O sistema não exige pagamento prévio: você pode emitir no mês do serviço e depois ajustar pelo valor pago ou emitir uma complementar."
    ],
    [
     "Como gerar o PDF da nota?",
     "Abra Notas Fiscais, localize a nota e clique no ícone de PDF (ou Visualizar). O arquivo DANFSe é baixado em uma única folha A4, pronto para enviar ao cliente ou arquivar."
    ],
    [
     "A nota do contrato usa qual competência?",
     "Cada nota mensal de contrato usa a competência do mês escolhido (AAAA-MM). O sistema controla a duplicidade por contrato e competência, permitindo uma nota ativa por mês e complementares quando necessário."
    ],
    [
     "Sou pessoa física e quero emitir NFS-e de graça. Como faço?",
     "Se você é profissional autônomo, pode emitir manualmente no Emissor Nacional da NFS-e (nfse.gov.br/EmissorNacional) usando sua conta gov.br nível Prata ou Ouro, conforme a legislação do seu município. O L-Sistema oferece o botão \"Abrir Emissor Nacional\" na Central de Notas e no modal de emissão, mas a nota emitida manualmente lá não é registrada automaticamente aqui. Para o L-Sistema emitir sozinho, é necessário um certificado e-CPF A1 salvo no emitente e o modo real (NFSE_MODO=real) habilitado no servidor."
    ],
    [
     "A NFS-e emitida tem validade fiscal? Tem custo?",
     "Sim. A emissão manual pelo Emissor Nacional do gov.br é gratuita com conta gov.br Prata/Ouro, conforme a legislação municipal, e tem validade fiscal. A emissão automática pelo L-Sistema usa a API pública da Sefin Nacional, também sem custo por nota, mas exige certificado A1 válido (e-CPF para PF ou e-CNPJ para MEI/PJ) e modo real (NFSE_MODO=real) habilitado no servidor; o certificado A1 é pago anualmente e não é vendido pelo sistema. Sem certificado válido ou em modo simulado, a nota gerada aqui é apenas uma prévia sem validade fiscal."
    ],
    [
     "Por que algumas notas aparecem como SIMULADA?",
     "Quando o sistema está em modo simulado (sem NFSE_MODO=real) ou quando o emitente não tem certificado A1 válido e não há certificado global configurado no servidor. Nesse estado a nota é apenas uma prévia sem validade fiscal. Para emitir automaticamente de verdade, cadastre o certificado A1 no emitente e mantenha o modo real na Vercel. Para emitir de graça manualmente, use o Emissor Nacional do gov.br com conta Prata/Ouro e registre os dados no L-Sistema apenas para controle interno."
    ]
   ],
   "chaves": "nota nfse fiscal danfse pdf emitir quando prazo competencia a4 folha editar cancelar simulada certificado a1 pfx sefinnacional valida gratis gratuito graca homologacao govbr gov.br emissor nacional pessoa fisica autonomo manual ecpf ecnpj"
  },
  {
   "id": "nfse",
   "grupo": "Financeiro",
   "nome": "Emitir NFS-e",
   "rota": "/notas-fiscais",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 83.59,
     "y": 27.89,
     "w": 13.29,
     "h": 4.42,
     "titulo": "Emissor Nacional",
     "texto": "Emissão gratuita no gov.br, sem certificado."
    },
    {
     "x": 33.61,
     "y": 75.97,
     "w": 16.11,
     "h": 1.78,
     "titulo": "Código IBGE",
     "texto": "Sete dígitos do município."
    },
    {
     "x": 50.28,
     "y": 75.97,
     "w": 16.11,
     "h": 1.78,
     "titulo": "Alíquota do ISS",
     "texto": "Confirme com o contador."
    }
   ],
   "passos": [
    [
     "Configure seu emitente na primeira emissão",
     "Informe se é MEI, PJ ou PF, município/IBGE, código de serviço (NBS) e alíquota de ISS."
    ],
    [
     "Ative a emissão automática com certificado A1 (opcional)",
     "Edite o emitente (ícone de engrenagem), envie o arquivo .pfx e a senha do certificado digital A1 e salve. Use e-CPF A1 para emitente Pessoa Física ou e-CNPJ A1 para MEI/PJ. O certificado de cada emitente fica criptografado e permite emitir automaticamente na Sefin Nacional sem custo por nota. A emissão automática é opcional: exige certificado A1 válido e modo real habilitado no servidor (NFSE_MODO=real); sem isso, a nota gerada fica SIMULADA e sem validade fiscal. O certificado A1 é pago anualmente e não é vendido pelo L-Sistema."
    ],
    [
     "Emita notas avulsas ou pelas telas de origem",
     "Use \"+ Emitir NFS-e\" aqui para notas avulsas ou emita diretamente dentro de um Contrato, Financeiro ou PDV."
    ],
    [
     "Escolha o momento e a competência",
     "Serviço avulso: emita após concluir a prestação, na competência do mês do serviço. Contrato mensal: emita uma nota por mês de competência, no mês do serviço ou após o recebimento. Se o valor pago for diferente, use \"Valor pago\" ou emita uma complementar no mesmo mês."
    ]
   ],
   "duvidas": [],
   "chaves": "nota nfse fiscal danfse pdf emitir quando prazo competencia a4 folha editar cancelar simulada certificado a1 pfx sefinnacional valida gratis gratuito graca homologacao govbr gov.br emissor nacional pessoa fisica autonomo manual ecpf ecnpj"
  },
  {
   "id": "nfce",
   "grupo": "Financeiro",
   "nome": "Cupom fiscal (NFC-e)",
   "rota": "/notas-fiscais",
   "quem": "Administrador",
   "pontos": [
    {
     "x": 19.24,
     "y": 47.21,
     "w": 77.64,
     "h": 4.93,
     "titulo": "Dados da empresa",
     "texto": "Complete até sumir a linha \"Falta\"."
    }
   ],
   "passos": [
    [
     "Credencie a empresa na Sefaz-MA e gere o CSC",
     "A empresa precisa de inscrição estadual ativa e estar credenciada para NFC-e no portal da Sefaz-MA. No credenciamento você gera o CSC (código de segurança do contribuinte) e o ID do CSC, primeiro para homologação e depois para produção. Seu contador pode fazer isso."
    ],
    [
     "Preencha os dados da empresa",
     "Em Notas Fiscais → NFC-e, item 1: razão social, CNPJ, inscrição estadual, endereço completo, CEP, município, código IBGE do município (São Luís = 2111300) e o regime (Simples Nacional ou MEI). Salve. A linha \"Falta:\" mostra o que ainda está pendente."
    ],
    [
     "Envie o certificado A1 e o CSC",
     "Item 2: escolha o arquivo .pfx do e-CNPJ A1 e digite a senha. Item 3: informe o ID do CSC e o CSC. O certificado, a senha e o CSC ficam criptografados no servidor e nunca aparecem de novo na tela. O mesmo certificado serve para NFS-e."
    ],
    [
     "Defina os padrões fiscais e ative em homologação",
     "Item 4: deixe Ambiente em Homologação, a série (normalmente 1), o número inicial, o NCM padrão (vale para produtos sem NCM), o CFOP padrão (5102 para revenda, 5101 para produção própria) e o CSOSN padrão (102 é o mais comum no Simples). Ative a NFC-e e salve. Toque em \"Testar conexão com a Sefaz\": deve responder 107 - Serviço em operação."
    ],
    [
     "Cadastre NCM nos produtos que precisam",
     "Em Produtos, abra o produto e expanda \"Dados fiscais da NFC-e (opcional)\". NCM, CFOP e CSOSN do produto têm prioridade sobre o padrão; refrigerante e cerveja costumam usar CSOSN 500 (ICMS já cobrado por substituição). Confirme os códigos com seu contador."
    ],
    [
     "Faça vendas de teste e passe para produção",
     "Venda no caixa com \"Cupom fiscal\" escolhido em Cupom do cliente e emita a NFC-e: em homologação o cupom sai com \"SEM VALOR FISCAL\". Quando tudo estiver autorizando, troque o CSC pelo de produção, mude Ambiente para Produção, ajuste o número inicial (normalmente 1) e salve. A partir daí o cupom tem valor fiscal."
    ],
    [
     "Reimprima, baixe o XML ou cancele",
     "Na lista \"NFC-e emitidas\": Imprimir (segunda via do cupom), XML (guarde por 5 anos ou envie ao contador) e Cancelar (só o administrador, com motivo de pelo menos 15 caracteres, dentro do prazo da Sefaz, em geral 30 minutos). Notas recusadas mostram o motivo da Sefaz; corrija o cadastro e emita de novo pelo caixa, que o sistema reaproveita o mesmo número."
    ]
   ],
   "duvidas": [
    [
     "Qual a diferença entre a NFC-e e o comprovante/conferência de conta?",
     "A conferência de conta e o comprovante de pagamento são impressos pelo sistema para o garçom e o cliente e não são documento fiscal. A NFC-e é o cupom fiscal: é autorizada pela Sefaz, tem chave de acesso, protocolo e QR Code, e o cliente pode consultá-la no site da Sefaz."
    ],
    [
     "Minha empresa é do lucro presumido ou real. Posso emitir?",
     "Ainda não. A NFC-e do sistema calcula o ICMS no formato do Simples Nacional e do MEI (CSOSN). Para regime normal é preciso informar CST e alíquotas de ICMS, PIS e COFINS, o que ainda não está disponível."
    ],
    [
     "A Sefaz recusou a NFC-e. O que faço?",
     "Leia o motivo que aparece na janela ou na lista (por exemplo NCM inválido, inscrição estadual, CSC). Corrija o cadastro e toque em \"Tentar de novo\" ou emita de novo pela venda: o sistema usa o mesmo número, porque nota recusada não gasta numeração. Se aparecer falha de conexão, espere um pouco e tente de novo."
    ],
    [
     "Funciona em outros estados?",
     "Por enquanto está configurada para o Maranhão (Sefaz-MA, autorização pela SVRS). Outros estados exigem endereços próprios da Sefaz e podem ser incluídos depois."
    ]
   ],
   "chaves": "nfce nfc-e cupom fiscal nota fiscal consumidor sefaz maranhao svrs csc token qr code danfe xml inscricao estadual ncm cfop csosn homologacao producao cancelar cpf na nota certificado a1"
  },
  {
   "id": "os",
   "grupo": "Serviços e clientes",
   "nome": "Ordens de Serviço",
   "rota": "/ordens-servico",
   "quem": "Técnico e atendimento",
   "pontos": [
    {
     "x": 91.34,
     "y": 11.35,
     "w": 6.71,
     "h": 4.42,
     "titulo": "Nova OS",
     "texto": "Abre o formulário da ordem."
    }
   ],
   "passos": [
    [
     "Atualize o andamento",
     "Abra a OS para alterar o status (aberta, em execução, aguardando assinatura, concluída)."
    ]
   ],
   "duvidas": [
    [
     "Preciso cadastrar o cliente antes?",
     "Você pode selecionar um cliente já cadastrado no CRM ou preencher os dados básicos direto na OS."
    ]
   ],
   "chaves": "os ordem servico tecnico assinatura manutencao cliente"
  },
  {
   "id": "os-nova",
   "grupo": "Serviços e clientes",
   "nome": "Nova OS",
   "rota": "/ordens-servico/nova",
   "quem": "Técnico e atendimento",
   "pontos": [
    {
     "x": 63.32,
     "y": 84.44,
     "w": 5.69,
     "h": 3.56,
     "titulo": "Peças",
     "texto": "Itens do estoque usados no serviço."
    },
    {
     "x": 69.56,
     "y": 84.44,
     "w": 5.37,
     "h": 3.56,
     "titulo": "Serviços",
     "texto": "Mão de obra e valores."
    }
   ],
   "passos": [
    [
     "Crie uma nova OS",
     "Clique em \"+ Nova OS\", selecione o cliente, descreva o serviço ou equipamento e informe os valores."
    ]
   ],
   "duvidas": [],
   "chaves": "os ordem servico tecnico assinatura manutencao cliente"
  },
  {
   "id": "os-detalhe",
   "grupo": "Serviços e clientes",
   "nome": "Detalhe da OS",
   "rota": "/ordens-servico",
   "quem": "Técnico",
   "pontos": [
    {
     "x": 68.54,
     "y": 94.03,
     "w": 14.51,
     "h": 4.42,
     "titulo": "Marcar concluída",
     "texto": "Avança o status da OS."
    },
    {
     "x": 68.54,
     "y": 33.66,
     "w": 29.65,
     "h": 2.61,
     "titulo": "Progresso",
     "texto": "Da abertura até a assinatura do cliente."
    }
   ],
   "passos": [
    [
     "Atualize o andamento",
     "Abra a OS para alterar o status (aberta, em execução, aguardando assinatura, concluída)."
    ],
    [
     "Colete a assinatura do cliente",
     "Envie o link público de assinatura ou colete diretamente na tela de detalhes da OS."
    ]
   ],
   "duvidas": [],
   "chaves": "os ordem servico tecnico assinatura manutencao cliente"
  },
  {
   "id": "crm-clientes",
   "grupo": "Serviços e clientes",
   "nome": "Clientes (CRM)",
   "rota": "/crm/clientes",
   "quem": "Comercial",
   "pontos": [
    {
     "x": 89.8,
     "y": 18.43,
     "w": 8.26,
     "h": 4.42,
     "titulo": "Ver pipeline",
     "texto": "Vai para as negociações em aberto."
    }
   ],
   "passos": [
    [
     "Encontre o cliente",
     "Busque por razão social ou nome fantasia e filtre pelo status."
    ],
    [
     "Abra a ficha",
     "Clique na linha para ver contatos, oportunidades e tarefas."
    ],
    [
     "Cadastro novo",
     "Hoje esta tela não tem botão de novo cliente. Os clientes aparecem aqui depois de cadastrados no banco; o ajuste está na lista de pendências."
    ]
   ],
   "duvidas": [
    [
     "Qual a diferença entre CRM e Contratos?",
     "O CRM acompanha o relacionamento e a negociação antes de fechar. Depois de fechado, você controla as parcelas e notas em Contratos."
    ]
   ],
   "chaves": "crm cliente lead oportunidade funil tarefa venda"
  },
  {
   "id": "crm-oportunidades",
   "grupo": "Serviços e clientes",
   "nome": "Oportunidades",
   "rota": "/crm/oportunidades",
   "quem": "Comercial",
   "pontos": [
    {
     "x": 86.74,
     "y": 11.35,
     "w": 11.31,
     "h": 4.42,
     "titulo": "Nova oportunidade",
     "texto": "Cliente, valor e etapa."
    }
   ],
   "passos": [
    [
     "Acompanhe negociações em Oportunidades",
     "Mova cada oportunidade conforme a conversa avança até o fechamento."
    ]
   ],
   "duvidas": [],
   "chaves": "crm cliente lead oportunidade funil tarefa venda"
  },
  {
   "id": "crm-tarefas",
   "grupo": "Serviços e clientes",
   "nome": "Tarefas",
   "rota": "/crm/tarefas",
   "quem": "Comercial",
   "pontos": [
    {
     "x": 75.49,
     "y": 7.11,
     "w": 10.07,
     "h": 4.89,
     "titulo": "Nova tarefa",
     "texto": "Lembrete com data ligado ao cliente."
    }
   ],
   "passos": [
    [
     "Crie a tarefa",
     "Toque em \"Nova Tarefa\" e informe título, cliente, prioridade e data."
    ],
    [
     "Conclua",
     "Toque no círculo ao lado da tarefa quando terminar."
    ],
    [
     "Como chegar aqui",
     "Abra a ficha de um cliente no CRM ou digite /crm/tarefas no endereço."
    ]
   ],
   "duvidas": [],
   "chaves": "crm cliente lead oportunidade funil tarefa venda"
  },
  {
   "id": "contratos",
   "grupo": "Serviços e clientes",
   "nome": "Contratos",
   "rota": "/contratos",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 88.9,
     "y": 11.35,
     "w": 9.16,
     "h": 4.42,
     "titulo": "Novo contrato",
     "texto": "Depois de criar, abra o contrato para gerar as parcelas."
    }
   ],
   "passos": [
    [
     "Crie o contrato e adicione as parcelas",
     "Clique em \"+ Novo Contrato\", entre nos detalhes do contrato e clique em \"Nova\" para gerar 1 ou mais parcelas mensais."
    ]
   ],
   "duvidas": [
    [
     "Devo emitir a nota quando faço o serviço ou quando recebo?",
     "Fiscalmente a NFS-e segue a prestação do serviço (competência do mês), mas o sistema não exige pagamento prévio para emitir e permite escolher entre o valor do serviço, o valor pago ou emitir nota complementar no mesmo mês."
    ],
    [
     "E se o cliente pagou um valor maior ou menor?",
     "Antes de emitir você pode editar o valor livremente. Se já emitiu a nota do mês e houve diferença de serviço, clique em \"Emitir nova / complementar neste mês\" no próprio modal."
    ],
    [
     "Como corrijo o CNPJ ou os dados da empresa no contrato?",
     "Abra o contrato, clique em \"Ver Dados Completos da Empresa\" e use o botão de lápis no canto do quadro para editar razão social, documento, endereço e contatos. Ao salvar, os próximos documentos e NFS-e usam os dados atualizados."
    ]
   ],
   "chaves": "contrato parcela pix boleto nfse competencia pagamento valor pago dados da empresa"
  },
  {
   "id": "contrato-detalhe",
   "grupo": "Serviços e clientes",
   "nome": "Detalhe do contrato",
   "rota": "/contratos",
   "quem": "Financeiro",
   "pontos": [
    {
     "x": 78,
     "y": 18.56,
     "w": 8.5,
     "h": 4.22,
     "titulo": "Emitir NFS-e",
     "texto": "Uma nota por mês de competência."
    },
    {
     "x": 6.67,
     "y": 23.56,
     "w": 14.25,
     "h": 1.78,
     "titulo": "Dados da empresa",
     "texto": "Edite antes de emitir a nota."
    }
   ],
   "passos": [
    [
     "Crie o contrato e adicione as parcelas",
     "Clique em \"+ Novo Contrato\", entre nos detalhes do contrato e clique em \"Nova\" para gerar 1 ou mais parcelas mensais."
    ],
    [
     "Registre o pagamento real recebido",
     "Na coluna \"Valor Pago\" você pode digitar o valor exato que o cliente pagou (menor, igual ou maior que a parcela) e pressionar Enter."
    ],
    [
     "Emita a NFS-e pelo mês de competência",
     "Clique em \"Emitir NFS-e\" no topo, escolha o mês desejado e use os atalhos \"Valor do serviço\", \"Valor pago\" ou digite o valor que preferir."
    ],
    [
     "Atualize os dados da empresa",
     "Clique em \"Ver Dados Completos da Empresa\" e depois no lápis para editar razão social, CNPJ/CPF, endereço, cidade, responsável e contatos usados no contrato e na NFS-e."
    ]
   ],
   "duvidas": [],
   "chaves": "contrato parcela pix boleto nfse competencia pagamento valor pago dados da empresa"
  },
  {
   "id": "equipe",
   "grupo": "Gestão",
   "nome": "Equipe & Permissões",
   "rota": "/equipe",
   "quem": "Administrador",
   "pontos": [
    {
     "x": 87.36,
     "y": 11.35,
     "w": 10.69,
     "h": 4.42,
     "titulo": "Adicionar membro",
     "texto": "Nome, e-mail, senha inicial e função."
    },
    {
     "x": 34.77,
     "y": 30.36,
     "w": 8.82,
     "h": 4.03,
     "titulo": "Função",
     "texto": "Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente."
    },
    {
     "x": 45.53,
     "y": 23.76,
     "w": 10.37,
     "h": 4.42,
     "titulo": "Telas liberadas",
     "texto": "Ajuste tela por tela. Só aparece o que a empresa contratou."
    }
   ],
   "passos": [
    [
     "Adicione ou selecione um membro da equipe",
     "Veja os usuários vinculados à organização ativa."
    ],
    [
     "Escolha a função",
     "Garçom: Mesas e Pedidos. Cozinha: só a Cozinha. Caixa: Caixa (PDV), Pedidos e Mesas. Estoquista: Produtos e Estoque. Financeiro: Financeiro, Notas Fiscais e Relatórios. Gerente: tudo que a empresa contratou. Para ajustar tela por tela, toque em \"ajustar\". Só aparecem telas que a empresa contratou."
    ],
    [
     "Peça para a pessoa entrar de novo",
     "A mudança vale no próximo acesso. Quem não tem Dashboard entra direto na própria tela (Caixa, Cozinha, Mesas...)."
    ]
   ],
   "duvidas": [
    [
     "Quem vê cada módulo no menu?",
     "Donos, administradores e gestores veem todos os módulos contratados pela empresa. Os demais membros veem só as telas liberadas para eles. O que a empresa não contratou (o PDV, por exemplo) fica escondido para todos. Se alguém tentar abrir pelo endereço uma tela sem permissão, aparece o aviso \"Sem permissão para esta tela\"."
    ],
    [
     "Um vendedor precisa ter acesso ao Financeiro?",
     "Não. Você pode liberar apenas PDV, Produtos e CRM para o perfil comercial, mantendo o Financeiro restrito."
    ]
   ],
   "chaves": "equipe usuario permissao acesso membro admin funcionario saida de estoque autorizacao"
  },
  {
   "id": "pagamentos",
   "grupo": "Gestão",
   "nome": "Pagamentos e Pix",
   "rota": "/configuracoes/pagamentos",
   "quem": "Administrador",
   "pontos": [
    {
     "x": 19.51,
     "y": 39.05,
     "w": 10.61,
     "h": 4.42,
     "titulo": "Salvar dados do Pix",
     "texto": "O sistema confere o formato da chave antes de gravar."
    },
    {
     "x": 18.06,
     "y": 13.43,
     "w": 43.98,
     "h": 2.33,
     "titulo": "Formas aceitas",
     "texto": "Valem no catálogo online e no QR da mesa."
    }
   ],
   "passos": [
    [
     "Abra Gestão > Pagamentos e Pix",
     "No menu lateral, em Gestão, clique em \"Pagamentos e Pix\". Só o administrador da empresa pode alterar; os demais veem em modo leitura. O botão \"Cadastrar chave Pix\" de Catálogo & Pedidos também leva para esta tela."
    ],
    [
     "Cadastre a chave Pix",
     "Escolha o tipo (CPF, CNPJ, E-mail, Celular ou Chave aleatória), digite a chave, o nome do titular (é o nome que o cliente vê como recebedor) e a instituição financeira. O sistema confere o formato antes de salvar; celular vira +55 automaticamente. Clique em \"Salvar dados do Pix\"."
    ],
    [
     "Escolha as formas de pagamento aceitas",
     "Marque Pix, Dinheiro e/ou Cartão. Elas aparecem para o cliente no catálogo online e no QR Code da mesa. Sem chave cadastrada, o Pix não é oferecido."
    ],
    [
     "Confirme o Pix ao receber",
     "Quando o cliente paga e toca em \"Já paguei\", o pedido mostra \"Cliente informou Pix: confira\" em Catálogo & Pedidos. Confira no app do banco e clique em \"Confirmar Pix recebido\". O sistema nunca marca como pago sozinho."
    ]
   ],
   "duvidas": [
    [
     "Onde eu cadastro a chave Pix?",
     "Em Gestão > Pagamentos e Pix (/configuracoes/pagamentos). A chave é a mesma usada no PDV; o campo das Configurações do PDV continua funcionando e mostra um atalho para esta tela."
    ],
    [
     "O pedido fica pago quando o cliente escolhe Pix?",
     "Não. Escolher Pix ou tocar em \"Já paguei\" só avisa a loja. O pagamento fica confirmado quando alguém da equipe clica em \"Confirmar Pix recebido\" depois de conferir no banco."
    ]
   ],
   "chaves": "pix chave pix pagamento titular banco instituicao cartao dinheiro qr mesa configuracoes"
  },
  {
   "id": "relatorios",
   "grupo": "Gestão",
   "nome": "Relatórios gerenciais",
   "rota": "/relatorios",
   "quem": "Gestor",
   "pontos": [
    {
     "x": 68.6,
     "y": 26.89,
     "w": 8.26,
     "h": 4.89,
     "titulo": "Filtrar",
     "texto": "Aplica o período escolhido."
    },
    {
     "x": 77.42,
     "y": 26.89,
     "w": 9.74,
     "h": 4.89,
     "titulo": "Imprimir",
     "texto": "Imprime ou salva em PDF pelo navegador."
    }
   ],
   "passos": [
    [
     "Analise resultados em Relatórios",
     "Escolha o período desejado para acompanhar desempenho de vendas e contratos."
    ]
   ],
   "duvidas": [],
   "chaves": "catalogo cardapio pizzaria opcoes pedido relatorio exportar vendas delivery retirada status cozinha entrega balcao mesa qr comanda senha imprimir viagem pix pagamento troco dinheiro cartao caixa acompanhar ja paguei encomenda agendamento data de retirada bolo sinal entrada adiantamento 50%"
  },
  {
   "id": "relatorio-contratos",
   "grupo": "Gestão",
   "nome": "Relatório de contratos",
   "rota": "/relatorioscontratos",
   "quem": "Gestor",
   "pontos": [
    {
     "x": 78.53,
     "y": 17.61,
     "w": 8.63,
     "h": 4.56,
     "titulo": "Imprimir",
     "texto": "Imprime ou salva em PDF pelo navegador."
    }
   ],
   "passos": [
    [
     "Analise resultados em Relatórios",
     "Escolha o período desejado para acompanhar desempenho de vendas e contratos."
    ]
   ],
   "duvidas": [],
   "chaves": "catalogo cardapio pizzaria opcoes pedido relatorio exportar vendas delivery retirada status cozinha entrega balcao mesa qr comanda senha imprimir viagem pix pagamento troco dinheiro cartao caixa acompanhar ja paguei encomenda agendamento data de retirada bolo sinal entrada adiantamento 50%"
  },
  {
   "id": "admin-uso",
   "grupo": "Super Admin",
   "nome": "Uso e alertas",
   "rota": "/admin",
   "quem": "Dono da plataforma",
   "pontos": [
    {
     "x": 19.38,
     "y": 28.17,
     "w": 30.63,
     "h": 3.07,
     "titulo": "Saúde da base",
     "texto": "Toque numa cor para filtrar as empresas."
    },
    {
     "x": 59.79,
     "y": 62.74,
     "w": 28.68,
     "h": 2.33,
     "titulo": "Alertas",
     "texto": "Quem parou de usar e como agir."
    }
   ],
   "passos": [
    [
     "Acompanhar o uso das empresas",
     "O Super Admin abre na aba Uso e alertas (a primeira das abas no topo: Uso e alertas, Empresas, Solicitações de adesão, Planos e preços, Cobrança; o número vermelho ao lado é a quantidade de alertas que pedem ação). A barra colorida \"Saúde da base de clientes\" mostra a distribuição das empresas; toque numa cor, na legenda ou num cartão para filtrar a tabela, e escolha a ordem (precisam de atenção primeiro, maior engajamento, atividade mais recente, mais registros ou nome). Com \"Atualizar sozinho a cada minuto\" ligado, os números se renovam enquanto a tela está aberta. Veja quantas empresas estão Ativas (uso nos últimos 7 dias), Esfriando (8 a 14 dias), Em risco (até 30), Paradas (mais de 30) ou que Nunca usaram. O quadro \"O que está sendo usado\" mostra quantas empresas usaram cada módulo em 30 dias sobre as que contratam. Em \"Alertas e o que fazer\", cada alerta traz as estratégias de ação e os botões Chamar no WhatsApp e Abrir empresa. Na tabela Uso por empresa, clique numa linha para ver a atividade por área, o último login e as estratégias. Precisa da migration 038."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "admin-empresas",
   "grupo": "Super Admin",
   "nome": "Empresas",
   "rota": "/admin",
   "quem": "Dono da plataforma",
   "pontos": [
    {
     "x": 88.96,
     "y": 11.35,
     "w": 9.09,
     "h": 4.42,
     "titulo": "Nova empresa",
     "texto": "Pode começar com 7 dias de teste."
    }
   ],
   "passos": [
    [
     "Editar uma empresa",
     "Na lista de empresas, clique no lápis. Na aba Dados e plano ajuste nome, CNPJ, plano, status e bloqueio; na aba Módulos marque o que o cliente contratou e clique em Salvar empresa."
    ],
    [
     "Criar usuários e dar permissões",
     "Na aba Usuários e permissões, crie o usuário com e-mail, senha inicial e cargo. Administrador e Gestor veem todos os módulos contratados (o responsável pela empresa entra como Administrador); para Vendedor/operador, toque nos módulos que ele pode usar."
    ],
    [
     "Liberar teste grátis de 7 dias",
     "Na empresa (lápis → Dados e plano), use \"Liberar teste de 7 dias\" no bloco Período de teste: todos os módulos ficam liberados até o fim do sétimo dia, contando hoje. Ao criar uma empresa você também pode marcar \"Começar com teste grátis de 7 dias\" (já vem marcado quando a empresa vem de uma solicitação de adesão). Quando o prazo acaba, a empresa volta sozinha para os módulos marcados na aba Módulos. Use \"Renovar por 7 dias\" ou \"Encerrar teste\" quando precisar. O cartão Em teste mostra quantas empresas estão testando, e Uso e alertas avisa 2 dias antes do fim e quando o teste termina."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "admin-solicitacoes",
   "grupo": "Super Admin",
   "nome": "Solicitações de adesão",
   "rota": "/admin",
   "quem": "Dono da plataforma",
   "pontos": [
    {
     "x": 88.77,
     "y": 34.68,
     "w": 8.25,
     "h": 4.75,
     "titulo": "Criar empresa",
     "texto": "Aproveita os dados do pedido."
    }
   ],
   "passos": [
    [
     "Veja quem pediu para assinar",
     "Cada linha traz empresa, contato e data."
    ],
    [
     "Atualize a situação",
     "Use a lista ao lado do nome: nova, em contato e assim por diante."
    ],
    [
     "Crie a empresa",
     "\"Criar empresa\" leva os dados do pedido e já sugere os 7 dias de teste."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "admin-planos",
   "grupo": "Super Admin",
   "nome": "Planos e preços",
   "rota": "/admin",
   "quem": "Dono da plataforma",
   "pontos": [
    {
     "x": 88.66,
     "y": 27.72,
     "w": 8.36,
     "h": 4.42,
     "titulo": "Novo pacote",
     "texto": "Nome, valor e módulos incluídos."
    },
    {
     "x": 19.1,
     "y": 81.29,
     "w": 15.38,
     "h": 2,
     "titulo": "Preço por módulo",
     "texto": "Vale para o plano Personalizado e módulos extras."
    }
   ],
   "passos": [
    [
     "Montar planos e preços",
     "Na aba Planos e preços, crie ou edite pacotes (nome, valor e módulos incluídos) e defina o preço de cada módulo avulso. Na empresa, escolha um pacote, o plano Personalizado (paga por módulo) ou deixe sem plano; módulos marcados fora do pacote são somados como avulsos. O resumo mostra a mensalidade, e o campo Valor mensal fixo substitui o cálculo quando houver negociação."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  },
  {
   "id": "admin-cobranca",
   "grupo": "Super Admin",
   "nome": "Cobrança",
   "rota": "/admin",
   "quem": "Dono da plataforma",
   "pontos": [
    {
     "x": 19.24,
     "y": 71,
     "w": 16.27,
     "h": 4.42,
     "titulo": "Gerar mensalidades",
     "texto": "Mostra uma prévia antes de criar."
    },
    {
     "x": 59.04,
     "y": 65.7,
     "w": 10.8,
     "h": 4.42,
     "titulo": "Configurar cobrança",
     "texto": "Prazos, Pix e WhatsApp da plataforma."
    },
    {
     "x": 67.01,
     "y": 91.33,
     "w": 5.01,
     "h": 4.42,
     "titulo": "Pagou",
     "texto": "Lança o recebimento e libera o acesso."
    }
   ],
   "passos": [
    [
     "Cobrar as mensalidades (aba Cobrança)",
     "Na aba Cobrança (o número vermelho é a quantidade de assinantes em atraso) os cartões mostram a receita do mês (recebido e o que falta), assinantes, empresas em teste grátis (e quantas acabam em 7 dias), em dia, vence em breve e em atraso (com valor e bloqueadas). Use as setas para trocar o mês e os filtros Todas, Em atraso, Vence em breve, Em aberto, Pagas e Em teste. Em cada mensalidade: \"Lembrar\" abre o WhatsApp do cliente com a mensagem pronta, \"Pagou\" lança o pagamento (valor, data, forma e observação: a empresa sai do teste ou da suspensão) e \"Cancelar\" pede o motivo. \"Gerar mensalidades\" mostra as empresas ativas fora do teste ainda sem mensalidade no mês, com o valor do plano + módulos avulsos (ou o valor fixo negociado); desmarque quem não deve ser cobrado e confirme. Ao lado ficam o ranking de quem mais pagou em 12 meses, os mais pontuais e a régua de lembretes."
    ],
    [
     "Configurar Pix, prazos e WhatsApp da cobrança",
     "Em Cobrança → \"Configurar cobrança\" defina quantos dias antes avisar (padrão 5), depois de quantos dias de atraso bloquear (padrão 10), o dia do vencimento (1 a 28), a chave Pix da plataforma com tipo, titular e cidade (vira o QR Code e o copia e cola no aviso do cliente) e o WhatsApp de atendimento. O boleto automático pela Asaas entra quando a conta for conectada; até lá o cliente paga pelo Pix e você confirma em \"Pagou\"."
    ]
   ],
   "duvidas": [],
   "chaves": "admin super admin empresa cliente modulos usuario permissao adesao assinar lead plano personalizado preco mensalidade apresentacao uso usabilidade engajamento churn cancelamento parou de usar alertas retencao teste trial periodo de teste gratis 7 dias visitas analytics cobranca pagamento pagou vitrine pagina inicial divulgar telas link do sistema adimplencia inadimplencia atraso em dia boleto pix lembrete ranking assinantes bloqueio"
  }
 ]
}
