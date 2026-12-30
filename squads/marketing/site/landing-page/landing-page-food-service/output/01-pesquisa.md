# 01 — Pesquisa (Bruna Carvalho)

Data: 23/12/2026. Fonte da verdade do produto: `src/data/autoajudaGuias.js`.

## 1. Inventário de funções para food service (só o que existe)

| Função | Tela | O que entrega |
|---|---|---|
| Jeitos de atender | PDV (`/pdv`) | Venda direta, Balcão, Para viagem, Mesa, Comanda e Delivery no mesmo sistema; liga só o que a loja usa ("Ajustes") |
| Senha de chamada | PDV / Cozinha | Senha diária (#23) para Balcão e Para viagem; zera todo dia |
| Mesa e comanda pagam no fim | PDV, Mesas & QR | Lança itens várias vezes; fecha a conta somando tudo, recebe e calcula o troco; mesa volta a Livre sozinha |
| QR Code na mesa | Mesas & QR (`/mesas`) | Cadastra mesas, imprime QR (4 por folha), cliente pede pelo celular; status Livre/Ocupada/Reservada ao vivo |
| Tela da cozinha | Cozinha (`/cozinha`) | TV/tablet com Novos → Em preparo → Prontos, aviso sonoro, cronômetro amarelo (10 min) e vermelho (20 min) |
| Impressora térmica | Cozinha / Pedidos | Cupom 80 mm ou 58 mm, impressão automática opcional |
| Catálogo online (cardápio) | Catálogo & Pedidos (`/pedidos`) | Link público com fotos, opções (tamanho, sabor, borda, adicionais); preço validado no servidor |
| Painel único de pedidos | Catálogo & Pedidos | Catálogo, PDV, balcão, delivery, viagem, mesa e comanda juntos, em tempo real, com som |
| Pagamento no catálogo | Catálogo & Pedidos / Pagamentos e Pix | Pix, dinheiro, cartão na entrega/retirada; Pix com QR, chave e copiar |
| "Já paguei" + conferência do Pix | Catálogo & Pedidos | Cliente avisa, o caixa recebe alerta e confirma ao ver no banco |
| Cliente acompanha o pedido | `/pedido/:id` | Recebido, em preparo, pronto/saiu, entregue — atualiza sozinho |
| Encomenda com data de retirada | Catálogo & Pedidos | Opcional/obrigatório, antecedência mínima validada no servidor |
| Sinal da encomenda | Catálogo & Pedidos | Sem sinal, 30%, 50% ou 100%; Pix do sinal; "Confirmar sinal" entra no Financeiro e mostra o restante |
| Produtos e estoque | Produtos (`/produtos`) | Cadastro com foto, estoque mínimo, filtro de crítico, baixa automática ao aceitar pedido |
| Financeiro | Financeiro | Caixa, contas, baixas, saúde financeira com alertas, conciliação bancária |
| Relatórios | Relatórios | Vendas por período |
| Equipe e permissões | Equipe | Cada usuário vê só os módulos liberados |
| Assistente na tela | Léo/Lia | Tira dúvidas e mostra o guia da tela |
| Preço por módulo | Quero assinar (`/quero-assinar`) | Monta o plano com os módulos que precisa |

## 2. Limites conhecidos (NÃO prometer)
- Sem controle de validade e lote.
- Sem estoque por sabor dentro do mesmo produto (cada sabor = um produto, se precisar).
- Sem ficha técnica / custo por receita.
- Sem integração com iFood ou outros marketplaces.
- Sem NFC-e/cupom fiscal de venda (só NFS-e de serviço).
- Pix sem baixa automática: o caixa confere e confirma.
- Impressão sem janela exige Chrome com `--kiosk-printing`.
- Precisa de internet (é web).

## 3. Concorrentes (referência interna; não citar na página)

| Concorrente | Público / promessa | Preço público (fonte) | Forte | Lacuna para nós |
|---|---|---|---|---|
| Anota AI | Pedidos pelo WhatsApp com robô | a partir de R$ 99,99/mês por faixa de pedidos ([hackceleration](https://hackceleration.com/pt/labs/melhor/cardapio-digital-restaurante)) | WhatsApp automatizado | Cobra por faixa de pedidos; foco em delivery |
| Saipos | Gestão completa, +50 integrações | a partir de R$ 240,79/mês ([saipos](https://saipos.com/planos-e-precos)) | KDS, iFood, comanda mobile | Preço alto para pequeno |
| Goomer | Cardápio QR e delivery | básico R$ 99,90 mensal / R$ 59,94 anual ([saipos/goomer](https://saipos.com/cardapio-digital/goomer)) | QR de mesa simples | QR e delivery são produtos separados |
| Consumer | Caixa + nota + cardápio | desde R$ 59,90 anual ([hackceleration](https://hackceleration.com/pt/labs/melhor/pdv-para-restaurante)) | NFC-e | Plano básico limitado em pedidos |
| Gestly | Confeitaria por encomenda | desde R$ 19,90/mês ([hackceleration](https://hackceleration.com/pt/labs/melhor/sistema-para-confeitaria)) | Orçamento WhatsApp, agenda | Sem salão/mesa/cozinha |
| Planilhas de confeitaria (Hotmart) | Sinal e saldo | produto avulso ([hotmart](https://hotmart.com/pt-br/marketplace/produtos/confeitaria-organizada-controle-de-encomendas/A108344781I)) | Calcula sinal | Não sincroniza entre aparelhos |

Observações: preços vêm de comparativos com interesse comercial; conferir antes de usar em qualquer argumento. Sinal de 50% é padrão de mercado em encomenda de bolo ([socialhub](https://www.socialhub.pro/blog/email-whatsapp-padaria-confeitaria-encomenda-novidade/)).

**Brecha:** os sistemas grandes são caros ou separam QR, delivery e PDV; os baratos de confeitaria não atendem salão. O L-Sistema junta balcão, mesa/QR, cozinha, catálogo com encomenda e sinal, Pix e financeiro, com preço por módulo e sem cobrança por pedido.

## 4. Dores mais citadas
1. Pedido no WhatsApp bagunçado: mensagem perdida, pedido errado, cliente perguntando "já saiu?".
2. Fila no balcão e cozinha sem ordem: não sabe o que chegou primeiro, pedido esquecido.
3. Conta de mesa somada no papel, erro no troco, mesa "presa".
4. Encomenda sem controle: data esquecida, sinal sem registro, saldo cobrado errado.
5. Pix "já paguei" sem conferência e caixa que não fecha com o financeiro.

## 5. Objeções e respostas
| Objeção | Resposta com função real |
|---|---|
| "É caro" | Paga só os módulos que usa (Quero assinar); sem taxa por pedido |
| "É difícil" | Assistente na tela + guia de cada tela; liga só os jeitos de atender que usa |
| "Preciso de internet" | É web, sim: roda no navegador do computador, tablet ou celular, sem instalar. A cozinha recarrega a cada 10 s se a conexão ao vivo cair |
| "Minha equipe não vai usar" | Permissões por pessoa; cozinha avança com um toque; senha de chamada |
| "Preciso de máquina/impressora nova" | Qualquer térmica instalada (80/58 mm); TV ou tablet que já tem |
| "E o cliente, vai conseguir?" | QR abre o cardápio sem app; página do pedido mostra o andamento |

## 6. Prints reais sugeridos (`public/ajuda/prints/`)
- `pdv.png` — jeitos de atender.
- `cozinha.png` — tela da cozinha.
- `mesas.png` — mesas e QR.
- `pedidos.png` — painel único (encomenda, sinal, Pix).
- `pagamentos-pix.png` — chave Pix e formas de pagamento.
- `financeiro.png` — caixa e saúde financeira.
- `produtos.png` — cardápio e estoque.
- `quero-assinar.png` — monte seu plano.

## Fontes
- [Hackceleration — cardápio digital 2026](https://hackceleration.com/pt/labs/melhor/cardapio-digital-restaurante)
- [Hackceleration — PDV restaurante 2026](https://hackceleration.com/pt/labs/melhor/pdv-para-restaurante)
- [Hackceleration — sistema para confeitaria](https://hackceleration.com/pt/labs/melhor/sistema-para-confeitaria)
- [Saipos — planos e preços](https://saipos.com/planos-e-precos)
- [Saipos — guia Goomer](https://saipos.com/cardapio-digital/goomer)
- [Hotmart — Confeitaria Organizada](https://hotmart.com/pt-br/marketplace/produtos/confeitaria-organizada-controle-de-encomendas/A108344781I)
- [SocialHub — WhatsApp para confeitaria](https://www.socialhub.pro/blog/email-whatsapp-padaria-confeitaria-encomenda-novidade/)
