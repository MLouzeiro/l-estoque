import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Badge, toast } from '../../../components/v2/ui'
import { obterUsoEmpresas } from '../adminService'
import {
  ROTULO_MODULO_USO, ROTULO_NIVEL_USO, SITUACOES_USO, painelUso, textoDias,
} from '../usoEmpresas'

const COR_NIVEL = { critico: 'red', alto: 'red', medio: 'amber', info: 'blue', oportunidade: 'green' }
const dataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const hora = (d) => (d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '')
const COR_SIT = { ativa: 'var(--green)', nova: 'var(--blue)', esfriando: 'var(--amber)', em_risco: '#f97316', parada: 'var(--red)', nunca_usou: '#991b1b' }
const ORDENS = {
  atencao: 'Precisam de atenção primeiro',
  nota_desc: 'Maior engajamento',
  recente: 'Atividade mais recente',
  volume: 'Mais registros em 30 dias',
  nome: 'Nome (A–Z)',
}
const INTERVALO_AUTO = 60000
const corNota = (n) => (n >= 70 ? 'var(--green)' : n >= 40 ? 'var(--amber)' : 'var(--red)')

function linkWhats(empresa) {
  const fone = String(empresa?.telefone || '').replace(/\D/g, '')
  if (fone.length < 10) return null
  const texto = `Olá! Aqui é da equipe do L-Sistema. Tudo bem com a ${empresa.nome}? Queria saber como está o uso do sistema e se posso ajudar em algo.`
  return `https://wa.me/${fone.startsWith('55') ? fone : '55' + fone}?text=${encodeURIComponent(texto)}`
}

function Tendencia({ valor }) {
  if (valor === null || valor === undefined) return <span style={{ color: 'var(--muted)' }}>—</span>
  const cor = valor >= 10 ? 'var(--green)' : valor <= -30 ? 'var(--red)' : 'var(--muted)'
  return <span style={{ color: cor, fontWeight: 700 }}>{valor > 0 ? '▲' : valor < 0 ? '▼' : '='} {Math.abs(valor)}%</span>
}

function CartaoAlerta({ a, onEditar }) {
  const zap = linkWhats(a.empresa)
  return (
    <li className="card" style={{ padding: 14, listStyle: 'none' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Badge color={COR_NIVEL[a.nivel]}>{ROTULO_NIVEL_USO[a.nivel]}</Badge>
        <b>{a.empresaNome}</b>
        <span style={{ color: 'var(--muted)' }}>· {a.titulo}</span>
      </div>
      <p style={{ margin: '6px 0', fontSize: '.9rem' }}>{a.detalhe}</p>
      {a.estrategias.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '.85rem' }}>Como agir ({a.estrategias.length})</summary>
          <ol style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: '.88rem', display: 'grid', gap: 4 }}>
            {a.estrategias.map((t) => <li key={t}>{t}</li>)}
          </ol>
        </details>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {zap && <a className="btn btn-sm btn-primary" href={zap} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => onEditar?.(a.empresa)}>Abrir empresa</button>
      </div>
    </li>
  )
}

// Aba "Uso e alertas" do Super Admin (migration 038).
export default function UsoEmpresas({ empresas = [], onEditar, onAcessar, onAlertas }) {
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [atualizando, setAtualizando] = useState(false)
  const [auto, setAuto] = useState(true)
  const [atualizadoEm, setAtualizadoEm] = useState(null)
  const [ordem, setOrdem] = useState('atencao')
  const primeira = useRef(true)
  const [filtroNivel, setFiltroNivel] = useState('acao')
  const [filtroSit, setFiltroSit] = useState('todas')
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState(null)

  // Primeira carga mostra "Carregando"; as seguintes atualizam em segundo plano, sem piscar a tela.
  const carregar = useCallback(async () => {
    const inicial = primeira.current
    if (inicial) setCarregando(true); else setAtualizando(true)
    try {
      setDados(await obterUsoEmpresas())
      setAtualizadoEm(new Date())
    } catch (e) {
      if (inicial) setDados({ disponivel: true, erro: e.message }); else toast(e.message)
    } finally {
      primeira.current = false
      setCarregando(false); setAtualizando(false)
    }
  }, [])
  useEffect(() => { carregar() }, [carregar])
  useEffect(() => {
    if (!auto) return undefined
    const t = setInterval(() => { if (document.visibilityState === 'visible') carregar() }, INTERVALO_AUTO)
    return () => clearInterval(t)
  }, [auto, carregar])

  const painel = useMemo(() => (dados?.disponivel ? painelUso(empresas, dados) : null), [dados, empresas])
  const pedemAcao = painel ? painel.alertas.filter((a) => ['critico', 'alto', 'medio'].includes(a.nivel)).length : null
  useEffect(() => { if (pedemAcao !== null) onAlertas?.(pedemAcao) }, [pedemAcao, onAlertas])

  if (carregando) return <div className="card" style={{ padding: 24, color: 'var(--muted)' }}>Carregando uso das empresas…</div>
  if (dados && !dados.disponivel) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <b>Painel de uso ainda não ativado.</b>
        <p style={{ color: 'var(--muted)', margin: '6px 0 0' }}>Rode a migration 038 (038_admin_uso_empresas.sql) no Supabase para ver o uso das empresas.</p>
      </div>
    )
  }
  if (!painel) return <div className="card" style={{ padding: 24, color: 'var(--red)' }}>{dados?.erro || 'Não foi possível carregar.'}</div>

  const ps = painel.porSituacao
  const alertas = painel.alertas.filter((a) => (filtroNivel === 'acao' ? ['critico', 'alto', 'medio'].includes(a.nivel) : filtroNivel === 'todos' || a.nivel === filtroNivel))
  const termo = busca.trim().toLowerCase()
  const filtradas = painel.empresas.filter((e) => (filtroSit === 'todas' || e.situacao === filtroSit) && (!termo || e.nome.toLowerCase().includes(termo)))
  const ordenar = {
    atencao: () => 0,
    nota_desc: (a, b) => b.nota - a.nota,
    recente: (a, b) => (a.diasSemUso ?? 1e9) - (b.diasSemUso ?? 1e9),
    volume: (a, b) => b.eventos30 - a.eventos30,
    nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  }[ordem]
  const lista = [...filtradas].sort(ordenar)
  const total = painel.empresas.length || 1
  const filtrar = (s) => setFiltroSit((atual) => (atual === s ? 'todas' : s))
  const kpi = (s, rotulo, valor, cor, extra) => (
    <button type="button" className={`card kpi clicavel${filtroSit === s ? ' on' : ''}`} style={{ textAlign: 'left' }} onClick={() => filtrar(s)} aria-pressed={filtroSit === s}>
      <div className="k-top"><span className="k-label"><i style={{ width: 9, height: 9, borderRadius: 99, background: cor, display: 'inline-block' }} />{rotulo}</span></div>
      <div className="k-value" style={{ color: valor ? cor : undefined }}>{valor}</div>
      <div className="k-delta" style={{ color: 'var(--muted)' }}>{extra || (filtroSit === s ? 'Filtrando a tabela' : 'Toque para filtrar')}</div>
    </button>
  )
  const maxContratam = Math.max(1, ...painel.modulos.map((m) => m.contratam))

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="card" style={{ padding: 18 }} aria-label="Resumo do uso">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Saúde da base de clientes</h3>
            <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: '.88rem' }}>
              <b style={{ color: 'var(--text)' }}>{painel.empresas.length}</b> empresas · <b style={{ color: pedemAcao ? 'var(--red)' : 'var(--green)' }}>{pedemAcao}</b> {pedemAcao === 1 ? 'alerta pede' : 'alertas pedem'} ação · engajamento médio <b style={{ color: corNota(painel.notaMedia) }}>{painel.notaMedia}/100</b>
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: '.85rem', color: 'var(--muted)', cursor: 'pointer' }}>
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Atualizar sozinho a cada minuto
            </label>
            <span style={{ fontSize: '.8rem', color: 'var(--muted)' }} aria-live="polite">
              {auto && <i style={{ width: 8, height: 8, borderRadius: 99, background: 'var(--green)', display: 'inline-block', marginRight: 6, boxShadow: '0 0 0 3px var(--green-soft)' }} />}
              {atualizando ? 'Atualizando…' : `Atualizado às ${hora(atualizadoEm)}`}
            </span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={carregar} disabled={atualizando}>
              <RefreshCw size={14} className={atualizando ? 'animate-spin' : ''} /> Atualizar agora
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', height: 14, borderRadius: 99, overflow: 'hidden', margin: '16px 0 10px', background: 'var(--surface-2)' }} role="img" aria-label={Object.entries(SITUACOES_USO).map(([k, v]) => `${v.label}: ${ps[k]}`).join(', ')}>
          {Object.keys(SITUACOES_USO).filter((k) => ps[k]).sort((a, b) => SITUACOES_USO[b].ordem - SITUACOES_USO[a].ordem).map((k) => (
            <button key={k} type="button" onClick={() => filtrar(k)} title={`${SITUACOES_USO[k].label}: ${ps[k]}`} style={{ width: `${(ps[k] / total) * 100}%`, background: COR_SIT[k], border: 0, padding: 0, cursor: 'pointer', opacity: filtroSit === 'todas' || filtroSit === k ? 1 : 0.35 }} />
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', fontSize: '.82rem' }}>
          {Object.keys(SITUACOES_USO).sort((a, b) => SITUACOES_USO[b].ordem - SITUACOES_USO[a].ordem).map((k) => (
            <button key={k} type="button" onClick={() => filtrar(k)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 0, padding: 0, cursor: 'pointer', color: filtroSit === k ? 'var(--text)' : 'var(--muted)', fontWeight: filtroSit === k ? 700 : 500 }}>
              <i style={{ width: 10, height: 10, borderRadius: 3, background: COR_SIT[k], display: 'inline-block' }} /> {SITUACOES_USO[k].label} <b style={{ color: 'var(--text)' }}>{ps[k]}</b>
            </button>
          ))}
          {filtroSit !== 'todas' && <button type="button" className="btn btn-sm btn-ghost" style={{ padding: '2px 10px' }} onClick={() => setFiltroSit('todas')}>Limpar filtro</button>}
        </div>
      </section>

      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,180px),1fr))', marginBottom: 0 }}>
        {kpi('ativa', 'Ativas (7 dias)', ps.ativa, COR_SIT.ativa, ps.nova ? `+ ${ps.nova} em implantação` : null)}
        {kpi('esfriando', 'Esfriando (8–14 dias)', ps.esfriando, COR_SIT.esfriando)}
        {kpi('em_risco', 'Em risco (15–30 dias)', ps.em_risco, COR_SIT.em_risco)}
        {kpi('parada', 'Pararam de usar', ps.parada, COR_SIT.parada, 'Sem uso há mais de 30 dias')}
        {kpi('nunca_usou', 'Nunca usaram', ps.nunca_usou, COR_SIT.nunca_usou)}
      </div>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', alignItems: 'start' }}>
        <section className="card" style={{ padding: 16 }} aria-label="O que está sendo usado">
          <h3 style={{ margin: '0 0 4px' }}>O que está sendo usado</h3>
          <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: '.85rem' }}>Empresas que usaram cada módulo nos últimos 30 dias, sobre as que contratam.</p>
          <div style={{ display: 'grid', gap: 10 }}>
            {painel.modulos.map((m) => (
              <div key={m.modulo}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.88rem', gap: 8 }}>
                  <span>{ROTULO_MODULO_USO[m.modulo] || m.modulo}</span>
                  <span style={{ color: 'var(--muted)' }}><b style={{ color: 'inherit' }}>{m.usam}</b> de {m.contratam} · {m.eventos30.toLocaleString('pt-BR')} registros</span>
                </div>
                <div style={{ position: 'relative', height: 10, borderRadius: 6, background: 'var(--surface-2)', marginTop: 4 }} aria-hidden="true">
                  <div style={{ position: 'absolute', inset: 0, width: `${(m.contratam / maxContratam) * 100}%`, background: 'var(--gray-soft)', borderRadius: 6 }} />
                  <div style={{ position: 'absolute', inset: 0, width: `${(m.usam / maxContratam) * 100}%`, background: 'var(--blue)', borderRadius: 6 }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card" style={{ padding: 16 }} aria-label="Alertas de uso">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0, flex: 1 }}>Alertas e o que fazer</h3>
            <select aria-label="Filtrar alertas" value={filtroNivel} onChange={(e) => setFiltroNivel(e.target.value)}>
              <option value="acao">Pedem ação</option>
              <option value="todos">Todos</option>
              {Object.entries(ROTULO_NIVEL_USO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {alertas.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhum alerta neste filtro.</p>}
          <ul style={{ display: 'grid', gap: 10, margin: 0, padding: 0, maxHeight: 620, overflowY: 'auto' }}>
            {alertas.map((a) => <CartaoAlerta key={a.empresaId + a.id} a={a} onEditar={onEditar} />)}
          </ul>
        </section>
      </div>

      <section className="card" style={{ overflow: 'hidden' }} aria-label="Uso por empresa">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: 12, alignItems: 'center' }}>
          <h3 style={{ margin: 0, flex: '1 1 160px' }}>Uso por empresa</h3>
          <input id="uso-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa…" style={{ flex: '1 1 200px' }} />
          <select aria-label="Filtrar situação" value={filtroSit} onChange={(e) => setFiltroSit(e.target.value)}>
            <option value="todas">Todas as situações</option>
            {Object.entries(SITUACOES_USO).map(([k, v]) => <option key={k} value={k}>{v.label} ({ps[k]})</option>)}
          </select>
          <select aria-label="Ordenar empresas" value={ordem} onChange={(e) => setOrdem(e.target.value)}>
            {Object.entries(ORDENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span style={{ fontSize: '.82rem', color: 'var(--muted)' }}>{lista.length} de {painel.empresas.length}</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl" style={{ minWidth: 1040 }}>
            <thead>
              <tr><th>Empresa</th><th>Situação</th><th>Engajamento</th><th>Última atividade</th><th className="num">Registros 30 dias</th><th>Tendência</th><th>Usuários ativos</th><th>Módulos usados</th></tr>
            </thead>
            <tbody>
              {lista.length === 0 && <tr><td colSpan={8} style={{ padding: 20, color: 'var(--muted)' }}>Nenhuma empresa neste filtro.</td></tr>}
              {lista.map((e) => {
                const sit = SITUACOES_USO[e.situacao]
                const usados = e.contratados.filter((m) => ROTULO_MODULO_USO[m])
                return [
                  <tr key={e.id} style={{ cursor: 'pointer', boxShadow: `inset 3px 0 0 ${COR_SIT[e.situacao]}` }} onClick={() => setAberta(aberta === e.id ? null : e.id)} aria-expanded={aberta === e.id}>
                    <td><b>{e.nome}</b><div style={{ color: 'var(--muted)', fontSize: '.78rem' }}>cliente {textoDias(e.idadeDias)}{e.empresa?.status_assinatura && e.empresa.status_assinatura !== 'ativo' ? ` · ${e.empresa.status_assinatura}` : ''}</div></td>
                    <td><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', fontWeight: 600, fontSize: '.82rem', color: COR_SIT[e.situacao] }}><i style={{ width: 8, height: 8, borderRadius: 99, background: COR_SIT[e.situacao], display: 'inline-block' }} />{sit.label}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 110 }}>
                        <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'var(--surface-2)' }} aria-hidden="true"><div style={{ width: `${e.nota}%`, height: '100%', borderRadius: 4, background: corNota(e.nota) }} /></div>
                        <b style={{ minWidth: 26, textAlign: 'right' }}>{e.nota}</b>
                      </div>
                    </td>
                    <td>{textoDias(e.diasSemUso)}</td>
                    <td className="num">{e.eventos30.toLocaleString('pt-BR')}</td>
                    <td><Tendencia valor={e.tendencia} /></td>
                    <td>{e.usuarios.ativos30} de {e.usuarios.total}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, minWidth: 220, maxWidth: 360 }}>
                        {usados.length === 0 && <span style={{ color: 'var(--muted)' }}>—</span>}
                        {usados.map((m) => (
                          <span key={m} style={{ whiteSpace: 'nowrap', fontSize: '.72rem', fontWeight: 600, padding: '3px 8px', borderRadius: 6, ...(e.usados30.includes(m) ? { background: 'var(--blue-soft)', color: 'var(--blue)' } : { background: 'var(--surface-2)', color: 'var(--muted)', textDecoration: 'line-through' }) }} title={e.usados30.includes(m) ? 'Usado nos últimos 30 dias' : 'Contratado e sem uso em 30 dias'}>
                            {ROTULO_MODULO_USO[m]}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>,
                  aberta === e.id && (
                    <tr key={e.id + '-det'}>
                      <td colSpan={8} style={{ background: 'var(--surface-2)' }}>
                        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,300px),1fr))', padding: '6px 0' }}>
                          <div>
                            <b>Atividade por área</b>
                            <table className="tbl" style={{ marginTop: 6 }}>
                              <thead><tr><th>Área</th><th className="num">30 dias</th><th className="num">30 anteriores</th><th>Último registro</th></tr></thead>
                              <tbody>
                                {e.fontes.filter((f) => f.total > 0).map((f) => (
                                  <tr key={f.fonte}><td>{f.label}</td><td className="num">{f.q30}</td><td className="num">{f.q60}</td><td>{dataHora(f.ultimo)}</td></tr>
                                ))}
                                {e.fontes.every((f) => f.total === 0) && <tr><td colSpan={4} style={{ color: 'var(--muted)' }}>Nenhum registro.</td></tr>}
                              </tbody>
                            </table>
                            <p style={{ color: 'var(--muted)', fontSize: '.8rem', margin: '6px 0 0' }}>Último login: {dataHora(e.ultimoLogin)} (quem fica com a sessão aberta não renova o login).</p>
                          </div>
                          <div>
                            <b>Alertas e estratégias</b>
                            {e.alertas.length === 0 && <p style={{ color: 'var(--muted)' }}>Sem alertas.</p>}
                            <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 8, fontSize: '.88rem' }}>
                              {e.alertas.map((a) => (
                                <li key={a.id}><b>{a.titulo}</b> — {a.detalhe}
                                  {a.estrategias.length > 0 && <ul style={{ paddingLeft: 18, marginTop: 4 }}>{a.estrategias.map((t) => <li key={t}>{t}</li>)}</ul>}
                                </li>
                              ))}
                            </ul>
                            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                              {linkWhats(e.empresa) && <a className="btn btn-sm btn-primary" href={linkWhats(e.empresa)} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
                              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onEditar?.(e.empresa)}>Editar empresa</button>
                              {onAcessar && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onAcessar(e.empresa)}>Acessar como esta empresa</button>}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        </div>
        <p style={{ color: 'var(--muted)', fontSize: '.8rem', padding: '0 12px 12px', margin: 0 }}>
          Situação pela última atividade registrada: ativa até 7 dias, esfriando até 14, em risco até 30 e parada depois disso. Engajamento soma recência (40), volume (25), módulos contratados em uso (20) e pessoas que entraram (15).
          {painel.ausentes.length > 0 && ` Áreas sem tabela neste banco: ${painel.ausentes.join(', ')}.`}
          {painel.geradoEm && ` Atualizado em ${dataHora(painel.geradoEm)}.`}
        </p>
      </section>
    </div>
  )
}
