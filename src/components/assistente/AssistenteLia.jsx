import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, ExternalLink, Send, X } from 'lucide-react'
import { GuiaAutoajudaView } from '../ajuda/GuiaAutoajudaView'
import MarcaDesenvolvedor from '../marca/MarcaDesenvolvedor'
import {
  ASSISTENTE_NOME,
  ASSISTENTE_SAUDACAO,
} from '../../config/desenvolvedor'
import {
  responderPergunta,
  SUGESTOES_ASSISTENTE,
} from '../../utils/assistenteConhecimento'
import { MASCOTE_LIA_SVG } from './mascoteLiaSvg'
import './assistente-lia.css'

function Mascote() {
  return (
    <span
      className="lia-mascote-svg"
      dangerouslySetInnerHTML={{ __html: MASCOTE_LIA_SVG }}
    />
  )
}

export default function AssistenteLia() {
  const navigate = useNavigate()
  const location = useLocation()
  const [aberto, setAberto] = useState(false)
  const [pergunta, setPergunta] = useState('')
  const [mensagens, setMensagens] = useState([
    { id: 0, de: 'lia', texto: ASSISTENTE_SAUDACAO },
  ])
  const [pensando, setPensando] = useState(false)
  const [expandido, setExpandido] = useState(null)
  const [comBalao, setComBalao] = useState(false)
  const [reacao, setReacao] = useState('')
  const [balao, setBalao] = useState(null)
  const proximoId = useRef(1)
  const timer = useRef(null)
  const reacaoTimer = useRef(null)
  const abrirTimer = useRef(null)
  const fim = useRef(null)

  useEffect(() => {
    if (!aberto) return undefined
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') setAberto(false)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    const alvo = fim.current
    if (alvo) alvo.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [mensagens, pensando, aberto, expandido])

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    window.clearTimeout(reacaoTimer.current)
    window.clearTimeout(abrirTimer.current)
  }, [])

  // PDV e Cozinha (TV/tablet) ficam sem a Lia para não cobrir botões e cards
  if (location.pathname.startsWith('/pdv') || location.pathname.startsWith('/caixa') || location.pathname.startsWith('/cozinha')) return null

  function irPara(rota) {
    setAberto(false)
    if (rota) navigate(rota)
  }

  function enviar(texto) {
    const limpo = String(texto ?? pergunta).trim()
    if (!limpo || pensando) return

    const idPergunta = proximoId.current++
    setMensagens((atuais) => [...atuais, { id: idPergunta, de: 'voce', texto: limpo }])
    setPergunta('')
    setPensando(true)

    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const resultado = responderPergunta(limpo)
      const idResposta = proximoId.current++
      setMensagens((atuais) => [
        ...atuais,
        { id: idResposta, de: 'lia', texto: resultado.resposta, resultado },
      ])
      if (resultado.encontrado) setExpandido(idResposta)
      setPensando(false)
    }, 420)
  }

  function reagir(tipo) {
    window.clearTimeout(reacaoTimer.current)
    setReacao('')
    setBalao({
      titulo: tipo === 'giro' ? 'Uhuu!' : 'Tchal!',
      detalhe: tipo === 'giro'
        ? 'Dei uma volta! Agora clique para conversar.'
        : `Sou o ${ASSISTENTE_NOME}. Clique para conversar.`,
    })
    window.requestAnimationFrame(() => {
      setReacao(tipo)
      reacaoTimer.current = window.setTimeout(() => {
        setReacao('')
        setBalao(null)
      }, 1050)
    })
  }

  function alternar() {
    if (aberto) {
      setAberto(false)
      return
    }

    reagir(Math.random() > 0.45 ? 'giro' : 'tchal')
    window.clearTimeout(abrirTimer.current)
    abrirTimer.current = window.setTimeout(() => setAberto(true), 620)
  }

  return (
    <div className={`lia-root${aberto ? ' lia-aberto' : ''}`} data-lia-root>
      {aberto && (
        <section className="lia-painel" role="dialog" aria-label={`${ASSISTENTE_NOME}, assistente do sistema`}>
          <header className="lia-topo">
            <div className="lia-mini-avatar">
              <Mascote />
            </div>
            <div className="lia-topo-texto">
              <b>{ASSISTENTE_NOME}</b>
              <span><i className="lia-online" /> assistente do sistema · online</span>
            </div>
            <button
              type="button"
              className="lia-fechar"
              onClick={() => setAberto(false)}
              aria-label="Fechar assistente"
            >
              <X size={17} />
            </button>
          </header>

          <div className="lia-mensagens">
            {mensagens.map((mensagem) => (
              <div key={mensagem.id} className={`lia-mensagem lia-de-${mensagem.de}`}>
                <div className="lia-fala">{mensagem.texto}</div>

                {mensagem.resultado?.encontrado && mensagem.resultado.guia && (
                  <div className="lia-resultado">
                    <div className="lia-resultado-topo">
                      <BookOpen size={15} />
                      <div>
                        <b>{mensagem.resultado.guia.titulo}</b>
                        <span>{mensagem.resultado.guia.subtitulo}</span>
                      </div>
                    </div>
                    <div className="lia-resultado-acoes">
                      <button
                        type="button"
                        onClick={() => setExpandido(expandido === mensagem.id ? null : mensagem.id)}
                      >
                        {expandido === mensagem.id ? 'Ocultar guia' : 'Ver guia completo'}
                      </button>
                      {mensagem.resultado.guia.rota && (
                        <button
                          type="button"
                          className="lia-acao-primaria"
                          onClick={() => irPara(mensagem.resultado.guia.rota)}
                        >
                          Ir para a tela <ExternalLink size={12} />
                        </button>
                      )}
                    </div>
                    {expandido === mensagem.id && (
                      <div className="lia-guia dark">
                        <GuiaAutoajudaView
                          guia={mensagem.resultado.guia}
                          onNavegar={irPara}
                          compacto
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {mensagens.length <= 1 && !pensando && (
              <div className="lia-sugestoes">
                <span>Experimente perguntar:</span>
                <div>
                  {SUGESTOES_ASSISTENTE.slice(0, 6).map((sugestao) => (
                    <button key={sugestao} type="button" onClick={() => enviar(sugestao)}>
                      {sugestao}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {pensando && (
              <div className="lia-mensagem lia-de-lia">
                <div className="lia-digitando" aria-label={`${ASSISTENTE_NOME} está pensando`}>
                  <span /><span /><span />
                </div>
              </div>
            )}

            <div ref={fim} />
          </div>

          <form
            className="lia-form"
            onSubmit={(evento) => {
              evento.preventDefault()
              enviar()
            }}
          >
            <input
              value={pergunta}
              onChange={(evento) => setPergunta(evento.target.value)}
              placeholder="Pergunte como usar qualquer tela..."
              aria-label="Pergunta para a assistente"
              autoFocus
            />
            <button
              type="submit"
              disabled={!pergunta.trim() || pensando}
              aria-label="Enviar pergunta"
            >
              <Send size={15} />
            </button>
          </form>

          <footer className="lia-rodape">
            Conhecimento da Autoajuda · <MarcaDesenvolvedor tamanho={13} prefixo="desenvolvido por" />
          </footer>
        </section>
      )}

      <div
        className={`lia-balao${(comBalao || reacao) && !aberto ? ' lia-balao-visivel' : ''}`}
        role="status"
        aria-live="polite"
      >
        <b>{balao?.titulo || 'Tchal!'}</b>
        <span>{balao?.detalhe || `Sou o ${ASSISTENTE_NOME}. Clique para conversar.`}</span>
      </div>

      <button
        type="button"
        className={`lia-mascote${reacao ? ` lia-reacao-${reacao}` : ''}`}
        data-lia-mascote
        onClick={alternar}
        onMouseEnter={() => setComBalao(true)}
        onMouseLeave={() => setComBalao(false)}
        onFocus={() => setComBalao(true)}
        onBlur={() => setComBalao(false)}
        aria-label={`Abrir ${ASSISTENTE_NOME}, o assistente do sistema`}
        title={`${ASSISTENTE_NOME} · assistente do sistema`}
      >
        <span className="lia-orbita" aria-hidden="true" />
        <Mascote />
        <span className="lia-faiscas" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="lia-selo" />
      </button>
    </div>
  )
}
