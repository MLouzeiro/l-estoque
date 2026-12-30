# 02 — Estratégia (Diego Fonseca)

## Proposta de valor
**Do pedido ao caixa num só sistema: balcão, mesa com QR Code, cozinha, encomendas com sinal e Pix, sem taxa por pedido e pagando só o que usa.**

### 3 benefícios (resultado, não tela)
1. **Pedido certo, sem bagunça:** cliente pede pelo QR ou pelo link, o pedido chega na cozinha em ordem e ninguém perde mensagem.
2. **Dinheiro conferido:** conta da mesa somada sozinha, troco calculado, Pix e sinal confirmados e lançados no financeiro.
3. **Encomenda sem esquecer:** data de retirada e sinal de 30%, 50% ou 100% direto no pedido, com o restante à vista.

## Chamadas
- **Principal:** "Quero assinar" → `https://l-sistema.vercel.app/quero-assinar?utm_source=landing-food&utm_medium=site&utm_content=<secao>`
- **Secundária:** "Falar no WhatsApp" → `https://wa.me/5598988035646?text=Olá! Vi a página do L-Sistema e quero saber como funciona para o meu negócio de <tipo>.` (texto URL-encoded; um texto por tipo de negócio na seção 4).
- Botão de WhatsApp fixo no rodapé no celular.
- As duas chamadas aparecem no herói, depois de "Como funciona" e na chamada final.

## Mapa de seções (8)
| # | Seção | Objetivo | Mensagem principal | Prova | Chamada |
|---|---|---|---|---|---|
| 1 | Herói | Prender em 5 s | Do pedido ao caixa, tudo num lugar só | `pedidos.png` em moldura | Quero assinar + WhatsApp |
| 2 | Dores do dia a dia | Identificação | "WhatsApp bagunçado, conta no papel, encomenda esquecida?" (4 cartões) | Dores da pesquisa | — |
| 3 | Como funciona | Mostrar o fluxo | Pedido (QR/link/balcão) → Cozinha → Caixa e Pix → Financeiro | `cozinha.png`, `pagamentos-pix.png` | Quero assinar + WhatsApp |
| 4 | Para o seu tipo de negócio | Personalizar (abas) | Lanchonete: senha e balcão · Restaurante: mesas, QR, comanda · Confeitaria/bolo de pote: encomenda com data e sinal | `pdv.png`, `mesas.png`, `pedidos.png` | WhatsApp com texto do tipo |
| 5 | Veja as telas | Provar que é real | Prints reais com legenda curta | 6 prints | — |
| 6 | Dúvidas (FAQ) | Quebrar objeções | Preço, dificuldade, internet, equipe, impressora, cliente sem app | Respostas da pesquisa | — |
| 7 | Planos | Levar ao Quero assinar | "Monte seu plano com os módulos que você usa. Sem taxa por pedido." (sem preço) | `quero-assinar.png` | Quero assinar |
| 8 | Chamada final | Converter | "Comece a organizar seus pedidos hoje" | — | Quero assinar + WhatsApp |

Rodapé: marca M Louzeiro, link para login do sistema.

## Regras para a redação
- Não citar concorrentes nem preços.
- Não prometer: iFood, NFC-e, validade/lote, ficha técnica, Pix com baixa automática, funcionar sem internet.
- Tom próximo e simples, frases curtas, leitura no celular.

## Medição
- `utm_content` por seção (`heroi`, `como-funciona`, `tipo-lanchonete`, `tipo-restaurante`, `tipo-confeitaria`, `planos`, `final`, `whats-fixo`).
- Meta inicial: cliques em "Quero assinar" e no WhatsApp por visita (ver na Vercel Analytics, se ligada).
