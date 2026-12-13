/* Lia - widget de assistente reutilizavel (sem dependencias)
 *
 * Uso:
 *   <link rel="stylesheet" href="/lia/lia.css">
 *   <script src="/lia/lia.js"></script>
 *   <script>
 *     LiaAssistente.init({
 *       nome: 'Lia',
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

  var MASCOTE = [
    '<svg class="lia-svg" viewBox="0 0 120 142" aria-hidden="true">',
    '<ellipse class="lia-shadow" cx="60" cy="133" rx="24" ry="5.5"></ellipse>',
    '<g class="lia-corpo">',
    '<g class="lia-antenna"><line x1="60" y1="25" x2="60" y2="12"></line><circle class="lia-antenna-ball" cx="60" cy="9" r="5"></circle></g>',
    '<rect class="lia-cabeca" x="25" y="24" width="70" height="56" rx="23"></rect>',
    '<rect class="lia-tela" x="33" y="33" width="54" height="36" rx="15"></rect>',
    '<g class="lia-olhos"><ellipse cx="49" cy="50" rx="4.6" ry="6.4"></ellipse><ellipse cx="71" cy="50" rx="4.6" ry="6.4"></ellipse><circle class="lia-brilho" cx="47.5" cy="47.5" r="1.4"></circle><circle class="lia-brilho" cx="69.5" cy="47.5" r="1.4"></circle></g>',
    '<circle class="lia-bochecha" cx="39.5" cy="61" r="3.2"></circle><circle class="lia-bochecha" cx="80.5" cy="61" r="3.2"></circle>',
    '<path class="lia-boca" d="M52 61 Q60 67 68 61"></path>',
    '<rect class="lia-tronco" x="33" y="84" width="54" height="33" rx="15"></rect>',
    '<circle class="lia-nucleo" cx="60" cy="100" r="7"></circle>',
    '<g class="lia-braco lia-braco-esq"><rect x="19" y="89" width="15" height="9" rx="4.5"></rect></g>',
    '<g class="lia-braco lia-braco-dir"><rect x="86" y="89" width="15" height="9" rx="4.5"></rect></g>',
    '<g class="lia-pernas"><rect x="45" y="116" width="10" height="13" rx="5"></rect><rect x="65" y="116" width="10" height="13" rx="5"></rect></g>',
    '</g></svg>',
  ].join('')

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
    nome: 'Lia',
    desenvolvedor: 'M.Louzeiro',
    saudacao: 'Tchal! Eu sou a Lia. Pergunte sobre qualquer tela ou escolha uma sugestao abaixo. Estou sempre por aqui!',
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
    var gradId = 'lia-ml-' + Math.random().toString(36).slice(2, 8)

    function logo(tamanho) {
      return [
        '<svg width="', tamanho, '" height="', tamanho, '" viewBox="0 0 512 512" role="img" aria-label="M.Louzeiro">',
        '<defs><linearGradient id="', gradId, '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"></stop><stop offset="1" stop-color="#6d28d9"></stop></linearGradient></defs>',
        '<rect x="16" y="16" width="480" height="480" rx="120" fill="url(#', gradId, ')"></rect>',
        '<path d="M132 356V168l124 122 124-122v188" fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"></path>',
        '<circle cx="392" cy="384" r="20" fill="#7cf5c4"></circle></svg>',
      ].join('')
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
      '<div class="lia-balao" role="status" aria-live="polite"><b>Tchal!</b><span>Sou a ', cfg.nome, '. Clique para conversar.</span></div>',
      '<button type="button" class="lia-mascote" data-lia-mascote aria-label="Abrir ', cfg.nome, ', a assistente do sistema" title="', cfg.nome, ' &middot; assistente do sistema">',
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
        pontos.setAttribute('aria-label', 'Lia esta pensando')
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
        : 'Sou a ' + cfg.nome + '. Clique para conversar.'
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
