# 04 — Revisão (Juliana Prado)

Arquivo revisado: `output/landing/index.html` (45 KB, mais 668 KB de imagens em `img/`). O gerador fica em `output/landing/gera-landing.cjs`: rode `node gera-landing.cjs <pasta>` para refazer a página.

## Conferido ✓
- **Textos:** iguais aos aprovados em `03-textos.md`. Não há preço, nome de concorrente nem promessa fora do sistema.
- **Pacotes:** 4 abas (Lanchonete, Pizzaria, Restaurante, Confeitaria e bolo de pote), cada uma com os menus e a explicação de cada menu.
  - As abas funcionam com mouse e teclado (setas, Home e End).
  - Sem JavaScript, os 4 pacotes aparecem um embaixo do outro.
- **Links:**
  - 4× "Quero assinar", com `utm_content` topo, meio, planos e fim.
  - 5× WhatsApp com a mensagem geral.
  - 4× WhatsApp com a mensagem de cada pacote.
  - 2× "Entrar".
- **Celular (390 px):** sem rolagem lateral; botões com 48 px de altura; WhatsApp fixo embaixo.
- **Computador (1440 px):** layout ok; nenhum erro de JavaScript.
- **SEO:** um só `<h1>`, `title` e `description` no limite de tamanho, Open Graph, Twitter card e `lang="pt-BR"`.
- **Acessibilidade:**
  - todas as imagens têm `alt` descritivo;
  - "Pular para o conteúdo" e foco visível;
  - `prefers-reduced-motion` respeitado;
  - botão laranja com texto azul-escuro (contraste AA; texto branco sobre o laranja não passaria).

## Pontos de atenção
1. **Prints sem dados de exemplo (o mais importante):**
   - `cozinha.png` mostra as colunas vazias.
   - `pedidos.png` (no topo da página) e `pagamentos-pix.png` mostram o aviso amarelo "Sem chave Pix cadastrada".
   - Para vender, o ideal é refazer esses prints com uma empresa de demonstração que tenha pedidos, mesas ocupadas e a chave Pix cadastrada.
   - Já tirei a cozinha e o Pix do "Como funciona". Eles continuam na galeria "É assim que fica na sua loja".
2. **Imagem de prévia (`og:image`):** está com caminho relativo. Ao publicar, troque pelo endereço completo da imagem, senão a prévia no WhatsApp e nas redes pode não aparecer.
3. **Imagens em PNG:** convertê-las para WebP reduziria o peso de cerca de 668 KB para uns 200 KB. Fica opcional.
4. **Hospedagem:** a squad não publica. Opções:
   - colocar em `public/landing/` do próprio sistema, que fica em `/landing/`;
   - ou publicar como um projeto separado na Vercel.
