// Gera public/landing/index.html (landing de food service) com os textos aprovados pela squad landing-page-food-service.
// Uso: MSYS_NO_PATHCONV=1 IMG_BASE=/landing/img/ SITE=https://l-sistema.vercel.app node scripts/landing/gera-landing.cjs public/landing
const fs = require('fs');
const path = require('path');
const destino = process.argv[2];
// IMG_BASE: prefixo das imagens (padrão relativo "img/"; no sistema "/landing/img/"). SITE: endereço público (liga og:image absoluto e o Vercel Analytics).
const IMG = process.env.IMG_BASE || 'img/';
const SITE = process.env.SITE || '';
const OG_IMG = SITE ? `${SITE}${IMG}pedidos.png` : `${IMG}pedidos.png`;
if (!destino) throw new Error('uso: node gera-landing.cjs <pasta output/landing>');

const QA = 'https://l-sistema.vercel.app/quero-assinar';
const WA = 'https://wa.me/5598988035646';
const utm = (pos) => `?utm_source=landing&utm_medium=site&utm_campaign=food-service&utm_content=${pos}`;
const qa = (pos) => QA + utm(pos);
const MSG_GERAL = 'Olá! Vi o L-Sistema e quero saber como funciona para o meu negócio.';
const wa = (msg = MSG_GERAL) => `${WA}?text=${encodeURIComponent(msg)}`;
const msgPacote = (p) => `Olá! Vi o pacote ${p} do L-Sistema e quero saber como funciona para o meu negócio.`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICONE = {
  caixa: '<path d="M3 7h18v13H3z"/><path d="M7 7V4h10v3"/><path d="M7 12h4M7 16h10"/>',
  cozinha: '<path d="M6 13a6 6 0 1112 0v7H6z"/><path d="M6 17h12"/><path d="M12 3v2"/>',
  mesas: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',
  cardapio: '<path d="M4 4h12a4 4 0 014 4v12H8a4 4 0 01-4-4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  encomendas: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 15h3"/>',
  pix: '<path d="M12 3l9 9-9 9-9-9z"/><path d="M8.5 12h7"/>',
  estoque: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  financeiro: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  saude: '<path d="M20.8 5.6a5 5 0 00-7.1 0L12 7.3l-1.7-1.7a5 5 0 00-7.1 7.1L12 21.5l8.8-8.8a5 5 0 000-7.1z"/><path d="M7 12h3l1-2 2 4 1-2h3"/>',
  relatorios: '<path d="M4 4h16v16H4z"/><path d="M8 15v-3M12 15V9M16 15v-5"/>',
  indicadores: '<path d="M3 20h18"/><path d="M5 16l5-5 4 3 6-7"/><path d="M16 7h4v4"/>',
};

const MENUS = {
  caixa: ['Caixa (PDV)', 'Vende no balcão, para viagem, na mesa ou na comanda, com senha de chamada e troco calculado. Abre o turno com o fundo de troco, registra sangria e reforço e fecha conferindo dinheiro, Pix e cartão: o sistema mostra se bateu, sobrou ou faltou.'],
  cozinha: ['Cozinha', 'Os pedidos aparecem na TV ou no tablet em Novos, Em preparo e Prontos, com som e cronômetro. Também imprime na térmica.'],
  mesas: ['Mesas e QR Code', 'Cada mesa tem seu QR Code. O cliente pede pelo celular, a mesa fica Ocupada sozinha e a conta é fechada no fim.'],
  cardapio: ['Cardápio online e pedidos', 'Link do seu cardápio com fotos e opções. Os pedidos de todos os canais chegam num painel só, com som.'],
  encomendas: ['Encomendas com sinal', 'O cliente escolhe o dia da retirada e paga o sinal (30%, 50% ou 100%) por Pix. O restante fica marcado no pedido.'],
  pix: ['Pix e pagamentos', 'Sua chave Pix no pedido, com QR e botão de copiar. O cliente avisa "Já paguei" e você confirma.'],
  estoque: ['Estoque', 'Produtos com foto, preço e estoque mínimo. A baixa é automática na venda, e o sistema avisa o que está acabando.'],
  financeiro: ['Financeiro', 'Entradas, saídas, contas a pagar e receber e comprovantes. As vendas entram sozinhas.'],
  saude: ['Saúde financeira', 'Um analista na tela mostra se a empresa está saudável, com alertas e a conciliação com o extrato do banco.'],
  relatorios: ['Relatórios', 'Vendas por período para saber o que mais vende.'],
  indicadores: ['Indicadores do gestor', 'Faturamento de hoje comparado com a semana passada, ticket médio, mais vendidos, horário de pico, tempo médio da cozinha, canais de venda e os fechamentos de caixa com a diferença.'],
};

const PACOTES = [
  {
    id: 'lanchonete', nome: 'Lanchonete', botao: 'Quero o pacote Lanchonete',
    para: 'Lanchonete, hamburgueria, pastelaria, açaí.',
    frase: 'Fila andando e pedido certo do balcão até a entrega.',
    menus: ['caixa', 'cozinha', 'cardapio', 'pix', 'estoque', 'financeiro', 'saude'],
    destaque: 'Senha de chamada diária (#23) para balcão e viagem, e delivery acompanhado pelo cliente na página do pedido.',
    extra: ['mesas', 'indicadores', 'relatorios'],
  },
  {
    id: 'pizzaria', nome: 'Pizzaria', botao: 'Quero o pacote Pizzaria',
    para: 'Pizzaria com salão, delivery ou os dois.',
    frase: 'Tamanho, sabor e borda escolhidos pelo cliente, e a cozinha recebe tudo certinho.',
    menus: ['caixa', 'cozinha', 'mesas', 'cardapio', 'pix', 'indicadores', 'estoque', 'financeiro', 'saude'],
    destaque: 'As opções de tamanho, sabor, borda e adicionais aparecem no cardápio, e o preço final é conferido pelo sistema. O cronômetro da cozinha fica amarelo aos 10 minutos e vermelho aos 20. No fim da noite, o caixa fecha conferido e o gestor vê o horário de pico e as pizzas que mais saíram.',
    extra: ['relatorios'],
  },
  {
    id: 'restaurante', nome: 'Restaurante', botao: 'Quero o pacote Restaurante',
    para: 'Restaurante, bar, self-service com salão.',
    frase: 'Mesa pedindo pelo QR Code e conta fechada sem soma no papel.',
    menus: ['caixa', 'mesas', 'cozinha', 'cardapio', 'pix', 'indicadores', 'estoque', 'financeiro', 'saude', 'relatorios'],
    destaque: 'Mesa e comanda ficam abertas e você lança quantas vezes precisar. No fim, o sistema soma tudo, calcula o troco e libera a mesa.',
    extra: [],
  },
  {
    id: 'confeitaria', nome: 'Confeitaria e bolo de pote', botao: 'Quero o pacote Confeitaria',
    para: 'Confeitaria, doceria, bolo de pote, bolo por encomenda.',
    frase: 'Encomenda com data marcada e sinal no Pix, sem caderno.',
    menus: ['cardapio', 'encomendas', 'pix', 'caixa', 'estoque', 'financeiro', 'saude'],
    destaque: 'O cliente escolhe o dia da retirada (com a antecedência que você definir) e paga 50% de sinal por Pix. Quando o dinheiro cai, você confirma, e o sinal entra no financeiro com o restante à vista.',
    extra: ['cozinha', 'indicadores', 'relatorios'],
  },
];

const icone = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONE[k]}</svg>`;
const ZAP = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11 11 0 003.2 17.1L2 22l5-1.2A11 11 0 0020.5 3.5z"/><path d="M8.6 7.8c.2-.5.5-.5.8-.5h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.5.7c-.1.2-.2.3 0 .6a7 7 0 003.3 2.9c.3.1.4.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.9.9c.3.1.4.2.4.4 0 .6-.2 1.3-.8 1.7-.6.4-1.5.6-2.6.3a10 10 0 01-6-5.4c-.6-1.2-.6-2.4-.4-3z"/></svg>';

const painelPacote = (p, i) => `
        <div class="pacote" id="painel-${p.id}" role="tabpanel" aria-labelledby="aba-${p.id}" tabindex="0"${i ? ' data-oculto' : ''}>
          <div class="pacote-topo">
            <div>
              <h3>${esc(p.nome)}</h3>
              <p class="pacote-frase">${esc(p.frase)}</p>
              <p class="pacote-para"><b>Para quem:</b> ${esc(p.para)}</p>
            </div>
            <a class="btn btn-zap" href="${esc(wa(msgPacote(p.nome)))}" target="_blank" rel="noopener" data-cta="whatsapp-pacote-${p.id}">${ZAP}${esc(p.botao)}</a>
          </div>
          <p class="rotulo">Menus que vêm no pacote</p>
          <ul class="menus">
${p.menus.map((m) => `            <li>${icone(m)}<div><b>${esc(MENUS[m][0])}</b><span>${esc(MENUS[m][1])}</span></div></li>`).join('\n')}
          </ul>
          <div class="destaque"><b>Destaque:</b> ${esc(p.destaque)}</div>
          ${p.extra.length ? `<p class="extra"><b>Pode acrescentar:</b> ${p.extra.map((m) => esc(MENUS[m][0])).join(', ')}.</p>` : ''}
        </div>`;

const PRINTS = [
  ['pdv', 'Caixa: escolha balcão, viagem, mesa ou comanda, com troco calculado.', 'Tela do caixa com produtos da lanchonete, carrinho, botões Venda direta, Balcão, Para viagem, Mesa e Comanda e atalhos de troco'],
  ['cozinha', 'Cozinha: pedidos em ordem, com cronômetro.', 'Tela da cozinha com pedidos de delivery, viagem, mesa, balcão e comanda nas colunas Novos, Em preparo e Prontos'],
  ['mesas', 'Mesas: livres e ocupadas ao vivo, com QR Code para imprimir.', 'Tela de mesas com 8 mesas, 3 livres, 4 ocupadas com o tempo de ocupação e 1 reservada'],
  ['pedidos', 'Pedidos: todos os canais num painel só.', 'Painel de pedidos com pedidos do catálogo, balcão e mesas e suas etapas'],
  ['pagamentos-pix', 'Pix: sua chave e as formas de pagamento aceitas.', 'Tela de pagamentos com a chave Pix da empresa e as formas de pagamento marcadas'],
  ['produtos', 'Estoque: preço, estoque e aviso do que está acabando.', 'Tela de produtos e estoque com itens da lanchonete, preço, custo e status Disponível ou Crítico'],
];

const FAQ = [
  ['Quanto custa?', 'Você monta o plano só com os menus que usa, e não há taxa por pedido. Veja o valor na hora em "Quero assinar".'],
  ['É difícil de usar?', 'Não. Cada tela tem um guia e um assistente que responde dúvidas. E você liga só os jeitos de atender que usa.'],
  ['Precisa de internet?', 'Sim, o sistema funciona no navegador do computador, do tablet ou do celular, sem instalar nada. Se a conexão ao vivo cair, a cozinha se atualiza sozinha a cada 10 segundos.'],
  ['Preciso comprar máquina ou impressora?', 'Não. Use a TV ou o tablet que você já tem para a cozinha. Qualquer impressora térmica de 80 mm ou 58 mm funciona.'],
  ['Minha equipe vai conseguir?', 'Sim. Cada pessoa vê só os menus liberados para ela, e na cozinha o pedido avança com um toque.'],
  ['O cliente precisa baixar aplicativo?', 'Não. Ele aponta a câmera para o QR Code ou abre o link e acompanha o pedido numa página que se atualiza sozinha.'],
  ['O Pix cai sozinho no sistema?', 'Você confere no app do banco e confirma com um clique. Daí em diante, o pedido e o financeiro se atualizam sozinhos.'],
];

const ctas = (pos) => `
          <div class="ctas">
            <a class="btn btn-principal" href="${esc(qa(pos))}" data-cta="assinar-${pos}">Quero assinar</a>
            <a class="btn btn-zap" href="${esc(wa())}" target="_blank" rel="noopener" data-cta="whatsapp-${pos}">${ZAP}Falar no WhatsApp</a>
          </div>`;

const TITULO = 'L-Sistema: pedidos, mesas, cozinha e caixa num só lugar';
const DESC = 'Sistema para lanchonete, pizzaria, restaurante e confeitaria: QR Code na mesa, tela da cozinha, encomendas com sinal, Pix e financeiro. Sem taxa por pedido.';

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(TITULO)}</title>
  <meta name="description" content="${esc(DESC)}">
  <meta name="theme-color" content="#0d3457">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="${esc(TITULO)}">
  <meta property="og:description" content="${esc(DESC)}">
  <meta property="og:image" content="${OG_IMG}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(TITULO)}">
  <meta name="twitter:description" content="${esc(DESC)}">
  <meta name="twitter:image" content="${OG_IMG}">${SITE ? `\n  <link rel="canonical" href="${SITE}/landing/">` : ''}
  <script>document.documentElement.classList.add('js')</script>
  <link rel="icon" href="${IMG}marca-mlouzeiro.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Khand:wght@600;700&family=Lexend:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --azul: #0d3457; --azul-2: #0a2742; --azul-3: #123f68;
      --ciano: #2cc3ec; --ciano-suave: #e6f8fd;
      --laranja: #f79521; --laranja-2: #ffab45;
      --verde-zap: #1f9d55; --verde-zap-2: #178048;
      --fundo: #ffffff; --fundo-alt: #f5f7fb; --texto: #0f172a; --texto-2: #475569; --borda: rgba(15, 23, 42, .08);
      --branco: #ffffff; --branco-2: #c9d8e8;
      --font-titulo: 'Khand', system-ui, sans-serif; --font-texto: 'Lexend', system-ui, sans-serif;
      --raio: 14px; --raio-btn: 10px; --raio-pill: 999px;
      --sombra: 0 1px 2px rgba(15, 23, 42, .06), 0 8px 24px rgba(15, 23, 42, .08);
      --sombra-forte: 0 2px 6px rgba(15, 23, 42, .1), 0 24px 48px rgba(15, 23, 42, .18);
      --sombra-cta: 0 2px 4px rgba(216, 95, 0, .25), 0 10px 24px rgba(247, 149, 33, .35);
      --secao: clamp(64px, 9vw, 112px); --lado: clamp(18px, 4vw, 32px); --max: 1180px;
      --h1: clamp(2.5rem, 6vw + .5rem, 4.1rem); --h2: clamp(2rem, 3.4vw + .6rem, 3rem); --h3: clamp(1.45rem, 1.4vw + .9rem, 1.9rem);
      --rapido: .2s; --suave: cubic-bezier(.2, .7, .2, 1);
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
    body { margin: 0; font-family: var(--font-texto); font-size: 17px; line-height: 1.6; color: var(--texto); background: var(--fundo); overflow-x: hidden; }
    img { max-width: 100%; height: auto; display: block; }
    a { color: inherit; }
    h1, h2, h3 { font-family: var(--font-titulo); line-height: 1.05; margin: 0; letter-spacing: -.01em; }
    h2 { font-size: var(--h2); color: var(--azul); }
    h3 { font-size: var(--h3); color: var(--azul); }
    p { margin: 0; }
    :focus-visible { outline: 3px solid var(--ciano); outline-offset: 3px; border-radius: 6px; }
    .pular { position: absolute; left: -999px; top: 8px; background: var(--branco); color: var(--azul); padding: 10px 14px; border-radius: var(--raio-btn); z-index: 100; }
    .pular:focus { left: 8px; }
    .container { max-width: var(--max); margin: 0 auto; padding: 0 var(--lado); }
    .secao { padding: var(--secao) 0; }
    .secao-alt { background: var(--fundo-alt); }
    section[id] { scroll-margin-top: 72px; }
    .cabeca { max-width: 720px; margin: 0 auto clamp(32px, 5vw, 56px); text-align: center; display: grid; gap: 14px; }
    .cabeca p { color: var(--texto-2); font-size: 1.05rem; }
    .ic { width: 22px; height: 22px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    /* Botões */
    .ctas { display: flex; flex-wrap: wrap; gap: 12px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 48px; padding: 12px 22px; border-radius: var(--raio-btn); font-weight: 700; font-size: 1rem; text-decoration: none; border: 0; cursor: pointer; transition: transform var(--rapido) var(--suave), box-shadow var(--rapido) var(--suave), background var(--rapido); }
    .btn:hover { transform: translateY(-2px); }
    .btn-principal { background: var(--laranja); color: var(--azul-2); box-shadow: var(--sombra-cta); }
    .btn-principal:hover { background: var(--laranja-2); }
    .btn-zap { background: var(--verde-zap); color: var(--branco); box-shadow: var(--sombra); }
    .btn-zap:hover { background: var(--verde-zap-2); }

    /* Topo */
    .topo { position: sticky; top: 0; z-index: 50; background: rgba(10, 39, 66, .96); backdrop-filter: blur(8px); color: var(--branco); }
    .topo .container { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px; }
    .marca { display: flex; align-items: center; gap: 10px; text-decoration: none; font-family: var(--font-titulo); font-size: 1.5rem; font-weight: 700; }
    .marca img { width: 36px; height: 36px; border-radius: 9px; }
    .topo nav { display: none; gap: 22px; font-size: .95rem; }
    .topo nav a { text-decoration: none; color: var(--branco-2); padding: 10px 0; }
    .topo nav a:hover { color: var(--branco); }
    .entrar { color: var(--branco); text-decoration: none; font-size: .95rem; font-weight: 600; padding: 10px 14px; border: 1px solid rgba(255, 255, 255, .25); border-radius: var(--raio-btn); min-height: 44px; display: inline-flex; align-items: center; }

    /* Herói */
    .heroi { background: radial-gradient(1000px 500px at 85% -10%, rgba(44, 195, 236, .22), transparent 60%), linear-gradient(180deg, var(--azul-2), var(--azul)); color: var(--branco); padding: clamp(48px, 7vw, 96px) 0 clamp(56px, 8vw, 104px); overflow: hidden; }
    .heroi-grade { display: grid; gap: clamp(32px, 5vw, 56px); align-items: center; }
    .heroi h1 { font-size: var(--h1); font-weight: 700; }
    .heroi h1 em { font-style: normal; color: var(--ciano); }
    .heroi .sub { color: var(--branco-2); font-size: clamp(1.05rem, .6vw + .9rem, 1.25rem); margin: 18px 0 22px; max-width: 560px; }
    .selos { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 28px; padding: 0; list-style: none; }
    .selos li { font-size: .85rem; font-weight: 600; padding: 6px 12px; border-radius: var(--raio-pill); background: rgba(44, 195, 236, .14); border: 1px solid rgba(44, 195, 236, .35); color: var(--branco); }
    .moldura { border-radius: var(--raio); overflow: hidden; box-shadow: var(--sombra-forte); border: 1px solid rgba(255, 255, 255, .14); background: var(--azul-3); }
    .moldura .barra { display: flex; gap: 6px; padding: 10px 12px; background: rgba(255, 255, 255, .06); }
    .moldura .barra i { width: 10px; height: 10px; border-radius: 50%; background: rgba(255, 255, 255, .3); }

    /* Dores */
    .dores { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .cartao { background: var(--fundo); border: 1px solid var(--borda); border-radius: var(--raio); padding: 24px; box-shadow: var(--sombra); }
    .cartao b { display: block; font-size: 1.08rem; color: var(--azul); margin-bottom: 6px; }
    .cartao p { color: var(--texto-2); }
    .dor-num { font-family: var(--font-titulo); font-size: 2.2rem; color: var(--laranja); line-height: 1; margin-bottom: 8px; display: block; }
    .fecho { text-align: center; margin-top: 32px; font-weight: 600; color: var(--azul); font-size: 1.1rem; }

    /* Como funciona */
    .passos { display: grid; gap: 16px; counter-reset: passo; padding: 0; list-style: none; margin: 0 0 40px; }
    .passos li { position: relative; padding: 22px 22px 22px 74px; background: var(--fundo); border-radius: var(--raio); border: 1px solid var(--borda); box-shadow: var(--sombra); }
    .passos li::before { counter-increment: passo; content: counter(passo); position: absolute; left: 20px; top: 20px; width: 38px; height: 38px; border-radius: 50%; background: var(--azul); color: var(--branco); font-family: var(--font-titulo); font-size: 1.4rem; display: grid; place-items: center; }
    .passos b { display: block; color: var(--azul); font-size: 1.08rem; }
    .passos span { color: var(--texto-2); }
    .duas-telas { display: grid; gap: 20px; margin-bottom: 36px; }
    .duas-telas figure, .galeria figure { margin: 0; }
    .print { border-radius: var(--raio); overflow: hidden; border: 1px solid var(--borda); box-shadow: var(--sombra); background: var(--fundo); }
    figcaption { font-size: .92rem; color: var(--texto-2); margin-top: 10px; }
    .centro { display: flex; justify-content: center; }

    /* Pacotes */
    .abas { display: flex; gap: 8px; overflow-x: auto; padding: 4px 4px 12px; margin: 0 calc(-1 * var(--lado)) 8px; padding-left: var(--lado); padding-right: var(--lado); scrollbar-width: none; }
    .abas::-webkit-scrollbar { display: none; }
    .aba { flex: none; min-height: 48px; padding: 10px 18px; border-radius: var(--raio-pill); border: 1px solid var(--borda); background: var(--fundo); color: var(--azul); font: 600 .98rem var(--font-texto); cursor: pointer; box-shadow: var(--sombra); }
    .aba[aria-selected="true"] { background: var(--azul); color: var(--branco); border-color: var(--azul); }
    .pacote { background: var(--fundo); border: 1px solid var(--borda); border-radius: calc(var(--raio) + 4px); padding: clamp(20px, 3vw, 36px); box-shadow: var(--sombra); }
    .pacote + .pacote { margin-top: 20px; }
    .js .pacote[data-oculto] { display: none; }
    .js .pacote + .pacote { margin-top: 0; }
    .pacote-topo { display: grid; gap: 18px; margin-bottom: 24px; }
    .pacote-frase { font-size: 1.12rem; color: var(--texto); margin-top: 8px; font-weight: 500; }
    .pacote-para { color: var(--texto-2); margin-top: 6px; font-size: .95rem; }
    .rotulo { font-size: .8rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--texto-2); margin-bottom: 12px; }
    .menus { list-style: none; padding: 0; margin: 0 0 20px; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); }
    .menus li { display: flex; gap: 14px; align-items: flex-start; padding: 16px; border-radius: 12px; background: var(--fundo-alt); border: 1px solid var(--borda); }
    .menus .ic { width: 40px; height: 40px; padding: 9px; border-radius: 10px; background: var(--ciano-suave); color: var(--azul); }
    .menus b { display: block; color: var(--azul); }
    .menus span { color: var(--texto-2); font-size: .95rem; line-height: 1.5; }
    .destaque { padding: 16px 18px; border-radius: 12px; background: #fff6ea; border-left: 4px solid var(--laranja); color: var(--texto); }
    .extra { margin-top: 14px; color: var(--texto-2); font-size: .95rem; }
    .nao-achou { text-align: center; margin-top: 28px; display: grid; gap: 14px; justify-items: center; color: var(--texto-2); }

    /* Galeria */
    .galeria { display: grid; gap: 24px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }

    /* FAQ */
    .faq { max-width: 820px; margin: 0 auto; display: grid; gap: 12px; }
    .faq details { background: var(--fundo); border: 1px solid var(--borda); border-radius: 12px; box-shadow: var(--sombra); }
    .faq summary { cursor: pointer; list-style: none; padding: 18px 52px 18px 20px; font-weight: 600; color: var(--azul); position: relative; min-height: 44px; }
    .faq summary::-webkit-details-marker { display: none; }
    .faq summary::after { content: '+'; position: absolute; right: 20px; top: 50%; transform: translateY(-50%); font-size: 1.5rem; color: var(--ciano); font-weight: 400; }
    .faq details[open] summary::after { content: '–'; }
    .faq details p { padding: 0 20px 18px; color: var(--texto-2); }

    /* Planos */
    .planos { display: grid; gap: 32px; align-items: center; }
    .planos .texto { display: grid; gap: 16px; justify-items: start; }
    .planos .texto p { color: var(--texto-2); font-size: 1.08rem; }

    /* Final */
    .final { background: linear-gradient(135deg, var(--azul), var(--azul-3)); color: var(--branco); text-align: center; }
    .final h2 { color: var(--branco); }
    .final p { color: var(--branco-2); margin: 14px auto 28px; max-width: 560px; font-size: 1.08rem; }
    .final .ctas { justify-content: center; }

    footer { background: var(--azul-2); color: var(--branco-2); padding: 28px 0 96px; font-size: .92rem; }
    footer .container { display: flex; flex-wrap: wrap; gap: 12px 24px; justify-content: space-between; align-items: center; }
    footer a { color: var(--branco); }

    /* WhatsApp fixo no celular */
    .zap-fixo { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 60; box-shadow: var(--sombra-forte); }

    .js .revelar { opacity: 0; transform: translateY(20px); transition: opacity .6s var(--suave), transform .6s var(--suave); }
    .js .revelar.visivel { opacity: 1; transform: none; }

    @media (min-width: 768px) {
      .topo nav { display: flex; }
      .heroi-grade { grid-template-columns: 1.05fr .95fr; }
      .passos { grid-template-columns: repeat(2, 1fr); }
      .duas-telas { grid-template-columns: 1fr 1fr; }
      .pacote-topo { grid-template-columns: 1fr auto; align-items: start; }
      .abas { margin-left: 0; margin-right: 0; padding-left: 4px; padding-right: 4px; justify-content: center; flex-wrap: wrap; }
      .planos { grid-template-columns: .9fr 1.1fr; }
      .zap-fixo { display: none; }
      footer { padding-bottom: 28px; }
    }
    @media (min-width: 1024px) { .passos { grid-template-columns: repeat(4, 1fr); } }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      *, *::before, *::after { transition: none !important; animation: none !important; }
      .js .revelar { opacity: 1; transform: none; }
    }
  </style>
</head>
<body>
  <a class="pular" href="#conteudo">Pular para o conteúdo</a>

  <header class="topo">
    <div class="container">
      <a class="marca" href="#conteudo"><img src="${IMG}marca-mlouzeiro.svg" alt="" width="36" height="36">L-Sistema</a>
      <nav aria-label="Seções da página">
        <a href="#como-funciona">Como funciona</a>
        <a href="#pacotes">Pacotes</a>
        <a href="#telas">Telas</a>
        <a href="#duvidas">Dúvidas</a>
      </nav>
      <a class="entrar" href="https://l-sistema.vercel.app/login">Entrar</a>
    </div>
  </header>

  <main id="conteudo">
    <section class="heroi" aria-labelledby="titulo-heroi">
      <div class="container heroi-grade">
        <div>
          <h1 id="titulo-heroi">Do pedido ao caixa, <em>tudo num lugar só</em></h1>
          <p class="sub">Balcão, mesa com QR Code, cozinha, encomendas com sinal e Pix conferido. Escolha o pacote do seu negócio e pague só o que usa.</p>
          <ul class="selos" aria-label="Vantagens">
            <li>Sem taxa por pedido</li>
            <li>Funciona no navegador</li>
            <li>Cliente pede sem baixar app</li>
          </ul>
${ctas('topo')}
        </div>
        <div class="moldura">
          <div class="barra" aria-hidden="true"><i></i><i></i><i></i></div>
          <img src="${IMG}pedidos.png" width="1280" height="800" alt="Painel de pedidos do L-Sistema com pedidos do catálogo, do balcão e das mesas e suas etapas" fetchpriority="high">
        </div>
      </div>
    </section>

    <section class="secao" aria-labelledby="titulo-dores">
      <div class="container">
        <div class="cabeca"><h2 id="titulo-dores">Seu dia a dia parece com isso?</h2></div>
        <div class="dores">
          <div class="cartao revelar"><span class="dor-num" aria-hidden="true">01</span><b>Pedido perdido no WhatsApp.</b><p>Mensagem que some, item trocado e cliente perguntando "já saiu?".</p></div>
          <div class="cartao revelar"><span class="dor-num" aria-hidden="true">02</span><b>Cozinha sem ordem.</b><p>Ninguém sabe qual pedido chegou primeiro, e um fica esquecido.</p></div>
          <div class="cartao revelar"><span class="dor-num" aria-hidden="true">03</span><b>Conta da mesa no papel.</b><p>Soma errada, troco errado e mesa que não libera.</p></div>
          <div class="cartao revelar"><span class="dor-num" aria-hidden="true">04</span><b>Encomenda esquecida.</b><p>Data anotada no caderno, sinal sem registro e saldo cobrado errado.</p></div>
        </div>
        <p class="fecho">O L-Sistema organiza tudo isso numa tela só.</p>
      </div>
    </section>

    <section class="secao secao-alt" id="como-funciona" aria-labelledby="titulo-como">
      <div class="container">
        <div class="cabeca"><h2 id="titulo-como">Do pedido ao caixa em 4 passos</h2></div>
        <ol class="passos">
          <li class="revelar"><b>O cliente pede.</b><span>No balcão, pelo QR Code da mesa ou pelo link do seu cardápio.</span></li>
          <li class="revelar"><b>A cozinha recebe na hora.</b><span>O pedido aparece na TV ou no tablet com aviso sonoro e cronômetro, ou sai na impressora térmica.</span></li>
          <li class="revelar"><b>O caixa recebe.</b><span>Pix com a chave da sua empresa, dinheiro com troco calculado ou cartão. Quando o cliente toca em "Já paguei", você confere e confirma.</span></li>
          <li class="revelar"><b>O financeiro se organiza sozinho.</b><span>Cada venda entra no caixa, e a Saúde financeira avisa quando algo sai do normal.</span></li>
        </ol>
        <div class="duas-telas">
          <figure><div class="print"><img src="${IMG}cozinha.png" width="1280" height="800" loading="lazy" alt="Tela da cozinha com pedidos nas colunas Novos, Em preparo e Prontos e o cronômetro de cada pedido"></div><figcaption>A cozinha vê os pedidos em ordem, com cronômetro.</figcaption></figure>
          <figure><div class="print"><img src="${IMG}pagamentos-pix.png" width="1280" height="800" loading="lazy" alt="Tela de pagamentos com a chave Pix da empresa e as formas Pix, Dinheiro e Cartão marcadas"></div><figcaption>Pix com a chave da sua empresa.</figcaption></figure>
        </div>
        <div class="centro">${ctas('meio')}
        </div>
      </div>
    </section>

    <section class="secao" id="pacotes" aria-labelledby="titulo-pacotes">
      <div class="container">
        <div class="cabeca">
          <h2 id="titulo-pacotes">Escolha o pacote do seu negócio</h2>
          <p>Cada pacote já vem com os menus certos. Você liga só o que usa e pode acrescentar mais depois.</p>
        </div>
        <div class="abas" role="tablist" aria-label="Tipos de negócio" hidden>
${PACOTES.map((p, i) => `          <button class="aba" role="tab" id="aba-${p.id}" aria-controls="painel-${p.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(p.nome)}</button>`).join('\n')}
        </div>
${PACOTES.map(painelPacote).join('\n')}
        <div class="nao-achou">
          <p>Não achou o seu tipo de negócio? Fale com a gente, e montamos o pacote com os menus que você usa.</p>
          <a class="btn btn-zap" href="${esc(wa())}" target="_blank" rel="noopener" data-cta="whatsapp-nao-achou">${ZAP}Falar no WhatsApp</a>
        </div>
      </div>
    </section>

    <section class="secao secao-alt" id="telas" aria-labelledby="titulo-telas">
      <div class="container">
        <div class="cabeca"><h2 id="titulo-telas">É assim que fica na sua loja</h2></div>
        <div class="galeria">
${PRINTS.map(([f, leg, alt]) => `          <figure class="revelar"><div class="print"><img src="${IMG}${f}.png" width="1280" height="800" loading="lazy" alt="${esc(alt)}"></div><figcaption>${esc(leg)}</figcaption></figure>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao" id="duvidas" aria-labelledby="titulo-duvidas">
      <div class="container">
        <div class="cabeca"><h2 id="titulo-duvidas">Dúvidas frequentes</h2></div>
        <div class="faq">
${FAQ.map(([q, r]) => `          <details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="secao secao-alt" aria-labelledby="titulo-planos">
      <div class="container planos">
        <div class="texto">
          <h2 id="titulo-planos">Monte seu plano com os menus que você usa</h2>
          <p>Comece pelo pacote do seu negócio e acrescente o que precisar. Sem taxa por pedido.</p>
          <a class="btn btn-principal" href="${esc(qa('planos'))}" data-cta="assinar-planos">Quero assinar</a>
        </div>
        <figure><div class="print"><img src="${IMG}quero-assinar.png" width="1280" height="860" loading="lazy" alt="Página Quero assinar, onde o cliente escolhe os módulos e vê o valor do plano"></div></figure>
      </div>
    </section>

    <section class="secao final" aria-labelledby="titulo-final">
      <div class="container">
        <h2 id="titulo-final">Comece a organizar seus pedidos hoje</h2>
        <p>Escolha seu pacote ou chame a gente no WhatsApp para tirar dúvidas.</p>
${ctas('fim')}
      </div>
    </section>
  </main>

  <footer>
    <div class="container">
      <span>M Louzeiro · L-Sistema</span>
      <a href="https://l-sistema.vercel.app/login">Entrar no sistema</a>
    </div>
  </footer>

  <a class="btn btn-zap zap-fixo" href="${esc(wa())}" target="_blank" rel="noopener" data-cta="whatsapp-fixo">${ZAP}Falar no WhatsApp</a>

  <script>
    (function () {
      // Abas dos pacotes (sem JS, todos os pacotes aparecem um embaixo do outro)
      var lista = document.querySelector('[role="tablist"]');
      if (lista) {
        lista.hidden = false;
        var abas = Array.prototype.slice.call(lista.querySelectorAll('[role="tab"]'));
        var escolher = function (aba, focar) {
          abas.forEach(function (a) {
            var ativo = a === aba;
            a.setAttribute('aria-selected', ativo);
            a.tabIndex = ativo ? 0 : -1;
            var p = document.getElementById(a.getAttribute('aria-controls'));
            if (ativo) p.removeAttribute('data-oculto'); else p.setAttribute('data-oculto', '');
          });
          if (focar) aba.focus();
        };
        abas.forEach(function (a, i) {
          a.addEventListener('click', function () { escolher(a); });
          a.addEventListener('keydown', function (e) {
            var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (e.key === 'Home') { e.preventDefault(); escolher(abas[0], true); }
            if (e.key === 'End') { e.preventDefault(); escolher(abas[abas.length - 1], true); }
            if (n) { e.preventDefault(); escolher(abas[(i + n + abas.length) % abas.length], true); }
          });
        });
      }
      // Revelar ao rolar
      var itens = document.querySelectorAll('.revelar');
      if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        itens.forEach(function (el) { el.classList.add('visivel'); });
        return;
      }
      var obs = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('visivel'); obs.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -40px 0px' });
      itens.forEach(function (el) { obs.observe(el); });
    })();
  </script>${SITE ? `\n  <script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }</script>\n  <script defer src="/_vercel/insights/script.js"></script>` : ''}
</body>
</html>
`;

fs.writeFileSync(path.join(destino, 'index.html'), html);
console.log('ok', path.join(destino, 'index.html'), Math.round(html.length / 1024) + 'KB');
