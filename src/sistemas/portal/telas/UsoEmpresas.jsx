import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, toast } from '../../../components/v2/ui'
import { obterUsoEmpresas } from '../adminService'
import {
  ROTULO_MODULO_USO, ROTULO_NIVEL_USO, SITUACOES_USO, painelUso, textoDias,
} from '../usoEmpresas'

const COR_NIVEL = { critico: 'red', alto: 'red', medio: 'amber', info: 'blue', oportunidade: 'green' }
const dataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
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
export default function UsoEmpresas({ empresas = [], onEditar, onAcessar }) {
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [filtroNivel, setFiltroNivel] = useState('acao')
  const [filtroSit, setFiltroSit] = useState('todas')
  const [busca, setBusca] = useState('')
  const [aberta, setAberta] = useState(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try { setDados(await obterUsoEmpresas()) } catch (e) { toast(e.message); setDados({ disponivel: true, erro: e.message }) } finally { setCarregando(false) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const painel = useMemo(() => (dados?.disponivel ? painelUso(empresas, dados) : null), [dados, empresas])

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
  const lista = painel.empresas.filter((e) => (filtroSit === 'todas' || e.situacao === filtroSit) && (!termo || e.nome.toLowerCase().includes(termo)))
  const maxContratam = Math.max(1, ...painel.modulos.map((m) => m.contratam))

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))' }}>
        <div className="card kpi"><div className="k-top"><span className="k-label">Ativas (7 dias)</span></div><div className="k-value" style={{ color: 'var(--green)' }}>{ps.ativa}</div><div className="k-delta">{ps.nova} em implantação</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Esfriando (8–14 dias)</span></div><div className="k-value" style={{ color: 'var(--amber)' }}>{ps.esfriando}</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Em risco ou paradas</span></div><div className="k-value" style={{ color: 'var(--red)' }}>{ps.em_risco + ps.parada}</div><div className="k-delta">{ps.parada} sem uso há mais de 30 dias</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Nunca usaram</span></div><div className="k-value" style={{ color: ps.nunca_usou ? 'var(--red)' : undefined }}>{ps.nunca_usou}</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Engajamento médio</span></div><div className="k-value" style={{ color: corNota(painel.notaMedia) }}>{painel.notaMedia}<small style={{ fontSize: '.5em', color: 'var(--muted)' }}>/100</small></div><div className="k-delta">empresas com uso</div></div>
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
          <button type="button" className="btn btn-sm btn-ghost" onClick={carregar}>Atualizar</button>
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
                  <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => setAberta(aberta === e.id ? null : e.id)} aria-expanded={aberta === e.id}>
                    <td><b>{e.nome}</b><div style={{ color: 'var(--muted)', fontSize: '.78rem' }}>cliente {textoDias(e.idadeDias)}{e.empresa?.status_assinatura && e.empresa.status_assinatura !== 'ativo' ? ` · ${e.empresa.status_assinatura}` : ''}</div></td>
                    <td><Badge color={sit.cor}>{sit.label}</Badge></td>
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
                      <div className="chips" style={{ flexWrap: "nowrap" }}>
                        {usados.length === 0 && <span className="chip">—</span>}
                        {usados.map((m) => (
                          <span key={m} className="chip" style={e.usados30.includes(m) ? { background: 'var(--blue-soft)', color: 'var(--blue)' } : { opacity: 0.55, textDecoration: 'line-through' }} title={e.usados30.includes(m) ? 'Usado nos últimos 30 dias' : 'Contratado e sem uso em 30 dias'}>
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
