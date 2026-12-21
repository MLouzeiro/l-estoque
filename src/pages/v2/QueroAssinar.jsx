import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MODULOS_ADMIN, solicitarAdesao } from '../../services/adminService'

const SEGMENTOS = ['Lanchonete / restaurante', 'Loja / varejo', 'Prestação de serviços', 'Oficina / assistência técnica', 'Saúde / laboratório', 'Outro']
const VAZIO = { nome: '', email: '', telefone: '', empresa: '', documento: '', segmento: '', mensagem: '', modulos: ['pdv', 'estoque'] }

// Página pública: o interessado deixa os dados e o Super Admin vê em Admin → Solicitações de adesão.
export default function QueroAssinar() {
  const [form, setForm] = useState(VAZIO)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)
  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value })
  const alternar = (id) => setForm({ ...form, modulos: form.modulos.includes(id) ? form.modulos.filter((m) => m !== id) : [...form.modulos, id] })

  async function enviar(e) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      await solicitarAdesao(form)
      setEnviado(true)
      setForm(VAZIO)
    } catch (err) {
      setErro(err.message)
    } finally { setEnviando(false) }
  }

  return (
    <div className="lsys-v2" style={{ minHeight: '100vh', padding: '32px 16px' }}>
      <div className="card" style={{ maxWidth: 720, margin: '0 auto', padding: 24 }}>
        <div className="brand-logo" style={{ marginBottom: 16 }}>
          <div className="brand-mark">L</div>
          <div className="brand-name">L-ESTOQUE <span>PRO</span></div>
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '1.6rem' }}>Quero usar o L-Sistema na minha empresa</h1>
        <p style={{ color: 'var(--muted)', marginTop: 0 }}>Conte um pouco sobre o seu negócio. Entramos em contato para liberar o acesso com os módulos que você precisa.</p>

        {enviado ? (
          <div role="status" style={{ padding: 18, borderRadius: 12, background: 'rgba(16,185,129,.12)', marginTop: 12 }}>
            <b>Pedido recebido!</b>
            <p style={{ margin: '6px 0 0' }}>Em breve entraremos em contato pelo e-mail ou telefone informado.</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setEnviado(false)}>Enviar outro</button>
              <Link className="btn btn-primary" to="/login">Ir para o login</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={enviar} style={{ display: 'grid', gap: 14, marginTop: 12 }}>
            <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
              <div className="field"><label htmlFor="qa-nome">Seu nome *</label><input id="qa-nome" required maxLength={120} value={form.nome} onChange={set('nome')} /></div>
              <div className="field"><label htmlFor="qa-email">E-mail *</label><input id="qa-email" type="email" required maxLength={160} value={form.email} onChange={set('email')} /></div>
              <div className="field"><label htmlFor="qa-tel">WhatsApp / telefone</label><input id="qa-tel" inputMode="tel" maxLength={30} value={form.telefone} onChange={set('telefone')} /></div>
              <div className="field"><label htmlFor="qa-emp">Nome da empresa</label><input id="qa-emp" maxLength={160} value={form.empresa} onChange={set('empresa')} /></div>
              <div className="field"><label htmlFor="qa-doc">CNPJ / CPF</label><input id="qa-doc" maxLength={30} value={form.documento} onChange={set('documento')} /></div>
              <div className="field">
                <label htmlFor="qa-seg">Segmento</label>
                <select id="qa-seg" value={form.segmento} onChange={set('segmento')}>
                  <option value="">Escolha</option>
                  {SEGMENTOS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ fontWeight: 600, marginBottom: 8 }}>O que você quer usar?</legend>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 8 }}>
                {MODULOS_ADMIN.filter((m) => m.id !== 'dashboard').map((m) => (
                  <label key={m.id} className="chip" style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.modulos.includes(m.id)} onChange={() => alternar(m.id)} /> {m.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="field"><label htmlFor="qa-msg">Mensagem</label><textarea id="qa-msg" rows={3} maxLength={1000} value={form.mensagem} onChange={set('mensagem')} placeholder="Ex.: tenho uma lanchonete com 8 mesas e delivery" /></div>
            {erro && <div role="alert" style={{ color: '#ef4444', fontWeight: 600 }}>{erro}</div>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <Link to="/login">Já sou cliente</Link>
              <button className="btn btn-primary" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
