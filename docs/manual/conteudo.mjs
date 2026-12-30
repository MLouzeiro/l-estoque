// Conteúdo editável do manual: POPs, controle de versão e quais passos da Autoajuda cada tela mostra.
// Depois de editar: node scripts/ajuda/gerar-manual.mjs

export const DOCUMENTO = { nome: 'Manual e POPs do L-Sistema', versao: '3.0', data: '30/12/2026', base: '52862e9', migration: '047', elaborado: 'Claude Code', aprovado: 'Pendente' }

// Regra de numeração dos documentos (não é a versão do sistema).
export const REGRAS = [
  ['Muda o fluxo, a tela ou quem executa', 'Sobe o primeiro número: 1.0 → 2.0', 'Treinar de novo quem usa'],
  ['Muda só o texto, o print ou um exemplo', 'Sobe o segundo número: 1.0 → 1.1', 'Avisar a equipe'],
  ['O sistema muda uma tela', 'A atualização do manual e do POP entra na mesma entrega', 'Conferir antes do merge'],
]

export const REVISOES = [
  { versao: '3.0', data: '30/12/2026', autor: 'Claude Code', itens: ['Caixa como tela própria, sem depender do módulo PDV.', 'Mesas na frente de caixa, com comanda, conta e cupom fiscal.', 'Nova tela "Mesa no caixa" e POPs do caixa revisados.'], aprovado: 'Pendente' },
  { versao: '2.0', data: '30/12/2026', autor: 'Claude Code', itens: ['Equipe: acesso por função e por tela (POP 16).', 'Caixa direto no menu Atendimento.', 'PDV escondido para empresa que não contratou.', 'Abrir o caixa pelo menu (POP 01).', 'Prints refeitos com o menu novo.'], aprovado: 'Pendente' },
  { versao: '1.0', data: '30/12/2026', autor: 'Claude Code', itens: ['Primeira edição: 54 telas percorridas no navegador, com prints de dados fictícios.', '18 POPs no molde de 7 campos.', 'Histórico do sistema de 09/11 a 30/12/2026.', 'Autoajuda: acentos corrigidos no guia de Contratos.'], aprovado: 'Pendente' },
]

// Entregas do sistema, conforme git log e PROGRESSO.md. migrations: faixa aplicada na entrega.
export const ENTREGAS = [
  { data: '30/12/2026', titulo: 'Caixa próprio com mesas', migrations: '', commits: 'c01bd19, 52862e9', itens: ['Caixa sem depender do módulo PDV', 'Comanda no balcão, viagem e delivery', 'Mesas na frente de caixa com comanda, conta e cupom fiscal'] },
  { data: '30/12/2026', titulo: 'Acesso por função e Caixa no menu', migrations: '', commits: '8efd882', itens: ['Função por usuário: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente', 'Caixa no grupo Atendimento', 'PDV escondido sem o módulo contratado'] },
  { data: '30/12/2026', titulo: 'Cobrança dos assinantes e vitrine', migrations: '046–047', commits: 'eed0518, 1799aa5, d5eca4e', itens: ['Mensalidades, aviso no topo e bloqueio por atraso', 'Cadastro sozinho com 7 dias grátis', 'Página inicial mostra cada sistema por dentro'] },
  { data: '29/12/2026', titulo: 'Estoque profissional e caixa da lanchonete', migrations: '043–045', commits: '7da2e3c, bd6ef2f, 1e86f27, ec930e5', itens: ['Entrada, saída, perda e ajuste com histórico', 'Inventário, fornecedores e relatórios', 'Saída só com autorização', 'Opções na própria tela e cupom do cliente'] },
  { data: '28/12/2026', titulo: 'NFC-e, pizzaria e delivery', migrations: '041–042', commits: 'dc40c27, 02dcff3, 27bdc29, 6ef048d, 69efc3e', itens: ['Cupom fiscal para o Maranhão', 'Montador de pizza e delivery por telefone', 'Importar débitos do CPF ou CNPJ', 'Conta impressa e cartão "Como funciona sua loja"'] },
  { data: '24 e 25/12/2026', titulo: 'Caixa do turno e pagar na retirada', migrations: '039–040', commits: '3fbdbeb, 69657de, 370aee9, bd92cdb', itens: ['Abrir, sangria, reforço e fechar o caixa', 'Indicadores do gestor', 'Teste grátis de 7 dias', 'Pedido de balcão com senha'] },
  { data: '22 e 23/12/2026', titulo: 'Pagamentos, encomendas e conciliação', migrations: '031–038', commits: '1d95083, 124d138, a4e193c, 55942b4, 6578302, 8c8a5ea', itens: ['Pix e formas de pagamento no catálogo', 'Data de retirada e sinal da encomenda', 'Analista financeiro e conciliação bancária', 'Painel de uso das empresas'] },
  { data: '20 e 21/12/2026', titulo: 'Food service, mesas e Super Admin', migrations: '022–030', commits: 'c4621de, 252cb12, 1212719, 72d0711, 9a0e559', itens: ['Mesas com QR, comandas e cozinha ao vivo', 'Planos, preço por módulo e solicitações de adesão', 'Correções de segurança'] },
  { data: '16 a 18/12/2026', titulo: 'Segurança entre empresas e cardápio', migrations: '016–022', commits: '55e0391, bead5ed, 21aa88e', itens: ['Cada empresa vê só o que é dela', 'Cardápio com opções', 'Pedidos e vendas em um painel só'] },
  { data: '11 a 15/12/2026', titulo: 'Notas de serviço, Uber/IR e Autoajuda', migrations: null, commits: '23e56a3, b4bec01, 97df606, ce2d4da, 273ef50', itens: ['NFS-e mensal por contrato', 'Uber, carnê-leão e agente contador', 'Autoajuda com prints e assistente'] },
  { data: '16/11 a 01/12/2026', titulo: 'Financeiro v2 e saúde financeira', migrations: '003–011', commits: 'c1550f2, 28ef765, d70e189, 8fb6582, 1b8fb3a', itens: ['Lançamentos, baixas e contas', 'Saúde financeira pessoal, familiar e da empresa', 'PDV renovado'] },
  { data: '09/11/2026', titulo: 'Primeiro registro no git', migrations: null, commits: 'bd01bb5', itens: ['Ponto de partida do histórico'] },
]

// tela -> passos da Autoajuda ("guia:índices"). Sem entrada: todos os passos do guia da tela.
export const PASSOS = {
  'caixa-mesa': 'lanchonete:9',
  apresentacao: 'super-admin:5', 'quero-assinar': 'super-admin:6', perfil: 'perfil-assinatura:0', assinatura: 'perfil-assinatura:1,2,3',
  'pdv-visao': 'pdv:0,12,13', 'pdv-caixa': 'pdv:1,2,3,5,8,4,6', 'pdv-opcoes': 'pdv:7;lanchonete:0,1,2,3,4,6,7', 'pdv-abrir': 'pdv:9', 'pdv-turno': 'pdv:10', 'pdv-fechar': 'pdv:11', pizzaria: 'lanchonete:5,6',
  pedidos: 'pedidos-relatorios:0,1,2,3,4,5,6,7', catalogo: 'pedidos-relatorios:8', 'pedido-cliente': 'pagamentos-pix:3',
  produtos: 'produtos:10,11', 'produto-novo': 'produtos:1,2,3,4,0', 'estoque-mov': 'produtos:5', 'estoque-historico': 'produtos:6', inventario: 'produtos:7', fornecedores: 'produtos:8', 'estoque-relatorios': 'produtos:9',
  financeiro: 'financeiro:2,3', 'financeiro-novo': 'financeiro:0,1', 'financeiro-analista': 'financeiro:4', conciliacao: 'financeiro:6', debitos: 'financeiro:5', notas: 'notas-fiscais:1,5,6', nfse: 'notas-fiscais:0,2,3,4',
  os: 'ordens-servico:1', 'os-nova': 'ordens-servico:0', 'os-detalhe': 'ordens-servico:1,2', 'crm-oportunidades': 'crm:1', contratos: 'contratos:0', 'contrato-detalhe': 'contratos:0,1,2,3',
  relatorios: 'pedidos-relatorios:9', 'relatorio-contratos': 'pedidos-relatorios:9',
  'admin-uso': 'super-admin:3', 'admin-empresas': 'super-admin:0,1,4', 'admin-planos': 'super-admin:2', 'admin-cobranca': 'super-admin:7,8',
}
// Telas sem passo próprio na Autoajuda.
export const PASSOS_PROPRIOS = {
  login: [['Digite o e-mail e a senha', 'São os dados criados em Equipe & Permissões ou no cadastro da empresa.'], ['Esqueceu a senha?', 'Toque em "Esqueci minha senha" para receber o link de troca por e-mail.'], ['Ainda não é cliente?', 'Toque em "Quero assinar" para criar a empresa com 7 dias grátis.']],
  'crm-clientes': [['Encontre o cliente', 'Busque por razão social ou nome fantasia e filtre pelo status.'], ['Abra a ficha', 'Clique na linha para ver contatos, oportunidades e tarefas.'], ['Cadastro novo', 'Hoje esta tela não tem botão de novo cliente. Os clientes aparecem aqui depois de cadastrados no banco; o ajuste está na lista de pendências.']],
  'crm-tarefas': [['Crie a tarefa', 'Toque em "Nova Tarefa" e informe título, cliente, prioridade e data.'], ['Conclua', 'Toque no círculo ao lado da tarefa quando terminar.'], ['Como chegar aqui', 'Abra a ficha de um cliente no CRM ou digite /crm/tarefas no endereço.']],
  'admin-solicitacoes': [['Veja quem pediu para assinar', 'Cada linha traz empresa, contato e data.'], ['Atualize a situação', 'Use a lista ao lado do nome: nova, em contato e assim por diante.'], ['Crie a empresa', '"Criar empresa" leva os dados do pedido e já sugere os 7 dias de teste.']],
}

const P = (cod, nome, area, tela, quem, entrada, passos, decisao, emergencia, pronto) => ({ cod, nome, area, tela, quem, entrada, passos, decisao, emergencia, pronto, versao: '1.0', data: '30/12/2026' })
export const POPS = [
  P('01', 'Abrir o caixa', 'Atendimento', 'pdv-abrir', 'Operador de caixa', 'Começo do turno, antes da primeira venda.',
    ['Contar o dinheiro da gaveta.', 'Tocar em "Caixa" no menu, no grupo Atendimento.', 'Tocar em "Abrir caixa".', 'Digitar o valor contado em Fundo de troco.', 'Confirmar em "Abrir caixa".'],
    [['aparece "Já existe um caixa aberto"', 'fechar o caixa do turno anterior (POP 08) antes de abrir.'], ['a gaveta está vazia', 'abrir com 0 e registrar um Reforço quando o troco chegar.']],
    ['O Caixa não abre e já há cliente esperando.', 'Anotar cada venda em papel: itens, valor e forma de pagamento. Quando voltar, abrir o caixa e lançar todas no mesmo dia.'],
    'O botão do topo está verde e mostra "Caixa aberto desde" com o horário.'),
  P('02', 'Vender no caixa', 'Atendimento', 'pdv-caixa', 'Operador de caixa', 'Cliente no balcão com o pedido definido.',
    ['Escolher como o cliente vai receber.', 'Adicionar os produtos pela busca, categoria ou código de barras.', 'Conferir quantidades e total com o cliente.', 'Escolher a forma de pagamento.', 'Escolher o Cupom do cliente.', 'Tocar em "Finalizar venda" (F5 ou F8) e revisar.', 'Entregar o troco e o cupom.'],
    [['é dinheiro', 'digitar o valor recebido; a venda só fecha se cobrir o total.'], ['é Pix', 'mostrar o QR e conferir o recebimento no app do banco antes de finalizar.'], ['o produto não aparece ou está sem saldo', 'chamar o responsável pelo estoque; não vender como outro item.']],
    ['A internet cai no meio da venda.', 'Não repetir a venda. Anotar em papel e, quando voltar, conferir em Últimas vendas se ela já entrou antes de lançar.'],
    'A venda aparece em Últimas vendas como Concluída, ou Paga · Em preparo.'),
  P('03', 'Pedido de balcão pago na retirada', 'Atendimento', 'pdv-opcoes', 'Operador de caixa', 'Cliente pede e quer pagar só quando buscar.',
    ['Escolher Balcão ou Para viagem.', 'Adicionar os itens e as opções.', 'Digitar o nome do cliente.', 'Tocar em "Enviar para a cozinha · pagar na retirada".', 'Informar a senha ao cliente.', 'Na retirada, abrir Contas abertas e escolher a conta pelo nome e pela senha.', 'Tocar em Fechar conta e receber.'],
    [['o cliente resolve pagar na hora', 'usar "Enviar para a cozinha e cobrar".'], ['há dois clientes com o mesmo nome', 'confirmar pela senha.']],
    ['O cliente não aparece para buscar.', 'Avisar o gestor e cancelar o pedido com o motivo. Não fechar a conta sem receber.'],
    'A conta saiu de Contas abertas e o valor entrou no caixa.'),
  P('04', 'Atender mesa ou comanda e fechar a conta', 'Atendimento', 'mesas', 'Garçom e operador de caixa', 'Cliente sentado, ou comanda entregue.',
    ['No Caixa, tocar na mesa (ou escolher Comanda) e lançar os itens, ou aceitar o pedido do QR.', 'Repetir o lançamento a cada nova rodada, na mesma mesa.', 'Quando pedirem a conta, tocar na mesa no Caixa e em "Imprimir conta".', 'Levar a conferência à mesa.', 'Tocar em Fechar conta e receber.', 'Entregar o comprovante.'],
    [['querem dividir', 'usar "Dividir por" antes de imprimir.'], ['o cliente pagou pelo Pix no celular', 'conferir no banco e usar "Confirmar Pix recebido".'], ['a cozinha ainda está preparando', 'fechar assim mesmo; o pedido mostra "Conta paga" e segue até ser servido.']],
    ['A mesa saiu sem pagar.', 'Avisar o gestor na hora. Não fechar como paga; cancelar com o motivo depois da decisão dele.'],
    'A mesa voltou para Livre e não há conta com o nome dela em Contas abertas.'),
  P('05', 'Pedido online com Pix', 'Atendimento', 'pedidos', 'Atendimento', 'Alerta de pedido novo em Catálogo & Pedidos.',
    ['Abrir o pedido e ler os itens, a entrega e as observações.', 'Esperar a etiqueta "Cliente informou Pix: confira".', 'Abrir o app do banco e achar o valor exato.', 'Tocar em "Confirmar Pix recebido".', 'Acompanhar o preparo e tocar em "Marcar pronto".', 'Avançar até "Confirmar entrega" ou "Finalizar".'],
    [['o valor não caiu', 'não confirmar; chamar o cliente pelo telefone do pedido.'], ['o valor veio diferente', 'combinar a diferença com o cliente antes de aceitar.'], ['é encomenda com sinal', 'usar "Confirmar sinal"; o restante fica para a retirada.']],
    ['O cliente manda um comprovante, mas o dinheiro não está na conta.', 'Não liberar o pedido. Comprovante não é pagamento: vale só o extrato do banco. Avisar o gestor.'],
    'O pedido está pago, saiu de Pendentes e o estoque foi baixado.'),
  P('06', 'Delivery por telefone', 'Atendimento', 'pdv-caixa', 'Operador de caixa', 'Cliente liga ou manda mensagem para pedir.',
    ['Escolher Delivery na Frente de caixa.', 'Digitar o telefone e teclar Enter.', 'Confirmar nome e endereço com o cliente.', 'Adicionar os itens ou "Repetir último pedido".', 'Conferir a taxa de entrega e dizer o total.', 'Escolher "Cobrar agora e enviar" ou "pagar na entrega".', 'Quando o entregador voltar, tocar em "Receber pagamento" no pedido.'],
    [['vai pagar em dinheiro na entrega', 'digitar com quanto vai pagar, para o troco ir separado.'], ['mudou de endereço', 'corrigir o endereço no pedido antes de enviar.']],
    ['O entregador não consegue entregar.', 'Ligar para o cliente. Sem resposta, o pedido volta para a loja e o gestor decide entre reenviar ou cancelar.'],
    'O pedido está como entregue e pago.'),
  P('07', 'Preparar pedidos na cozinha', 'Atendimento', 'cozinha', 'Cozinha', 'Pedido novo na coluna Novos.',
    ['No começo do turno, tocar em "Ativar som" e em "Tela cheia".', 'Ler o pedido inteiro, com as observações em amarelo.', 'Tocar em "Aceitar e preparar".', 'Preparar na ordem da tela: o mais antigo primeiro.', 'Conferir os itens e tocar em "Pronto".', 'Chamar a senha ou o garçom e tocar em "Entregue" ou "Servido".'],
    [['falta ingrediente', 'avisar o caixa antes de começar o preparo.'], ['o cronômetro ficou vermelho (mais de 20 min)', 'esse pedido passa na frente.'], ['é mesa ou comanda', 'usar "Servido"; a conta continua aberta.']],
    ['A tela da cozinha apagou ou travou.', 'Pedir ao caixa os pedidos pelo painel Catálogo & Pedidos e, se houver impressora, imprimir os cupons.'],
    'As colunas Novos e Em preparo estão vazias, ou só com pedidos dentro do tempo.'),
  P('08', 'Fechar o caixa', 'Atendimento', 'pdv-fechar', 'Operador de caixa', 'Fim do turno ou troca de operador.',
    ['Conferir se há contas abertas e resolver cada uma.', 'Tocar em "Caixa aberto" e depois em "Fechar caixa".', 'Contar o dinheiro e digitar em Dinheiro.', 'Conferir Pix no extrato e cartão na maquininha, e digitar os valores.', 'Ler a diferença mostrada.', 'Escrever a observação se não bateu.', 'Tocar em "Confirmar fechamento".'],
    [['aparece "Bateu"', 'confirmar o fechamento.'], ['falta ou sobra', 'recontar uma vez; se continuar, escrever o motivo e avisar o gestor.'], ['houve retirada não registrada', 'voltar e lançar a Sangria antes de fechar.']],
    ['O operador precisa sair antes do fim.', 'O gestor fecha o caixa com ele presente. O próximo operador abre um caixa novo.'],
    'O fechamento aparece em Últimos fechamentos com o nome de quem fechou.'),
  P('09', 'Receber mercadoria', 'Estoque', 'estoque-mov', 'Responsável pelo estoque', 'Entrega do fornecedor na porta.',
    ['Conferir a mercadoria com a nota antes de assinar.', 'Abrir Produtos & Estoque e tocar em "Entrada" no produto.', 'Digitar quantidade e custo unitário.', 'Escolher o fornecedor e informar lote e validade.', 'Digitar o número da nota.', 'Marcar o lançamento como conta a pagar, se for a prazo.', 'Tocar em "Registrar entrada" e repetir por produto.'],
    [['o produto não está cadastrado', 'cadastrar em "+ Novo Produto" com estoque inicial 0 e depois dar a entrada.'], ['veio menos do que a nota', 'dar entrada só do que chegou e registrar a diferença na observação.'], ['a validade está curta', 'chamar o gestor antes de aceitar.']],
    ['Mercadoria perecível chega e o sistema está fora do ar.', 'Guardar primeiro. Anotar na própria nota o que entrou e lançar no mesmo dia.'],
    'O Histórico do produto mostra a entrada, com o saldo antes e depois.'),
  P('10', 'Registrar perda ou uso interno', 'Estoque', 'estoque-mov', 'Quem tem a permissão "Lançar saídas do estoque"', 'Produto venceu, quebrou ou foi usado na loja.',
    ['Separar o produto e contar.', 'Abrir Produtos & Estoque e tocar em "Entrada / saída".', 'Escolher Perda (venceu, quebrou) ou Saída (uso interno).', 'Achar o produto e digitar a quantidade.', 'Escolher o motivo e escrever a observação.', 'Registrar e descartar o produto.'],
    [['o botão Saída não aparece', 'pedir a um administrador; só ele libera a permissão em Equipe.'], ['o sistema diz "Estoque insuficiente"', 'conferir o saldo físico e pedir um ajuste ao gestor.']],
    ['Suspeita de furto ou perda grande.', 'Não lançar como perda comum. Avisar o gestor e guardar as evidências; o lançamento vem depois da decisão dele.'],
    'A aba Movimentações mostra a perda, com motivo e responsável.'),
  P('11', 'Fazer o inventário', 'Estoque', 'inventario', 'Responsável pelo estoque; gestor aplica', 'Data combinada, ou diferença encontrada no dia a dia.',
    ['Organizar as prateleiras.', 'Abrir a aba Inventário e escolher o que contar.', 'Tocar em "Começar contagem".', 'Bipar ou digitar a quantidade de cada item.', 'Marcar "Só com diferença" e recontar esses itens.', 'O gestor revisa os valores e toca em "Aplicar ajustes".'],
    [['não deu para terminar', 'usar "Salvar e continuar depois".'], ['um item não foi contado', 'ele fica como está; contar antes de aplicar se for importante.'], ['já existe um inventário aberto', 'terminar ou cancelar o anterior.']],
    ['A loja precisa vender durante a contagem.', 'Pode vender. As vendas feitas durante a contagem não viram diferença.'],
    'O inventário foi encerrado e os ajustes aparecem em Movimentações.'),
  P('12', 'Lançar e pagar contas', 'Financeiro', 'financeiro', 'Financeiro', 'Chegou uma conta, ou uma conta venceu.',
    ['Tocar em "+ Novo Lançamento".', 'Informar descrição, tipo, valor, categoria e vencimento.', 'Anexar a nota ou o boleto.', 'Salvar sem marcar "Já está pago" se ainda não pagou.', 'No dia do pagamento, pagar no banco e tocar no check da linha.', 'Anexar o comprovante.'],
    [['pagou só uma parte', 'usar o cifrão ($) e informar o valor pago.'], ['há contas atrasadas', 'clicar no cartão vermelho e dar baixa em cada uma já paga.'], ['são impostos ou dívidas do CNPJ', 'usar a aba Importar débitos.']],
    ['A conta vence hoje e o sistema não abre.', 'Pagar no banco e guardar o comprovante. Lançar a baixa assim que voltar, com a data real.'],
    'A conta está paga, com comprovante, e o saldo confere com o banco.'),
  P('13', 'Conciliar o banco', 'Financeiro', 'conciliacao', 'Financeiro', 'Fechamento da semana ou do mês.',
    ['Baixar o extrato OFX ou CSV no site do banco.', 'Abrir Financeiro → Conciliação bancária.', 'Escolher a conta e enviar o extrato.', 'Conferir o saldo final.', 'Confirmar as sugestões corretas.', 'Resolver o que está só no extrato e só no sistema.', 'Salvar a conciliação.'],
    [['está só no extrato', 'usar "Lançar no sistema" (tarifas e recebimentos esquecidos).'], ['está só no sistema', 'verificar se a baixa foi feita na conta ou na data errada.'], ['o cartão veio com valor menor', 'conferir se a diferença é a taxa da maquininha.']],
    ['Aparece um débito que ninguém reconhece.', 'Falar com o banco na hora. A conciliação espera; o bloqueio da conta não.'],
    'O saldo do sistema é igual ao do extrato e a conciliação aparece em Conciliações salvas.'),
  P('14', 'Ordem de serviço, da abertura à assinatura', 'Serviços', 'os-nova', 'Técnico ou atendimento', 'Cliente deixa um equipamento ou contrata um serviço.',
    ['Tocar em "+ Nova OS" e preencher os dados do cliente.', 'Descrever o serviço, a prioridade e o técnico.', 'Incluir peças em "+ Produto" e mão de obra em "+ Serviço".', 'Salvar e informar o número ao cliente.', 'Abrir a OS e avançar o status durante o trabalho.', 'Enviar o link de assinatura ou colher na tela.'],
    [['o valor mudou depois do diagnóstico', 'pedir a aprovação do cliente antes de executar.'], ['o cliente não aprova', 'registrar na OS e devolver o equipamento.']],
    ['O cliente leva o equipamento sem assinar.', 'Mandar o link de assinatura no mesmo dia. A OS fica em aguardando assinatura até lá.'],
    'A OS está Assinada e os valores conferem com o combinado.'),
  P('15', 'Emitir a NFS-e do contrato', 'Financeiro', 'contrato-detalhe', 'Financeiro', 'Serviço do mês prestado, ou parcela recebida.',
    ['Abrir o contrato do cliente.', 'Conferir em "Ver Dados Completos da Empresa" o documento e o endereço.', 'Tocar em "Emitir NFS-e" e escolher o mês de competência.', 'Escolher "Valor do serviço" ou "Valor pago".', 'Conferir código de serviço e ISS.', 'Emitir, baixar o PDF e enviar ao cliente.'],
    [['não há certificado A1', 'emitir no Emissor Nacional (gov.br); essa nota não aparece no sistema.'], ['a nota sai como simulada', 'ela não tem valor fiscal; falta ativar o modo real.'], ['já existe nota do mês e o valor mudou', 'emitir uma complementar.']],
    ['A nota foi emitida com dado errado.', 'Cancelar e emitir outra. Falar com o contador se o prazo de cancelamento da prefeitura já passou.'],
    'A nota do mês está autorizada e o cliente recebeu o PDF.'),
  P('16', 'Incluir ou desligar um funcionário', 'Gestão', 'equipe', 'Administrador', 'Contratação, mudança de função ou saída.',
    ['Abrir Equipe & Permissões e tocar em "+ Adicionar Membro".', 'Informar nome, e-mail e senha inicial.', 'Escolher a Função: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente.', 'Se precisar, tocar em "ajustar" e marcar tela por tela.', 'Pedir que ela entre e troque a senha em Meu Perfil.', 'Conferir com ela quais telas aparecem no menu.'],
    [['ela vai operar o caixa', 'escolher a função Caixa; ela entra direto na tela do Caixa.'], ['a função mudou e o menu não', 'pedir que ela saia e entre de novo.'], ['ela está saindo da empresa', 'tocar em "Remover" no mesmo dia.']],
    ['Saída em conflito ou suspeita de uso indevido.', 'Remover o acesso antes da conversa. Depois conferir Movimentações e Últimos fechamentos.'],
    'A pessoa entra e vê só o que precisa; quem saiu não entra mais.'),
  P('17', 'Cobrar os assinantes', 'Plataforma', 'admin-cobranca', 'Dono da plataforma (Super Admin)', 'Começo do mês, ou número vermelho na aba Cobrança.',
    ['Conferir em "Configurar cobrança" o Pix, os prazos e o WhatsApp.', 'Tocar em "Gerar mensalidades" e revisar a prévia.', 'Filtrar por "Vence em breve" e "Em atraso".', 'Usar "Lembrar" para avisar pelo WhatsApp.', 'Conferir cada pagamento no banco.', 'Tocar em "Pagou" com a data e o valor reais.'],
    [['a empresa está em teste', 'esperar o fim dos 7 dias.'], ['passou do prazo de atraso', 'o acesso é pausado sozinho e volta quando o pagamento é lançado.'], ['a cobrança está errada', 'usar "Cancelar" com o motivo.']],
    ['Cliente que já pagou aparece bloqueado.', 'Conferir o banco e lançar "Pagou" na hora; o acesso volta em seguida.'],
    'Toda mensalidade do mês está paga, em cobrança ou cancelada com motivo.'),
  P('18', 'Publicar uma nova versão do sistema', 'Plataforma', 'ajuda', 'Desenvolvedor', 'Mudança pronta e testada na máquina.',
    ['Rodar npm test, npm run build e npm run lint.', 'Atualizar a Autoajuda e os prints da tela que mudou.', 'Atualizar o POP afetado e a versão em docs/manual/conteudo.mjs.', 'Rodar node scripts/ajuda/gerar-manual.mjs.', 'Registrar a rodada em PROGRESSO.md e fazer o commit.', 'Aplicar a migration nova no Supabase, se houver, e conferir.', 'Publicar com a autorização do dono e testar a tela no ar.'],
    [['há migration', 'aplicar e testar o banco antes de publicar o site.'], ['a migration já aplicada tem erro', 'criar uma nova corretiva; nunca editar a antiga.'], ['um teste falha', 'não publicar.']],
    ['A versão nova quebrou a loja.', 'Voltar para a publicação anterior no painel da Vercel e avisar os clientes. Corrigir depois, com calma.'],
    'A versão está no ar, testada, e a tabela de entregas tem a linha nova.'),
]

// POPs revisados depois da primeira edição
Object.assign(POPS.find((p) => p.cod === '16'), { versao: '2.0' })
Object.assign(POPS.find((p) => p.cod === '01'), { versao: '1.1' })
for (const c of ['02', '04', '16']) { const p = POPS.find((x) => x.cod === c); if (p) p.versao = c === '16' ? '2.1' : '2.0' }
