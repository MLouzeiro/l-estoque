# Checklist de upgrade — telas do PDV e da Lanchonete

Levantado em 22/12/2026, com prints de desktop (1366px) e celular (390px) da empresa QA e leitura do código.
Prioridade: **P1** = erro visível ao usuário · **P2** = melhora clara de uso · **P3** = acabamento.
Ao concluir um item: atualizar `src/data/autoajudaGuias.js`, regerar prints (`npm run ajuda:prints`) e, se for tela nova, `src/data/tourPrimeiroAcesso.js`.

## 0. Padrão geral (todas as telas)
- [x] **P1** Unificar o layout: PDV (`/pdv`) e Catálogo & Pedidos (`/pedidos`) ainda usam o cabeçalho antigo (`components/Header`), enquanto Mesas usa o AppShell v2 (menu lateral, busca Ctrl+K, Léo). Migrar as duas para o AppShell, mantendo o PDV em modo "tela cheia" opcional.
  - Feito (22/12): `/pedidos` dentro do AppShell; PDV segue em tela cheia (como a Cozinha) com a barra v2 `components/v2/BarraTelaCheia.jsx` ("← Sistema", Ajuda, tema, Sair). Links do tema v2 passaram para `@layer base` (cores do Tailwind valem) e a busca do topo vira ícone em telas ≤ 560px.
- [x] **P2** Mesmo formato de dinheiro em todo lugar (`fmtBRL` / `src/utils/money.js`); hoje há `R$ 799.60` com ponto.
- [ ] **P2** Mesmos rótulos e cores de status em PDV, Pedidos, Cozinha e Mesas (uma única tabela de status compartilhada).
- [ ] **P3** Botões com no mínimo 44px no celular e foco visível pelo teclado.

- [x] **P1** (achado ao corrigir) "Faturamento hoje" somava vendas canceladas e pendentes; agora usa `somarFaturamento` (só pagas) em `pdvCalculos.js`.
- [ ] **P3** Cabeçalho v2 no celular (390px): o botão "Sair" fica cortado na borda direita; agrupar Tema/Sair no menu do avatar.

## 1. PDV — Dashboard (`src/sistemas/estoque-pdv/telas/Pdv.jsx`, aba Dashboard)
- [x] **P1** Coluna Status das "Últimas Vendas" mostra **Pendente** para vendas canceladas e finalizadas (só reconhece `concluida`) — Pdv.jsx:792. Usar o status efetivo (cancelada/estornado, finalizado, aguardando).
- [x] **P1** Valores com `toFixed(2)` (`R$ 199.90`) — Pdv.jsx:791 e cards de KPI. Trocar por `fmtBRL`.
- [ ] **P2** Coluna "Ações" vazia na maioria das linhas: mostrar "Ver cupom / Reimprimir" ou remover a coluna.
- [x] **P2** Linhas da tabela com divisória branca forte no tema escuro; usar a borda do tema.
- [ ] **P3** KPIs clicáveis (Pedidos pendentes → `/pedidos`, Estoque baixo → `/produtos`).

## 2. PDV — Caixa (aba Caixa)
- [x] **P2** Filtro por categoria (chips acima da grade) e ordenação "mais vendidos" (últimas 300 vendas, sem canceladas). Feito (22/12): chips só aparecem se houver categoria cadastrada.
- [x] **P2** Cards sem foto ficam com ícone genérico grande: mostrar iniciais/cor da categoria e reduzir a altura para caber mais itens. Feito (22/12): iniciais na cor da categoria, cartão 160px.
- [x] **P2** Sem a Lanchonete configurada, o seletor de atendimento (Balcão/Viagem/Mesa/Comanda/Delivery) simplesmente não aparece (`modalidadesPdv` = só venda direta, Pdv.jsx:302). Para quem tem o módulo Catálogo, mostrar um convite "Atende mesa ou viagem? Ativar formas de atendimento" no carrinho. Feito (22/12): convite no carrinho para o admin, abre Configurações.
- [x] **P2** Celular: placeholder da busca cortado ("Nome, código ou…"); encurtar para "Buscar produto". Feito (22/12).
- [x] **P2** Botão "Contas abertas" (mesa/comanda) mais visível no topo do caixa, com contador. Feito (22/12): saiu do carrinho e foi para o topo da Frente de caixa.
- [ ] **P3** Atalhos F2/F3/F5 já existem: exibir também "Esc limpa" e confirmação ao limpar carrinho.
- [ ] **P3** Código duplicado: Pdv.jsx tem sua própria `class PixPayload` (linha 49); usar `src/utils/pix.js` (`gerarPixCopiaECola`), já testado.

## 3. PDV — Pedidos e Ajustes
- [ ] **P2** A aba "Pedidos" do PDV repete parte de `/pedidos`; trocar por um resumo com link "Abrir Catálogo & Pedidos" para não ter duas telas de caixa diferentes.
- [ ] **P2** Configuração da Lanchonete fica escondida em Ajustes do PDV (`lanchonete/pdv/ConfigLanchonete.jsx`); criar uma tela "Configurar atendimento" acessível também por Mesas e Pedidos.

## 4. Catálogo & Pedidos — tela do caixa (`src/pages/GerenciarPedidos.jsx`)
- [x] **P1** Celular: filtros (7 botões de status + 2 selects + 2 checkboxes) ocupam a primeira tela inteira antes do primeiro pedido. Agrupar em um botão "Filtros" e deixar só "Pendentes / Em andamento / Todos" à vista.
- [x] **P2** Lista com pedidos antigos misturados aos de hoje: padrão "Hoje" com opção de período, e contador por status nos filtros. Feito (22/12): Hoje / 7 dias / 30 dias / Tudo; pedido em aberto sempre aparece.
- [x] **P2** Visual em colunas (Novos / Em preparo / Prontos) no desktop, como a Cozinha, com o card atual no celular. Feito (22/12): alternância Colunas/Lista (≥1024px).
- [x] **P2** Bloco "Pagamento no catálogo" sempre aberto: recolher depois de configurado (mostrar só um resumo "Pix · Dinheiro · Cartão — editar"). Feito (22/12).
- [x] **P2** Aviso de chave Pix: botão direto "Cadastrar chave Pix" levando à configuração da empresa. Feito (22/12): leva a /pdv?config=1.
- [ ] **P3** "Ver Catálogo" abre por id; usar o slug da empresa e oferecer "Copiar link" e QR do catálogo.
- [ ] **P3** Som do alerta: botão "Testar som" (navegadores bloqueiam áudio até o primeiro clique).

## 5. Catálogo público (`src/pages/Catalogo.jsx`) e acompanhamento (`src/pages/AcompanharPedido.jsx`)
- [ ] **P2** Busca e categorias fixas no topo do cardápio; foto maior no celular.
- [ ] **P2** Checkout em etapas curtas (Itens → Seus dados → Pagamento) com resumo fixo do total.
- [ ] **P2** Lembrar nome/WhatsApp/endereço do cliente no aparelho (localStorage) para o próximo pedido.
- [ ] **P2** Página do pedido: tempo estimado e horário de cada etapa; botão "Copiar link do pedido".
- [ ] **P3** Mostrar "Meus pedidos" no catálogo a partir dos ids já guardados (`lembrarPedido`).
- [ ] **P3** Cores e logo da empresa no topo do catálogo e da página do pedido.

## 6. Mesas & QR (`src/sistemas/lanchonete/telas/MesasV2.jsx`)
- [ ] **P2** Card da mesa ocupada: mostrar total parcial da conta, tempo desde o primeiro pedido e botão "Fechar conta" (abre no PDV já com a mesa).
- [ ] **P2** Visual de "mapa do salão" (grade arrastável) como alternativa à lista.
- [ ] **P3** O aviso "catálogo desligado" já tem botão "Ativar catálogo": ótimo; repetir o mesmo padrão no `/pedidos`.

## 7. Cozinha (`src/sistemas/lanchonete/telas/CozinhaV2.jsx`)
- [ ] **P2** Som começa desligado ("Ativar som"): lembrar a escolha no aparelho e mostrar aviso grande quando estiver mudo.
- [ ] **P2** Tempo de espera em cada pedido com cor (verde < 10 min, amarelo < 20, vermelho acima).
- [ ] **P2** Colunas vazias ocupam a tela toda: estado vazio mais compacto e fonte maior nos cards para leitura à distância (TV).
- [ ] **P3** Filtro por setor/categoria (ex.: bebidas x lanches) para cozinhas com mais de uma estação.

## Ordem sugerida
1. Itens **P1** (status e dinheiro do Dashboard do PDV, filtros do `/pedidos` no celular, layout unificado).
2. Caixa do PDV (categorias, seletor de atendimento, contas abertas).
3. `/pedidos` em colunas + Cozinha com tempo de espera.
4. Catálogo/checkout em etapas e página do pedido.
5. Mesas com total e "Fechar conta".

## Bugs encontrados em produção
- [x] Pizzaria Blitz: "Receber pagamento" falhava com `null value in column "conta_id" of relation "titulo_baixas"`. Empresas criadas depois da 013 não tinham as contas "Caixa"/"Banco/Pix". Corrigido na migration 032 (backfill + trigger em organizações + `financeiro_conta_por_forma` nunca devolve NULL). Rodar a 032. O erro persistiu na Pizzaria Blitz depois da 032; a 033 coloca um trigger BEFORE INSERT em `titulo_baixas` que preenche a conta quando vier nula (cobre qualquer caminho). **Rodar a 033.**

## QR da mesa, Pix e acompanhamento (22/12)
- [x] Tela Gestão > Pagamentos e Pix (`/configuracoes/pagamentos`): tipo da chave, chave (validada e normalizada), titular, instituição e formas aceitas. Só admin edita.
- [x] QR da mesa mostra as formas de pagamento; Pix com QR, chave, recebedor, copiar chave e copiar código. Nunca marca pago sozinho.
- [x] Campos do catálogo sempre legíveis (texto escuro, placeholder cinza), mesmo com celular no modo escuro (`.pagina-publica`).
- [x] Acompanhamento: número, mesa, 5 etapas (pagamento só no Pix), cancelamento, copiar link, "Pedir mais itens" na mesma mesa, tempo real (broadcast 034) + polling 10 s.
- [ ] **Rodar a 034** e testar de novo (titular/banco no Pix e aviso em tempo real).
