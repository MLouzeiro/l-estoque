/* Gerado por scripts/exportar-lia.mjs em 2027-01-01T04:34:36.462Z.
   Nao edite manualmente: rode "npm run lia:exportar" novamente. */
window.LIA_CONHECIMENTO = {
  "nome": "Léo",
  "desenvolvedor": "M.Louzeiro",
  "saudacao": "Tchal! Eu sou o Léo, assistente do L-Sistema. Pergunte sobre qualquer tela ou escolha uma sugestão abaixo. Estou sempre por aqui!",
  "tituloPainel": "assistente do sistema",
  "rotasOcultas": [
    "/pdv"
  ],
  "sugestoes": [
    "Como emitir NFS-e de um contrato?",
    "Como registrar o pagamento de uma parcela?",
    "Como vender no PDV?",
    "Como voltar ao menu depois do PDV?",
    "Como cadastrar um produto no estoque?",
    "Como montar um cardápio de pizzaria?",
    "Onde lanço despesas no financeiro?",
    "Como funciona o Uber e o IR?",
    "Como criar uma ordem de serviço?",
    "Como editar os dados da empresa?",
    "Como funcionam os planos e módulos?"
  ],
  "guias": [
    {
      "id": "dashboard",
      "categoria": "operacao",
      "rota": "/",
      "rotas": [
        "/"
      ],
      "titulo": "Dashboard (Visão Geral)",
      "subtitulo": "Resumo rápido das vendas, caixa, estoque baixo e alertas do dia",
      "resumo": "É a primeira tela ao entrar no sistema. Mostra os principais números da empresa, atalhos para o PDV e avisos do que precisa de atenção imediata.",
      "palavrasChave": [
        "inicio",
        "home",
        "painel",
        "resumo",
        "kpi",
        "graficos",
        "atalhos",
        "como funciona",
        "fluxo",
        "passo a passo",
        "pizzaria",
        "lanchonete",
        "confeitaria",
        "garcom"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/dashboard.png",
          "titulo": "Tela inicial do Dashboard",
          "legenda": "Painel com indicadores do mês, atalho de busca (Ctrl+K) e menu lateral de módulos."
        }
      ],
      "passos": [
        {
          "titulo": "Veja \"Como funciona sua loja\"",
          "detalhe": "No topo do Dashboard, escolha o tipo de negócio (Pizzaria e restaurante, Lanchonete ou Confeitaria) e como o pedido chega (Mesa com QR, Garçom na mesa, Balcão, Delivery, Encomenda...). Toque em \"Próximo passo\" para ver, em ordem, quem faz cada etapa (Cliente, Garçom, Cozinha, Caixa, Atendimento) e em que tela. A escolha fica salva no navegador. \"Esconder\" recolhe o cartão; para ver de novo, toque em \"Como funciona sua loja\" no topo."
        },
        {
          "titulo": "Confira os indicadores do topo",
          "detalhe": "Veja faturamento, saldo, produtos em alerta e ordens pendentes sem precisar abrir vários relatórios."
        },
        {
          "titulo": "Use a busca rápida (Ctrl+K)",
          "detalhe": "Clique na barra de busca superior ou pressione Ctrl+K para ir direto a qualquer tela ou localizar um produto."
        },
        {
          "titulo": "Acompanhe o sino de notificações",
          "detalhe": "O ícone de sino no topo avisa sobre estoque baixo, OS aguardando assinatura e contas vencidas."
        },
        {
          "titulo": "Alterne entre modo escuro e claro",
          "detalhe": "Use o botão de sol/lua no topo direito para alternar o tema na hora; a preferência fica salva no navegador."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Não consigo sair do modo escuro. Como faço?",
          "resposta": "Clique no botão de sol no topo direito para ativar o modo claro, ou no botão de lua para voltar ao modo escuro. O sistema guarda sua escolha para os próximos acessos."
        },
        {
          "pergunta": "Não vejo algum módulo no menu lateral. Por quê?",
          "resposta": "Os módulos exibidos dependem do plano da empresa e das permissões liberadas em Equipe & Permissões."
        },
        {
          "pergunta": "Para que serve o personagem animado no canto da tela?",
          "resposta": "É o Léo, assistente do sistema. Ele responde dúvidas, mostra o guia da tela e abre a rota correspondente. Passe o mouse para receber um \"Tchal!\" e clique ou toque para conversar."
        }
      ]
    },
    {
      "id": "assistente",
      "categoria": "operacao",
      "rota": null,
      "rotas": [],
      "titulo": "Assistente Léo (Ajuda em Tempo Real)",
      "subtitulo": "Personagem animado que responde dúvidas e mostra o guia da tela na hora",
      "resumo": "O Léo fica no canto inferior direito de todas as telas, sempre em movimento. Passe o mouse para ele dizer \"Tchal!\" e clique ou toque para abrir um chat com sugestões. Ao tocar, ele também gira ou dá um pulinho antes de abrir. Ele usa o conteúdo da Autoajuda para explicar qualquer tela, mostrar o passo a passo e abrir a rota correspondente.",
      "palavrasChave": [
        "assistente",
        "lia",
        "leo",
        "léo",
        "personagem",
        "mascote",
        "tchal",
        "chat",
        "duvida",
        "pergunta",
        "tempo real",
        "ajuda"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/assistente-lia.png",
          "titulo": "Assistente Léo aberto",
          "legenda": "Chat com sugestões, resposta da pergunta e guia completo com prints."
        }
      ],
      "passos": [
        {
          "titulo": "Encontre o Léo no canto inferior direito",
          "detalhe": "O personagem fica fixo em todas as telas e se movimenta o tempo todo. Ao passar o mouse, ele cumprimenta com \"Tchal!\"; ao tocar, pode dar uma volta."
        },
        {
          "titulo": "Clique ou toque no personagem para abrir o chat",
          "detalhe": "O Léo abre com uma saudação e sugestões de perguntas prontas. Você também pode digitar qualquer dúvida."
        },
        {
          "titulo": "Pergunte e veja o guia completo",
          "detalhe": "Ao responder, ele mostra o guia da tela encontrada, os prints e o botão \"Ir para a tela\"."
        },
        {
          "titulo": "Use a autoajuda como base",
          "detalhe": "As respostas vêm dos guias da Central de Autoajuda. Se atualizar um guia, o Léo passa a explicar a versão nova."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Onde revejo o tour de boas-vindas?",
          "resposta": "O tour abre sozinho no primeiro acesso de cada usuário e mostra só as telas liberadas para a empresa. Para ver de novo, clique em \"Ver tour de boas-vindas\" no topo da Autoajuda ou busque \"tour\" na busca rápida (Ctrl+K)."
        },
        {
          "pergunta": "O Léo sabe usar todas as telas?",
          "resposta": "Ele cobre as telas e fluxos documentados na Autoajuda: Dashboard, PDV, Estoque, Ordens, Financeiro, Contratos/NFS-e, Saúde/Uber-IR, CRM, Equipe, Pedidos/Relatórios e Perfil/Assinatura."
        },
        {
          "pergunta": "O que significa \"Tchal!\"?",
          "resposta": "É o cumprimento do Léo quando você passa o mouse ou foca no personagem. Toque nele para ver uma reação e abrir o chat."
        },
        {
          "pergunta": "O Léo funciona no celular?",
          "resposta": "Sim. No celular ele aparece menor no canto da tela e o painel se ajusta à largura."
        },
        {
          "pergunta": "Quem desenvolveu o sistema e o Léo?",
          "resposta": "O L-Sistema, o assistente Léo e a marca M.Louzeiro foram criados por Marcio Louzeiro (M.Louzeiro)."
        }
      ]
    },
    {
      "id": "pdv",
      "categoria": "operacao",
      "rota": "/pdv",
      "rotas": [
        "/pdv"
      ],
      "titulo": "PDV (Ponto de Venda)",
      "subtitulo": "Vendas rápidas no balcão, carrinho, desconto, unidade e emissão de NFS-e",
      "resumo": "Tela pensada para agilidade no caixa. Você busca produtos por nome ou código, aplica desconto, escolhe a forma de pagamento, define opcionalmente a unidade e conclui a venda em segundos.",
      "palavrasChave": [
        "venda",
        "caixa",
        "balcao",
        "carrinho",
        "desconto",
        "f2",
        "recibo",
        "pix",
        "opcoes",
        "observacao",
        "menu",
        "voltar",
        "navegacao",
        "responsivo",
        "notebook",
        "unidade",
        "loja",
        "categoria",
        "mais vendidos",
        "contas abertas",
        "mesa",
        "comanda",
        "atendimento",
        "abrir caixa",
        "fechar caixa",
        "fundo de troco",
        "sangria",
        "reforco",
        "fechamento",
        "diferenca de caixa",
        "indicadores",
        "ticket medio",
        "horario de pico",
        "gestor",
        "pedido de balcao",
        "nome do cliente",
        "pagar na retirada",
        "pagar depois",
        "senha",
        "cozinha",
        "imprimir conta",
        "conferencia",
        "pre-conta",
        "cupom",
        "comprovante",
        "dividir conta",
        "garcom",
        "nfc-e",
        "nfce",
        "cupom fiscal",
        "nota fiscal",
        "cpf na nota",
        "sefaz",
        "cupom do cliente",
        "sem cupom",
        "comprovante de venda",
        "adicionais",
        "sem cebola",
        "f8",
        "lanchonete"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/pdv.png",
          "titulo": "Frente de Caixa (PDV)",
          "legenda": "Menu lateral compacto do PDV com visão geral, vendas, carrinho e ajustes."
        },
        {
          "src": "/ajuda/prints/lanchonete-caixa.png",
          "titulo": "Caixa da lanchonete",
          "legenda": "Opções do combo ajustadas na própria tela (batata, bebida, adicionais, sem cebola) e o Cupom do cliente antes de cobrar."
        }
      ],
      "passos": [
        {
          "titulo": "Abra o PDV pelo botão verde ou tecla F2",
          "detalhe": "Em qualquer tela principal, clique em \"Abrir PDV\" ou aperte F2 no teclado."
        },
        {
          "titulo": "Adicione os itens ao carrinho",
          "detalhe": "Use \"Buscar produto\" (nome, código ou código de barras) ou toque numa categoria acima da grade para ver só aqueles itens. A caixa ao lado ordena a grade de A a Z ou por Mais vendidos (com base nas últimas vendas, sem contar as canceladas). Produtos sem foto aparecem com as iniciais, na cor da categoria. Ajuste a quantidade e, se precisar, aplique desconto. Produtos com opções (tamanho, sabor, borda ou adicionais) pedem a escolha antes de entrar no carrinho; produtos simples entram direto. Na lanchonete, as opções aparecem na própria tela, acima da grade, em botões de toque (ex.: Batata M, Coca lata, + Bacon, Sem cebola): toque nas escolhas, escreva uma observação se quiser e toque em \"Adicionar · R$ ...\". Esc ou Cancelar fecha sem adicionar."
        },
        {
          "titulo": "Faça o pedido de quem chega no balcão",
          "detalhe": "No topo da Frente de caixa, em \"Como o cliente vai receber\", escolha Balcão (ou Para viagem, Mesa e Comanda, quando ligados nas Configurações). Venda direta continua como sempre: paga e entrega na hora, sem cozinha. Em Balcão aparece o bloco \"Cliente (opcional)\" no carrinho: nome para chamar, telefone e uma observação que vai para a cozinha (ex.: sem cebola). Toque em \"Enviar para a cozinha e cobrar\": o pedido sai pago, com senha de chamada e o nome do cliente na cozinha e no cupom."
        },
        {
          "titulo": "Deixe o cliente pagar na retirada",
          "detalhe": "Em Balcão ou Para viagem, informe o nome do cliente e toque em \"Enviar para a cozinha · pagar na retirada\". O pedido continua Balcão ou Para viagem, recebe a senha, vai para a cozinha sem cobrar e fica em Contas abertas como \"Balcão · nome · senha\"; na retirada, abra Contas abertas → essa conta → Fechar conta (com troco). Não precisa ligar a Comanda. O valor só entra no caixa quando a conta é fechada. Se já houver conta aberta com o mesmo nome, o pedido entra nela (o caixa avisa)."
        },
        {
          "titulo": "Caixa da lanchonete: cardápio, mesas e itens da conta",
          "detalhe": "Na lanchonete o cardápio começa fechado para a tela ficar limpa: toque em \"Abrir cardápio para adicionar itens\" (ou F2) para ver os produtos e em \"Esconder cardápio\" para fechar. O botão no canto do título esconde ou mostra o menu lateral (a escolha fica salva no aparelho). Em Mesa aparece a faixa de mesas: verde é livre e âmbar tem conta aberta, com o total; um toque escolhe a mesa. Com a mesa ou comanda escolhida, o painel \"Já na conta\" mostra, ao lado, todos os pedidos que o cliente já fez, cada um com o botão \"Comanda\" para reimprimir, e os botões \"Imprimir conta\" e \"Fechar conta\". Deixe marcado \"Imprimir comanda ao lançar\" para sair a comanda do pedido no caixa assim que lançar. A tela se ajusta ao computador, tablet e celular."
        },
        {
          "titulo": "Imprima a conta para o garçom levar à mesa",
          "detalhe": "O cliente pode pedir várias vezes enquanto estiver na mesa: todos os pedidos somam na mesma conta. Quando ele pedir a conta, use um destes caminhos: no caixa, escolha Mesa (ou Comanda) e a mesa; aparece o botão \"Imprimir conta · Mesa X · valor\". Ou abra Contas abertas e toque em \"Imprimir conta\" ao lado da mesa, comanda ou balcão. O garçom também imprime pela tela Mesas & QR, no botão \"Imprimir conta\" da mesa ocupada. Escolha \"Dividir por\" (quantas pessoas, opcional) e toque em Imprimir: sai a Conferência de conta com todos os itens de todos os pedidos, o total e o valor por pessoa. Ao fechar a conta, deixe marcado \"Imprimir comprovante para o cliente\" para sair o comprovante com a forma de pagamento, o valor recebido e o troco. A largura do papel (80 mm ou 58 mm) é a mesma escolhida na Cozinha. Esses cupons não são documento fiscal."
        },
        {
          "titulo": "Escolha o cupom do cliente antes de cobrar",
          "detalhe": "Abaixo da forma de pagamento fica \"Cupom do cliente\": Sem cupom, Comprovante ou Cupom fiscal. Comprovante imprime na térmica, logo após cobrar, os itens com as opções, o total, a forma de pagamento, o valor recebido e o troco, com a senha quando for Balcão ou Para viagem (não é documento fiscal). Cupom fiscal abre a emissão da NFC-e e só fica disponível com a NFC-e configurada em Notas Fiscais → NFC-e (precisa de CNPJ, certificado A1 e CSC). O caixa lembra a última escolha neste computador. Pedidos lançados em mesa, comanda ou \"pagar na retirada\" não imprimem aqui: o comprovante sai ao fechar a conta. Atalho: F5 ou F8 cobra."
        },
        {
          "titulo": "Emita a NFC-e (cupom fiscal) no fim da venda",
          "detalhe": "Com a NFC-e ativada em Notas Fiscais → NFC-e e \"Cupom fiscal\" escolhido no Cupom do cliente, ao concluir uma venda paga (ou fechar a conta de uma mesa, comanda ou balcão) abre a janela \"Emitir NFC-e\": digite o CPF ou CNPJ se o cliente quiser na nota (ou deixe vazio) e toque em \"Emitir e imprimir\". A conta inteira vira um cupom só, com todos os pedidos. Autorizada pela Sefaz, o cupom fiscal com QR Code sai na impressora. Se a Sefaz recusar, aparece o motivo e o botão \"Tentar de novo\". Em Últimas vendas há o botão NFC-e para emitir depois. Enquanto estiver em homologação, o cupom sai com \"SEM VALOR FISCAL\"."
        },
        {
          "titulo": "Confira variações e observações no carrinho",
          "detalhe": "Cada combinação de opções fica separada no carrinho com o resumo e a observação do item. Produtos marcados como sem controle de estoque continuam disponíveis mesmo com saldo zero."
        },
        {
          "titulo": "Finalize o pagamento e emita nota se desejar",
          "detalhe": "Escolha a forma de pagamento (Pix, dinheiro, cartão) e revise a venda. No Dinheiro, digite o valor recebido ou toque num valor rápido (Exato, R$ 50, R$ 100...): o troco aparece em destaque e, se o valor não cobrir, aparece \"Falta R$ ...\". No Pix, o QR Code sai com o valor da venda e mostra o recebedor, a instituição e a chave cadastrados em Pagamentos e Pix; toque em \"Mostrar ao cliente\" para ampliar. Sem chave cadastrada, o caixa avisa e o administrador vê o link \"Configurar Pix\". Se houver unidades cadastradas, selecione opcionalmente a unidade/loja que terá o estoque baixado. Ao confirmar, a venda fica paga e finalizada; na lista de vendas você pode clicar no ícone de NFS-e."
        },
        {
          "titulo": "Abra o caixa no começo do turno",
          "detalhe": "No topo da Frente de caixa, toque em \"Abrir caixa\" e informe o fundo de troco (o dinheiro que já está na gaveta). O botão fica verde com \"Caixa aberto desde HH:MM\". Só pode haver um caixa aberto por empresa. Vender continua funcionando com o caixa fechado; abrir o caixa serve para conferir o turno."
        },
        {
          "titulo": "Registre sangria e reforço",
          "detalhe": "Com o caixa aberto, toque no botão verde e use \"Sangria\" quando tirar dinheiro da gaveta (depósito, pagamento de motoboy) ou \"Reforço\" quando colocar mais troco. Informe o valor e o motivo. A sangria não pode passar do dinheiro esperado na gaveta. O painel mostra a conta: fundo de troco + vendas em dinheiro + reforços − sangrias."
        },
        {
          "titulo": "Feche o caixa conferindo cada forma de pagamento",
          "detalhe": "Toque em \"Fechar caixa\" e digite quanto você contou em Dinheiro, Pix, Cartão (débito e crédito) e Outros. Ao lado aparece o esperado pelo sistema (vendas pagas no período, sem canceladas) e a diferença em tempo real: \"Bateu\", \"Sobrou R$ ...\" ou \"Faltou R$ ...\". Escreva uma observação se houver diferença. O fechamento fica gravado com o nome de quem abriu e de quem fechou."
        },
        {
          "titulo": "Acompanhe os indicadores do gestor no Dashboard",
          "detalhe": "Administradores veem, no Dashboard do PDV, o bloco \"Indicadores do gestor\": faturamento de hoje comparado com o mesmo dia da semana passada, pedidos e ticket médio, últimos 7 dias contra os 7 anteriores, mês atual, tempo médio da cozinha (e quantos passaram de 20 min), pedidos em aberto, mais vendidos, horário de pico, canais (Balcão/PDV, Catálogo online, QR da mesa), jeitos de atender, formas de pagamento, cancelados e os últimos fechamentos de caixa com a diferença. Use \"Atualizar\" para recalcular."
        },
        {
          "titulo": "Volte ao menu principal quando precisar",
          "detalhe": "O PDV abre em tela cheia. Para voltar ao sistema, toque em \"← Sistema\" no canto superior esquerdo. Na mesma barra ficam Ajuda, tema claro/escuro e Sair. O item Dashboard do menu interno do PDV mostra a visão geral do caixa: o Faturamento hoje soma só vendas pagas (canceladas não entram) e cada venda mostra o status real (Concluída, Paga · Em preparo, Aguardando aceite, Conta aberta ou Cancelada)."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Como volto ao menu principal depois de entrar no PDV?",
          "resposta": "Toque em \"← Sistema\", no canto superior esquerdo, em qualquer tamanho de tela. O menu interno do PDV (Dashboard, Caixa, Pedidos, Estoque) alterna apenas entre as telas do próprio PDV. Para ir direto à frente de caixa, use \"Caixa\" no grupo Atendimento do menu principal."
        },
        {
          "pergunta": "Onde vejo as mesas e comandas com conta aberta no caixa?",
          "resposta": "No topo da Frente de caixa, botão \"Contas abertas\" com o número de contas. Ele aparece quando a empresa usa mesa ou comanda (ou já tem conta aberta). Se o seletor de atendimento (Balcão, Viagem, Mesa, Comanda, Delivery) não aparece no carrinho, o administrador vê o convite \"Atende mesa, viagem ou delivery?\", que abre as Configurações para ligar as formas de atendimento."
        },
        {
          "pergunta": "Como faço pedido para quem chega no balcão?",
          "resposta": "Na Frente de caixa, escolha Balcão em \"Como o cliente vai receber\", adicione os itens, coloque o nome do cliente (opcional) e toque em \"Enviar para a cozinha e cobrar\". O pedido vai para a cozinha com senha. Para o cliente pagar depois, use \"Enviar para a cozinha · pagar na retirada\": a conta fica em Contas abertas com o nome dele. Na cozinha, esse pedido aparece com a senha e o nome do cliente, e a observação \"paga na retirada\"."
        },
        {
          "pergunta": "O cliente pediu a conta. Como imprimo para o garçom?",
          "resposta": "No caixa: escolha Mesa e a mesa → botão \"Imprimir conta\". Ou Frente de caixa → Contas abertas → \"Imprimir conta\" na mesa ou comanda. O garçom pode usar Mesas & QR → \"Imprimir conta\" na mesa ocupada. Depois → (opcional) Dividir por N pessoas → Imprimir. Sai a Conferência de conta com os itens, o total e o valor por pessoa. Depois de receber, use \"Fechar conta\" com \"Imprimir comprovante para o cliente\" marcado. São cupons não fiscais; o cupom fiscal (NFC-e) é emitido ao fechar a conta quando a NFC-e está configurada em Notas Fiscais → NFC-e."
        },
        {
          "pergunta": "Como imprimo o cupom para o cliente no caixa da lanchonete?",
          "resposta": "Antes de cobrar, em \"Cupom do cliente\", escolha Comprovante (cupom não fiscal com itens, pagamento e troco) ou Cupom fiscal (NFC-e, quando configurada). Ao cobrar, o cupom sai na impressora térmica e a senha aparece na tela. A escolha fica salva neste computador. Sem cupom não imprime nada, mas o pedido da cozinha continua podendo ser impresso pelo botão Imprimir da senha."
        },
        {
          "pergunta": "Fechei o caixa e deu diferença. O que faço?",
          "resposta": "\"Faltou\" quer dizer que você contou menos do que o sistema esperava; \"Sobrou\", mais. Confira se alguma venda foi lançada na forma errada (por exemplo, Pix registrado como dinheiro), se ficou sangria sem registrar ou se há venda ainda pendente de pagamento (pendentes não entram no esperado). O fechamento não pode ser desfeito; anote a explicação na observação. Os últimos fechamentos aparecem no Dashboard do PDV para o administrador."
        },
        {
          "pergunta": "O que entra no valor esperado do caixa?",
          "resposta": "Vendas pagas e não canceladas cujo pagamento foi confirmado entre a abertura e o fechamento, separadas por forma (dinheiro, Pix, cartão, outros). O sinal de encomenda conta no dia em que foi confirmado, e a venda dessa encomenda entra só com o restante. No dinheiro somam-se ainda o fundo de troco e os reforços, e saem as sangrias."
        },
        {
          "pergunta": "Quem vê os indicadores do gestor?",
          "resposta": "Só administradores da empresa, no Dashboard do PDV. Os números consideram vendas pagas e sem canceladas; o tempo de cozinha aparece quando os pedidos passam por \"Em preparo\" e \"Pronto\" na tela da Cozinha."
        },
        {
          "pergunta": "Como calculo o troco no caixa?",
          "resposta": "Escolha Dinheiro e informe quanto o cliente entregou, digitando ou tocando nos valores rápidos (Exato e as notas mais prováveis para o total). O troco aparece na hora; se faltar dinheiro, aparece \"Falta R$ ...\" e a venda não é finalizada. O mesmo cálculo vale ao fechar a conta de uma mesa ou comanda."
        },
        {
          "pergunta": "Onde altero a chave Pix usada no caixa?",
          "resposta": "Em Gestão > Pagamentos e Pix. Cada empresa tem a sua chave, com tipo, titular e instituição; o caixa, o catálogo e o QR das mesas usam esses mesmos dados. Nas Configurações do PDV aparece só o resumo e o atalho para essa tela."
        },
        {
          "pergunta": "A venda do PDV dá baixa no estoque e entra no financeiro?",
          "resposta": "Sim. Ao confirmar a venda, o sistema calcula os preços no servidor, baixa o estoque global e, se você escolher uma unidade na revisão, também o estoque dessa loja, além de gerar o título no financeiro. Produtos sem controle de estoque não têm baixa automática."
        },
        {
          "pergunta": "Para que serve a unidade na confirmação da venda?",
          "resposta": "É opcional. Ao escolher uma unidade/loja, a baixa de estoque fica vinculada a ela; sem escolha, vale apenas o estoque global. A lista mostra somente unidades ativas da sua organização."
        },
        {
          "pergunta": "Posso tentar confirmar de novo se a conexão falhar?",
          "resposta": "Sim. Enquanto o carrinho, o desconto e o pagamento forem os mesmos, o PDV reaproveita a mesma chave de segurança e não duplica a venda. Se você alterar os dados, uma nova tentativa gera outra venda."
        },
        {
          "pergunta": "Como vendo uma pizza meio a meio ou com borda recheada?",
          "resposta": "Ao clicar no produto com opções, escolha os sabores e a borda (na pizzaria, use também o Montador de pizza no topo do caixa). O PDV calcula o preço pelas regras configuradas no cadastro do produto e guarda a observação do item."
        }
      ]
    },
    {
      "id": "produtos",
      "categoria": "operacao",
      "rota": "/produtos",
      "rotas": [
        "/produtos"
      ],
      "titulo": "Produtos & Estoque",
      "subtitulo": "Cadastro, entrada e saída com histórico, inventário, fornecedores, validade e relatórios",
      "resumo": "Cadastre produtos e controle tudo que entra e sai: cada entrada, saída, perda ou ajuste fica no histórico com motivo e responsável. Faça inventário (contagem), cadastre fornecedores, acompanhe lotes e validade e veja lista de compra, produtos parados e curva ABC.",
      "palavrasChave": [
        "produto",
        "estoque",
        "cadastro",
        "entrada",
        "saida",
        "perda",
        "ajuste",
        "movimentacao",
        "historico",
        "inventario",
        "contagem",
        "balanco",
        "fornecedor",
        "lote",
        "validade",
        "vencimento",
        "lista de compra",
        "reposicao",
        "parado",
        "curva abc",
        "custo medio",
        "importar",
        "planilha",
        "csv",
        "excel",
        "codigo de barras",
        "preco",
        "codigo",
        "etiqueta",
        "minimo",
        "cardapio",
        "pizzaria",
        "tamanho",
        "sabor",
        "borda",
        "adicional",
        "opcional",
        "obrigatorio",
        "imagem",
        "foto",
        "openverse",
        "unidade",
        "sigla",
        "categoria",
        "marca",
        "ncm",
        "cfop",
        "csosn",
        "nfce",
        "fiscal"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/produtos.png",
          "titulo": "Catálogo de Produtos e Estoque",
          "legenda": "Cartões com valor em estoque, itens no mínimo, lotes vencendo e produtos parados; abas Movimentações, Inventário, Fornecedores e Relatórios."
        },
        {
          "src": "/ajuda/prints/estoque-movimentar.png",
          "titulo": "Entrada e saída de estoque",
          "legenda": "Escolha Entrada, Saída, Perda ou Ajuste; o sistema mostra o saldo antes e depois e o novo custo médio."
        },
        {
          "src": "/ajuda/prints/estoque-inventario.png",
          "titulo": "Inventário (contagem)",
          "legenda": "Conte digitando ou bipando o código de barras; a diferença em quantidade e em R$ aparece na hora."
        }
      ],
      "passos": [
        {
          "titulo": "Informe os dados fiscais quando for emitir NFC-e",
          "detalhe": "No cadastro do produto, expanda \"Dados fiscais da NFC-e (opcional)\" e informe NCM (8 dígitos), CFOP e CSOSN. Em branco, vale o padrão configurado em Notas Fiscais → NFC-e. Confirme os códigos com seu contador."
        },
        {
          "titulo": "Cadastre um produto em \"+ Novo Produto\"",
          "detalhe": "Informe nome, código, categoria, marca, preço de venda, custo, estoque inicial, estoque mínimo, fornecedor principal e a sigla da unidade (UN, CX, KG etc.). Depois de salvo, a quantidade só muda por Entrada, Saída ou Inventário, para nada sumir sem registro. As categorias e marcas cadastradas na empresa já aparecem como sugestões."
        },
        {
          "titulo": "Adicione a imagem do produto",
          "detalhe": "Envie uma imagem do seu computador ou celular (até 5 MB), cole uma URL ou use \"Buscar online\" para pesquisar imagens no Openverse. A imagem escolhida aparece na lista de produtos e no catálogo público."
        },
        {
          "titulo": "Preencha descrição e disponibilidade no cardápio",
          "detalhe": "A descrição aparece no catálogo online. Use \"Exibir no cardápio online\" para ocultar itens sem excluir o cadastro e \"Controlar estoque\" para definir se a venda baixa o saldo."
        },
        {
          "titulo": "Monte as opções do cardápio",
          "detalhe": "Na seção \"Opções do cardápio\", use \"Pizza completa\" para adicionar de uma vez Tamanho, Sabores, Borda e Adicionais, ou adicione grupos individuais. Defina se o grupo é obrigatório, a quantidade mínima e máxima, e se o preço soma as escolhas ou cobra o maior valor. Para preço por tamanho, deixe o preço do produto em 0 e informe o valor em cada opção."
        },
        {
          "titulo": "Registre entradas e saídas",
          "detalhe": "Clique em \"Entrada / saída\" no topo ou em Entrada/Saída na linha do produto. Escolha o que aconteceu: Entrada (compra, produção), Saída (uso interno, venda fora do caixa), Perda (venceu, quebrou) ou Ajuste (corrigir o saldo, só administrador ou gestor). Saída e Perda ficam liberadas para administrador, gestor e para o funcionário que recebeu a permissão \"Lançar saídas do estoque\" em Equipe; entrada é para toda a equipe. Na entrada informe custo, fornecedor, lote, validade e nota; o custo médio é recalculado. Marque \"Lançar como conta a pagar\" para a compra ir para o Financeiro."
        },
        {
          "titulo": "Veja o histórico de cada produto",
          "detalhe": "O botão Histórico mostra cada movimentação com saldo antes e depois, quem fez e quando. A aba Movimentações mostra todas as da empresa. Nenhuma linha pode ser apagada: um erro é corrigido com outra movimentação. Vendas do caixa e do catálogo baixam o estoque sozinhas e aparecem como \"Venda\"."
        },
        {
          "titulo": "Faça o inventário (contagem)",
          "detalhe": "Na aba Inventário, escolha contar tudo, uma categoria ou só os itens no mínimo e clique em \"Começar contagem\". Digite a quantidade ou bipe o código de barras (cada bipe soma 1). Dá para salvar e continuar depois. Em \"Aplicar ajustes\" (administrador ou gestor), cada diferença vira um ajuste no histórico. Vendas feitas durante a contagem não viram diferença."
        },
        {
          "titulo": "Cadastre fornecedores",
          "detalhe": "Na aba Fornecedores, cadastre nome, CNPJ/CPF, telefone e e-mail. Escolha o fornecedor principal no cadastro do produto e na entrada de estoque."
        },
        {
          "titulo": "Use os relatórios",
          "detalhe": "Na aba Relatórios: Lista de compra (o que está no mínimo e quanto comprar), Lotes e validade, Produtos parados (sem saída há 30, 60 ou 90 dias), Curva ABC (o que mais vende) e Valor por categoria. Todos exportam para planilha. Os cartões do topo também abrem esses relatórios."
        },
        {
          "titulo": "Importe produtos de uma planilha",
          "detalhe": "Clique em \"Importar planilha\", baixe o modelo ou use sua planilha com a coluna nome (código, categoria, marca, unidade, preço, custo, estoque e mínimo são opcionais) salva como CSV. Produtos com o mesmo código ou nome são pulados e o estoque inicial entra no histórico."
        },
        {
          "titulo": "Filtre o que precisa de atenção",
          "detalhe": "Use os filtros da tabela para ver itens no mínimo ou abaixo, sem estoque ou com lote vencendo."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Como funciona o alerta de estoque baixo?",
          "resposta": "Sempre que a quantidade ficar igual ou menor que o estoque mínimo configurado, o item aparece como \"Comprar\", entra no cartão \"No mínimo ou abaixo\" e na Lista de compra (Relatórios), que sugere quanto comprar para voltar ao dobro do mínimo."
        },
        {
          "pergunta": "Por que não consigo mais digitar o estoque no cadastro do produto?",
          "resposta": "Para cada mudança ficar registrada com motivo e responsável. Use Entrada, Saída, Perda ou Ajuste (botão Entrada / saída) ou faça um Inventário. No produto novo, o estoque inicial entra no histórico como Saldo inicial."
        },
        {
          "pergunta": "Errei uma entrada. Como desfaço?",
          "resposta": "O histórico não pode ser apagado. Registre uma Saída (ou um Ajuste, se você for administrador ou gestor) com a observação do motivo. As duas linhas ficam no histórico."
        },
        {
          "pergunta": "Como funciona o custo médio?",
          "resposta": "Na entrada com custo informado, o novo custo do produto é a média ponderada entre o que já havia em estoque e o que entrou. Ex.: 4 un a R$ 6,49 + 24 un a R$ 6,29 = custo médio de R$ 6,32."
        },
        {
          "pergunta": "Cada empresa vê só o seu estoque?",
          "resposta": "Sim. Produtos, movimentações, fornecedores e inventários são separados por empresa; ninguém de outra empresa vê ou altera os seus dados."
        },
        {
          "pergunta": "Como montar um cardápio de pizzaria com tamanhos, sabores e bordas?",
          "resposta": "Edite o produto, ative \"Exibir no cardápio online\" e use o botão \"Pizza completa\" para criar Tamanho (escolha única obrigatória, regra de maior valor), Sabores (múltiplo com limite de escolhas), Borda e Adicionais. Ajuste os valores de cada opção. O catálogo e o PDV passam a pedir as opções antes de adicionar o item."
        },
        {
          "pergunta": "De onde vêm as categorias e marcas do produto?",
          "resposta": "O formulário carrega as categorias e marcas cadastradas para a sua organização e as globais do sistema, além das que já aparecem nos produtos. Você pode digitar uma nova categoria ou marca diretamente no campo."
        },
        {
          "pergunta": "Preciso controlar estoque de produtos feitos na hora?",
          "resposta": "Não. Desmarque \"Controlar estoque no cardápio e no PDV\" no cadastro do produto para vender mesmo com saldo zero e não gerar baixa automática."
        }
      ]
    },
    {
      "id": "ordens-servico",
      "categoria": "operacao",
      "rota": "/ordens-servico",
      "rotas": [
        "/ordens-servico"
      ],
      "titulo": "Ordens de Serviço (OS)",
      "subtitulo": "Abertura de OS, andamento técnico, peças/serviços e assinatura digital",
      "resumo": "Gerencie atendimentos e manutenções do início ao fim, com status claro, link para assinatura do cliente no celular e histórico completo.",
      "palavrasChave": [
        "os",
        "ordem",
        "servico",
        "tecnico",
        "assinatura",
        "manutencao",
        "cliente"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/ordens-servico.png",
          "titulo": "Lista de Ordens de Serviço",
          "legenda": "Acompanhe status, valores, filtro por período e botão para abrir uma nova OS."
        }
      ],
      "passos": [
        {
          "titulo": "Crie uma nova OS",
          "detalhe": "Clique em \"+ Nova OS\", selecione o cliente, descreva o serviço ou equipamento e informe os valores."
        },
        {
          "titulo": "Atualize o andamento",
          "detalhe": "Abra a OS para alterar o status (aberta, em execução, aguardando assinatura, concluída)."
        },
        {
          "titulo": "Colete a assinatura do cliente",
          "detalhe": "Envie o link público de assinatura ou colete diretamente na tela de detalhes da OS."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Preciso cadastrar o cliente antes?",
          "resposta": "Você pode selecionar um cliente já cadastrado no CRM ou preencher os dados básicos direto na OS."
        }
      ]
    },
    {
      "id": "financeiro",
      "categoria": "financeiro",
      "rota": "/financeiro",
      "rotas": [
        "/financeiro"
      ],
      "titulo": "Financeiro (Caixa, Contas e Baixas)",
      "subtitulo": "Entradas, saídas, baixas parciais e controle de contas atrasadas",
      "resumo": "Acompanhe o saldo real das contas, o que há para receber dos contratos, contas a pagar do mês, contas vencidas com baixa rápida e comprovantes dos lançamentos.",
      "palavrasChave": [
        "caixa",
        "despesa",
        "receita",
        "conta",
        "pagar",
        "receber",
        "baixa",
        "atraso",
        "saldo",
        "categoria",
        "comprovante",
        "recibo",
        "conciliacao",
        "conciliação",
        "extrato",
        "ofx",
        "banco",
        "contador",
        "contabil",
        "dre",
        "margem",
        "ponto de equilibrio",
        "liquidez",
        "inadimplencia",
        "alertas",
        "saude financeira",
        "analista",
        "importar debitos",
        "debitos",
        "cpf",
        "e-cac",
        "receita federal",
        "divida ativa",
        "registrato",
        "serasa",
        "ipva",
        "multas",
        "detran",
        "emprestimo"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/financeiro.png",
          "titulo": "Painel Financeiro",
          "legenda": "KPIs de saldo, recebíveis de contratos, gráfico mensal e tabela de lançamentos."
        }
      ],
      "passos": [
        {
          "titulo": "Lance entradas e saídas em \"+ Novo Lançamento\"",
          "detalhe": "Informe descrição, tipo (entrada ou saída), valor, categoria, vencimento e se já está pago. O campo Categoria lista as categorias cadastradas na empresa e as sugestões padrão conforme o tipo (extra, corrida, vendas, serviços ou despesas do caixa). Escolha \"+ Outra categoria...\" para digitar uma categoria personalizada."
        },
        {
          "titulo": "Anexe o comprovante ou a nota",
          "detalhe": "No lançamento, clique em \"Anexar comprovante\" para guardar uma foto (JPG, PNG ou WebP) ou PDF de até 10 MB. Depois use \"Ver comprovante\" na lista ou no formulário para abrir o arquivo."
        },
        {
          "titulo": "Registre pagamentos parciais ou totais",
          "detalhe": "Na linha do lançamento pendente, clique no ícone de cifrão ($) para dar baixa parcial ou no check para quitar."
        },
        {
          "titulo": "Resolva contas atrasadas clicando no card vermelho",
          "detalhe": "O card \"Contas atrasadas\" abre a lista de títulos vencidos em aberto para você dar baixa na hora."
        },
        {
          "titulo": "Veja a saúde da empresa na aba \"Saúde e alertas (analista)\"",
          "detalhe": "O analista contábil calcula uma nota de 0 a 100 (liquidez, rentabilidade, reserva de caixa, recebíveis e organização contábil), mostra DRE gerencial, margem de contribuição, ponto de equilíbrio, liquidez de 30 dias, inadimplência e projeção de saldo, e lista alertas críticos, de atenção e informativos com o que fazer. Use \"Pergunte ao analista contábil\" para tirar dúvidas."
        },
        {
          "titulo": "Traga os débitos do CPF ou CNPJ na aba \"Importar débitos\"",
          "detalhe": "Os quatro cartões da aba mostram onde baixar cada relatório oficial: e-CAC (impostos e dívida ativa), Registrato do Banco Central (empréstimos e cartões), Serasa (nome negativado) e Detran/Sefaz (IPVA e multas). Envie os PDFs (pode ser vários) ou cole o texto. O sistema lista cada débito com origem, descrição, vencimento e valor, ignora linhas de total e não guarda o CPF. Ajuste o que precisar, desmarque o que não é débito e toque em \"Lançar em contas a pagar\". O arquivo é lido no seu navegador e não é enviado; débitos que já estão no Financeiro aparecem como \"Já lançado\"."
        },
        {
          "titulo": "Concilie o banco na aba \"Conciliação bancária\"",
          "detalhe": "Escolha a conta (ex.: Banco/Pix), envie o extrato OFX ou CSV do banco e confira o saldo final. O sistema casa cada linha do extrato com as baixas pelo valor e pela data (até 3 dias) e separa: conciliados, sugestões para conferir (data distante ou valor líquido da taxa do cartão), só no extrato e só no sistema. Use \"Lançar no sistema\" para registrar tarifas e recebimentos que faltam, \"Confirmar\" nas sugestões corretas, \"Salvar conciliação\" para marcar as baixas e guardar o resumo, e \"Exportar relatório (CSV)\" para enviar ao contador. As conciliações salvas aparecem embaixo, com \"Desfazer\"."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Qual a diferença entre o Financeiro e a aba Saúde Financeira?",
          "resposta": "O Financeiro controla o caixa oficial da empresa. A Saúde Financeira lê esses dados no modo Empresarial e também oferece os ambientes Pessoal, Familiar e Uber & IR."
        },
        {
          "pergunta": "Onde ficam guardados os comprovantes e recibos?",
          "resposta": "Cada comprovante fica anexado ao lançamento no armazenamento privado da organização. Use \"Anexar comprovante\" para enviar foto ou PDF e \"Ver comprovante\" para abrir. O Financeiro não substitui os documentos fiscais exigidos pela Receita."
        },
        {
          "pergunta": "Como vejo todos os débitos do meu CPF no Financeiro?",
          "resposta": "Não existe consulta automática e gratuita de todos os débitos. Baixe os relatórios oficiais (e-CAC/Regularize, Registrato, Serasa e Detran/Sefaz, com login gov.br) e envie os PDFs em Financeiro → \"Importar débitos\". Confira a lista e toque em \"Lançar em contas a pagar\": cada débito vira uma saída pendente (boleto) com o vencimento. PDF digitalizado (foto) ou com senha não é lido; nesse caso, abra o PDF, copie o texto e cole no campo ao lado."
        },
        {
          "pergunta": "Como faço a conciliação bancária?",
          "resposta": "No Financeiro, abra a aba \"Conciliação bancária\", escolha a conta, envie o extrato OFX ou CSV do banco e informe o saldo final (o OFX já preenche). Lance o que aparece só no extrato, corrija o que aparece só no sistema (conta ou data errada), confirme as sugestões e clique em \"Salvar conciliação\". As baixas conciliadas ficam marcadas e não voltam como pendência no mês seguinte. Se errar, use \"Desfazer\" na lista de conciliações salvas."
        },
        {
          "pergunta": "O que significam os alertas do analista contábil?",
          "resposta": "Crítico pede ação imediata (falta de caixa, prejuízo, saldo projetado negativo, faturamento abaixo do ponto de equilíbrio). Atenção indica risco (margem baixa, inadimplência, despesas sem categoria, imposto não lançado). Informativo traz observações. A análise é gerencial e não substitui o contador da empresa."
        }
      ]
    },
    {
      "id": "contratos",
      "categoria": "financeiro",
      "rota": "/contratos",
      "rotas": [
        "/contratos"
      ],
      "titulo": "Contratos, Parcelas, Pix e NFS-e Mensal",
      "subtitulo": "Cobrança recorrente, pagamento parcial ou maior e emissão de notas por mês",
      "resumo": "Controle contratos com clientes, gere parcelas mensais, cobre via Pix/Boleto, registre o valor pago real (menor, igual ou maior) e emita a NFS-e por mês de competência.",
      "palavrasChave": [
        "contrato",
        "parcela",
        "pix",
        "boleto",
        "nfse",
        "competencia",
        "pagamento",
        "valor pago",
        "dados da empresa"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/contratos.png",
          "titulo": "Lista de Contratos e Pendências",
          "legenda": "Visão consolidada do total recebido, pendente e em atraso por contrato."
        },
        {
          "src": "/ajuda/prints/contrato-detalhes.png",
          "titulo": "Detalhes do Contrato e Parcelas",
          "legenda": "Dados da empresa com botão de edição, totais do contrato e tabela de parcelas com Pix/Boleto e Emitir NFS-e."
        }
      ],
      "passos": [
        {
          "titulo": "Crie o contrato e adicione as parcelas",
          "detalhe": "Clique em \"+ Novo Contrato\", entre nos detalhes do contrato e clique em \"Nova\" para gerar 1 ou mais parcelas mensais."
        },
        {
          "titulo": "Registre o pagamento real recebido",
          "detalhe": "Na coluna \"Valor Pago\" você pode digitar o valor exato que o cliente pagou (menor, igual ou maior que a parcela) e pressionar Enter."
        },
        {
          "titulo": "Emita a NFS-e pelo mês de competência",
          "detalhe": "Clique em \"Emitir NFS-e\" no topo, escolha o mês desejado e use os atalhos \"Valor do serviço\", \"Valor pago\" ou digite o valor que preferir."
        },
        {
          "titulo": "Atualize os dados da empresa",
          "detalhe": "Clique em \"Ver Dados Completos da Empresa\" e depois no lápis para editar razão social, CNPJ/CPF, endereço, cidade, responsável e contatos usados no contrato e na NFS-e."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Devo emitir a nota quando faço o serviço ou quando recebo?",
          "resposta": "Fiscalmente a NFS-e segue a prestação do serviço (competência do mês), mas o sistema não exige pagamento prévio para emitir e permite escolher entre o valor do serviço, o valor pago ou emitir nota complementar no mesmo mês."
        },
        {
          "pergunta": "E se o cliente pagou um valor maior ou menor?",
          "resposta": "Antes de emitir você pode editar o valor livremente. Se já emitiu a nota do mês e houve diferença de serviço, clique em \"Emitir nova / complementar neste mês\" no próprio modal."
        },
        {
          "pergunta": "Como corrijo o CNPJ ou os dados da empresa no contrato?",
          "resposta": "Abra o contrato, clique em \"Ver Dados Completos da Empresa\" e use o botão de lápis no canto do quadro para editar razão social, documento, endereço e contatos. Ao salvar, os próximos documentos e NFS-e usam os dados atualizados."
        }
      ]
    },
    {
      "id": "notas-fiscais",
      "categoria": "financeiro",
      "rota": "/notas-fiscais",
      "rotas": [
        "/notas-fiscais"
      ],
      "titulo": "Notas Fiscais de Serviço (NFS-e)",
      "subtitulo": "Emissão avulsa, quando emitir, PDF em uma folha A4, complementar e cancelamento",
      "resumo": "Central de todas as NFS-e emitidas por Contratos, Financeiro, PDV ou de forma avulsa. Emissão automática gratuita na Sefin Nacional (gov.br) com certificado A1 por emitente (e-CPF para PF ou e-CNPJ para MEI/PJ). Pessoa física autônoma também pode emitir manualmente de graça pelo Emissor Nacional do gov.br com conta Prata/Ouro, conforme a legislação municipal. Inclui PDF (DANFSe) em uma folha A4, edição de notas simuladas e cancelamento.",
      "palavrasChave": [
        "nota",
        "nfse",
        "fiscal",
        "danfse",
        "pdf",
        "emitir",
        "quando",
        "prazo",
        "competencia",
        "a4",
        "folha",
        "editar",
        "cancelar",
        "simulada",
        "certificado",
        "a1",
        "pfx",
        "sefinnacional",
        "valida",
        "gratis",
        "gratuito",
        "graca",
        "homologacao",
        "govbr",
        "gov.br",
        "emissor nacional",
        "pessoa fisica",
        "autonomo",
        "manual",
        "ecpf",
        "ecnpj"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/notas-fiscais.png",
          "titulo": "Central de Notas Fiscais (NFS-e)",
          "legenda": "Filtros por status/origem, botão \"+ Emitir NFS-e\" avulsa e ações de visualizar, editar e cancelar."
        },
        {
          "src": "/ajuda/prints/modal-nfse.png",
          "titulo": "Modal de Emissão de NFS-e",
          "legenda": "Configuração do emitente (MEI, PJ ou PF), orientação para emissão gratuita no gov.br, certificado A1 opcional, dados do tomador, descrição e valor editável com cálculo automático do ISS."
        }
      ],
      "passos": [
        {
          "titulo": "Configure seu emitente na primeira emissão",
          "detalhe": "Informe se é MEI, PJ ou PF, município/IBGE, código de serviço (NBS) e alíquota de ISS."
        },
        {
          "titulo": "Escolha entre emissão manual gratuita no gov.br ou automática",
          "detalhe": "Para emitir sem comprar certificado, use o Emissor Nacional da NFS-e em nfse.gov.br/EmissorNacional com conta gov.br Prata/Ouro, conforme a legislação municipal. Pessoas físicas autônomas podem usar o serviço gratuitamente. O modal de emissão e a Central de Notas têm o botão \"Abrir Emissor Nacional\"; a nota emitida manualmente lá não é enviada nem registrada automaticamente no L-Sistema."
        },
        {
          "titulo": "Ative a emissão automática com certificado A1 (opcional)",
          "detalhe": "Edite o emitente (ícone de engrenagem), envie o arquivo .pfx e a senha do certificado digital A1 e salve. Use e-CPF A1 para emitente Pessoa Física ou e-CNPJ A1 para MEI/PJ. O certificado de cada emitente fica criptografado e permite emitir automaticamente na Sefin Nacional sem custo por nota. A emissão automática é opcional: exige certificado A1 válido e modo real habilitado no servidor (NFSE_MODO=real); sem isso, a nota gerada fica SIMULADA e sem validade fiscal. O certificado A1 é pago anualmente e não é vendido pelo L-Sistema."
        },
        {
          "titulo": "Emita notas avulsas ou pelas telas de origem",
          "detalhe": "Use \"+ Emitir NFS-e\" aqui para notas avulsas ou emita diretamente dentro de um Contrato, Financeiro ou PDV."
        },
        {
          "titulo": "Escolha o momento e a competência",
          "detalhe": "Serviço avulso: emita após concluir a prestação, na competência do mês do serviço. Contrato mensal: emita uma nota por mês de competência, no mês do serviço ou após o recebimento. Se o valor pago for diferente, use \"Valor pago\" ou emita uma complementar no mesmo mês."
        },
        {
          "titulo": "Gere o PDF em uma folha A4",
          "detalhe": "Na Central de Notas Fiscais, clique no ícone de PDF da nota. O DANFSe é gerado em uma única folha A4, com emitente, tomador, discriminação, tributos e informações complementares."
        },
        {
          "titulo": "Edite, baixe o PDF ou cancele quando necessário",
          "detalhe": "Notas simuladas podem ser editadas pelo ícone de lápis. Em notas reais já autorizadas na prefeitura, use \"Emitir complementar / nova\" ou cancele para reemitir."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Quando devo emitir a NFS-e?",
          "resposta": "O momento fiscal é o da prestação do serviço, na competência do mês em que ele foi realizado. Em contratos mensais, emita uma nota por mês. O sistema não exige pagamento prévio: você pode emitir no mês do serviço e depois ajustar pelo valor pago ou emitir uma complementar."
        },
        {
          "pergunta": "Como gerar o PDF da nota?",
          "resposta": "Abra Notas Fiscais, localize a nota e clique no ícone de PDF (ou Visualizar). O arquivo DANFSe é baixado em uma única folha A4, pronto para enviar ao cliente ou arquivar."
        },
        {
          "pergunta": "A nota do contrato usa qual competência?",
          "resposta": "Cada nota mensal de contrato usa a competência do mês escolhido (AAAA-MM). O sistema controla a duplicidade por contrato e competência, permitindo uma nota ativa por mês e complementares quando necessário."
        },
        {
          "pergunta": "Sou pessoa física e quero emitir NFS-e de graça. Como faço?",
          "resposta": "Se você é profissional autônomo, pode emitir manualmente no Emissor Nacional da NFS-e (nfse.gov.br/EmissorNacional) usando sua conta gov.br nível Prata ou Ouro, conforme a legislação do seu município. O L-Sistema oferece o botão \"Abrir Emissor Nacional\" na Central de Notas e no modal de emissão, mas a nota emitida manualmente lá não é registrada automaticamente aqui. Para o L-Sistema emitir sozinho, é necessário um certificado e-CPF A1 salvo no emitente e o modo real (NFSE_MODO=real) habilitado no servidor."
        },
        {
          "pergunta": "A NFS-e emitida tem validade fiscal? Tem custo?",
          "resposta": "Sim. A emissão manual pelo Emissor Nacional do gov.br é gratuita com conta gov.br Prata/Ouro, conforme a legislação municipal, e tem validade fiscal. A emissão automática pelo L-Sistema usa a API pública da Sefin Nacional, também sem custo por nota, mas exige certificado A1 válido (e-CPF para PF ou e-CNPJ para MEI/PJ) e modo real (NFSE_MODO=real) habilitado no servidor; o certificado A1 é pago anualmente e não é vendido pelo sistema. Sem certificado válido ou em modo simulado, a nota gerada aqui é apenas uma prévia sem validade fiscal."
        },
        {
          "pergunta": "Por que algumas notas aparecem como SIMULADA?",
          "resposta": "Quando o sistema está em modo simulado (sem NFSE_MODO=real) ou quando o emitente não tem certificado A1 válido e não há certificado global configurado no servidor. Nesse estado a nota é apenas uma prévia sem validade fiscal. Para emitir automaticamente de verdade, cadastre o certificado A1 no emitente e mantenha o modo real na Vercel. Para emitir de graça manualmente, use o Emissor Nacional do gov.br com conta Prata/Ouro e registre os dados no L-Sistema apenas para controle interno."
        }
      ]
    },
    {
      "id": "nfce",
      "categoria": "financeiro",
      "rota": "/notas-fiscais#nfce",
      "rotas": [],
      "titulo": "NFC-e (cupom fiscal eletrônico)",
      "subtitulo": "Configurar no Maranhão, emitir no caixa, imprimir, baixar XML e cancelar",
      "resumo": "A NFC-e é o cupom fiscal das vendas ao consumidor no balcão, na mesa, na comanda e no delivery. O sistema monta, assina com o certificado A1 da empresa e envia para a Sefaz (no Maranhão, autorizada pela SVRS). Funciona para empresas do Simples Nacional e MEI. Comece em homologação (teste, sem valor fiscal) e só depois troque para produção.",
      "palavrasChave": [
        "nfce",
        "nfc-e",
        "cupom fiscal",
        "nota fiscal",
        "consumidor",
        "sefaz",
        "maranhao",
        "svrs",
        "csc",
        "token",
        "qr code",
        "danfe",
        "xml",
        "inscricao estadual",
        "ncm",
        "cfop",
        "csosn",
        "homologacao",
        "producao",
        "cancelar",
        "cpf na nota",
        "certificado",
        "a1"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/nfce.png",
          "titulo": "Configuração da NFC-e",
          "legenda": "Notas Fiscais → aba NFC-e: dados da empresa, certificado A1, CSC, ambiente, série, padrões fiscais e lista das NFC-e emitidas."
        },
        {
          "src": "/ajuda/prints/nfce-cupom.png",
          "titulo": "Cupom fiscal impresso (DANFE NFC-e)",
          "legenda": "Exemplo em homologação com dados fictícios: itens, desconto, taxa de serviço, pagamento, troco, chave de acesso, protocolo e QR Code."
        }
      ],
      "passos": [
        {
          "titulo": "Credencie a empresa na Sefaz-MA e gere o CSC",
          "detalhe": "A empresa precisa de inscrição estadual ativa e estar credenciada para NFC-e no portal da Sefaz-MA. No credenciamento você gera o CSC (código de segurança do contribuinte) e o ID do CSC, primeiro para homologação e depois para produção. Seu contador pode fazer isso."
        },
        {
          "titulo": "Preencha os dados da empresa",
          "detalhe": "Em Notas Fiscais → NFC-e, item 1: razão social, CNPJ, inscrição estadual, endereço completo, CEP, município, código IBGE do município (São Luís = 2111300) e o regime (Simples Nacional ou MEI). Salve. A linha \"Falta:\" mostra o que ainda está pendente."
        },
        {
          "titulo": "Envie o certificado A1 e o CSC",
          "detalhe": "Item 2: escolha o arquivo .pfx do e-CNPJ A1 e digite a senha. Item 3: informe o ID do CSC e o CSC. O certificado, a senha e o CSC ficam criptografados no servidor e nunca aparecem de novo na tela. O mesmo certificado serve para NFS-e."
        },
        {
          "titulo": "Defina os padrões fiscais e ative em homologação",
          "detalhe": "Item 4: deixe Ambiente em Homologação, a série (normalmente 1), o número inicial, o NCM padrão (vale para produtos sem NCM), o CFOP padrão (5102 para revenda, 5101 para produção própria) e o CSOSN padrão (102 é o mais comum no Simples). Ative a NFC-e e salve. Toque em \"Testar conexão com a Sefaz\": deve responder 107 - Serviço em operação."
        },
        {
          "titulo": "Cadastre NCM nos produtos que precisam",
          "detalhe": "Em Produtos, abra o produto e expanda \"Dados fiscais da NFC-e (opcional)\". NCM, CFOP e CSOSN do produto têm prioridade sobre o padrão; refrigerante e cerveja costumam usar CSOSN 500 (ICMS já cobrado por substituição). Confirme os códigos com seu contador."
        },
        {
          "titulo": "Faça vendas de teste e passe para produção",
          "detalhe": "Venda no caixa com \"Cupom fiscal\" escolhido em Cupom do cliente e emita a NFC-e: em homologação o cupom sai com \"SEM VALOR FISCAL\". Quando tudo estiver autorizando, troque o CSC pelo de produção, mude Ambiente para Produção, ajuste o número inicial (normalmente 1) e salve. A partir daí o cupom tem valor fiscal."
        },
        {
          "titulo": "Reimprima, baixe o XML ou cancele",
          "detalhe": "Na lista \"NFC-e emitidas\": Imprimir (segunda via do cupom), XML (guarde por 5 anos ou envie ao contador) e Cancelar (só o administrador, com motivo de pelo menos 15 caracteres, dentro do prazo da Sefaz, em geral 30 minutos). Notas recusadas mostram o motivo da Sefaz; corrija o cadastro e emita de novo pelo caixa, que o sistema reaproveita o mesmo número."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Qual a diferença entre a NFC-e e o comprovante/conferência de conta?",
          "resposta": "A conferência de conta e o comprovante de pagamento são impressos pelo sistema para o garçom e o cliente e não são documento fiscal. A NFC-e é o cupom fiscal: é autorizada pela Sefaz, tem chave de acesso, protocolo e QR Code, e o cliente pode consultá-la no site da Sefaz."
        },
        {
          "pergunta": "Minha empresa é do lucro presumido ou real. Posso emitir?",
          "resposta": "Ainda não. A NFC-e do sistema calcula o ICMS no formato do Simples Nacional e do MEI (CSOSN). Para regime normal é preciso informar CST e alíquotas de ICMS, PIS e COFINS, o que ainda não está disponível."
        },
        {
          "pergunta": "A Sefaz recusou a NFC-e. O que faço?",
          "resposta": "Leia o motivo que aparece na janela ou na lista (por exemplo NCM inválido, inscrição estadual, CSC). Corrija o cadastro e toque em \"Tentar de novo\" ou emita de novo pela venda: o sistema usa o mesmo número, porque nota recusada não gasta numeração. Se aparecer falha de conexão, espere um pouco e tente de novo."
        },
        {
          "pergunta": "Funciona em outros estados?",
          "resposta": "Por enquanto está configurada para o Maranhão (Sefaz-MA, autorização pela SVRS). Outros estados exigem endereços próprios da Sefaz e podem ser incluídos depois."
        }
      ]
    },
    {
      "id": "saude",
      "categoria": "saude",
      "rota": "/saude",
      "rotas": [
        "/saude"
      ],
      "titulo": "Saúde Financeira (Pessoal, Familiar e Empresa)",
      "subtitulo": "Fluxo financeiro, metas, dívidas, diagnóstico e consultor inteligente",
      "resumo": "Organize sua vida financeira em três ambientes separados: Empresa (integrado ao Financeiro oficial), Pessoal e Familiar.",
      "palavrasChave": [
        "saude",
        "pessoal",
        "familiar",
        "empresarial",
        "fluxo",
        "metas",
        "dividas",
        "diagnostico",
        "consultor",
        "comprovante",
        "recibo",
        "extra",
        "corrida"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/saude-empresa.png",
          "titulo": "Saúde Financeira — Visão Geral",
          "legenda": "Troque entre Empresa, Pessoal e Familiar no topo e navegue pelas abas de análise."
        },
        {
          "src": "/ajuda/prints/saude-fluxo.png",
          "titulo": "Fluxo Financeiro Pessoal",
          "legenda": "Registre entradas e saídas pessoais/familiares, inclusive as corridas sincronizadas da aba Uber & IR."
        }
      ],
      "passos": [
        {
          "titulo": "Escolha o ambiente no topo",
          "detalhe": "Selecione \"Empresa\" para analisar o caixa empresarial ou \"Pessoal\" / \"Familiar\" para suas finanças particulares."
        },
        {
          "titulo": "Registre lançamentos no Fluxo Financeiro",
          "detalhe": "Adicione receitas e despesas pessoais, contas bancárias e metas de economia. Nas receitas há categorias como Extra e Corrida. Em Meu Dinheiro, lançamentos aceitam foto ou PDF do comprovante: nas imagens o OCR preenche descrição, valor, data e categoria."
        },
        {
          "titulo": "Anexe foto ou PDF do comprovante",
          "detalhe": "Ao lançar ou editar receitas e despesas, use \"Tirar foto / enviar\" para anexar imagem (JPG, PNG ou WebP) ou PDF de até 10 MB. Em imagens o sistema lê o cupom, sugere a categoria e guarda o arquivo; PDFs são anexados sem OCR. Depois use \"Ver nota\" na lista para abrir o comprovante."
        },
        {
          "titulo": "Consulte Diagnóstico, Alertas e Consultor",
          "detalhe": "O sistema calcula sua reserva, comprometimento de renda e gera recomendações práticas."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Os dados pessoais misturam com os da empresa?",
          "resposta": "Não. Cada espaço (Pessoal/Familiar) é separado do caixa oficial da empresa."
        },
        {
          "pergunta": "A foto ou PDF da nota substitui o comprovante em papel?",
          "resposta": "O arquivo fica anexado ao lançamento e pode ser aberto em \"Ver nota\". Guarde também os comprovantes exigidos pela Receita por 5 anos."
        }
      ]
    },
    {
      "id": "uber-ir",
      "categoria": "saude",
      "rota": "/saude?ambiente=pessoal&aba=uberir",
      "rotas": [
        "/saude?aba=uberir"
      ],
      "titulo": "Uber & Imposto de Renda (Carnê-Leão / MEI)",
      "subtitulo": "Lançamento de corridas, importação de extrato OFX/CSV e cálculo de IR mensal e anual",
      "resumo": "Disponível em Saúde Financeira → Pessoal/Familiar → aba Uber & IR. Cada corrida lançada entra automaticamente como receita líquida no Fluxo Financeiro e alimenta o cálculo do Carnê-Leão ou do limite MEI.",
      "palavrasChave": [
        "uber",
        "99",
        "corrida",
        "ir",
        "imposto",
        "renda",
        "carne leao",
        "mei",
        "das",
        "extrato",
        "ofx",
        "csv"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/saude-uber-ir.png",
          "titulo": "Aba Uber & IR (Carnê-Leão e MEI)",
          "legenda": "Resumo anual, tabela mês a mês com imposto estimado, vencimento DARF e diagnóstico automático do IR."
        }
      ],
      "passos": [
        {
          "titulo": "Configure seu regime em \"Configurar IR\"",
          "detalhe": "Escolha entre Autônomo (Carnê-Leão) ou MEI, informe dependentes, renda CLT/IRRF, deduções ou valor do DAS mensal."
        },
        {
          "titulo": "Lance corridas em \"+ Corrida\" ou importe o extrato",
          "detalhe": "Em \"Importar extrato\" você pode subir um arquivo OFX/CSV do banco (ou colar o texto) para reconhecer ganhos de Uber, 99, Cabify e inDrive sem duplicar."
        },
        {
          "titulo": "Acompanhe o lançamento automático e as guias",
          "detalhe": "A receita líquida (bruto + gorjeta − taxa) vai automaticamente para o Fluxo Financeiro Pessoal. No modo Autônomo, marque as guias do Carnê-Leão como pagas para abater do ajuste anual."
        },
        {
          "titulo": "Inclua rendas extras e abra o Contador",
          "detalhe": "Receitas pessoais fora do Uber (Freelance, Renda extra e Outros) entram automaticamente no Carnê-Leão e no ajuste anual. Na aba Contador você gera o relatório anual em PDF, o checklist de documentos e tira dúvidas com o agente."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Que receitas entram como \"outras rendas\" no IR?",
          "resposta": "Receitas lançadas em Meu Dinheiro/Fluxo Pessoal classificadas como Freelance, Renda extra ou Outros. Salário, Dividendos e Presente ficam de fora porque têm tratamento próprio."
        },
        {
          "pergunta": "A corrida da Uber entra no Financeiro da Empresa ou no Fluxo Pessoal?",
          "resposta": "Entra automaticamente no Fluxo Financeiro do ambiente Pessoal/Familiar (em Saúde Financeira), sem misturar com o caixa empresarial."
        },
        {
          "pergunta": "Os custos de combustível e manutenção saem do caixa automaticamente?",
          "resposta": "Não. Na corrida eles reduzem a base do Carnê-Leão e mostram seu lucro real; para abater do saldo de caixa pessoal, lance também como despesa no Fluxo Financeiro."
        }
      ]
    },
    {
      "id": "contador",
      "categoria": "saude",
      "rota": "/saude?ambiente=pessoal&aba=contador",
      "rotas": [
        "/saude?aba=contador"
      ],
      "titulo": "Contador (relatório, checklist e declaração do IR)",
      "subtitulo": "Relatório anual em PDF, documentos necessários, passo a passo e agente de dúvidas fiscais",
      "resumo": "Disponível em Saúde Financeira → Pessoal/Familiar → aba Contador. Reúne Uber, rendas extras, carnê-leão, MEI e deduções em um relatório explicativo, com checklist de documentos e roteiro para a declaração anual do IRPF.",
      "palavrasChave": [
        "contador",
        "declaracao",
        "irpf",
        "relatorio",
        "documentos",
        "darf",
        "carne leao",
        "mei",
        "restituicao",
        "deducao",
        "pdf"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/saude-contador.png",
          "titulo": "Aba Contador",
          "legenda": "Relatório anual, checklist, passo a passo e agente de dúvidas. A captura mostra o aviso quando a migration 014 ainda não está aplicada no ambiente."
        }
      ],
      "passos": [
        {
          "titulo": "Confira os dados do ano",
          "detalhe": "Escolha o ano no seletor. Os números vêm de Uber & IR (corridas, regime, deduções e guias) e de Meu Dinheiro/Fluxo Pessoal (rendas extras)."
        },
        {
          "titulo": "Revise o relatório e o checklist",
          "detalhe": "O agente resume rendimentos, custos, carnê-leão mensal, ajuste anual e MEI, e lista os documentos que você deve separar e guardar por 5 anos."
        },
        {
          "titulo": "Siga o passo a passo e baixe o PDF",
          "detalhe": "Use o roteiro para preencher a declaração no programa oficial da Receita e clique em \"Baixar PDF\" para guardar ou enviar ao seu contador."
        },
        {
          "titulo": "Tire dúvidas com o agente",
          "detalhe": "Digite ou clique em uma sugestão (obrigatoriedade, carnê-leão, MEI, deduções, prazo, restituição). As respostas usam os valores lançados como base."
        }
      ],
      "duvidas": [
        {
          "pergunta": "O agente substitui um contador?",
          "resposta": "Não. Ele gera orientação educativa a partir dos seus lançamentos e aponta os pontos de atenção. Confirme valores e situação fiscal com a Receita Federal ou um contador."
        },
        {
          "pergunta": "De onde vêm as rendas extras consideradas?",
          "resposta": "Das receitas do Meu Dinheiro/Fluxo Pessoal classificadas como Freelance, Renda extra ou Outros, sem vínculo com corrida. Salário, Dividendos e Presente são ignorados nesse total."
        },
        {
          "pergunta": "Preciso registrar os pagamentos do carnê-leão?",
          "resposta": "Sim. Ao marcar as guias como pagas na aba Uber & IR, o valor entra como imposto já pago e reduz o saldo do ajuste anual no relatório do Contador."
        }
      ]
    },
    {
      "id": "crm",
      "categoria": "gestao",
      "rota": "/crm/clientes",
      "rotas": [
        "/crm/clientes",
        "/crm/oportunidades",
        "/crm/tarefas"
      ],
      "titulo": "CRM (Clientes, Oportunidades e Tarefas)",
      "subtitulo": "Cadastro de clientes, funil de vendas e acompanhamento comercial",
      "resumo": "Centralize contatos, histórico de negociações, oportunidades no funil de vendas e tarefas de follow-up da equipe comercial.",
      "palavrasChave": [
        "crm",
        "cliente",
        "lead",
        "oportunidade",
        "funil",
        "tarefa",
        "venda"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/crm-clientes.png",
          "titulo": "Carteira de Clientes (CRM)",
          "legenda": "Pesquise clientes, veja dados de contato e acesse o histórico completo de cada cliente."
        },
        {
          "src": "/ajuda/prints/crm-oportunidades.png",
          "titulo": "Pipeline de Oportunidades",
          "legenda": "Acompanhe propostas em andamento por etapa e valor estimado."
        }
      ],
      "passos": [
        {
          "titulo": "Cadastre clientes em CRM → Clientes",
          "detalhe": "Salve nome, CPF/CNPJ, telefone e e-mail para reutilizar em contratos, OS e notas fiscais."
        },
        {
          "titulo": "Acompanhe negociações em Oportunidades",
          "detalhe": "Mova cada oportunidade conforme a conversa avança até o fechamento."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Qual a diferença entre CRM e Contratos?",
          "resposta": "O CRM acompanha o relacionamento e a negociação antes de fechar. Depois de fechado, você controla as parcelas e notas em Contratos."
        }
      ]
    },
    {
      "id": "equipe",
      "categoria": "gestao",
      "rota": "/equipe",
      "rotas": [
        "/equipe"
      ],
      "titulo": "Equipe & Permissões",
      "subtitulo": "Convite de colaboradores e controle do que cada usuário pode acessar",
      "resumo": "Cadastre os usuários da empresa e escolha a função de cada um (Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente). Cada pessoa vê e abre só as telas liberadas.",
      "palavrasChave": [
        "equipe",
        "usuario",
        "permissao",
        "acesso",
        "membro",
        "admin",
        "funcionario",
        "saida de estoque",
        "autorizacao"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/equipe.png",
          "titulo": "Gestão de Equipe e Permissões",
          "legenda": "Lista de membros com a função e as telas liberadas de cada um."
        }
      ],
      "passos": [
        {
          "titulo": "Adicione ou selecione um membro da equipe",
          "detalhe": "Veja os usuários vinculados à organização ativa."
        },
        {
          "titulo": "Escolha a função",
          "detalhe": "Garçom: Mesas e Pedidos. Cozinha: só a Cozinha. Caixa: Caixa (PDV), Pedidos e Mesas. Estoquista: Produtos e Estoque. Financeiro: Financeiro, Notas Fiscais e Relatórios. Gerente: tudo que a empresa contratou. Para ajustar tela por tela, toque em \"ajustar\". Só aparecem telas que a empresa contratou."
        },
        {
          "titulo": "Peça para a pessoa entrar de novo",
          "detalhe": "A mudança vale no próximo acesso. Quem não tem Dashboard entra direto na própria tela (Caixa, Cozinha, Mesas...)."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Quem vê cada módulo no menu?",
          "resposta": "Donos, administradores e gestores veem todos os módulos contratados pela empresa. Os demais membros veem só as telas liberadas para eles. O que a empresa não contratou (o PDV, por exemplo) fica escondido para todos. Se alguém tentar abrir pelo endereço uma tela sem permissão, aparece o aviso \"Sem permissão para esta tela\"."
        },
        {
          "pergunta": "Um vendedor precisa ter acesso ao Financeiro?",
          "resposta": "Não. Você pode liberar apenas PDV, Produtos e CRM para o perfil comercial, mantendo o Financeiro restrito."
        }
      ]
    },
    {
      "id": "pagamentos-pix",
      "categoria": "gestao",
      "rota": "/configuracoes/pagamentos",
      "rotas": [
        "/configuracoes/pagamentos"
      ],
      "titulo": "Pagamentos e Pix",
      "subtitulo": "Chave Pix da empresa e formas de pagamento do catálogo e do QR da mesa",
      "resumo": "Cadastre a chave Pix (tipo, chave, titular e instituição) e escolha as formas aceitas: Pix, Dinheiro e Cartão. O catálogo online e o QR Code das mesas usam esses dados automaticamente.",
      "palavrasChave": [
        "pix",
        "chave pix",
        "pagamento",
        "titular",
        "banco",
        "instituicao",
        "cartao",
        "dinheiro",
        "qr",
        "mesa",
        "configuracoes"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/pagamentos-pix.png",
          "titulo": "Pagamentos e Pix",
          "legenda": "Chave Pix da empresa e formas de pagamento aceitas no catálogo e no QR Code das mesas."
        }
      ],
      "passos": [
        {
          "titulo": "Abra Gestão > Pagamentos e Pix",
          "detalhe": "No menu lateral, em Gestão, clique em \"Pagamentos e Pix\". Só o administrador da empresa pode alterar; os demais veem em modo leitura. O botão \"Cadastrar chave Pix\" de Catálogo & Pedidos também leva para esta tela."
        },
        {
          "titulo": "Cadastre a chave Pix",
          "detalhe": "Escolha o tipo (CPF, CNPJ, E-mail, Celular ou Chave aleatória), digite a chave, o nome do titular (é o nome que o cliente vê como recebedor) e a instituição financeira. O sistema confere o formato antes de salvar; celular vira +55 automaticamente. Clique em \"Salvar dados do Pix\"."
        },
        {
          "titulo": "Escolha as formas de pagamento aceitas",
          "detalhe": "Marque Pix, Dinheiro e/ou Cartão. Elas aparecem para o cliente no catálogo online e no QR Code da mesa. Sem chave cadastrada, o Pix não é oferecido."
        },
        {
          "titulo": "Confirme o Pix ao receber",
          "detalhe": "Quando o cliente paga e toca em \"Já paguei\", o pedido mostra \"Cliente informou Pix: confira\" em Catálogo & Pedidos. Confira no app do banco e clique em \"Confirmar Pix recebido\". O sistema nunca marca como pago sozinho."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Onde eu cadastro a chave Pix?",
          "resposta": "Em Gestão > Pagamentos e Pix (/configuracoes/pagamentos). A chave é a mesma usada no PDV; o campo das Configurações do PDV continua funcionando e mostra um atalho para esta tela."
        },
        {
          "pergunta": "O pedido fica pago quando o cliente escolhe Pix?",
          "resposta": "Não. Escolher Pix ou tocar em \"Já paguei\" só avisa a loja. O pagamento fica confirmado quando alguém da equipe clica em \"Confirmar Pix recebido\" depois de conferir no banco."
        }
      ]
    },
    {
      "id": "lanchonete",
      "categoria": "operacao",
      "rota": "/pdv",
      "rotas": [],
      "titulo": "Lanchonete e Restaurante: jeitos de atender",
      "subtitulo": "Venda direta, Balcão, Para viagem, Mesa, Comanda e Delivery no mesmo sistema",
      "resumo": "Escolha no PDV como cada cliente é atendido: pagando na hora (Venda direta, Balcão, Para viagem) ou lançando na conta para pagar no fim (Mesa e Comanda). Os pedidos que precisam de preparo vão para a cozinha, que pode usar tela, painel de pedidos e impressora térmica, cada opção ligada por empresa.",
      "palavrasChave": [
        "lanchonete",
        "restaurante",
        "balcao",
        "viagem",
        "mesa",
        "comanda",
        "delivery",
        "senha",
        "cozinha",
        "impressora",
        "termica",
        "modalidade",
        "conta",
        "fechar conta",
        "food",
        "pizzaria",
        "pizza",
        "montar pizza",
        "sabores",
        "meio a meio",
        "borda",
        "tamanho",
        "taxa de entrega",
        "pagar na entrega",
        "pedido por telefone",
        "repetir pedido",
        "tipo de loja"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/pdv.png",
          "titulo": "PDV com os jeitos de atender",
          "legenda": "Escolha a modalidade antes de lançar os itens."
        },
        {
          "src": "/ajuda/prints/cozinha.png",
          "titulo": "Tela da cozinha",
          "legenda": "Pedidos chegam sozinhos em Novos, Em preparo e Prontos."
        },
        {
          "src": "/ajuda/prints/pizzaria-montador.png",
          "titulo": "Pizzaria: montar a pizza no caixa",
          "legenda": "Tamanho, quantidade de sabores (meio a meio), sabores e borda; o desenho mostra as fatias e o preço aparece na hora."
        },
        {
          "src": "/ajuda/prints/pizzaria-delivery.png",
          "titulo": "Delivery por telefone",
          "legenda": "O telefone acha o cliente, preenche nome e endereço e permite repetir o último pedido. A taxa de entrega entra no total."
        }
      ],
      "passos": [
        {
          "titulo": "Venda direta",
          "detalhe": "O jeito de sempre: o cliente paga e a venda é finalizada na hora. Não vai para a cozinha. Ideal para bebidas e itens prontos."
        },
        {
          "titulo": "Balcão (comer aqui) e Para viagem",
          "detalhe": "O cliente paga na hora e o pedido vai direto para a cozinha com uma senha de chamada (ex.: #23). Quando ficar pronto, chame pela senha."
        },
        {
          "titulo": "Mesa e Comanda: paga no fim",
          "detalhe": "Escolha a mesa ou digite o número da comanda e lance os itens quantas vezes precisar. Cada lançamento vai para a cozinha e a mesa passa a aparecer como Ocupada em Mesas & QR. No fim, feche a conta no PDV: o sistema soma tudo, recebe o pagamento e calcula o troco. A mesa volta a Livre quando o último pedido dela é finalizado."
        },
        {
          "titulo": "Delivery",
          "detalhe": "Pedidos do catálogo online com entrega seguem o fluxo de Catálogo & Pedidos: aceitar, preparar, saiu para entrega e entregue."
        },
        {
          "titulo": "Delivery anotado no caixa (pedido por telefone)",
          "detalhe": "Na Frente de caixa, escolha Delivery. Digite o telefone e tecle Enter: se o cliente já pediu antes, o nome e o endereço aparecem e dá para \"Repetir último pedido\" (com os preços de hoje). Confira a taxa de entrega (vem da configuração e pode ser mudada no pedido). Depois: \"Cobrar agora e enviar\" (pago na hora) ou \"Enviar para a cozinha · pagar na entrega\". No pagar na entrega em dinheiro, o valor recebido vira \"troco para\" do entregador. Em Pedidos, o pedido anda até \"Saiu para entrega\" sem pagamento; na volta do entregador, toque em \"Receber pagamento\" e depois \"Confirmar entrega\"."
        },
        {
          "titulo": "Pizzaria: montador de pizza",
          "detalhe": "Em Ajustes do PDV → Lanchonete, escolha Tipo de loja \"Pizzaria\". Os produtos com as opções Tamanho e Sabores (modelo \"Pizza\" no cadastro do produto) aparecem no quadro \"Montar pizza\" no topo do caixa: escolha o tamanho, Inteira ou 2/3/4 sabores, os sabores (cada um mostra 1/2, 1/3...) e a borda, e toque em \"Adicionar ao pedido\". O preço segue a regra do cadastro (ex.: cobra pelo sabor mais caro) e é conferido de novo pelo servidor."
        },
        {
          "titulo": "Ligue só o que sua loja usa",
          "detalhe": "No botão \"Ajustes\" do PDV, o administrador da empresa escolhe o tipo de loja (Lanchonete/restaurante ou Pizzaria), a taxa de entrega padrão, quais jeitos de atender aparecem (ligue Delivery para anotar entrega no caixa), se usa senha de chamada e como a cozinha recebe os pedidos."
        },
        {
          "titulo": "Três opções de cozinha",
          "detalhe": "Tela da cozinha (TV ou tablet em /cozinha), Painel de pedidos (balcão e mesas misturados em Catálogo & Pedidos) e Impressora térmica (cupom de 80 mm ou 58 mm). Use uma, duas ou as três."
        },
        {
          "titulo": "Abra o Caixa no menu Atendimento",
          "detalhe": "O Caixa é uma tela própria para lanchonete e pizzaria, com o menu Caixa, Pedidos, Mesas, Estoque e Ajustes. Não precisa do módulo PDV. Com \"Imprimir comanda\" marcado, a comanda sai ao enviar o pedido para a cozinha; em \"Cupom do cliente\" escolha Comprovante ou Cupom fiscal para sair ao cobrar."
        },
        {
          "titulo": "Mesas na frente de caixa",
          "detalhe": "As mesas ficam no topo do caixa: verde está livre, âmbar tem conta aberta. Toque na mesa para ver \"Já na conta\", com Imprimir comanda, Imprimir conta (conferência, não fiscal) e Fechar conta. Com a NFC-e configurada em Notas Fiscais, o botão vira \"Fechar + cupom fiscal\"."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Preciso de uma impressora especial?",
          "resposta": "Qualquer impressora térmica instalada no computador funciona (papel de 80 mm ou 58 mm). Escolha a largura do papel na tela da cozinha. O cupom sai com a senha, mesa ou comanda, os itens, as observações, o total e o número do pedido (ex.: #4EEE3133), o mesmo mostrado no PDV, na cozinha e em Catálogo & Pedidos."
        },
        {
          "pergunta": "Dá para imprimir sozinho, sem clicar?",
          "resposta": "Sim. Ligue \"Impressão automática\" nas configurações. Para imprimir sem a janela do navegador, abra o Chrome com a opção --kiosk-printing e deixe a térmica como impressora padrão. Sem isso, o navegador mostra a janela de impressão a cada pedido."
        },
        {
          "pergunta": "A senha de chamada reinicia?",
          "resposta": "Sim, todo dia a numeração volta para 1 (horário de Brasília). Ela só é gerada para Balcão e Para viagem, e pode ser desligada nas configurações."
        },
        {
          "pergunta": "Como vendo pizza meio a meio?",
          "resposta": "Com o Tipo de loja \"Pizzaria\", use o quadro \"Montar pizza\" no caixa: escolha \"2 sabores\" e toque nos dois sabores. Se o grupo Sabores estiver como \"cobra pelo mais caro\" no cadastro, o preço é o do sabor mais caro; senão, soma os adicionais de cada sabor."
        },
        {
          "pergunta": "O pedido pago na entrega baixa o estoque?",
          "resposta": "Só quando você toca em \"Receber pagamento\" em Pedidos (igual à mesa). Até lá ele vai para a cozinha e pode sair para entrega, mas não entra no caixa nem no estoque."
        },
        {
          "pergunta": "Qual a diferença entre Mesa e Comanda?",
          "resposta": "Na Mesa a conta fica presa à mesa cadastrada em Mesas & QR. Na Comanda você digita o número do cartão ou ficha do cliente, sem precisar cadastrar nada. As duas pagam no fim."
        }
      ]
    },
    {
      "id": "cozinha",
      "categoria": "operacao",
      "rota": "/cozinha",
      "rotas": [
        "/cozinha"
      ],
      "titulo": "Tela da Cozinha",
      "subtitulo": "Pedidos em tempo real para TV ou tablet, com senha, cronômetro e impressão",
      "resumo": "Acompanhe os pedidos que precisam de preparo em três colunas (Novos, Em preparo e Prontos), com aviso sonoro, cronômetro colorido e impressão do cupom na térmica.",
      "palavrasChave": [
        "cozinha",
        "kds",
        "tv",
        "tablet",
        "preparo",
        "pronto",
        "senha",
        "impressora",
        "termica",
        "cupom",
        "som",
        "tela cheia",
        "lanchonete"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/cozinha.png",
          "titulo": "Tela da cozinha",
          "legenda": "Novos, Em preparo e Prontos, com cronômetro em cada pedido."
        }
      ],
      "passos": [
        {
          "titulo": "Abra a tela na TV ou tablet",
          "detalhe": "No menu, clique em \"Cozinha\" (ou em \"Abrir tela da cozinha\" em Catálogo & Pedidos). A tela abre sem o menu lateral para caber melhor. Use \"Tela cheia\" para ocupar o monitor todo e \"Sair\" para voltar aos pedidos."
        },
        {
          "titulo": "Ative o som",
          "detalhe": "Toque em \"Ativar som\" uma vez: o navegador só libera áudio depois de um toque. A cada pedido novo toca um aviso curto e o card pisca em azul."
        },
        {
          "titulo": "Avance o pedido com um toque",
          "detalhe": "Em Novos, toque em \"Aceitar e preparar\". Em Em preparo, toque em \"Pronto\". Em Prontos, toque em \"Entregue\" (ou \"Saiu para entrega\" no delivery)."
        },
        {
          "titulo": "Fique de olho no tempo",
          "detalhe": "O cronômetro de cada pedido fica amarelo depois de 10 minutos e vermelho depois de 20. Os pedidos mais antigos aparecem primeiro."
        },
        {
          "titulo": "Mesa e comanda pagam no fim",
          "detalhe": "Pedidos de mesa ou comanda só são finalizados depois do pagamento no caixa. Quando já foram servidos, toque em \"Servido\" para tirá-los da tela; a conta continua aberta. Se a conta for fechada com o pedido ainda em preparo, o card mostra \"Conta paga\": é só terminar e servir."
        },
        {
          "titulo": "Imprima o cupom",
          "detalhe": "Com a impressora térmica ligada nas configurações, cada card ganha o botão \"Imprimir\". Escolha o papel de 80 mm ou 58 mm no topo da tela."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Apareceu \"A tela da cozinha está desligada\". O que faço?",
          "resposta": "O administrador desligou essa opção. Clique em \"Ativar nas configurações\" e ligue \"Tela da cozinha\" nas configurações do PDV."
        },
        {
          "pergunta": "Os pedidos aparecem sozinhos?",
          "resposta": "Sim. A tela recebe os pedidos ao vivo. Se a conexão ao vivo não estiver disponível, ela atualiza sozinha a cada 10 segundos enquanto estiver aberta."
        },
        {
          "pergunta": "Tocar em \"Entregue\" deu erro de pagamento. Por quê?",
          "resposta": "É um pedido de mesa ou comanda que ainda não foi pago. Feche a conta no PDV ou use \"Receber pagamento\" em Catálogo & Pedidos. Para só limpar a tela, toque em \"Servido\"."
        },
        {
          "pergunta": "Como imprimir automaticamente cada pedido novo?",
          "resposta": "Ligue \"Impressão automática\" nas configurações. Para sair direto na térmica sem a janela do navegador, use o Chrome com a opção --kiosk-printing e a térmica como impressora padrão."
        }
      ]
    },
    {
      "id": "pedidos-relatorios",
      "categoria": "gestao",
      "rota": "/pedidos",
      "rotas": [
        "/pedidos",
        "/catalogo",
        "/relatorios",
        "/relatorioscontratos"
      ],
      "titulo": "Catálogo Online, Pedidos e Relatórios",
      "subtitulo": "Pedidos do catálogo, mesas, PDV, delivery e retirada em um painel unificado, além de relatórios",
      "resumo": "Receba pedidos do catálogo online e acompanhe vendas de todos os canais no painel de Pedidos, com etapas de preparo, entrega, retirada e mesas, filtros e histórico legado somente leitura.",
      "palavrasChave": [
        "catalogo",
        "cardapio",
        "pizzaria",
        "opcoes",
        "pedido",
        "relatorio",
        "exportar",
        "vendas",
        "delivery",
        "retirada",
        "status",
        "cozinha",
        "entrega",
        "balcao",
        "mesa",
        "qr",
        "comanda",
        "senha",
        "imprimir",
        "viagem",
        "pix",
        "pagamento",
        "troco",
        "dinheiro",
        "cartao",
        "caixa",
        "acompanhar",
        "ja paguei",
        "encomenda",
        "agendamento",
        "data de retirada",
        "bolo",
        "sinal",
        "entrada",
        "adiantamento",
        "50%"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/pedidos.png",
          "titulo": "Painel unificado de Pedidos",
          "legenda": "Acompanhe pedidos do catálogo online, PDV, delivery e retirada em um só lugar."
        },
        {
          "src": "/ajuda/prints/relatorios.png",
          "titulo": "Central de Relatórios",
          "legenda": "Visão gerencial e extração de dados de operação e contratos."
        }
      ],
      "passos": [
        {
          "titulo": "Acompanhe pedidos em um painel único",
          "detalhe": "Pedidos do catálogo online, PDV, balcão, delivery, viagem, mesas e comandas aparecem juntos, atualizados em tempo real, agora dentro do menu principal do sistema. No celular, os status ficam numa linha que desliza para o lado e os demais filtros (canal, modalidade, só mesas) ficam em \"Mais filtros\". Cada pedido mostra a etiqueta do jeito de atender (Balcão, Viagem, Mesa, Comanda, Delivery) e a senha de chamada quando houver. Use os filtros de status, canal e modalidade, \"Só mesas e comandas\" e \"Mostrar balcão e mesas\" para encontrar cada atendimento. A tela abre em \"Hoje\" (pedidos de hoje e os que ainda estão em aberto, como uma mesa aberta desde ontem); troque para 7 dias, 30 dias ou Tudo para ver o histórico. Cada botão de status mostra quantos pedidos tem. No computador, a visão \"Colunas\" separa Novos, Em preparo e Prontos e entrega, como na cozinha; \"Lista\" mostra os cards um embaixo do outro."
        },
        {
          "titulo": "Abra a cozinha e imprima pedidos",
          "detalhe": "Com a tela da cozinha ligada, use \"Abrir tela da cozinha\" para acompanhar o preparo numa TV ou tablet. Com a impressora térmica ligada nas configurações do PDV, cada pedido ganha o botão \"Imprimir\"."
        },
        {
          "titulo": "Avance o atendimento até a conclusão",
          "detalhe": "Pedidos pendentes aguardam confirmação: use \"Aceitar pedido\" para confirmar pagamento e baixar estoque. Depois siga \"Marcar pronto\", \"Saiu para entrega\" (quando for delivery) e \"Confirmar entrega\", ou \"Finalizar\" para retirada e consumo local. Cancelamentos pedem o motivo."
        },
        {
          "titulo": "Escolha como o cliente paga no catálogo",
          "detalhe": "Em \"Pagamento no catálogo\", no topo de Catálogo & Pedidos, marque as formas aceitas: Pix, Dinheiro e Cartão (na entrega ou retirada). Depois de configurado, o bloco fica recolhido mostrando só o resumo; toque em \"Editar\" para mudar. Se o Pix estiver ligado sem chave Pix, aparece o botão \"Cadastrar chave Pix\", que abre a tela Pagamentos e Pix. O cliente escolhe uma ao finalizar o pedido. No Pix, o catálogo gera o QR Code com o valor do pedido usando a chave Pix da empresa; no Dinheiro, o cliente pode informar \"troco para\", que aparece no pedido."
        },
        {
          "titulo": "Receba encomendas com data de retirada",
          "detalhe": "No bloco \"Data de retirada no catálogo\", no topo de Catálogo & Pedidos, toque em \"Editar\" e escolha Não usar, Opcional ou Obrigatório, além da antecedência mínima (por exemplo, 1 dia antes). O cliente passa a escolher o dia e o horário em que vai retirar ou receber o pedido. No painel, o pedido ganha a etiqueta \"Retirada: sex, 25/12 às 15:00\" (amarela se for hoje, vermelha se já passou), que também aparece na tela da cozinha, no cupom impresso e na página de acompanhamento do cliente. Para pedidos por telefone ou WhatsApp, use \"Definir data de retirada\" no próprio pedido."
        },
        {
          "titulo": "Cobre sinal nas encomendas",
          "detalhe": "No mesmo bloco \"Data de retirada no catálogo\", escolha em \"Sinal da encomenda\" quanto o cliente paga antes: Sem sinal, 30%, 50% ou 100%. O sinal vale para pedidos com data de retirada. O cliente vê o valor do sinal e do restante ao pedir, e a página do pedido mostra o Pix do sinal com o botão \"Já paguei o sinal\". No painel, o pedido mostra a etiqueta \"Sinal R$ ... aguardando\" e o botão \"Confirmar sinal\". Ao confirmar, o sinal entra no Financeiro como \"Sinal de encomenda\" e, ao aceitar o pedido ou receber o pagamento, o sistema registra só o restante. Cancelar o pedido estorna o sinal no Financeiro."
        },
        {
          "titulo": "Confira o Pix quando o cliente avisar",
          "detalhe": "Esta é a tela do caixa para pedidos online. Quando o cliente toca em \"Já paguei\", o painel toca um alerta, mostra um aviso amarelo e o pedido ganha a etiqueta \"Cliente informou Pix: confira\". Veja no app do banco se o valor caiu e clique em \"Confirmar Pix recebido\": o pedido é pago, baixa o estoque e vai para o preparo."
        },
        {
          "titulo": "Consulte o histórico legado sem editar",
          "detalhe": "Pedidos antigos preservados aparecem na seção \"Histórico legado\" em modo somente leitura, separados das vendas unificadas."
        },
        {
          "titulo": "Publique seu cardápio no catálogo online",
          "detalhe": "Produtos marcados para exibir no cardápio aparecem no link público. Itens com opções mostram o preço inicial e abrem a escolha de tamanhos, sabores, bordas ou adicionais antes de entrar no carrinho; o valor final é validado pelo servidor no envio do pedido."
        },
        {
          "titulo": "Analise resultados em Relatórios",
          "detalhe": "Escolha o período desejado para acompanhar desempenho de vendas e contratos."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Como compartilho meu catálogo com clientes?",
          "resposta": "No painel de Pedidos, use o botão \"Ver Catálogo\" ou copie o link público exibido para a sua organização e envie aos clientes."
        },
        {
          "pergunta": "Os pedidos do cardápio chegam com as opções escolhidas?",
          "resposta": "Sim. O pedido enviado pelo cliente chega no painel de Pedidos com o resumo das opções e as observações de cada item. Ele permanece pendente até a confirmação e pode ser aceito no próprio painel ou no PDV."
        },
        {
          "pergunta": "Qual a diferença entre os status dos pedidos?",
          "resposta": "Pendente/Aguardando confirmação é um pedido ainda não aceito e sem baixa de estoque. Em preparo, Pronto, Em entrega, Entregue e Finalizado seguem o andamento operacional; Cancelado encerra o pedido e restaura o estoque quando já havia sido baixado."
        },
        {
          "pergunta": "Os pedidos de balcão e mesa sumiram do painel. Por quê?",
          "resposta": "Quando a opção \"Painel de pedidos\" da cozinha está desligada nas configurações, o painel começa sem os pedidos de balcão, viagem, mesa e comanda. Marque \"Mostrar balcão e mesas\" para vê-los."
        },
        {
          "pergunta": "Qual é a tela do caixa para os pedidos do catálogo?",
          "resposta": "É Catálogo & Pedidos (/pedidos). Deixe-a aberta no computador do caixa: pedidos novos e avisos de Pix pago chegam em tempo real, com som. Vendas no balcão continuam no PDV."
        },
        {
          "pergunta": "Como recebo encomendas para outro dia (bolos, tortas)?",
          "resposta": "Ligue a \"Data de retirada no catálogo\" em Catálogo & Pedidos, como Opcional ou Obrigatório, e defina a antecedência mínima. O cliente escolhe o dia e o horário ao finalizar o pedido, e o sistema recusa datas antes da antecedência. O pedido mostra a data no painel, na cozinha e no cupom; dá para alterar ou remover em \"Alterar data de retirada\"."
        },
        {
          "pergunta": "Como cobro sinal de 50% na encomenda?",
          "resposta": "Em Catálogo & Pedidos, no bloco \"Data de retirada no catálogo\", toque em Editar e escolha \"Sinal de 50%\" em \"Sinal da encomenda\". Pedidos com data de retirada passam a pedir o sinal por Pix. Quando o dinheiro cair, clique em \"Confirmar sinal\" no pedido: ele entra no Financeiro e a etiqueta mostra o restante. Depois, \"Aceitar pedido\" ou \"Receber pagamento\" registra só o restante."
        },
        {
          "pergunta": "Como o cliente acompanha o pedido?",
          "resposta": "Depois de finalizar, o cliente vai para a página \"Pedido #...\" (/pedido/...), que se atualiza sozinha: recebido, em preparo, pronto (ou saiu para entrega) e entregue, além da situação do pagamento. Ele pode guardar o link ou tocar em \"Acompanhar pedido\". O Pix é confirmado pelo caixa: o \"Já paguei\" só avisa a loja."
        },
        {
          "pergunta": "O que é o Histórico legado?",
          "resposta": "São pedidos antigos anteriores ao painel unificado. Eles ficam visíveis apenas para consulta, sem botões de alteração, enquanto os pedidos novos usam o fluxo unificado."
        }
      ]
    },
    {
      "id": "mesas-qr",
      "categoria": "gestao",
      "rota": "/mesas",
      "rotas": [
        "/mesas"
      ],
      "titulo": "Mesas & QR Code",
      "subtitulo": "Cadastre mesas, gere QR Codes e receba pedidos direto do salão",
      "resumo": "Crie mesas, imprima o QR Code de cada uma e acompanhe os pedidos feitos pelos clientes no catálogo público com a modalidade Mesa.",
      "palavrasChave": [
        "mesa",
        "mesas",
        "qr",
        "qrcode",
        "salao",
        "consumo",
        "catalogo",
        "pedido",
        "garcom",
        "cozinha",
        "comanda",
        "conta",
        "fechar conta"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/mesas.png",
          "titulo": "Gestão de Mesas e QR Codes",
          "legenda": "Cadastre mesas, acompanhe o status e abra o QR Code para impressão."
        }
      ],
      "passos": [
        {
          "titulo": "Cadastre suas mesas",
          "detalhe": "Clique em \"Nova mesa\", informe um nome ou número (ex.: Mesa 1, Varanda 3) e salve. O sistema gera um token exclusivo para o QR Code."
        },
        {
          "titulo": "Imprima e posicione o QR Code",
          "detalhe": "Clique em \"Ver QR\" e depois em \"Imprimir QR\" para gerar um cartão com o nome da mesa e o código. Para imprimir tudo de uma vez, use \"Imprimir todos os QR\": sai uma folha com 4 cartões por página, só das mesas com QR ativo."
        },
        {
          "titulo": "Deixe o catálogo online ligado",
          "detalhe": "Os QR Codes abrem o catálogo online. Se ele estiver desligado, a tela de Mesas mostra um aviso amarelo. Clique em \"Ativar catálogo\" para abrir as Configurações do PDV e ligá-lo."
        },
        {
          "titulo": "Acompanhe o status e os pedidos",
          "detalhe": "Use os filtros Todas, Livres, Ocupadas e Reservadas para ver o salão. A tela se atualiza sozinha a cada 20 segundos enquanto estiver aberta. A mesa fica Ocupada ao receber um pedido, mostra há quanto tempo foi o último pedido e quantos estão abertos, e volta sozinha para Livre quando o último pedido aberto é finalizado ou cancelado."
        },
        {
          "titulo": "Atenda o pedido da mesa",
          "detalhe": "Em Catálogo & Pedidos, os pedidos de mesa têm uma etiqueta roxa com o nome da mesa e os de comanda uma etiqueta azul com o número; o filtro \"Só mesas e comandas\" mostra só eles. Clique em \"Aceitar pedido\" para mandar para o preparo (ou acompanhe na tela da Cozinha). O pagamento é feito no fim, em \"Receber pagamento\", antes de finalizar. Se o cliente pagou pelo Pix no celular, o botão aparece como \"Confirmar Pix recebido\"."
        },
        {
          "titulo": "Feche a conta da mesa ou comanda",
          "detalhe": "No PDV, a equipe também lança pedidos na mesa ou numa comanda (número do cartão do cliente). As contas abertas somam todos os pedidos que o cliente fez durante a permanência. Quando ele pedir a conta, o garçom toca em \"Imprimir conta\" no cartão da mesa (mostra quantos pedidos e o total), escolhe se quer dividir por pessoas e imprime a conferência para levar à mesa. Ao fechar, o sistema recebe o pagamento de tudo de uma vez, calcula o troco e libera a mesa."
        },
        {
          "titulo": "Controle a disponibilidade do QR",
          "detalhe": "Use \"Desativar QR\" para impedir novos pedidos por uma mesa sem excluí-la. \"Novo QR\" invalida o código anterior e gera outro token. Cadastrar, editar, desativar, gerar novo QR e excluir mesas aparece só para o dono/gestor; o garçom vê as mesas, mostra o QR e imprime a conta."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Como o cliente faz um pedido pela mesa?",
          "resposta": "Ao escanear o QR Code, o cliente abre o catálogo da sua organização já vinculado à mesa. Ele escolhe os itens, informa o nome, escolhe a forma de pagamento (as marcadas em Pagamentos e Pix) e envia. No Pix, aparecem o QR Code, a chave, o recebedor e os botões de copiar; depois de pagar ele toca em \"Já paguei\". Em Dinheiro ou Cartão, paga ao atendente ao fechar a conta. Em seguida abre a página do pedido, com o número, a mesa, as etapas (Pedido recebido, Aguardando confirmação do pagamento quando for Pix, Em preparação, Pronto, Concluído) atualizadas sozinhas, o botão \"Copiar link do pedido\" e \"Pedir mais itens\" para pedir de novo na mesma mesa."
        },
        {
          "pergunta": "Apareceu \"Já existe uma mesa com esse nome\". O que faço?",
          "resposta": "Cada mesa precisa de um nome único na organização. Use outro nome ou número, como Mesa 12 ou Varanda 3."
        },
        {
          "pergunta": "O cliente vê \"Este QR Code não está mais ativo\". Por quê?",
          "resposta": "O QR daquela mesa foi desativado ou trocado por \"Novo QR\". Ative o QR da mesa ou imprima o código atual em \"Ver QR\"."
        },
        {
          "pergunta": "O QR Code de uma mesa pode ser desativado?",
          "resposta": "Sim. Desative o QR na tela de Mesas para bloquear novos pedidos daquela mesa. O histórico de pedidos já registrados permanece disponível."
        },
        {
          "pergunta": "A mesa volta para Livre sozinha?",
          "resposta": "Sim. Quando o último pedido aberto da mesa é finalizado ou cancelado em Catálogo & Pedidos, ela volta para Livre automaticamente. Se a mesa tiver mais de um pedido em andamento, continua Ocupada até todos terminarem. Mesas marcadas como Reservada não mudam sozinhas. Evite renomear uma mesa com pedidos abertos: o vínculo é feito pelo nome."
        },
        {
          "pergunta": "Preciso atualizar a tela para ver a mesa mudar de status?",
          "resposta": "Não. Com a marca verde \"Ao vivo\" no topo de Mesas & QR, a tela muda sozinha quando chega pedido, a conta é fechada ou a mesa é liberada, e cada mesa ocupada mostra há quanto tempo está assim. Se aparecer \"Atualização automática\", a conexão ao vivo caiu e a tela se atualiza a cada 20 segundos."
        },
        {
          "pergunta": "Perdi o QR Code impresso. Como faço?",
          "resposta": "Abra \"Ver QR\" novamente na tela de Mesas e imprima o mesmo código. Se precisar invalidar o antigo, use \"Novo QR\" e imprima o novo."
        }
      ]
    },
    {
      "id": "perfil-assinatura",
      "categoria": "gestao",
      "rota": "/perfil",
      "rotas": [
        "/perfil",
        "/assinatura"
      ],
      "titulo": "Perfil da Empresa & Assinatura",
      "subtitulo": "Dados da organização, chave Pix, senha e gestão do plano",
      "resumo": "Atualize informações cadastrais da sua conta/empresa, altere sua senha e confira os módulos incluídos no seu plano atual.",
      "palavrasChave": [
        "perfil",
        "empresa",
        "assinatura",
        "plano",
        "senha",
        "configuracao",
        "mensalidade",
        "pagar",
        "pix",
        "boleto",
        "atraso",
        "bloqueado",
        "bloqueio",
        "vencimento",
        "comprovante"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/perfil.png",
          "titulo": "Perfil e Dados da Conta",
          "legenda": "Configurações pessoais, alteração de senha e dados da organização."
        }
      ],
      "passos": [
        {
          "titulo": "Acesse Perfil clicando no seu nome no topo",
          "detalhe": "Atualize dados de contato ou senha sempre que precisar."
        },
        {
          "titulo": "Gerencie seu plano em Assinatura",
          "detalhe": "Mostra os mesmos planos e preços do cadastro, com o seu plano marcado. Para trocar, toque em \"Pedir este plano\": o pedido vai pelo WhatsApp do atendimento."
        },
        {
          "titulo": "Pague a mensalidade pelo aviso no topo",
          "detalhe": "O dono (Administrador) vê um aviso no topo das telas: azul alguns dias antes do vencimento, amarelo no dia e vermelho quando atrasa (o vermelho não some). Toque em \"Pagar agora\" para ver o valor, o QR Code Pix e o Pix copia e cola. Depois de pagar, use \"Já paguei · enviar comprovante\" para mandar o comprovante pelo WhatsApp; o aviso some quando o pagamento é confirmado. Funcionários não veem o aviso."
        },
        {
          "titulo": "Se o acesso foi pausado por atraso",
          "detalhe": "Depois do prazo de atraso (padrão 10 dias) o sistema mostra a tela de acesso pausado. O dono vê os dias de atraso, o total em aberto e o botão \"Pagar com Pix\"; os dados não são apagados e o acesso volta assim que o pagamento é confirmado."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Onde configuro o CNPJ e o ISS para emitir NFS-e?",
          "resposta": "Na primeira emissão de NFS-e (ou clicando na engrenagem dentro do modal de NFS-e), você configura o emitente fiscal completo."
        },
        {
          "pergunta": "Como sei quais módulos cada cliente contratou?",
          "resposta": "No Super Admin, cada empresa mostra o plano atual e a lista completa de módulos adquiridos. O status da assinatura (Ativo, Atrasado ou Suspenso) aparece na mesma linha."
        },
        {
          "pergunta": "Paguei a mensalidade e o aviso continua. O que faço?",
          "resposta": "O pagamento por Pix é conferido pelo atendimento. Envie o comprovante pelo botão \"Já paguei · enviar comprovante\"; quando o pagamento é lançado, o aviso some no próximo acesso (saia e entre de novo ou recarregue a página)."
        }
      ]
    },
    {
      "id": "super-admin",
      "categoria": "gestao",
      "rota": "/admin",
      "rotas": [
        "/admin",
        "/quero-assinar",
        "/admin/planos",
        "/admin/empresas"
      ],
      "titulo": "Super Admin & novos clientes",
      "subtitulo": "Empresas, uso e alertas, cobrança das mensalidades, teste grátis de 7 dias, módulos contratados, usuários e cadastro de novos clientes",
      "resumo": "Só o usuário Super Admin vê esta tela. Nela você cria e edita empresas, escolhe os módulos contratados, cria usuários com cargo e permissões e acompanha quem pediu para assinar pela página pública Quero assinar.",
      "palavrasChave": [
        "admin",
        "super admin",
        "empresa",
        "cliente",
        "modulos",
        "usuario",
        "permissao",
        "adesao",
        "assinar",
        "lead",
        "plano",
        "personalizado",
        "preco",
        "mensalidade",
        "apresentacao",
        "uso",
        "usabilidade",
        "engajamento",
        "churn",
        "cancelamento",
        "parou de usar",
        "alertas",
        "retencao",
        "teste",
        "trial",
        "periodo de teste",
        "gratis",
        "7 dias",
        "visitas",
        "analytics",
        "cobranca",
        "pagamento",
        "pagou",
        "vitrine",
        "pagina inicial",
        "divulgar",
        "telas",
        "link do sistema",
        "adimplencia",
        "inadimplencia",
        "atraso",
        "em dia",
        "boleto",
        "pix",
        "lembrete",
        "ranking",
        "assinantes",
        "bloqueio"
      ],
      "prints": [
        {
          "src": "/ajuda/prints/quero-assinar.png",
          "titulo": "Página pública Quero assinar",
          "legenda": "O cliente escolhe um dos 5 planos, cria a conta e entra na hora com 7 dias grátis; a primeira mensalidade vence no fim do teste."
        },
        {
          "src": "/ajuda/prints/apresentacao.png",
          "titulo": "Página de apresentação",
          "legenda": "Quem abre o endereço sem estar logado vê a vitrine \"Veja cada sistema por dentro\" (Pizzaria, Lanchonete, Confeitaria, Mercado e loja, Estoque, Financeiro, Serviços), como a loja funciona e os 5 planos."
        }
      ],
      "passos": [
        {
          "titulo": "Editar uma empresa",
          "detalhe": "Na lista de empresas, clique no lápis. Na aba Dados e plano ajuste nome, CNPJ, plano, status e bloqueio; na aba Módulos marque o que o cliente contratou e clique em Salvar empresa."
        },
        {
          "titulo": "Criar usuários e dar permissões",
          "detalhe": "Na aba Usuários e permissões, crie o usuário com e-mail, senha inicial e cargo. Administrador e Gestor veem todos os módulos contratados (o responsável pela empresa entra como Administrador); para Vendedor/operador, toque nos módulos que ele pode usar."
        },
        {
          "titulo": "Montar planos e preços",
          "detalhe": "Na aba Planos e preços, crie ou edite pacotes (nome, valor e módulos incluídos) e defina o preço de cada módulo avulso. Na empresa, escolha um pacote, o plano Personalizado (paga por módulo) ou deixe sem plano; módulos marcados fora do pacote são somados como avulsos. O resumo mostra a mensalidade, e o campo Valor mensal fixo substitui o cálculo quando houver negociação."
        },
        {
          "titulo": "Acompanhar o uso das empresas",
          "detalhe": "O Super Admin abre na aba Uso e alertas (a primeira das abas no topo: Uso e alertas, Empresas, Solicitações de adesão, Planos e preços, Cobrança; o número vermelho ao lado é a quantidade de alertas que pedem ação). A barra colorida \"Saúde da base de clientes\" mostra a distribuição das empresas; toque numa cor, na legenda ou num cartão para filtrar a tabela, e escolha a ordem (precisam de atenção primeiro, maior engajamento, atividade mais recente, mais registros ou nome). Com \"Atualizar sozinho a cada minuto\" ligado, os números se renovam enquanto a tela está aberta. Veja quantas empresas estão Ativas (uso nos últimos 7 dias), Esfriando (8 a 14 dias), Em risco (até 30), Paradas (mais de 30) ou que Nunca usaram. O quadro \"O que está sendo usado\" mostra quantas empresas usaram cada módulo em 30 dias sobre as que contratam. Em \"Alertas e o que fazer\", cada alerta traz as estratégias de ação e os botões Chamar no WhatsApp e Abrir empresa. Na tabela Uso por empresa, clique numa linha para ver a atividade por área, o último login e as estratégias. Precisa da migration 038."
        },
        {
          "titulo": "Liberar teste grátis de 7 dias",
          "detalhe": "Na empresa (lápis → Dados e plano), use \"Liberar teste de 7 dias\" no bloco Período de teste: todos os módulos ficam liberados até o fim do sétimo dia, contando hoje. Ao criar uma empresa você também pode marcar \"Começar com teste grátis de 7 dias\" (já vem marcado quando a empresa vem de uma solicitação de adesão). Quando o prazo acaba, a empresa volta sozinha para os módulos marcados na aba Módulos. Use \"Renovar por 7 dias\" ou \"Encerrar teste\" quando precisar. O cartão Em teste mostra quantas empresas estão testando, e Uso e alertas avisa 2 dias antes do fim e quando o teste termina."
        },
        {
          "titulo": "Divulgar a página inicial e cada sistema",
          "detalhe": "O endereço principal do sistema (sem login) é a página de vendas. Em \"Veja cada sistema por dentro\" o visitante escolhe Pizzaria, Lanchonete e restaurante, Confeitaria e encomendas, Mercado e loja, Estoque, Financeiro ou Serviços (OS, CRM e contratos) e vê o que o sistema faz, o preço do plano e as telas reais com dados de exemplo: use as setas, toque nas miniaturas ou em \"ampliar\" para ver em tela cheia. O botão \"Testar 7 dias grátis\" já abre o cadastro com o plano certo. Para mandar um sistema direto, use o link com #sistema- e o nome: por exemplo /#sistema-pizzaria, /#sistema-financeiro, /#sistema-varejo, /#sistema-servicos."
        },
        {
          "titulo": "Cliente se cadastra sozinho em /quero-assinar",
          "detalhe": "Divulgue o link /quero-assinar (também aparece no login como \"Ainda não é cliente? Quero assinar\"). O cliente escolhe o plano (Estoque R$ 49,90, Financeiro R$ 59,90, Varejo R$ 89,90, Food R$ 149,90 ou Completo R$ 229,90 por mês; anual = 10 mensalidades), informa nome, WhatsApp, e-mail, empresa, CPF/CNPJ opcional e senha, e entra na hora como Administrador da nova empresa, com 7 dias grátis e todos os módulos liberados. A primeira mensalidade já fica criada com vencimento no último dia do teste. Se o Supabase pedir confirmação de e-mail, a empresa é criada no primeiro login. Quem já tem conta e ainda não tem empresa vê só os campos da empresa. Pedidos antigos continuam em Solicitações de adesão. Precisa da migration 046."
        },
        {
          "titulo": "Cobrar as mensalidades (aba Cobrança)",
          "detalhe": "Na aba Cobrança (o número vermelho é a quantidade de assinantes em atraso) os cartões mostram a receita do mês (recebido e o que falta), assinantes, empresas em teste grátis (e quantas acabam em 7 dias), em dia, vence em breve e em atraso (com valor e bloqueadas). Use as setas para trocar o mês e os filtros Todas, Em atraso, Vence em breve, Em aberto, Pagas e Em teste. Em cada mensalidade: \"Lembrar\" abre o WhatsApp do cliente com a mensagem pronta, \"Pagou\" lança o pagamento (valor, data, forma e observação: a empresa sai do teste ou da suspensão) e \"Cancelar\" pede o motivo. \"Gerar mensalidades\" mostra as empresas ativas fora do teste ainda sem mensalidade no mês, com o valor do plano + módulos avulsos (ou o valor fixo negociado); desmarque quem não deve ser cobrado e confirme. Ao lado ficam o ranking de quem mais pagou em 12 meses, os mais pontuais e a régua de lembretes."
        },
        {
          "titulo": "Configurar Pix, prazos e WhatsApp da cobrança",
          "detalhe": "Em Cobrança → \"Configurar cobrança\" defina quantos dias antes avisar (padrão 5), depois de quantos dias de atraso bloquear (padrão 10), o dia do vencimento (1 a 28), a chave Pix da plataforma com tipo, titular e cidade (vira o QR Code e o copia e cola no aviso do cliente) e o WhatsApp de atendimento. O boleto automático pela Asaas entra quando a conta for conectada; até lá o cliente paga pelo Pix e você confirma em \"Pagou\"."
        }
      ],
      "duvidas": [
        {
          "pergunta": "Como vejo os clientes que querem aderir?",
          "resposta": "Em Super Admin, o cartão \"Querem assinar\" mostra quantos pedidos novos existem. A aba Solicitações de adesão lista nome, e-mail, telefone, segmento, módulos de interesse e mensagem."
        },
        {
          "pergunta": "Dá para cobrar um pacote e mais alguns módulos?",
          "resposta": "Sim. Escolha o pacote e marque os módulos extras na aba Módulos: cada extra soma o preço avulso definido em Planos e preços. Para um valor combinado, preencha Valor mensal fixo."
        },
        {
          "pergunta": "Como sei que uma empresa parou de usar o sistema?",
          "resposta": "Em Super Admin → Uso e alertas. A situação vem da última atividade registrada (vendas, pedidos, estoque, financeiro, CRM, contratos, OS): sem nada há mais de 30 dias aparece como Parou de usar, com alerta crítico e o passo a passo para reativar. Também há alertas de uso que caiu mais de 50%, módulo contratado sem uso, assinatura atrasada e só 1 usuário. A nota de engajamento (0 a 100) soma recência, volume, módulos em uso e pessoas que entraram."
        },
        {
          "pergunta": "Como libero um teste de 7 dias com todos os módulos?",
          "resposta": "Abra a empresa pelo lápis e, em Dados e plano, clique em \"Liberar teste de 7 dias\". O dono da empresa passa a ver um aviso no topo com os dias que faltam e o botão \"Quero continuar\", que abre o WhatsApp comercial. No fim do prazo a empresa fica só com os módulos contratados; marque-os antes na aba Módulos."
        },
        {
          "pergunta": "Como vejo quantas pessoas visitaram a página?",
          "resposta": "As visitas ficam no Vercel Web Analytics (painel da Vercel → projeto l-sistema → Analytics): visitantes, páginas mais vistas, origem e os parâmetros utm_ da landing. É preciso ligar o Web Analytics uma vez no painel da Vercel. O sistema não envia ids de pedido, tokens de mesa ou de assinatura. As visitas não são identificadas: para saber quem é, use as Solicitações de adesão."
        },
        {
          "pergunta": "Quem está em dia e quem está atrasado?",
          "resposta": "Em Super Admin → Cobrança. Cada mensalidade aparece como Vence em X dias, Vence hoje, Atrasada (com os dias), Bloqueada (passou do prazo de bloqueio), Paga (com data e forma) ou Cancelada; empresas no teste grátis aparecem como Em teste. O filtro Em atraso lista só quem deve, e o botão Lembrar manda a cobrança pelo WhatsApp."
        },
        {
          "pergunta": "O cliente atrasou. Quando o sistema bloqueia?",
          "resposta": "O dono vê o aviso vermelho desde o primeiro dia de atraso, com quantos dias faltam para pausar. Ao chegar no prazo de bloqueio (padrão 10 dias), a empresa vê a tela de acesso pausado com o Pix para pagar. Lance o pagamento em \"Pagou\" e o acesso volta no próximo login. O Super Admin nunca é bloqueado."
        },
        {
          "pergunta": "Dá para emitir boleto?",
          "resposta": "Ainda não automaticamente: a integração com a Asaas (boleto e Pix com baixa sozinha) entra quando a conta Asaas for criada e a chave ficar guardada no servidor (variável na Vercel, nunca no navegador). Hoje o cliente paga pelo Pix do aviso e você registra em \"Pagou\", podendo escolher a forma Boleto se receber assim."
        },
        {
          "pergunta": "O Super Admin vê todos os módulos?",
          "resposta": "Sim. O Super Admin acessa todos os módulos em qualquer empresa, mesmo os que a empresa não contratou, e pode entrar como qualquer empresa pelo botão do olho."
        }
      ]
    }
  ]
};
