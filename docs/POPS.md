<!-- Gerado por scripts/ajuda/gerar-manual.mjs a partir de docs/manual/conteudo.mjs. Não edite aqui. -->
# POPs do L-Sistema

Versão 3.0 · 30/12/2026

## POP 01: Abrir o caixa

**Versão:** 1.1 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Começo do turno, antes da primeira venda.
- **Responsável:** Operador de caixa

**Passos**

1. Contar o dinheiro da gaveta.
2. Tocar em "Caixa" no menu, no grupo Atendimento.
3. Tocar em "Abrir caixa".
4. Digitar o valor contado em Fundo de troco.
5. Confirmar em "Abrir caixa".

**Decisão**

- Se aparece "Já existe um caixa aberto": fechar o caixa do turno anterior (POP 08) antes de abrir.
- Se a gaveta está vazia: abrir com 0 e registrar um Reforço quando o troco chegar.

**Emergência:** O Caixa não abre e já há cliente esperando. Anotar cada venda em papel: itens, valor e forma de pagamento. Quando voltar, abrir o caixa e lançar todas no mesmo dia.

**Pronto quando:** O botão do topo está verde e mostra "Caixa aberto desde" com o horário.

---

## POP 02: Vender no caixa

**Versão:** 2.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Cliente no balcão com o pedido definido.
- **Responsável:** Operador de caixa

**Passos**

1. Escolher como o cliente vai receber.
2. Adicionar os produtos pela busca, categoria ou código de barras.
3. Conferir quantidades e total com o cliente.
4. Escolher a forma de pagamento.
5. Escolher o Cupom do cliente.
6. Tocar em "Finalizar venda" (F5 ou F8) e revisar.
7. Entregar o troco e o cupom.

**Decisão**

- Se é dinheiro: digitar o valor recebido; a venda só fecha se cobrir o total.
- Se é Pix: mostrar o QR e conferir o recebimento no app do banco antes de finalizar.
- Se o produto não aparece ou está sem saldo: chamar o responsável pelo estoque; não vender como outro item.

**Emergência:** A internet cai no meio da venda. Não repetir a venda. Anotar em papel e, quando voltar, conferir em Últimas vendas se ela já entrou antes de lançar.

**Pronto quando:** A venda aparece em Últimas vendas como Concluída, ou Paga · Em preparo.

---

## POP 03: Pedido de balcão pago na retirada

**Versão:** 1.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Cliente pede e quer pagar só quando buscar.
- **Responsável:** Operador de caixa

**Passos**

1. Escolher Balcão ou Para viagem.
2. Adicionar os itens e as opções.
3. Digitar o nome do cliente.
4. Tocar em "Enviar para a cozinha · pagar na retirada".
5. Informar a senha ao cliente.
6. Na retirada, abrir Contas abertas e escolher a conta pelo nome e pela senha.
7. Tocar em Fechar conta e receber.

**Decisão**

- Se o cliente resolve pagar na hora: usar "Enviar para a cozinha e cobrar".
- Se há dois clientes com o mesmo nome: confirmar pela senha.

**Emergência:** O cliente não aparece para buscar. Avisar o gestor e cancelar o pedido com o motivo. Não fechar a conta sem receber.

**Pronto quando:** A conta saiu de Contas abertas e o valor entrou no caixa.

---

## POP 04: Atender mesa ou comanda e fechar a conta

**Versão:** 2.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Cliente sentado, ou comanda entregue.
- **Responsável:** Garçom e operador de caixa

**Passos**

1. No Caixa, tocar na mesa (ou escolher Comanda) e lançar os itens, ou aceitar o pedido do QR.
2. Repetir o lançamento a cada nova rodada, na mesma mesa.
3. Quando pedirem a conta, tocar na mesa no Caixa e em "Imprimir conta".
4. Levar a conferência à mesa.
5. Tocar em Fechar conta e receber.
6. Entregar o comprovante.

**Decisão**

- Se querem dividir: usar "Dividir por" antes de imprimir.
- Se o cliente pagou pelo Pix no celular: conferir no banco e usar "Confirmar Pix recebido".
- Se a cozinha ainda está preparando: fechar assim mesmo; o pedido mostra "Conta paga" e segue até ser servido.

**Emergência:** A mesa saiu sem pagar. Avisar o gestor na hora. Não fechar como paga; cancelar com o motivo depois da decisão dele.

**Pronto quando:** A mesa voltou para Livre e não há conta com o nome dela em Contas abertas.

---

## POP 05: Pedido online com Pix

**Versão:** 1.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Alerta de pedido novo em Catálogo & Pedidos.
- **Responsável:** Atendimento

**Passos**

1. Abrir o pedido e ler os itens, a entrega e as observações.
2. Esperar a etiqueta "Cliente informou Pix: confira".
3. Abrir o app do banco e achar o valor exato.
4. Tocar em "Confirmar Pix recebido".
5. Acompanhar o preparo e tocar em "Marcar pronto".
6. Avançar até "Confirmar entrega" ou "Finalizar".

**Decisão**

- Se o valor não caiu: não confirmar; chamar o cliente pelo telefone do pedido.
- Se o valor veio diferente: combinar a diferença com o cliente antes de aceitar.
- Se é encomenda com sinal: usar "Confirmar sinal"; o restante fica para a retirada.

**Emergência:** O cliente manda um comprovante, mas o dinheiro não está na conta. Não liberar o pedido. Comprovante não é pagamento: vale só o extrato do banco. Avisar o gestor.

**Pronto quando:** O pedido está pago, saiu de Pendentes e o estoque foi baixado.

---

## POP 06: Delivery por telefone

**Versão:** 1.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Cliente liga ou manda mensagem para pedir.
- **Responsável:** Operador de caixa

**Passos**

1. Escolher Delivery na Frente de caixa.
2. Digitar o telefone e teclar Enter.
3. Confirmar nome e endereço com o cliente.
4. Adicionar os itens ou "Repetir último pedido".
5. Conferir a taxa de entrega e dizer o total.
6. Escolher "Cobrar agora e enviar" ou "pagar na entrega".
7. Quando o entregador voltar, tocar em "Receber pagamento" no pedido.

**Decisão**

- Se vai pagar em dinheiro na entrega: digitar com quanto vai pagar, para o troco ir separado.
- Se mudou de endereço: corrigir o endereço no pedido antes de enviar.

**Emergência:** O entregador não consegue entregar. Ligar para o cliente. Sem resposta, o pedido volta para a loja e o gestor decide entre reenviar ou cancelar.

**Pronto quando:** O pedido está como entregue e pago.

---

## POP 07: Preparar pedidos na cozinha

**Versão:** 1.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Pedido novo na coluna Novos.
- **Responsável:** Cozinha

**Passos**

1. No começo do turno, tocar em "Ativar som" e em "Tela cheia".
2. Ler o pedido inteiro, com as observações em amarelo.
3. Tocar em "Aceitar e preparar".
4. Preparar na ordem da tela: o mais antigo primeiro.
5. Conferir os itens e tocar em "Pronto".
6. Chamar a senha ou o garçom e tocar em "Entregue" ou "Servido".

**Decisão**

- Se falta ingrediente: avisar o caixa antes de começar o preparo.
- Se o cronômetro ficou vermelho (mais de 20 min): esse pedido passa na frente.
- Se é mesa ou comanda: usar "Servido"; a conta continua aberta.

**Emergência:** A tela da cozinha apagou ou travou. Pedir ao caixa os pedidos pelo painel Catálogo & Pedidos e, se houver impressora, imprimir os cupons.

**Pronto quando:** As colunas Novos e Em preparo estão vazias, ou só com pedidos dentro do tempo.

---

## POP 08: Fechar o caixa

**Versão:** 1.0 (30/12/2026) · **Área:** Atendimento · **Dono:** ____________________

- **Entrada:** Fim do turno ou troca de operador.
- **Responsável:** Operador de caixa

**Passos**

1. Conferir se há contas abertas e resolver cada uma.
2. Tocar em "Caixa aberto" e depois em "Fechar caixa".
3. Contar o dinheiro e digitar em Dinheiro.
4. Conferir Pix no extrato e cartão na maquininha, e digitar os valores.
5. Ler a diferença mostrada.
6. Escrever a observação se não bateu.
7. Tocar em "Confirmar fechamento".

**Decisão**

- Se aparece "Bateu": confirmar o fechamento.
- Se falta ou sobra: recontar uma vez; se continuar, escrever o motivo e avisar o gestor.
- Se houve retirada não registrada: voltar e lançar a Sangria antes de fechar.

**Emergência:** O operador precisa sair antes do fim. O gestor fecha o caixa com ele presente. O próximo operador abre um caixa novo.

**Pronto quando:** O fechamento aparece em Últimos fechamentos com o nome de quem fechou.

---

## POP 09: Receber mercadoria

**Versão:** 1.0 (30/12/2026) · **Área:** Estoque · **Dono:** ____________________

- **Entrada:** Entrega do fornecedor na porta.
- **Responsável:** Responsável pelo estoque

**Passos**

1. Conferir a mercadoria com a nota antes de assinar.
2. Abrir Produtos & Estoque e tocar em "Entrada" no produto.
3. Digitar quantidade e custo unitário.
4. Escolher o fornecedor e informar lote e validade.
5. Digitar o número da nota.
6. Marcar o lançamento como conta a pagar, se for a prazo.
7. Tocar em "Registrar entrada" e repetir por produto.

**Decisão**

- Se o produto não está cadastrado: cadastrar em "+ Novo Produto" com estoque inicial 0 e depois dar a entrada.
- Se veio menos do que a nota: dar entrada só do que chegou e registrar a diferença na observação.
- Se a validade está curta: chamar o gestor antes de aceitar.

**Emergência:** Mercadoria perecível chega e o sistema está fora do ar. Guardar primeiro. Anotar na própria nota o que entrou e lançar no mesmo dia.

**Pronto quando:** O Histórico do produto mostra a entrada, com o saldo antes e depois.

---

## POP 10: Registrar perda ou uso interno

**Versão:** 1.0 (30/12/2026) · **Área:** Estoque · **Dono:** ____________________

- **Entrada:** Produto venceu, quebrou ou foi usado na loja.
- **Responsável:** Quem tem a permissão "Lançar saídas do estoque"

**Passos**

1. Separar o produto e contar.
2. Abrir Produtos & Estoque e tocar em "Entrada / saída".
3. Escolher Perda (venceu, quebrou) ou Saída (uso interno).
4. Achar o produto e digitar a quantidade.
5. Escolher o motivo e escrever a observação.
6. Registrar e descartar o produto.

**Decisão**

- Se o botão Saída não aparece: pedir a um administrador; só ele libera a permissão em Equipe.
- Se o sistema diz "Estoque insuficiente": conferir o saldo físico e pedir um ajuste ao gestor.

**Emergência:** Suspeita de furto ou perda grande. Não lançar como perda comum. Avisar o gestor e guardar as evidências; o lançamento vem depois da decisão dele.

**Pronto quando:** A aba Movimentações mostra a perda, com motivo e responsável.

---

## POP 11: Fazer o inventário

**Versão:** 1.0 (30/12/2026) · **Área:** Estoque · **Dono:** ____________________

- **Entrada:** Data combinada, ou diferença encontrada no dia a dia.
- **Responsável:** Responsável pelo estoque; gestor aplica

**Passos**

1. Organizar as prateleiras.
2. Abrir a aba Inventário e escolher o que contar.
3. Tocar em "Começar contagem".
4. Bipar ou digitar a quantidade de cada item.
5. Marcar "Só com diferença" e recontar esses itens.
6. O gestor revisa os valores e toca em "Aplicar ajustes".

**Decisão**

- Se não deu para terminar: usar "Salvar e continuar depois".
- Se um item não foi contado: ele fica como está; contar antes de aplicar se for importante.
- Se já existe um inventário aberto: terminar ou cancelar o anterior.

**Emergência:** A loja precisa vender durante a contagem. Pode vender. As vendas feitas durante a contagem não viram diferença.

**Pronto quando:** O inventário foi encerrado e os ajustes aparecem em Movimentações.

---

## POP 12: Lançar e pagar contas

**Versão:** 1.0 (30/12/2026) · **Área:** Financeiro · **Dono:** ____________________

- **Entrada:** Chegou uma conta, ou uma conta venceu.
- **Responsável:** Financeiro

**Passos**

1. Tocar em "+ Novo Lançamento".
2. Informar descrição, tipo, valor, categoria e vencimento.
3. Anexar a nota ou o boleto.
4. Salvar sem marcar "Já está pago" se ainda não pagou.
5. No dia do pagamento, pagar no banco e tocar no check da linha.
6. Anexar o comprovante.

**Decisão**

- Se pagou só uma parte: usar o cifrão ($) e informar o valor pago.
- Se há contas atrasadas: clicar no cartão vermelho e dar baixa em cada uma já paga.
- Se são impostos ou dívidas do CNPJ: usar a aba Importar débitos.

**Emergência:** A conta vence hoje e o sistema não abre. Pagar no banco e guardar o comprovante. Lançar a baixa assim que voltar, com a data real.

**Pronto quando:** A conta está paga, com comprovante, e o saldo confere com o banco.

---

## POP 13: Conciliar o banco

**Versão:** 1.0 (30/12/2026) · **Área:** Financeiro · **Dono:** ____________________

- **Entrada:** Fechamento da semana ou do mês.
- **Responsável:** Financeiro

**Passos**

1. Baixar o extrato OFX ou CSV no site do banco.
2. Abrir Financeiro → Conciliação bancária.
3. Escolher a conta e enviar o extrato.
4. Conferir o saldo final.
5. Confirmar as sugestões corretas.
6. Resolver o que está só no extrato e só no sistema.
7. Salvar a conciliação.

**Decisão**

- Se está só no extrato: usar "Lançar no sistema" (tarifas e recebimentos esquecidos).
- Se está só no sistema: verificar se a baixa foi feita na conta ou na data errada.
- Se o cartão veio com valor menor: conferir se a diferença é a taxa da maquininha.

**Emergência:** Aparece um débito que ninguém reconhece. Falar com o banco na hora. A conciliação espera; o bloqueio da conta não.

**Pronto quando:** O saldo do sistema é igual ao do extrato e a conciliação aparece em Conciliações salvas.

---

## POP 14: Ordem de serviço, da abertura à assinatura

**Versão:** 1.0 (30/12/2026) · **Área:** Serviços · **Dono:** ____________________

- **Entrada:** Cliente deixa um equipamento ou contrata um serviço.
- **Responsável:** Técnico ou atendimento

**Passos**

1. Tocar em "+ Nova OS" e preencher os dados do cliente.
2. Descrever o serviço, a prioridade e o técnico.
3. Incluir peças em "+ Produto" e mão de obra em "+ Serviço".
4. Salvar e informar o número ao cliente.
5. Abrir a OS e avançar o status durante o trabalho.
6. Enviar o link de assinatura ou colher na tela.

**Decisão**

- Se o valor mudou depois do diagnóstico: pedir a aprovação do cliente antes de executar.
- Se o cliente não aprova: registrar na OS e devolver o equipamento.

**Emergência:** O cliente leva o equipamento sem assinar. Mandar o link de assinatura no mesmo dia. A OS fica em aguardando assinatura até lá.

**Pronto quando:** A OS está Assinada e os valores conferem com o combinado.

---

## POP 15: Emitir a NFS-e do contrato

**Versão:** 1.0 (30/12/2026) · **Área:** Financeiro · **Dono:** ____________________

- **Entrada:** Serviço do mês prestado, ou parcela recebida.
- **Responsável:** Financeiro

**Passos**

1. Abrir o contrato do cliente.
2. Conferir em "Ver Dados Completos da Empresa" o documento e o endereço.
3. Tocar em "Emitir NFS-e" e escolher o mês de competência.
4. Escolher "Valor do serviço" ou "Valor pago".
5. Conferir código de serviço e ISS.
6. Emitir, baixar o PDF e enviar ao cliente.

**Decisão**

- Se não há certificado A1: emitir no Emissor Nacional (gov.br); essa nota não aparece no sistema.
- Se a nota sai como simulada: ela não tem valor fiscal; falta ativar o modo real.
- Se já existe nota do mês e o valor mudou: emitir uma complementar.

**Emergência:** A nota foi emitida com dado errado. Cancelar e emitir outra. Falar com o contador se o prazo de cancelamento da prefeitura já passou.

**Pronto quando:** A nota do mês está autorizada e o cliente recebeu o PDF.

---

## POP 16: Incluir ou desligar um funcionário

**Versão:** 2.1 (30/12/2026) · **Área:** Gestão · **Dono:** ____________________

- **Entrada:** Contratação, mudança de função ou saída.
- **Responsável:** Administrador

**Passos**

1. Abrir Equipe & Permissões e tocar em "+ Adicionar Membro".
2. Informar nome, e-mail e senha inicial.
3. Escolher a Função: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente.
4. Se precisar, tocar em "ajustar" e marcar tela por tela.
5. Pedir que ela entre e troque a senha em Meu Perfil.
6. Conferir com ela quais telas aparecem no menu.

**Decisão**

- Se ela vai operar o caixa: escolher a função Caixa; ela entra direto na tela do Caixa.
- Se a função mudou e o menu não: pedir que ela saia e entre de novo.
- Se ela está saindo da empresa: tocar em "Remover" no mesmo dia.

**Emergência:** Saída em conflito ou suspeita de uso indevido. Remover o acesso antes da conversa. Depois conferir Movimentações e Últimos fechamentos.

**Pronto quando:** A pessoa entra e vê só o que precisa; quem saiu não entra mais.

---

## POP 17: Cobrar os assinantes

**Versão:** 1.0 (30/12/2026) · **Área:** Plataforma · **Dono:** ____________________

- **Entrada:** Começo do mês, ou número vermelho na aba Cobrança.
- **Responsável:** Dono da plataforma (Super Admin)

**Passos**

1. Conferir em "Configurar cobrança" o Pix, os prazos e o WhatsApp.
2. Tocar em "Gerar mensalidades" e revisar a prévia.
3. Filtrar por "Vence em breve" e "Em atraso".
4. Usar "Lembrar" para avisar pelo WhatsApp.
5. Conferir cada pagamento no banco.
6. Tocar em "Pagou" com a data e o valor reais.

**Decisão**

- Se a empresa está em teste: esperar o fim dos 7 dias.
- Se passou do prazo de atraso: o acesso é pausado sozinho e volta quando o pagamento é lançado.
- Se a cobrança está errada: usar "Cancelar" com o motivo.

**Emergência:** Cliente que já pagou aparece bloqueado. Conferir o banco e lançar "Pagou" na hora; o acesso volta em seguida.

**Pronto quando:** Toda mensalidade do mês está paga, em cobrança ou cancelada com motivo.

---

## POP 18: Publicar uma nova versão do sistema

**Versão:** 1.0 (30/12/2026) · **Área:** Plataforma · **Dono:** ____________________

- **Entrada:** Mudança pronta e testada na máquina.
- **Responsável:** Desenvolvedor

**Passos**

1. Rodar npm test, npm run build e npm run lint.
2. Atualizar a Autoajuda e os prints da tela que mudou.
3. Atualizar o POP afetado e a versão em docs/manual/conteudo.mjs.
4. Rodar node scripts/ajuda/gerar-manual.mjs.
5. Registrar a rodada em PROGRESSO.md e fazer o commit.
6. Aplicar a migration nova no Supabase, se houver, e conferir.
7. Publicar com a autorização do dono e testar a tela no ar.

**Decisão**

- Se há migration: aplicar e testar o banco antes de publicar o site.
- Se a migration já aplicada tem erro: criar uma nova corretiva; nunca editar a antiga.
- Se um teste falha: não publicar.

**Emergência:** A versão nova quebrou a loja. Voltar para a publicação anterior no painel da Vercel e avisar os clientes. Corrigir depois, com calma.

**Pronto quando:** A versão está no ar, testada, e a tabela de entregas tem a linha nova.
