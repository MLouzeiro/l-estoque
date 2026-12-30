import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MODULOS_ADMIN, listarPrecosModulos } from '../adminService'
import { PLANOS_VENDA } from '../cobranca'
import { listarPlanosVenda } from '../cobrancaService'
import VitrineSistemas from './VitrineSistemas'
import { calcularMensalidade } from '../precificacao'
import MarcaDesenvolvedor from '../../../components/marca/MarcaDesenvolvedor'
import FluxoLoja from '../../../components/v2/FluxoLoja'

const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const DESCRICOES = {
  estoque: 'Produtos, lotes, validade e alerta de estoque baixo.',
  pdv: 'Caixa rápido com balcão, viagem, mesa, comanda e delivery.',
  financeiro: 'Contas a pagar e receber, fluxo de caixa e conciliação.',
  catalogo: 'Cardápio online, QR Code nas mesas e tela da cozinha ao vivo.',
  ordens_servico: 'Abertura, acompanhamento e assinatura digital de OS.',
  crm: 'Clientes, oportunidades e tarefas da equipe comercial.',
  contratos: 'Contratos recorrentes com cobrança e relatórios.',
  relatorios: 'Vendas, estoque e financeiro em relatórios prontos.',
}

// Página pública da raiz "/" para quem não está logado.
export default function Apresentacao() {
  const [planos, setPlanos] = useState(PLANOS_VENDA)
  const [precos, setPrecos] = useState([])
  const [escolhidos, setEscolhidos] = useState(['pdv', 'estoque'])

  useEffect(() => {
    listarPlanosVenda().then(setPlanos).catch(() => {})
    listarPrecosModulos().then((l) => setPrecos(l.some((p) => p.semTabela) ? [] : l)).catch(() => {})
  }, [])

  const temPersonalizado = precos.length > 0
  const simulado = calcularMensalidade({ plano: null, modulos: escolhidos, precos })
  const alternar = (id) => setEscolhidos((l) => (l.includes(id) ? l.filter((m) => m !== id) : [...l, id]))
  const precoDe = (id) => precos.find((p) => p.modulo === id)?.preco_mensal

  return (
    <div className="lsys-v2" style={{ minHeight: '100vh' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px max(4vw,16px)', flexWrap: 'wrap' }}>
        <div className="brand-logo">
          <div className="brand-mark">L</div>
          <div className="brand-name">L-ESTOQUE <span>PRO</span></div>
        </div>
        <nav style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn btn-ghost" href="#sistemas">Sistemas</a>
          <a className="btn btn-ghost" href="#como-funciona">Como funciona</a>
          <a className="btn btn-ghost" href="#modulos">Módulos</a>
          <a className="btn btn-ghost" href="#planos">Planos</a>
          <Link className="btn btn-ghost" to="/login">Entrar</Link>
          <Link className="btn btn-primary" to="/quero-assinar">Quero assinar</Link>
        </nav>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 32, alignItems: 'center', padding: '40px max(4vw,16px) 56px', maxWidth: 1240, margin: '0 auto' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(32px,5vw,52px)', lineHeight: 1.05, margin: '0 0 16px' }}>Estoque, caixa, financeiro e pedidos no mesmo sistema</h1>
          <p style={{ fontSize: 17, color: 'var(--muted)', maxWidth: '60ch', margin: '0 0 24px' }}>
            Para lojas, lanchonetes, prestadores de serviço e oficinas. Você contrata só os módulos que usa e a equipe acessa de qualquer lugar.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link className="btn btn-primary" to="/quero-assinar" style={{ padding: '14px 20px' }}>Testar 7 dias grátis</Link>
            <a className="btn btn-ghost" href="#sistemas" style={{ padding: '14px 20px' }}>Ver as telas</a>
            <Link className="btn btn-ghost" to="/login" style={{ padding: '14px 20px' }}>Já sou cliente</Link>
          </div>
        </div>
        <div className="card" aria-hidden="true" style={{ padding: 18, display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
            {[['Vendas hoje', 'R$ 2.480'], ['Pedidos na cozinha', '7'], ['Estoque baixo', '3']].map(([k, v]) => (
              <div key={k} className="card kpi" style={{ padding: 12 }}><div className="k-label" style={{ fontSize: 12 }}>{k}</div><div className="k-value" style={{ fontSize: 22 }}>{v}</div></div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120, padding: '0 4px' }}>
            {[38, 52, 45, 70, 62, 88, 76].map((h, i) => <div key={i} style={{ flex: 1, height: `${h}%`, borderRadius: 6, background: 'linear-gradient(180deg,#8b5cf6,#6d28d9)' }} />)}
          </div>
          <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
            {[['Mesa 4', 'Em preparo'], ['Senha 012', 'Pronto'], ['Delivery #A1F3', 'Saiu para entrega']].map(([a, b]) => (
              <div key={a} style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 6 }}><b>{a}</b><span style={{ color: 'var(--muted)' }}>{b}</span></div>
            ))}
          </div>
          <small style={{ color: 'var(--muted)' }}>Ilustração com dados de exemplo</small>
        </div>
      </section>

      <VitrineSistemas planos={planos} />

      <section id="como-funciona" style={{ padding: '24px max(4vw,16px) 8px', maxWidth: 1240, margin: '0 auto' }}>
        <FluxoLoja
          id="apresentacao-fluxo"
          titulo="Veja como sua loja funcionaria"
          subtitulo="Escolha o tipo de negócio e como o pedido chega. Cada passo mostra quem faz o quê e em que tela do sistema."
        />
      </section>

      <section id="modulos" style={{ padding: '40px max(4vw,16px)', maxWidth: 1240, margin: '0 auto' }}>
        <h2 style={{ fontSize: 32, margin: '0 0 20px' }}>Módulos que você liga conforme precisa</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 14 }}>
          {MODULOS_ADMIN.filter((m) => DESCRICOES[m.id]).map((m) => (
            <div key={m.id} className="card" style={{ padding: 16 }}>
              <b style={{ fontSize: 17 }}>{m.label}</b>
              <p style={{ color: 'var(--muted)', margin: '6px 0 0' }}>{DESCRICOES[m.id]}</p>
              {precoDe(m.id) > 0 && <p style={{ margin: '8px 0 0', fontWeight: 700 }}>{brl(precoDe(m.id))}/mês avulso</p>}
            </div>
          ))}
        </div>
      </section>

      <section id="planos" style={{ padding: '40px max(4vw,16px) 56px', maxWidth: 1240, margin: '0 auto' }}>
        <h2 style={{ fontSize: 32, margin: '0 0 20px' }}>Planos</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 14 }}>
          {planos.map((p) => (
            <div key={p.slug} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, border: p.destaque ? '2px solid #8b5cf6' : undefined }}>
              {p.destaque && <span className="chip" style={{ alignSelf: 'flex-start', fontSize: 11, fontWeight: 800 }}>MAIS ESCOLHIDO</span>}
              <b style={{ fontSize: 20 }}>{p.nome}</b>
              <span style={{ color: 'var(--muted)' }}>{p.publico}</span>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{brl(p.valor)}<small style={{ fontSize: 14, color: 'var(--muted)' }}>/mês</small></div>
              <small style={{ color: 'var(--muted)' }}>ou {brl(p.valorAnual ?? p.valor * 10)}/ano (2 meses grátis)</small>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)' }}>
                {p.itens.map((i) => <li key={i}>{i}</li>)}
              </ul>
              <Link className="btn btn-primary" to={'/quero-assinar?plano=' + p.slug} style={{ marginTop: 'auto', justifyContent: 'center' }}>Testar 7 dias grátis</Link>
            </div>
          ))}
          {temPersonalizado && (
            <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, border: '2px solid #8b5cf6' }}>
              <b style={{ fontSize: 20 }}>Monte o seu</b>
              <span style={{ color: 'var(--muted)' }}>Escolha os módulos e veja o valor na hora.</span>
              <div style={{ display: 'grid', gap: 6 }}>
                {precos.filter((p) => p.preco_mensal > 0).map((p) => (
                  <label key={p.modulo} style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 32 }}>
                    <input type="checkbox" checked={escolhidos.includes(p.modulo)} onChange={() => alternar(p.modulo)} />
                    <span style={{ flex: 1 }}>{MODULOS_ADMIN.find((m) => m.id === p.modulo)?.label || p.nome}</span>
                    <small style={{ color: 'var(--muted)' }}>{brl(p.preco_mensal)}</small>
                  </label>
                ))}
              </div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{brl(simulado.total)}<small style={{ fontSize: 14, color: 'var(--muted)' }}>/mês</small></div>
              <Link className="btn btn-primary" to="/quero-assinar" style={{ marginTop: 'auto', justifyContent: 'center' }}>Quero assim</Link>
            </div>
          )}
        </div>
      </section>

      <footer style={{ padding: '24px max(4vw,16px)', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <MarcaDesenvolvedor tamanho={18} prefixo="Desenvolvido por" />
        <div style={{ display: 'flex', gap: 14 }}>
          <Link to="/login">Entrar</Link>
          <Link to="/quero-assinar">Quero assinar</Link>
        </div>
      </footer>
    </div>
  )
}
