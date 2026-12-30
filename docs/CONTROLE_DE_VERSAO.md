<!-- Gerado por scripts/ajuda/gerar-manual.mjs a partir de docs/manual/conteudo.mjs. Não edite aqui. -->
# Controle de versão

**Documento:** Manual e POPs do L-Sistema · **Versão:** 3.0 · **Data:** 30/12/2026
**Base do sistema:** commit `52862e9`, migrations até 047 · **Aprovação:** Pendente

## Quando subir a versão

| O que mudou | Versão | Depois |
|---|---|---|
| Muda o fluxo, a tela ou quem executa | Sobe o primeiro número: 1.0 → 2.0 | Treinar de novo quem usa |
| Muda só o texto, o print ou um exemplo | Sobe o segundo número: 1.0 → 1.1 | Avisar a equipe |
| O sistema muda uma tela | A atualização do manual e do POP entra na mesma entrega | Conferir antes do merge |

## Revisões do manual e dos POPs

| Versão | Data | Autor | O que mudou | Aprovado por |
|---|---|---|---|---|
| 3.0 | 30/12/2026 | Claude Code | Caixa como tela própria, sem depender do módulo PDV. Mesas na frente de caixa, com comanda, conta e cupom fiscal. Nova tela "Mesa no caixa" e POPs do caixa revisados. | Pendente |
| 2.0 | 30/12/2026 | Claude Code | Equipe: acesso por função e por tela (POP 16). Caixa direto no menu Atendimento. PDV escondido para empresa que não contratou. Abrir o caixa pelo menu (POP 01). Prints refeitos com o menu novo. | Pendente |
| 1.0 | 30/12/2026 | Claude Code | Primeira edição: 54 telas percorridas no navegador, com prints de dados fictícios. 18 POPs no molde de 7 campos. Histórico do sistema de 09/11 a 30/12/2026. Autoajuda: acentos corrigidos no guia de Contratos. | Pendente |

## Versão de cada POP

| POP | Nome | Versão | Data |
|---|---|---|---|
| 01 | Abrir o caixa | 1.1 | 30/12/2026 |
| 02 | Vender no caixa | 2.0 | 30/12/2026 |
| 03 | Pedido de balcão pago na retirada | 1.0 | 30/12/2026 |
| 04 | Atender mesa ou comanda e fechar a conta | 2.0 | 30/12/2026 |
| 05 | Pedido online com Pix | 1.0 | 30/12/2026 |
| 06 | Delivery por telefone | 1.0 | 30/12/2026 |
| 07 | Preparar pedidos na cozinha | 1.0 | 30/12/2026 |
| 08 | Fechar o caixa | 1.0 | 30/12/2026 |
| 09 | Receber mercadoria | 1.0 | 30/12/2026 |
| 10 | Registrar perda ou uso interno | 1.0 | 30/12/2026 |
| 11 | Fazer o inventário | 1.0 | 30/12/2026 |
| 12 | Lançar e pagar contas | 1.0 | 30/12/2026 |
| 13 | Conciliar o banco | 1.0 | 30/12/2026 |
| 14 | Ordem de serviço, da abertura à assinatura | 1.0 | 30/12/2026 |
| 15 | Emitir a NFS-e do contrato | 1.0 | 30/12/2026 |
| 16 | Incluir ou desligar um funcionário | 2.1 | 30/12/2026 |
| 17 | Cobrar os assinantes | 1.0 | 30/12/2026 |
| 18 | Publicar uma nova versão do sistema | 1.0 | 30/12/2026 |

## Entregas do sistema

| Data | Entrega | Migrations | Commits |
|---|---|---|---|
| 30/12/2026 | **Caixa próprio com mesas.** Caixa sem depender do módulo PDV; Comanda no balcão, viagem e delivery; Mesas na frente de caixa com comanda, conta e cupom fiscal. | nenhuma | `c01bd19` `52862e9` |
| 30/12/2026 | **Acesso por função e Caixa no menu.** Função por usuário: Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente; Caixa no grupo Atendimento; PDV escondido sem o módulo contratado. | nenhuma | `8efd882` |
| 30/12/2026 | **Cobrança dos assinantes e vitrine.** Mensalidades, aviso no topo e bloqueio por atraso; Cadastro sozinho com 7 dias grátis; Página inicial mostra cada sistema por dentro. | 046–047 | `eed0518` `1799aa5` `d5eca4e` |
| 29/12/2026 | **Estoque profissional e caixa da lanchonete.** Entrada, saída, perda e ajuste com histórico; Inventário, fornecedores e relatórios; Saída só com autorização; Opções na própria tela e cupom do cliente. | 043–045 | `7da2e3c` `bd6ef2f` `1e86f27` `ec930e5` |
| 28/12/2026 | **NFC-e, pizzaria e delivery.** Cupom fiscal para o Maranhão; Montador de pizza e delivery por telefone; Importar débitos do CPF ou CNPJ; Conta impressa e cartão "Como funciona sua loja". | 041–042 | `dc40c27` `02dcff3` `27bdc29` `6ef048d` `69efc3e` |
| 24 e 25/12/2026 | **Caixa do turno e pagar na retirada.** Abrir, sangria, reforço e fechar o caixa; Indicadores do gestor; Teste grátis de 7 dias; Pedido de balcão com senha. | 039–040 | `3fbdbeb` `69657de` `370aee9` `bd92cdb` |
| 22 e 23/12/2026 | **Pagamentos, encomendas e conciliação.** Pix e formas de pagamento no catálogo; Data de retirada e sinal da encomenda; Analista financeiro e conciliação bancária; Painel de uso das empresas. | 031–038 | `1d95083` `124d138` `a4e193c` `55942b4` `6578302` `8c8a5ea` |
| 20 e 21/12/2026 | **Food service, mesas e Super Admin.** Mesas com QR, comandas e cozinha ao vivo; Planos, preço por módulo e solicitações de adesão; Correções de segurança. | 022–030 | `c4621de` `252cb12` `1212719` `72d0711` `9a0e559` |
| 16 a 18/12/2026 | **Segurança entre empresas e cardápio.** Cada empresa vê só o que é dela; Cardápio com opções; Pedidos e vendas em um painel só. | 016–022 | `55e0391` `bead5ed` `21aa88e` |
| 11 a 15/12/2026 | **Notas de serviço, Uber/IR e Autoajuda.** NFS-e mensal por contrato; Uber, carnê-leão e agente contador; Autoajuda com prints e assistente. | nenhuma | `23e56a3` `b4bec01` `97df606` `ce2d4da` `273ef50` |
| 16/11 a 01/12/2026 | **Financeiro v2 e saúde financeira.** Lançamentos, baixas e contas; Saúde financeira pessoal, familiar e da empresa; PDV renovado. | 003–011 | `c1550f2` `28ef765` `d70e189` `8fb6582` `1b8fb3a` |
| 09/11/2026 | **Primeiro registro no git.** Ponto de partida do histórico. | nenhuma | `bd01bb5` |
