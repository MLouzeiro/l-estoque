import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PLANOS_VENDA, validarCadastroAssinatura, linkWhatsApp } from '../cobranca'
import { assinarPlano, criarMinhaEmpresa, listarPlanosVenda } from '../cobrancaService'
import { useAuth } from '../../../contexts/AuthContext'
import { supabase } from '../../../lib/supabaseClient'

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const VAZIO = { nome: '', email: '', telefone: '', empresa: '', documento: '', senha: '', plano: 'food' }

// Página pública de contratação: o cliente escolhe o plano, cria a conta e entra na hora,
// com 7 dias grátis. A primeira mensalidade vence no fim do teste (046: autoassinar_plano).
export default function QueroAssinar() {
  const { user, semEmpresa, empresa } = useAuth()
  const logado = !!user && semEmpresa
  const jaTemEmpresa = !!user && !!empresa
  const [planos, setPlanos] = useState(PLANOS_VENDA)
  const [form, setForm] = useState(() => {
    const p = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plano') : null
    return { ...VAZIO, plano: PLANOS_VENDA.some((x) => x.slug === p) ? p : VAZIO.plano }
  })
  const [erros, setErros] = useState({})
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [whats, setWhats] = useState('')

  useEffect(() => {
    listarPlanosVenda().then(setPlanos).catch(() => {})
    supabase.from('plataforma_config').select('whatsapp_suporte').eq('id', 1).maybeSingle()
      .then(({ data }) => setWhats(data?.whatsapp_suporte || '')).catch(() => {})
  }, [])

  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value })
  const escolhido = planos.find((p) => p.slug === form.plano) || planos[0]

  function escolher(slug) {
    setForm({ ...form, plano: slug })
    document.getElementById('assinar-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    const v = validarCadastroAssinatura(form, { logado })
    setErros(v)
    if (Object.keys(v).length) return
    setEnviando(true)
    try {
      const r = logado
        ? { pronto: true, ...(await criarMinhaEmpresa({ plano: form.plano, empresa: form.empresa, documento: form.documento, telefone: form.telefone })) }
        : await assinarPlano(form)
      setResultado(r)
      if (r.pronto) setTimeout(() => { window.location.href = '/' }, 1200)
    } catch (err) {
      setErro(err.message)
    } finally { setEnviando(false) }
  }

  const campo = (id, rotulo, props = {}) => (
    <div className="field">
      <label htmlFor={`as-${id}`}>{rotulo}</label>
      <input id={`as-${id}`} value={form[id]} onChange={set(id)} aria-invalid={!!erros[id]} {...props} />
      {erros[id] && <small style={{ color: '#ef4444', fontWeight: 600 }}>{erros[id]}</small>}
    </div>
  )

  return (
    <div className="lsys-v2" style={{ minHeight: '100vh', padding: '28px 16px 48px' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto', display: 'grid', gap: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="brand-logo"><div className="brand-mark">L</div><div className="brand-name">L-SISTEMA</div></div>
          <Link to="/login" style={{ fontWeight: 700 }}>Já sou cliente · Entrar</Link>
        </div>

        <div style={{ textAlign: 'center', display: 'grid', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 3vw, 2.4rem)' }}>Escolha o plano da sua empresa</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>7 dias grátis com tudo liberado. Sem cartão. Depois, pague por Pix todo mês.</p>
        </div>

        <div id="assinar-planos" style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
          {planos.map((p) => {
            const ativo = p.slug === form.plano
            return (
              <div key={p.slug} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8, border: ativo ? '2px solid var(--primary, #7c3aed)' : undefined }}>
                {p.destaque && <span className="chip" style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 800 }}>MAIS ESCOLHIDO</span>}
                <b style={{ fontSize: 18 }}>{p.nome}</b>
                <span style={{ color: 'var(--muted)', fontSize: 13 }}>{p.publico}</span>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{brl(p.valor)}<small style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>/mês</small></span>
                <small style={{ color: 'var(--muted)' }}>ou {brl(p.valorAnual ?? p.valor * 10)}/ano (2 meses grátis)</small>
                <ul style={{ margin: '4px 0 8px', paddingLeft: 18, fontSize: 13, display: 'grid', gap: 4 }}>
                  {p.itens.map((i) => <li key={i}>{i}</li>)}
                </ul>
                <button type="button" className={`btn ${ativo ? 'btn-primary' : 'btn-ghost'}`} style={{ marginTop: 'auto', minHeight: 44 }} onClick={() => escolher(p.slug)} aria-pressed={ativo}>
                  {ativo ? 'Plano escolhido' : 'Testar 7 dias grátis'}
                </button>
              </div>
            )
          })}
        </div>

        <div id="assinar-form" className="card" style={{ padding: 22, display: 'grid', gap: 22, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
          {jaTemEmpresa && !resultado ? (
            <div role="status" style={{ gridColumn: '1 / -1', padding: 18 }}>
              <b>Você já entrou com a empresa {empresa.nome}.</b>
              <p style={{ margin: '6px 0 10px' }}>Para trocar de plano, fale com o atendimento. Para abrir outra empresa, saia e crie uma conta com outro e-mail.</p>
              <Link className="btn btn-primary" to="/">Voltar ao sistema</Link>
            </div>
          ) : resultado ? (
            <div role="status" style={{ gridColumn: '1 / -1', padding: 18, borderRadius: 12, background: 'rgba(16,185,129,.12)' }}>
              {resultado.pronto ? (
                <><b>Pronto! Sua empresa foi criada.</b><p style={{ margin: '6px 0 0' }}>Teste grátis até {new Date(`${resultado.trial_fim}T12:00:00`).toLocaleDateString('pt-BR')}. Abrindo o sistema…</p></>
              ) : (
                <><b>Conta criada! Confirme o seu e-mail.</b><p style={{ margin: '6px 0 0' }}>Abra o link que enviamos para {form.email} e depois entre pelo login: a empresa é criada no primeiro acesso.</p>
                  <Link className="btn btn-primary" to="/login" style={{ marginTop: 10, display: 'inline-flex' }}>Ir para o login</Link></>
              )}
            </div>
          ) : (
            <form onSubmit={enviar} noValidate style={{ display: 'grid', gap: 12 }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.12em', color: 'var(--muted)' }}>
                PLANO ESCOLHIDO · {escolhido?.nome?.toUpperCase()} · {brl(escolhido?.valor)}/MÊS
              </span>
              <h2 style={{ margin: 0, fontSize: 22 }}>{logado ? 'Crie sua empresa e comece o teste' : 'Crie sua conta e comece o teste'}</h2>
              {logado && <small style={{ color: 'var(--muted)' }}>Você já entrou como {user.email}. Falta só a empresa.</small>}
              <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                {!logado && campo('nome', 'Seu nome', { maxLength: 120, autoComplete: 'name' })}
                {campo('telefone', 'WhatsApp com DDD', { maxLength: 30, inputMode: 'tel', autoComplete: 'tel' })}
                {!logado && campo('email', 'E-mail', { type: 'email', maxLength: 160, autoComplete: 'email' })}
                {campo('empresa', 'Nome da empresa', { maxLength: 160, autoComplete: 'organization' })}
                {campo('documento', 'CPF ou CNPJ (opcional)', { maxLength: 20, inputMode: 'numeric' })}
                {!logado && campo('senha', 'Crie uma senha (mín. 8)', { type: 'password', maxLength: 72, autoComplete: 'new-password' })}
              </div>
              {erro && <div role="alert" style={{ color: '#ef4444', fontWeight: 700 }}>{erro}</div>}
              <button id="assinar-enviar" className="btn btn-primary" type="submit" disabled={enviando} style={{ minHeight: 50, fontSize: 16 }}>
                {enviando ? 'Criando sua empresa…' : 'Começar 7 dias grátis'}
              </button>
              <small style={{ color: 'var(--muted)' }}>Ao continuar você concorda em receber o lembrete da mensalidade por e-mail e WhatsApp.</small>
            </form>
          )}
          {!resultado && !jaTemEmpresa && (
            <div style={{ display: 'grid', gap: 10, alignContent: 'start', fontSize: 14 }}>
              <b style={{ fontSize: 16 }}>Como funciona</b>
              <span><b>1.</b> Você entra na hora, com todos os módulos liberados por 7 dias.</span>
              <span><b>2.</b> Antes do fim do teste aparece o aviso da primeira mensalidade, com Pix para pagar.</span>
              <span><b>3.</b> Pagou, continua no plano escolhido. Não pagou, o acesso pausa depois do prazo, sem perder os dados.</span>
              <span><b>4.</b> Troque de plano ou cancele quando quiser, sem multa.</span>
              {whats && (
                <a href={linkWhatsApp(whats, 'Olá! Quero saber mais sobre o L-Sistema.')} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>
                  Prefere falar antes? Chame no WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
