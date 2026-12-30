import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { supabase } from '../../lib/supabaseClient'
import { useToastHost, useEscape, useClickOutside } from './ui'
import AjudaDrawer from '../ajuda/AjudaDrawer'
import MarcaDesenvolvedor from '../marca/MarcaDesenvolvedor'
import TourBoasVindas from './TourBoasVindas'
import AvisoPeriodoTeste from './AvisoPeriodoTeste'
import AvisoMensalidade from './AvisoMensalidade'
import { EVENTO_ABRIR_TOUR } from '../../data/tourPrimeiroAcesso'

const IC = {
  dashboard: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>,
  pdv: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1.5" /><circle cx="18" cy="21" r="1.5" /><path d="M2 3h3l2.6 12.4a2 2 0 002 1.6h8.7a2 2 0 002-1.6L22 7H6" /></svg>,
  estoque: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></svg>,
  os: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M9 13h6M9 17h4" /></svg>,
  financeiro: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg>,
  saude: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 000-7.8z" /></svg>,
  crm: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></svg>,
  contratos: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M10 13a2 2 0 104 0 2 2 0 10-4 0M8 21v-2a4 4 0 018 0v2" /></svg>,
  notas: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16v16H4z" /><path d="M8 9h8M8 13h5" /></svg>,
  equipe: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /></svg>,
  admin: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  catalogo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><path d="M3 6h18M16 10a4 4 0 11-8 0" /></svg>,
  mesa: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="10" rx="2" /><path d="M8 14v6M16 14v6M3 9h18" /></svg>,
  cozinha: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 11h16v6a3 3 0 01-3 3H7a3 3 0 01-3-3v-6zM2 11h20M9 4c0 1.5 1 1.5 1 3M14 4c0 1.5 1 1.5 1 3" /></svg>,
  relatorios: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18" /><path d="M18 9l-5 5-3-3-4 4" /></svg>,
  menu: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>,
  busca: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>,
  sino: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>,
  lua: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z" /></svg>,
  sol: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  cart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1.5" /><circle cx="18" cy="21" r="1.5" /><path d="M2 3h3l2.6 12.4a2 2 0 002 1.6h8.7a2 2 0 002-1.6L22 7H6" /></svg>,
  caixa: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18" /><path d="M18 9l-5 5-3-3-4 4" /></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6L9 17l-5-5" /></svg>,
  ajuda: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01" /></svg>,
}

export default function AppShell() {
  const { user, empresa, isSuperAdmin, isOrgAdmin, signOut, verificarAcessoModulo, empresasDisponiveis, trocarEmpresa, permissoesProntas, cobranca } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [ajudaOpen, setAjudaOpen] = useState(false)
  const [orgMenuOpen, setOrgMenuOpen] = useState(false)
  const [notifList, setNotifList] = useState([])
  const [counts, setCounts] = useState({})
  const [paletteQuery, setPaletteQuery] = useState('')
  const [produtos, setProdutos] = useState([])
  const notifRef = useRef(null)
  const orgId = empresa?.id
  const { msg, show } = useToastHost()

  const podeModulo = useCallback((m) => {
    try { return verificarAcessoModulo(m) } catch { return true }
  }, [verificarAcessoModulo])

  /* ---- contadores + notificações reais ---- */
  useEffect(() => {
    if (!orgId) return
    let alive = true
    async function load() {
      try {
        const [{ data: prods }, osAg, despVenc] = await Promise.all([
          supabase.from('produtos').select('id, nome, estoque, estoque_minimo').eq('organizacao_id', orgId),
          supabase.from('ordens_servico').select('id, cliente_nome, status, data_abertura').eq('organizacao_id', orgId).in('status', ['aguardando_assinatura']),
          supabase.from('despesas').select('id, descricao, valor, data_vencimento, pago').eq('organizacao_id', orgId).eq('pago', false),
        ])
        if (!alive) return
        const criticos = (prods || []).filter((p) => Number(p.estoque) <= Number(p.estoque_minimo || 5))
        const osList = osAg || []
        const hoje = new Date().toISOString().split('T')[0]
        const venc = (despVenc || []).filter((d) => d.data_vencimento && d.data_vencimento < hoje)
        setCounts({ alertaEstoque: criticos.length, osAbertas: osList.length })
        setNotifList([
          ...criticos.slice(0, 3).map((p) => ({ ic: 'red', t: `${p.nome}: estoque baixo (${p.estoque} un.)`, meta: 'Estoque · agora' })),
          ...osList.slice(0, 2).map((o) => ({ ic: 'violet', t: `OS de ${o.cliente_nome} aguardando assinatura`, meta: 'Ordens de Serviço · ' + (o.data_abertura || '').split('T')[0] })),
          ...venc.slice(0, 2).map((d) => ({ ic: 'amber', t: `Despesa vencida: ${d.descricao || 'sem descrição'} — ${d.valor}`, meta: 'Financeiro · ' + d.data_vencimento })),
        ])
      } catch { /* silencioso */ }
    }
    load()
    return () => { alive = false }
  }, [orgId])

  /* ---- produtos para palette ---- */
  useEffect(() => {
    if (!paletteOpen || !orgId) return
    supabase.from('produtos').select('id, nome, codigo, preco, estoque').eq('organizacao_id', orgId).order('nome').limit(40)
      .then(({ data }) => setProdutos(data || []))
  }, [paletteOpen, orgId])

  /* ---- Ctrl+K / F2 / F1 / Escape ---- */
  useEscape(() => { setPaletteOpen(false); setNotifOpen(false); setMenuOpen(false) }, paletteOpen || notifOpen || menuOpen)
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setPaletteOpen(true) }
      if (e.key === 'F2' && podeModulo('pdv')) { e.preventDefault(); navigate('/pdv') }
      if (e.key === 'F1') { e.preventDefault(); setAjudaOpen((v) => !v) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [navigate, podeModulo])

  useClickOutside(notifRef, () => setNotifOpen(false), notifOpen)

  /* ---- fecha menu mobile ao trocar de rota ---- */
  useEffect(() => { setMenuOpen(false) }, [location.pathname])

  const active = (path) => location.pathname === path || (path !== '/' && location.pathname.startsWith(path))
  const pName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Usuário'
  const initials = pName.slice(0, 2).toUpperCase()
  const avClass = `av-${(initials.charCodeAt(0) % 6) + 1}`
  const cargoLabel = isSuperAdmin ? 'Super Admin' : isOrgAdmin ? 'administrador' : 'membro da equipe'

  const nav = [
    {
      group: 'Operação', items: [
        { to: '/', label: 'Dashboard', ic: IC.dashboard, mod: 'dashboard' },
        { to: '/pdv', label: 'PDV', ic: IC.pdv, mod: 'pdv', live: true },
        { to: '/produtos', label: 'Produtos & Estoque', ic: IC.estoque, mod: 'estoque', count: counts.alertaEstoque, countCls: 'count alert', countIf: true },
        { to: '/ordens-servico', label: 'Ordens de Serviço', ic: IC.os, mod: 'ordens_servico', count: counts.osAbertas, countCls: 'count', countIf: true },
      ],
    },
    {
      group: 'Financeiro & CRM', items: [
        { to: '/financeiro', label: 'Financeiro', ic: IC.financeiro, mod: 'financeiro' },
        { to: '/saude', label: 'Saúde Financeira', ic: IC.saude, mod: 'saude' },
        { to: '/crm/clientes', label: 'CRM', ic: IC.crm, mod: 'crm' },
        { to: '/contratos', label: 'Contratos', ic: IC.contratos, mod: 'contratos' },
        { to: '/notas-fiscais', label: 'Notas Fiscais', ic: IC.notas, mod: 'notas' },
      ],
    },
    {
      group: 'Gestão', items: [
        { to: '/equipe', label: 'Equipe & Permissões', ic: IC.equipe, mod: 'equipe' },
        { to: '/configuracoes/pagamentos', label: 'Pagamentos e Pix', ic: IC.financeiro, mod: 'pagamentos' },
        { to: '/admin', label: 'Super Admin', ic: IC.admin, mod: null, onlySA: true, badgeSA: true },
      ],
    },
    {
      group: 'Atendimento', items: [
        { to: '/caixa', label: 'Caixa', ic: IC.cart, mod: 'caixa' },
        { to: '/pedidos', label: 'Catálogo & Pedidos', ic: IC.catalogo, mod: 'pedidos' },
        { to: '/mesas', label: 'Mesas & QR', ic: IC.mesa, mod: 'mesas' },
        { to: '/cozinha', label: 'Cozinha', ic: IC.cozinha, mod: 'cozinha' },
      ],
    },
    {
      group: 'Relatórios e ajuda', items: [
        { to: '/relatorios', label: 'Relatórios', ic: IC.relatorios, mod: 'relatorios' },
        { to: '/ajuda', label: 'Autoajuda (Prints)', ic: IC.ajuda, mod: null },
      ],
    },
  ]

  const paletteItems = useMemo(() => {
    const navItems = nav.flatMap((g) => g.items.filter((i) => (!i.onlySA || isSuperAdmin) && (!i.mod || podeModulo(i.mod))).map((i) => ({ type: 'nav', to: i.to, label: i.label, sub: g.group, ic: i.ic })))
    const acoes = [
      { type: 'nav', to: '/pdv', label: 'Abrir PDV', sub: 'Ação · F2', ic: IC.cart },
      { type: 'nav', to: '/perfil', label: 'Meu perfil', sub: 'Ação', ic: IC.check },
      { type: 'nav', to: '/assinatura', label: 'Assinatura e plano', sub: 'Ação', ic: IC.caixa },
      { type: 'tour', to: null, label: 'Ver tour de boas-vindas', sub: 'Ação', ic: IC.ajuda },
    ]
    const prods = produtos.map((p) => ({ type: 'produto', to: '/produtos', label: p.nome, sub: `Produto · ${p.codigo || 's/ código'} · ${p.estoque} un.`, ic: IC.estoque }))
    const q = paletteQuery.trim().toLowerCase()
    const all = [...navItems, ...acoes.filter((i) => i.to !== '/pdv' || podeModulo('pdv')), ...(podeModulo('estoque') ? prods : [])]
    if (!q) return all.slice(0, 14)
    return all.filter((i) => (i.label + ' ' + (i.sub || '')).toLowerCase().includes(q)).slice(0, 14)
  }, [paletteQuery, produtos, isSuperAdmin, podeModulo])

  function goItem(item) {
    setPaletteOpen(false)
    setPaletteQuery('')
    if (item.type === 'tour') { window.dispatchEvent(new Event(EVENTO_ABRIR_TOUR)); return }
    navigate(item.to)
  }

  return (
    <div className="lsys-v2">
      <div className="app">
        {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
        <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
          <div className="brand-logo">
            <div className="brand-mark">L</div>
            <div className="brand-name" style={{ fontSize: '1.1rem' }}>L-ESTOQUE <span>PRO</span></div>
          </div>
          <nav className="side-nav">
            {nav.map((g) => {
              const items = g.items.filter((i) => (!i.onlySA || isSuperAdmin) && (!i.mod || podeModulo(i.mod)))
              if (!items.length) return null
              return (
                <div key={g.group}>
                  <div className="side-label">{g.group}</div>
                  {items.map((i) => (
                    <button key={i.to} className={`side-item${active(i.to) ? ' active' : ''}`} onClick={() => navigate(i.to)}>
                      {i.ic}
                      {i.label}
                      {i.live ? <span className="count live">ao vivo</span> : null}
                      {i.countIf && i.count ? <span className={i.countCls}>{i.count}</span> : null}
                      {i.badgeSA ? <span className="badge b-amber" style={{ marginLeft: 'auto' }}>SA</span> : null}
                    </button>
                  ))}
                </div>
              )
            })}
          </nav>
          <div className="side-org" style={{ position: 'relative' }} onClick={() => isSuperAdmin && empresasDisponiveis?.length > 1 && setOrgMenuOpen(!orgMenuOpen)}>
            <div className="org-mark">{(empresa?.nome || empresa?.razao_social || 'EM').slice(0, 2).toUpperCase()}</div>
            <div>
              <b>{empresa?.nome || empresa?.razao_social || 'Minha empresa'}</b>
              <span>Plano {(empresa?.plano || 'PRO').toUpperCase()}</span>
            </div>
            <svg style={{ marginLeft: 'auto', width: 13, height: 13, color: 'var(--muted)' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
            {orgMenuOpen && (
              <div
                style={{ position: 'absolute', bottom: 'calc(100% + 8px)', left: 10, right: 10, zIndex: 50, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 10, padding: 6, maxHeight: 240, overflowY: 'auto', boxShadow: '0 12px 32px rgba(0,0,0,.5)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ fontSize: '.62rem', letterSpacing: '.08em', color: 'var(--muted)', padding: '6px 8px 4px', textTransform: 'uppercase' }}>Trocar empresa</div>
                {(empresasDisponiveis || []).map((e) => (
                  <button
                    key={e.id}
                    style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 8, padding: '7px 8px', fontSize: '.78rem', color: e.id === empresa?.id ? 'var(--accent-2)' : 'var(--text-dim)', borderRadius: 6, background: e.id === empresa?.id ? 'var(--accent-soft)' : 'transparent', cursor: 'pointer', border: 'none' }}
                    onClick={async () => { setOrgMenuOpen(false); try { await trocarEmpresa(e.id); show(`Empresa: ${e.nome}`); } catch (err) { show('Erro: ' + err.message) } }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: 3, marginTop: 5, background: e.id === empresa?.id ? 'var(--accent-2)' : 'var(--muted)', flexShrink: 0 }} />
                    {e.nome || e.razao_social}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="side-credit">
            <MarcaDesenvolvedor tamanho={15} prefixo="Desenvolvido por" />
          </div>
        </aside>

        <div className="main-col">
          <header className="topbar" style={{ position: 'relative' }}>
            <button className="icon-btn menu-btn" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
              {IC.menu}
            </button>
            <div className="global-search" onClick={() => setPaletteOpen(true)} role="button" aria-label="Buscar telas, produtos e ações">
              {IC.busca}
              <span className="gs-texto">Buscar produtos, clientes, OS…</span>
              <span className="kbd" style={{ marginLeft: 'auto' }}>Ctrl K</span>
            </div>
            <div className="topbar-right">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                title="Abrir Autoajuda desta tela (F1)"
                onClick={() => setAjudaOpen(true)}
              >
                {IC.ajuda} <span className="btn-label">Ajuda</span>
              </button>
              {podeModulo('pdv') && (
                <button className="btn btn-green btn-sm" onClick={() => navigate('/pdv')}>
                  {IC.cart} <span className="btn-label">Abrir PDV</span>
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
                aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              >
                {theme === 'dark' ? IC.sol : IC.lua}
              </button>
              <div style={{ position: 'relative' }} ref={notifRef}>
                <button className="icon-btn" onClick={() => setNotifOpen((v) => !v)}>
                  {IC.sino}
                  {notifList.length > 0 && <span className="dot" />}
                </button>
                {notifOpen && (
                  <div className="notif-pop">
                    <div className="nh">
                      <b>Notificações</b>
                      <button className="modal-close" onClick={() => setNotifOpen(false)} style={{ width: 'auto', padding: '0 6px' }}>✕</button>
                    </div>
                    {notifList.length === 0 && (
                      <div className="notif-item"><p>Nada por aqui. Tudo sob controle. 🎉</p></div>
                    )}
                    {notifList.map((n, idx) => (
                      <div className={`notif-item${idx === 0 ? ' unread' : ''}`} key={idx}>
                        <div className={`n-ic n-${n.ic}`}>
                          {n.ic === 'red' ? '!' : n.ic === 'amber' ? '$' : '✓'}
                        </div>
                        <div>
                          <p>{n.t}</p>
                          <div className="tl-meta">{n.meta}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button className="topbar-user" onClick={() => navigate('/perfil')}>
                <div className={`avatar ${avClass}`}>{initials}</div>
                <div className="who">
                  <b>{pName}</b>
                  <span>{cargoLabel}</span>
                </div>
              </button>
              <button className="btn btn-ghost btn-sm" onClick={async () => { await signOut(); navigate('/login', { replace: true }) }}>Sair</button>
            </div>
          </header>

          <main className="content">
            <AvisoPeriodoTeste empresa={empresa} visivel={isOrgAdmin || isSuperAdmin} />
            {!isSuperAdmin && <AvisoMensalidade key={empresa?.id || "sem"} cobranca={cobranca} empresa={empresa} />}
            <Outlet />
          </main>
        </div>
      </div>

      {paletteOpen && (
        <div className="palette-wrap" onClick={(e) => { if (e.target === e.currentTarget) setPaletteOpen(false) }}>
          <div className="palette">
            <div className="palette-input">
              {IC.busca}
              <input autoFocus value={paletteQuery} onChange={(e) => setPaletteQuery(e.target.value)} placeholder="Buscar telas, ações e produtos…" />
              <span className="kbd">ESC</span>
            </div>
            <div className="palette-list">
              {paletteItems.length === 0 && <div className="palette-item"><b>Nenhum resultado</b></div>}
              {paletteItems.map((i, idx) => (
                <div className="palette-item" key={idx} onClick={() => goItem(i)}>
                  <div className="pi-ic">{i.ic}</div>
                  <div>
                    <b>{i.label}</b>
                    <span className="pi-sub">{i.sub}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <AjudaDrawer open={ajudaOpen} onClose={() => setAjudaOpen(false)} />
      {permissoesProntas && empresa && <TourBoasVindas key={user?.id || 'anon'} userId={user?.id} podeModulo={podeModulo} isOrgAdmin={isOrgAdmin || isSuperAdmin} />}
      <div className={`toast${show ? ' show' : ''}`}>{msg}</div>
    </div>
  )
}
