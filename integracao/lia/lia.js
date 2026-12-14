/* Leo - widget de assistente reutilizavel (sem dependencias). API global LiaAssistente mantida por compatibilidade.
 *
 * Uso:
 *   <link rel="stylesheet" href="/lia/lia.css">
 *   <script src="/lia/lia.js"></script>
 *   <script>
 *     LiaAssistente.init({
 *       nome: 'Léo',
 *       desenvolvedor: 'M.Louzeiro',
 *       guias: [{ id, titulo, subtitulo, resumo, rota, palavrasChave, passos, duvidas, prints }],
 *       sugestoes: ['Como cadastrar um cliente?']
 *     })
 *   </script>
 */
(function () {
  'use strict'

  if (window.__LIA_WIDGET__) return
  window.__LIA_WIDGET__ = true

  // <lia-mascote>
  var MASCOTE = "\n<svg class=\"lia-svg\" viewBox=\"0 0 180 210\" aria-hidden=\"true\">\n  <ellipse class=\"lia-shadow\" cx=\"90\" cy=\"203.5\" rx=\"46\" ry=\"6\"/>\n\n  <g class=\"lia-corpo\">\n    <rect x=\"81\" y=\"78\" width=\"18\" height=\"32\" rx=\"9\" fill=\"#e3aa7e\"/>\n    <path d=\"M81 84 Q90 92 99 84 L99 97 Q90 102 81 97 Z\" fill=\"#c98a60\" opacity=\".38\"/>\n\n    <g class=\"lia-braco lia-braco-esq\">\n      <path d=\"M124 118 Q140 126 144 144 L150 158 L134 163 L126 145 Q122 132 116 126 Z\" fill=\"#1e456b\"/>\n      <path d=\"M134 151 L150 156 L147 166 L131 161 Z\" fill=\"#29b6e6\"/>\n      <rect x=\"132\" y=\"156\" width=\"13\" height=\"38\" rx=\"6.5\" fill=\"#f3c8a2\" transform=\"rotate(-24 138 174)\"/>\n    </g>\n\n    <path d=\"M48 210 L48 154 Q48 118 68 110 L112 110 Q132 118 132 154 L132 210 Z\" fill=\"#1e456b\"/>\n    <path d=\"M48 210 L48 154 Q48 118 68 110 L75 113 Q58 124 56 158 L56 210 Z\" fill=\"#173a5b\"/>\n    <path d=\"M132 210 L132 154 Q132 118 112 110 L105 113 Q122 124 124 158 L124 210 Z\" fill=\"#0f2c47\"/>\n\n    <path d=\"M48 162 L48 142 Q50 122 66 112 L78 119 Q58 134 56 164 Z\" fill=\"#f79521\"/>\n    <path d=\"M132 162 L132 142 Q130 122 114 112 L102 119 Q122 134 124 164 Z\" fill=\"#29b6e6\"/>\n    <path d=\"M56 164 Q57 146 68 134\" stroke=\"#ffb04a\" stroke-width=\"1.4\" opacity=\".5\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M124 164 Q123 146 112 134\" stroke=\"#7fe0ff\" stroke-width=\"1.4\" opacity=\".5\" fill=\"none\" stroke-linecap=\"round\"/>\n\n    <path d=\"M78 110 L90 126 L70 134 L63 116 Z\" fill=\"#0b2038\"/>\n    <path d=\"M102 110 L90 126 L110 134 L117 116 Z\" fill=\"#0b2038\"/>\n    <path d=\"M78 110 L90 126 L102 110\" stroke=\"#2f5d86\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/>\n\n    <path d=\"M90 126 V178\" stroke=\"#0d2c49\" stroke-width=\"2.6\" stroke-linecap=\"round\"/>\n    <circle cx=\"90\" cy=\"134\" r=\"1.7\" fill=\"#8fc4e4\"/>\n    <circle cx=\"90\" cy=\"148\" r=\"1.7\" fill=\"#8fc4e4\"/>\n\n    <g transform=\"translate(103 128)\">\n      <path d=\"M0 0 L0 13 M0 0 L5.6 7 M5.6 7 L11.2 0 M11.2 0 L11.2 13\" stroke=\"#7fd7f4\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n      <circle cx=\"16.5\" cy=\"11\" r=\"1.5\" fill=\"#f7941d\"/>\n    </g>\n\n    <path d=\"M62 200 Q76 206 90 206 Q104 206 118 200\" stroke=\"#ffffff\" stroke-width=\"1.2\" opacity=\".07\" fill=\"none\"/>\n\n    <g class=\"lia-braco lia-braco-dir\">\n      <path d=\"M62 122 Q48 130 41 146 L35 154 L50 161 L58 146 Q63 135 70 129 Z\" fill=\"#1e456b\"/>\n      <path d=\"M34 152 Q29 128 27 106 L41 103 Q43 127 49 148 Z\" fill=\"#f3c8a2\"/>\n      <path d=\"M34 145 Q42 142 50 148 L47 160 Q38 158 31 153 Z\" fill=\"#f79521\"/>\n      <rect x=\"19.5\" y=\"68\" width=\"5\" height=\"22\" rx=\"2.5\" fill=\"#f3c8a2\" transform=\"rotate(-8 22 79)\"/>\n      <rect x=\"25.8\" y=\"64\" width=\"5\" height=\"26\" rx=\"2.5\" fill=\"#f3c8a2\" transform=\"rotate(-2 28 77)\"/>\n      <rect x=\"32.1\" y=\"64\" width=\"5\" height=\"26\" rx=\"2.5\" fill=\"#f3c8a2\" transform=\"rotate(4 35 77)\"/>\n      <rect x=\"38.4\" y=\"68\" width=\"5\" height=\"22\" rx=\"2.5\" fill=\"#f3c8a2\" transform=\"rotate(10 41 79)\"/>\n      <rect x=\"11\" y=\"80\" width=\"4.8\" height=\"17\" rx=\"2.4\" fill=\"#f3c8a2\" transform=\"rotate(52 13 89)\"/>\n      <ellipse cx=\"32\" cy=\"93\" rx=\"10\" ry=\"11.5\" fill=\"#f3c8a2\" transform=\"rotate(-12 32 93)\"/>\n      <path d=\"M27 88 Q32 94 38 90\" stroke=\"#d99a72\" stroke-width=\"1.4\" opacity=\".55\" fill=\"none\" stroke-linecap=\"round\"/>\n    </g>\n\n    <path d=\"M78 112 L86 150 M102 112 L94 150\" stroke=\"#1d4a75\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n    <rect x=\"78\" y=\"148\" width=\"24\" height=\"30\" rx=\"3.5\" fill=\"#f6f9fd\" stroke=\"#c3d3e5\" stroke-width=\"1\"/>\n    <rect x=\"80.5\" y=\"150.5\" width=\"19\" height=\"8\" rx=\"1.5\" fill=\"#e7eef7\"/>\n    <g transform=\"translate(84 162)\">\n      <path d=\"M0 0 L0 9 M0 0 L4 4.4 M4 4.4 L8 0 M8 0 L8 9\" stroke=\"#1187bd\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    </g>\n    <rect x=\"82\" y=\"173\" width=\"16\" height=\"1.4\" rx=\".7\" fill=\"#b9c9dc\"/>\n\n    <ellipse cx=\"61\" cy=\"63\" rx=\"4.6\" ry=\"6.6\" fill=\"#e8b188\"/>\n    <ellipse cx=\"61\" cy=\"63\" rx=\"2.2\" ry=\"3.4\" fill=\"#c98a60\" opacity=\".5\"/>\n    <ellipse cx=\"119\" cy=\"63\" rx=\"4.6\" ry=\"6.6\" fill=\"#e8b188\"/>\n    <ellipse cx=\"119\" cy=\"63\" rx=\"2.2\" ry=\"3.4\" fill=\"#c98a60\" opacity=\".5\"/>\n\n    <ellipse class=\"lia-cabeca\" cx=\"90\" cy=\"60\" rx=\"29\" ry=\"31\" fill=\"#f3c8a2\"/>\n    <path d=\"M72 82 Q90 92 108 82 Q104 89 90 90 Q76 89 72 82 Z\" fill=\"#e0a87c\" opacity=\".4\"/>\n\n    <path d=\"M62 54 Q56 28 76 19 Q94 11 112 21 Q127 30 120 55 Q118 40 108 35 Q96 44 84 41 Q72 39 65 46 Q63 50 62 54 Z\" fill=\"#5e3a1f\"/>\n    <path d=\"M68 33 Q76 18 94 19 Q83 25 80 38 Q73 37 68 33 Z\" fill=\"#3c2210\" opacity=\".5\"/>\n    <path d=\"M70 26 Q84 18 100 22\" stroke=\"#a06a3c\" stroke-width=\"2\" opacity=\".5\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M64 48 Q66 53 64 57 Q60 55 60 50 Q61 48 64 48 Z\" fill=\"#4a2c16\"/>\n\n    <ellipse cx=\"74\" cy=\"73\" rx=\"5.2\" ry=\"3\" fill=\"#e8927a\" opacity=\".26\"/>\n    <ellipse cx=\"106\" cy=\"73\" rx=\"5.2\" ry=\"3\" fill=\"#e8927a\" opacity=\".26\"/>\n\n    <g class=\"lia-olhos\">\n      <ellipse cx=\"78\" cy=\"58\" rx=\"6.4\" ry=\"7.2\" fill=\"#ffffff\"/>\n      <ellipse cx=\"102\" cy=\"58\" rx=\"6.4\" ry=\"7.2\" fill=\"#ffffff\"/>\n      <circle cx=\"78\" cy=\"59\" r=\"3.6\" fill=\"#5b3a20\"/>\n      <circle cx=\"102\" cy=\"59\" r=\"3.6\" fill=\"#5b3a20\"/>\n      <circle cx=\"78\" cy=\"59\" r=\"1.7\" fill=\"#241305\"/>\n      <circle cx=\"102\" cy=\"59\" r=\"1.7\" fill=\"#241305\"/>\n      <circle cx=\"76.8\" cy=\"57\" r=\"1.2\" fill=\"#ffffff\"/>\n      <circle cx=\"100.8\" cy=\"57\" r=\"1.2\" fill=\"#ffffff\"/>\n      <path d=\"M71.8 53 Q78 49.8 84.2 53\" stroke=\"#b57a4f\" stroke-width=\"1.1\" opacity=\".45\" fill=\"none\" stroke-linecap=\"round\"/>\n      <path d=\"M95.8 53 Q102 49.8 108.2 53\" stroke=\"#b57a4f\" stroke-width=\"1.1\" opacity=\".45\" fill=\"none\" stroke-linecap=\"round\"/>\n    </g>\n\n    <path d=\"M70 46 Q78 42 86 46\" stroke=\"#4a2c16\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M94 46 Q102 42 110 46\" stroke=\"#4a2c16\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/>\n\n    <path d=\"M90 61 Q93 68 89 70\" stroke=\"#d99a72\" stroke-width=\"1.8\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M80 74 Q90 86 100 74 Q95 82 90 82 Q85 82 80 74 Z\" fill=\"#7c2f33\"/>\n    <path d=\"M82 75 Q90 80 98 75 Q94 79 90 79 Q86 79 82 75 Z\" fill=\"#ffffff\"/>\n    <path d=\"M79 73.4 Q80 74.6 81.4 74.3\" stroke=\"#5e1f24\" stroke-width=\"1\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M101 73.4 Q100 74.6 98.6 74.3\" stroke=\"#5e1f24\" stroke-width=\"1\" fill=\"none\" stroke-linecap=\"round\"/>\n\n    <g transform=\"rotate(-13 130 176)\">\n      <rect x=\"103\" y=\"145\" width=\"54\" height=\"70\" rx=\"7\" fill=\"#0b1626\" stroke=\"#36506b\" stroke-width=\"2\"/>\n      <rect x=\"107\" y=\"149\" width=\"46\" height=\"62\" rx=\"4\" fill=\"#0e2c46\"/>\n      <path d=\"M107 156 H153\" stroke=\"#173e5e\" stroke-width=\"1.2\"/>\n      <circle cx=\"130\" cy=\"147.6\" r=\"1.2\" fill=\"#5f7d99\"/>\n      <g transform=\"translate(121 160)\">\n        <path d=\"M0 13 L0 0 L7 7 L14 0 L14 13\" stroke=\"#3fc7ee\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n        <circle cx=\"20\" cy=\"12\" r=\"1.8\" fill=\"#f7941d\"/>\n      </g>\n      <rect x=\"113\" y=\"182\" width=\"34\" height=\"2.4\" rx=\"1.2\" fill=\"#4d79a1\"/>\n      <rect x=\"113\" y=\"188\" width=\"24\" height=\"2.4\" rx=\"1.2\" fill=\"#3a5f82\"/>\n      <rect x=\"113\" y=\"194\" width=\"30\" height=\"2.4\" rx=\"1.2\" fill=\"#31526f\"/>\n      <path d=\"M113 204 L121 199 L129 202 L137 194 L145 197\" stroke=\"#2f6f96\" stroke-width=\"1.4\" opacity=\".8\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n    </g>\n  </g>\n</svg>"
  // </lia-mascote>
  // <lia-marca>
  var MARCA_MARK = "\n<rect width=\"512\" height=\"512\" rx=\"112\" fill=\"#ffffff\"/>\n<g transform=\"translate(256 256) scale(1.55) translate(-256 -272)\">\n  <path d=\"M150 196 L196 152 L196 392 L150 392 Z\" fill=\"#2cc3ec\"/>\n  <path d=\"M150 392 L150 344 L196 392 Z\" fill=\"#0d3457\"/>\n  <path d=\"M196 152 L240 152 L276 340 L236 340 Z\" fill=\"#2cc3ec\"/>\n  <path d=\"M236 340 L276 340 L316 152 L272 152 Z\" fill=\"#f79521\"/>\n  <path d=\"M316 152 L362 196 L362 392 L316 392 Z\" fill=\"#f79521\"/>\n  <path d=\"M316 392 L362 392 L362 344 Z\" fill=\"#d85f00\"/>\n  <path d=\"M198 156 L208 156 L248 336 L238 336 Z\" fill=\"#ffffff\" opacity=\".18\"/>\n  <path d=\"M272 156 L282 156 L246 336 L236 336 Z\" fill=\"#ffffff\" opacity=\".16\"/>\n</g>"
  // </lia-marca>
  var ICONE_LIVRO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>'
  var ICONE_ENVIAR = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"></path><path d="M22 2 15 22 11 13 2 9 22 2z"></path></svg>'
  var ICONE_FECHAR = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"></path></svg>'

  var PALAVRAS_VAZIAS = new Set([
    'a', 'o', 'as', 'os', 'um', 'uma', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na',
    'nos', 'nas', 'por', 'para', 'pra', 'com', 'sem', 'que', 'qual', 'quais', 'como',
    'onde', 'quando', 'quem', 'porque', 'me', 'te', 'se', 'eu', 'voce', 'voces', 'e',
    'ou', 'mas', 'ja', 'ainda', 'muito', 'mais', 'menos', 'fazer', 'faz', 'funciona',
    'sistema', 'aqui', 'ali', 'isso', 'isto', 'tem', 'tenho', 'ter', 'ser', 'sou',
    'esta', 'estao', 'foi', 'era', 'quero', 'queria', 'preciso', 'consigo', 'posso',
    'pode', 'poderia', 'ajuda', 'ajudar', 'explica', 'explicar', 'mostra', 'mostrar',
    'ensina', 'ensinar', 'duvida', 'passo', 'passos',
  ])

  var DEFAULTS = {
    nome: 'Léo',
    desenvolvedor: 'M.Louzeiro',
    saudacao: 'Tchal! Eu sou o Léo. Pergunte sobre qualquer tela ou escolha uma sugestao abaixo. Estou sempre por aqui!',
    tituloPainel: 'assistente do sistema',
    placeholder: 'Pergunte como usar qualquer tela...',
    sugestoes: [],
    guias: [],
    sinonimos: {},
    rotasOcultas: [],
    limiar: 4,
    delayResposta: 420,
    delayAbrir: 620,
    textoFallback: 'Ainda nao encontrei essa resposta. Tente usar outras palavras ou consulte a Central de Ajuda.',
    onNavegar: null,
  }

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/nfs\s*-?\s*e\b/g, 'nfse')
  }

  function criarIndice(guias, sinonimos) {
    return (guias || []).map(function (guia) {
      return {
        guia: guia,
        titulo: normalizar(guia.titulo),
        subtitulo: normalizar(guia.subtitulo || ''),
        resumo: normalizar(guia.resumo || ''),
        palavras: (guia.palavrasChave || []).map(normalizar),
        passos: (guia.passos || []).map(function (passo) {
          return { passo: passo, texto: normalizar((passo.titulo || '') + ' ' + (passo.detalhe || '')) }
        }),
        duvidas: (guia.duvidas || []).map(function (duvida) {
          return { duvida: duvida, texto: normalizar((duvida.pergunta || '') + ' ' + (duvida.resposta || '')) }
        }),
        sinonimos: sinonimos || {},
      }
    })
  }

  function extrairTermos(texto, sinonimos) {
    return normalizar(texto)
      .split(/[^a-z0-9]+/)
      .filter(function (termo) { return termo.length > 1 && !PALAVRAS_VAZIAS.has(termo) })
      .map(function (termo) { return sinonimos[termo] || termo })
  }

  function pontuar(item, consulta, termos) {
    var pontos = 0
    if (consulta.length > 2 && item.titulo.indexOf(consulta) !== -1) pontos += 20
    if (consulta.length > 4 && item.resumo.indexOf(consulta) !== -1) pontos += 6
    termos.forEach(function (termo) {
      if (item.titulo.indexOf(termo) !== -1) pontos += 8
      if (item.palavras.some(function (palavra) { return palavra.indexOf(termo) !== -1 })) pontos += 7
      if (item.subtitulo.indexOf(termo) !== -1) pontos += 3
      if (item.resumo.indexOf(termo) !== -1) pontos += 2
      if (item.passos.some(function (p) { return p.texto.indexOf(termo) !== -1 })) pontos += 2
      if (item.duvidas.some(function (d) { return d.texto.indexOf(termo) !== -1 })) pontos += 1.5
    })
    return pontos
  }

  function melhorTrecho(itens, termos) {
    var melhor = null
    var melhorPontos = 0
    itens.forEach(function (item) {
      var pontos = 0
      termos.forEach(function (termo) { if (item.texto.indexOf(termo) !== -1) pontos += 1 })
      if (pontos > melhorPontos) { melhor = item; melhorPontos = pontos }
    })
    return melhor
  }

  function criarElemento(tag, classe, texto) {
    var el = document.createElement(tag)
    if (classe) el.className = classe
    if (texto != null) el.textContent = texto
    return el
  }

  function iniciar(config) {
    if (document.querySelector('[data-lia-root]')) return window.LiaAssistente

    var cfg = Object.assign({}, DEFAULTS, config || {})
    var indice = criarIndice(cfg.guias, cfg.sinonimos)
    var root = criarElemento('div', 'lia-root')
    root.setAttribute('data-lia-root', '')
    function logo(tamanho) {
      return '<svg width="' + tamanho + '" height="' + tamanho + '" viewBox="0 0 512 512" role="img" aria-label="M Louzeiro">' + MARCA_MARK + '</svg>'
    }

    root.innerHTML = [
      '<section class="lia-painel" role="dialog" aria-label="', cfg.nome, ', assistente do sistema" hidden>',
      '<header class="lia-topo"><div class="lia-mini-avatar">', MASCOTE, '</div>',
      '<div class="lia-topo-texto"><b>', cfg.nome, '</b><span><i class="lia-online"></i> ', cfg.tituloPainel, ' &middot; online</span></div>',
      '<button type="button" class="lia-fechar" aria-label="Fechar assistente">', ICONE_FECHAR, '</button></header>',
      '<div class="lia-mensagens"></div>',
      '<form class="lia-form"><input type="text" autocomplete="off" placeholder="', cfg.placeholder, '" aria-label="Pergunta para a assistente">',
      '<button type="submit" aria-label="Enviar pergunta">', ICONE_ENVIAR, '</button></form>',
      '<footer class="lia-rodape">Conhecimento da Autoajuda &middot; desenvolvido por <span class="lia-dev">', logo(13), '<span>', cfg.desenvolvedor, '</span></span></footer>',
      '</section>',
      '<div class="lia-balao" role="status" aria-live="polite"><b>Tchal!</b><span>Sou o ', cfg.nome, '. Clique para conversar.</span></div>',
      '<button type="button" class="lia-mascote" data-lia-mascote aria-label="Abrir ', cfg.nome, ', o assistente do sistema" title="', cfg.nome, ' &middot; assistente do sistema">',
      '<span class="lia-orbita" aria-hidden="true"></span>', MASCOTE,
      '<span class="lia-faiscas" aria-hidden="true"><i></i><i></i><i></i><i></i></span>',
      '<span class="lia-selo"></span></button>',
    ].join('')

    document.body.appendChild(root)

    var painel = root.querySelector('.lia-painel')
    var mascote = root.querySelector('[data-lia-mascote]')
    var balao = root.querySelector('.lia-balao')
    var balaoTitulo = balao.querySelector('b')
    var balaoTexto = balao.querySelector('span')
    var lista = root.querySelector('.lia-mensagens')
    var form = root.querySelector('.lia-form')
    var input = form.querySelector('input')
    var botaoEnviar = form.querySelector('button')
    var fecharBtn = root.querySelector('.lia-fechar')
    var aberto = false
    var comBalao = false
    var pensando = false
    var proximoId = 1
    var expandido = null
    var respostaTimer = null
    var reacaoTimer = null
    var abrirTimer = null
    var mensagens = [{ id: 0, de: 'lia', texto: cfg.saudacao }]

    function scrollFim() {
      lista.scrollTop = lista.scrollHeight
    }

    function deveOcultar() {
      var atual = (window.location.pathname || '/').replace(/\/+$/, '') || '/'
      return (cfg.rotasOcultas || []).some(function (rota) {
        var alvo = String(rota || '').replace(/\/+$/, '') || '/'
        return atual === alvo || atual.indexOf(alvo + '/') === 0
      })
    }

    function atualizarVisibilidade() {
      var ocultar = deveOcultar()
      root.style.display = ocultar ? 'none' : ''
      if (ocultar && aberto) fechar()
    }

    function montarResultado(mensagem) {
      var resultado = mensagem.resultado
      var card = criarElemento('div', 'lia-resultado')
      var topo = criarElemento('div', 'lia-resultado-topo')
      topo.innerHTML = ICONE_LIVRO
      var textos = criarElemento('div')
      textos.appendChild(criarElemento('b', '', resultado.guia.titulo))
      textos.appendChild(criarElemento('span', '', resultado.guia.subtitulo || ''))
      topo.appendChild(textos)
      card.appendChild(topo)

      var acoes = criarElemento('div', 'lia-resultado-acoes')
      var ver = criarElemento('button', '', expandido === mensagem.id ? 'Ocultar guia' : 'Ver guia completo')
      ver.type = 'button'
      ver.addEventListener('click', function () {
        expandido = expandido === mensagem.id ? null : mensagem.id
        renderizar()
      })
      acoes.appendChild(ver)

      if (resultado.guia.rota) {
        var ir = criarElemento('button', 'lia-acao-primaria', 'Ir para a tela')
        ir.type = 'button'
        ir.addEventListener('click', function () {
          var rota = resultado.guia.rota
          fechar()
          if (typeof cfg.onNavegar === 'function') cfg.onNavegar(rota)
          else window.location.assign(rota)
        })
        acoes.appendChild(ir)
      }
      card.appendChild(acoes)

      var guia = criarElemento('div', 'lia-guia')
      guia.hidden = expandido !== mensagem.id
      if (resultado.guia.resumo) guia.appendChild(criarElemento('p', '', resultado.guia.resumo))

      if ((resultado.guia.passos || []).length) {
        guia.appendChild(criarElemento('h4', '', 'Passo a passo'))
        var ol = criarElemento('ol')
        resultado.guia.passos.forEach(function (passo) {
          var li = criarElemento('li')
          li.appendChild(criarElemento('b', '', passo.titulo || ''))
          if (passo.detalhe) li.appendChild(criarElemento('span', '', passo.detalhe))
          ol.appendChild(li)
        })
        guia.appendChild(ol)
      }

      if ((resultado.guia.duvidas || []).length) {
        guia.appendChild(criarElemento('h4', '', 'Duvidas frequentes'))
        resultado.guia.duvidas.forEach(function (duvida) {
          var details = criarElemento('details')
          details.appendChild(criarElemento('summary', '', duvida.pergunta || ''))
          details.appendChild(criarElemento('p', '', duvida.resposta || ''))
          guia.appendChild(details)
        })
      }

      if ((resultado.guia.prints || []).length) {
        guia.appendChild(criarElemento('h4', '', 'Prints'))
        var prints = criarElemento('div', 'lia-guia-prints')
        resultado.guia.prints.forEach(function (print) {
          if (!print || !print.src) return
          var box = criarElemento('div', 'lia-guia-print')
          var img = document.createElement('img')
          img.src = print.src
          img.alt = print.titulo || ''
          img.loading = 'lazy'
          img.addEventListener('error', function () { box.style.display = 'none' })
          box.appendChild(img)
          if (print.titulo || print.legenda) {
            box.appendChild(criarElemento('span', '', print.titulo || print.legenda))
          }
          prints.appendChild(box)
        })
        guia.appendChild(prints)
      }

      card.appendChild(guia)
      return card
    }

    function renderizar() {
      lista.innerHTML = ''
      mensagens.forEach(function (mensagem) {
        var item = criarElemento('div', 'lia-mensagem lia-de-' + mensagem.de)
        item.appendChild(criarElemento('div', 'lia-fala', mensagem.texto))
        if (mensagem.resultado && mensagem.resultado.encontrado) item.appendChild(montarResultado(mensagem))
        lista.appendChild(item)
      })

      if (mensagens.length <= 1 && !pensando && (cfg.sugestoes || []).length) {
        var sugestoes = criarElemento('div', 'lia-sugestoes')
        sugestoes.appendChild(criarElemento('span', '', 'Experimente perguntar:'))
        var chips = criarElemento('div')
        cfg.sugestoes.slice(0, 8).forEach(function (sugestao) {
          var botao = criarElemento('button', '', sugestao)
          botao.type = 'button'
          botao.addEventListener('click', function () { enviar(sugestao) })
          chips.appendChild(botao)
        })
        sugestoes.appendChild(chips)
        lista.appendChild(sugestoes)
      }

      if (pensando) {
        var digitando = criarElemento('div', 'lia-mensagem lia-de-lia')
        var pontos = criarElemento('div', 'lia-digitando')
        pontos.setAttribute('aria-label', cfg.nome + ' esta pensando')
        pontos.innerHTML = '<span></span><span></span><span></span>'
        digitando.appendChild(pontos)
        lista.appendChild(digitando)
      }

      botaoEnviar.disabled = !input.value.trim() || pensando
      scrollFim()
    }

    function responder(pergunta) {
      var consulta = normalizar(pergunta).trim()
      var termos = extrairTermos(pergunta, cfg.sinonimos)
      if (!consulta && !termos.length) return { encontrado: false, guia: null, resposta: cfg.textoFallback }

      var ranking = indice.map(function (item) {
        return { item: item, pontos: pontuar(item, consulta, termos) }
      }).sort(function (a, b) { return b.pontos - a.pontos })

      var primeiro = ranking[0]
      if (!primeiro || primeiro.pontos < cfg.limiar) return { encontrado: false, guia: null, resposta: cfg.textoFallback }

      var guia = primeiro.item.guia
      var passo = melhorTrecho(primeiro.item.passos, termos)
      var duvida = melhorTrecho(primeiro.item.duvidas, termos)

      var resposta
      if (duvida) resposta = duvida.duvida.pergunta + ' ' + duvida.duvida.resposta
      else if (passo) resposta = 'Em ' + guia.titulo + ': ' + passo.passo.titulo + '. ' + passo.passo.detalhe
      else resposta = 'A tela ' + guia.titulo + ' serve para: ' + guia.resumo

      return { encontrado: true, guia: guia, passo: passo && passo.passo, duvida: duvida && duvida.duvida, resposta: resposta }
    }

    function enviar(texto) {
      var limpo = String(texto || input.value || '').trim()
      if (!limpo || pensando) return
      mensagens.push({ id: proximoId++, de: 'voce', texto: limpo })
      input.value = ''
      pensando = true
      renderizar()
      window.clearTimeout(respostaTimer)
      respostaTimer = window.setTimeout(function () {
        var resultado = responder(limpo)
        var id = proximoId++
        mensagens.push({ id: id, de: 'lia', texto: resultado.resposta, resultado: resultado })
        if (resultado.encontrado) expandido = id
        pensando = false
        renderizar()
        input.focus()
      }, cfg.delayResposta)
    }

    function abrir() {
      aberto = true
      painel.hidden = false
      root.classList.add('lia-aberto')
      balao.classList.remove('lia-balao-visivel')
      renderizar()
      window.setTimeout(function () { input.focus() }, 60)
    }

    function fechar() {
      aberto = false
      painel.hidden = true
      root.classList.remove('lia-aberto')
      input.blur()
    }

    function reagir(tipo) {
      window.clearTimeout(reacaoTimer)
      mascote.classList.remove('lia-reacao-giro', 'lia-reacao-tchal')
      balaoTitulo.textContent = tipo === 'giro' ? 'Uhuu!' : 'Tchal!'
      balaoTexto.textContent = tipo === 'giro'
        ? 'Dei uma volta! Agora clique para conversar.'
        : 'Sou o ' + cfg.nome + '. Clique para conversar.'
      balao.classList.add('lia-balao-visivel')
      window.requestAnimationFrame(function () {
        mascote.classList.add('lia-reacao-' + tipo)
        reacaoTimer = window.setTimeout(function () {
          mascote.classList.remove('lia-reacao-giro', 'lia-reacao-tchal')
          if (!aberto && !comBalao) balao.classList.remove('lia-balao-visivel')
        }, 1050)
      })
    }

    function alternar() {
      if (aberto) { fechar(); return }
      reagir(Math.random() > 0.45 ? 'giro' : 'tchal')
      window.clearTimeout(abrirTimer)
      abrirTimer = window.setTimeout(abrir, cfg.delayAbrir)
    }

    mascote.addEventListener('click', alternar)
    mascote.addEventListener('mouseenter', function () {
      comBalao = true
      balao.classList.add('lia-balao-visivel')
    })
    mascote.addEventListener('mouseleave', function () {
      comBalao = false
      if (!mascote.classList.contains('lia-reacao-giro') && !mascote.classList.contains('lia-reacao-tchal')) {
        balao.classList.remove('lia-balao-visivel')
      }
    })
    mascote.addEventListener('focus', function () {
      comBalao = true
      balao.classList.add('lia-balao-visivel')
    })
    mascote.addEventListener('blur', function () {
      comBalao = false
      if (!mascote.classList.contains('lia-reacao-giro') && !mascote.classList.contains('lia-reacao-tchal')) {
        balao.classList.remove('lia-balao-visivel')
      }
    })

    fecharBtn.addEventListener('click', fechar)
    form.addEventListener('submit', function (evento) {
      evento.preventDefault()
      enviar()
    })
    input.addEventListener('input', function () {
      botaoEnviar.disabled = !input.value.trim() || pensando
    })
    window.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape' && aberto) fechar()
    })

    atualizarVisibilidade()
    window.addEventListener('popstate', atualizarVisibilidade)
    ;['pushState', 'replaceState'].forEach(function (metodo) {
      var original = history[metodo]
      if (original.__liaPatched) return
      history[metodo] = function () {
        var retorno = original.apply(this, arguments)
        window.dispatchEvent(new Event('lia:rota'))
        return retorno
      }
      history[metodo].__liaPatched = true
    })
    window.addEventListener('lia:rota', atualizarVisibilidade)

    if (cfg.sugestoes && cfg.sugestoes.length) {
      cfg.sugestoes = cfg.sugestoes.slice()
    }

    renderizar()

    window.LiaAssistente = {
      init: iniciar,
      abrir: abrir,
      fechar: fechar,
      alternar: alternar,
      atualizarRota: atualizarVisibilidade,
      responder: responder,
      destruir: function () {
        window.clearTimeout(respostaTimer)
        window.clearTimeout(reacaoTimer)
        window.clearTimeout(abrirTimer)
        root.remove()
      },
    }

    return window.LiaAssistente
  }

  window.LiaAssistente = { init: iniciar }

  function autoIniciar() {
    var config = window.LIA_CONFIG || window.LIA_CONHECIMENTO
    if (config) iniciar(config)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoIniciar, { once: true })
  } else {
    autoIniciar()
  }
})()
