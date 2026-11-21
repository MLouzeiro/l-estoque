// Aba Consultor — chat com motor de regras determinístico (não é IA generativa).
// Histórico persistido em saude_conversas / saude_mensagens.
import { useEffect, useRef, useState } from 'react'
import { Badge, Card, toast } from '../../../components/v2/ui'
import { gerarResposta, sugestoesIniciais } from '../../../utils/saudeConsultor'
import * as saudeService from '../../../services/saudeService'
import { useAuth } from '../../../contexts/AuthContext'

const AVISO = 'Respostas automáticas baseadas em regras sobre seus próprios dados. Este módulo NÃO é IA generativa e não substitui consultoria financeira profissional.'

export default function SaudeConsultor({ espaco, ctx, analise, pronto, irPara }) {
  const { user } = useAuth()
  const [conversaId, setConversaId] = useState(null)
  const [mensagens, setMensagens] = useState([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const fimRef = useRef(null)
  const empresa = espaco?.tipo === 'empresarial'

  useEffect(() => {
    if (empresa) { setConversaId(null); setMensagens([]); return }
    if (!pronto || !espaco || !user) return
    let alive = true
    ;(async () => {
      try {
        const lista = await saudeService.listarConversas(espaco.id)
        let conv = lista[0]
        if (!conv) conv = await saudeService.criarConversa(espaco.id, 'Consultor')
        if (!alive) return
        setConversaId(conv.id)
        setMensagens(await saudeService.listarMensagens(conv.id))
      } catch (e) { toast('Erro no consultor: ' + e.message) }
    })()
    return () => { alive = false }
  }, [espaco?.id, pronto, user]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fimRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [mensagens])

  async function enviar(pergunta) {
    const perguntaTxt = (pergunta ?? texto).trim()
    if (!perguntaTxt || enviando || !ctx) return
    setTexto(''); setEnviando(true)
    try {
      const resposta = gerarResposta(perguntaTxt, ctx, analise)
      if (!conversaId) {
        const base = Date.now()
        setMensagens((m) => [
          ...m,
          { id: `local-u-${base}`, papel: 'usuario', conteudo: perguntaTxt },
          { id: `local-a-${base}`, papel: 'assistente', conteudo: resposta },
        ])
        return
      }
      const mUser = await saudeService.registrarMensagem(conversaId, 'usuario', perguntaTxt)
      setMensagens((m) => [...m, mUser])
      const mBot = await saudeService.registrarMensagem(conversaId, 'assistente', resposta)
      setMensagens((m) => [...m, mBot])
    } catch (e) { toast('Erro: ' + e.message) } finally { setEnviando(false) }
  }

  if (!pronto) return null

  return (
    <div>
      <Badge color="gray">{AVISO}</Badge>
      {empresa && <Badge color="gray">Modo empresa: conversa apenas nesta sessão (não persistida)</Badge>}

      {analise && (
        <Card style={{ margin: '10px 0', padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <b>Contexto que o consultor está usando</b>
            <button className="btn btn-ghost btn-sm" onClick={() => irPara?.('alertas')}>Ver alertas →</button>
          </div>
          <div style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>
            Dados até {analise.proveniencia.ultimaMovimentacao || '—'} · projeção de 6 meses: {analise.fluxo.rows.length && analise.fluxo.rows[analise.fluxo.rows.length - 1].saldoProjetado < 0 ? 'saldo negativo no horizonte' : 'sem saldo negativo no horizonte'}.
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {(analise.recomendacoes || []).slice(0, 3).map((r) => (
              <button key={r.chave} className="btn btn-ghost btn-sm" disabled={enviando}
                onClick={() => enviar(`Sobre "${r.titulo}": ${r.motivo} O que devo fazer primeiro?`)}>
                {r.titulo}
              </button>
            ))}
            {(analise.recomendacoes || []).length === 0 && <small style={{ opacity: 0.6 }}>Nenhuma recomendação prioritária agora.</small>}
          </div>
        </Card>
      )}

      <div className="card" style={{ margin: '10px 0', padding: 14, maxHeight: 420, overflowY: 'auto', display: 'grid', gap: 8 }}>
        {mensagens.length === 0 && <p style={{ opacity: 0.7 }}>Pergunte algo sobre seu dinheiro — dívidas, reserva, gastos ou score. Sugestões abaixo.</p>}
        {mensagens.map((m) => (
          <div key={m.id} style={{ justifySelf: m.papel === 'usuario' ? 'end' : 'start', maxWidth: '85%', whiteSpace: 'pre-wrap' }}>
            <div className="card" style={{ padding: '8px 12px', background: m.papel === 'usuario' ? 'var(--accent-soft, rgba(59,130,246,.12))' : undefined }}>
              {m.conteudo}
            </div>
          </div>
        ))}
        {enviando && <div style={{ opacity: 0.6 }}>Pensando…</div>}
        <div ref={fimRef} />
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {sugestoesIniciais().map((s) => (
          <button key={s} className="btn btn-ghost btn-sm" onClick={() => enviar(s)} disabled={enviando}>{s}</button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        <input className="inp" placeholder="Digite sua pergunta…" value={texto}
          onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()}
          disabled={enviando} />
        <button className="btn btn-primary" onClick={() => enviar()} disabled={enviando || !texto.trim()}>Enviar</button>
      </div>
    </div>
  )
}
