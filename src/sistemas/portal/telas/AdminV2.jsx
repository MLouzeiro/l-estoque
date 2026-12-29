import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../contexts/AuthContext'
import { supabase } from '../../../lib/supabaseClient'
import { Modal, PageHead, Badge, Field, toast } from '../../../components/v2/ui'
import {
  CARGOS_ADMIN,
  CARGOS_ATRIBUIVEIS,
  MODULOS_ADMIN,
  STATUS_SOLICITACAO,
  atualizarEmpresaAdmin,
  atualizarSolicitacao,
  atualizarUsuarioAdmin,
  criarEmpresaAdmin,
  encerrarTesteEmpresa,
  liberarTesteEmpresa,
  listarEmpresasAdmin,
  listarPlanosAdmin,
  listarSolicitacoes,
  listarPrecosModulos,
  listarUsuariosAdmin,
  salvarPlanoAdmin,
  salvarPrecoModulo,
  validarEmail,
} from '../adminService'
import { calcularMensalidade } from '../precificacao'
import { criarConvite, removerConvite, vincularUsuarioEmpresa } from '../../../services/usuarioEmpresaService'
import { permissoesParaMapa } from '../../../utils/permissoes'
import UsoEmpresas from './UsoEmpresas'
import CobrancaAdmin from './CobrancaAdmin'
import { Activity, Building2, Inbox, Tags, Wallet } from 'lucide-react'
import { DIAS_TESTE, rotuloTeste, situacaoTeste } from '../../../core/periodoTeste'

const STATUS_OPTIONS = [
  { key: 'ativo', label: 'Ativo', color: 'green' },
  { key: 'atrasado', label: 'Atrasado', color: 'amber' },
  { key: 'suspenso', label: 'Suspenso', color: 'red' },
]
const MODULOS_PADRAO = ['dashboard', 'pdv', 'estoque', 'financeiro']
const labelModulo = (id) => MODULOS_ADMIN.find((m) => m.id === id)?.label || id
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBr = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—')
// Datas DATE (YYYY-MM-DD) sem fuso: new Date() mostraria o dia anterior no Brasil.
const diaBr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—')

function PeriodoTeste({ empresa, onAtualizada }) {
  const [mudando, setMudando] = useState(false)
  const sit = situacaoTeste(empresa)
  async function executar(fn, msg) {
    setMudando(true)
    try { const r = await fn(empresa.id); onAtualizada(r); toast(msg) } catch (e) { toast(e.message) } finally { setMudando(false) }
  }
  const texto = sit.status === 'ativo'
    ? `Todos os módulos liberados até ${diaBr(sit.fim)} (${sit.diasRestantes === 1 ? 'último dia' : `faltam ${sit.diasRestantes} dias`}). Depois a empresa volta sozinha para os módulos contratados.`
    : sit.status === 'vencido'
      ? `O teste terminou em ${diaBr(sit.fim)}. A empresa voltou para os módulos contratados.`
      : `Libera todos os módulos por ${DIAS_TESTE} dias. Quando acabar, a empresa volta sozinha para os módulos marcados na aba Módulos.`
  return (
    <section className="card" aria-label="Período de teste" style={{ gridColumn: '1/-1', padding: 12, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <div style={{ flex: '1 1 260px' }}>
        <b>Período de teste</b> {sit.status !== 'sem_teste' && <Badge color={sit.status === 'ativo' ? 'blue' : 'gray'}>{rotuloTeste(sit)}</Badge>}
        <div style={{ color: 'var(--muted)', fontSize: '.8rem', marginTop: 4 }}>{texto}</div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-sm btn-primary" disabled={mudando} onClick={() => executar(liberarTesteEmpresa, `Teste de ${DIAS_TESTE} dias liberado ✓`)}>
          {sit.status === 'ativo' ? `Renovar por ${DIAS_TESTE} dias` : `Liberar teste de ${DIAS_TESTE} dias`}
        </button>
        {sit.status !== 'sem_teste' && (
          <button type="button" className="btn btn-sm btn-ghost" disabled={mudando} onClick={() => { if (window.confirm('Encerrar o teste agora? A empresa volta na hora para os módulos contratados.')) executar(encerrarTesteEmpresa, 'Teste encerrado ✓') }}>Encerrar teste</button>
        )}
      </div>
    </section>
  )
}

function ChecksModulos({ valor, onChange, precos = null, inclusos = [] }) {
  const preco = (id) => precos?.find((p) => p.modulo === id)?.preco_mensal
  const alternar = (id) => onChange(valor.includes(id) ? valor.filter((m) => m !== id) : [...valor, id])
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 8 }}>
      {MODULOS_ADMIN.map((m) => (
        <label key={m.id} className="chip" style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', padding: '8px 10px' }}>
          <input type="checkbox" checked={valor.includes(m.id)} onChange={() => alternar(m.id)} />
          <span style={{ flex: 1 }}>{m.label}</span>
          {precos && <small style={{ color: 'var(--muted)' }}>{inclusos.includes(m.id) ? 'no pacote' : brl(preco(m.id))}</small>}
        </label>
      ))}
    </div>
  )
}

function ResumoMensalidade({ plano, modulos, precos, valorFixo }) {
  const r = calcularMensalidade({ plano, modulos, precos, valorFixo })
  return (
    <div className="card" style={{ padding: 12, display: 'grid', gap: 4, fontSize: '.85rem' }}>
      <b>Mensalidade</b>
      {!r.personalizado && <div>Pacote {plano.nome}: {brl(r.base)}</div>}
      {r.avulsos.map((a) => <div key={a.modulo}>+ {labelModulo(a.modulo)} (avulso): {brl(a.preco)}</div>)}
      {r.personalizado && r.avulsos.length === 0 && <div style={{ color: 'var(--muted)' }}>Marque os módulos na aba Módulos.</div>}
      {r.faltandoDoPacote.length > 0 && <div style={{ color: 'var(--muted)' }}>Desmarcados do pacote (sem desconto): {r.faltandoDoPacote.map(labelModulo).join(', ')}</div>}
      <div style={{ fontSize: '1.05rem', marginTop: 4 }}>
        Total: <b>{brl(r.total)}</b>{r.fixo !== null && <span style={{ color: 'var(--muted)' }}> (valor fixo; calculado seria {brl(r.calculado)})</span>}
      </div>
    </div>
  )
}

/* ---------------- Planos e preços por módulo ---------------- */
function PlanosPrecos({ planos, precos, onPlanos, onPrecos }) {
  const [editando, setEditando] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const semTabela = precos.some((p) => p.semTabela)

  async function salvarPreco(modulo, valor) {
    try {
      const v = await salvarPrecoModulo(modulo, valor)
      onPrecos(precos.map((p) => (p.modulo === modulo ? { ...p, preco_mensal: v } : p)))
      toast('Preço salvo ✓')
    } catch (e) { toast(e.message) }
  }

  async function salvarPlano() {
    setSalvando(true)
    try {
      await salvarPlanoAdmin(editando)
      toast('Plano salvo ✓')
      setEditando(null)
      onPlanos()
    } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <b>Pacotes</b>
          <button className="btn btn-primary" onClick={() => setEditando({ nome: '', descricao: '', valorMensal: '', modulos: ['dashboard'], limiteUsuarios: -1, ativo: true, ordem: 10 })}>+ Novo pacote</button>
        </div>
        <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
          {planos.map((p) => (
            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--line)', paddingTop: 8 }}>
              <div>
                <b>{p.nome}</b> {p.ativo === false && <Badge color="gray">Inativo</Badge>}
                <div style={{ color: 'var(--muted)', fontSize: '.8rem' }}>
                  {p.slug === 'personalizado' ? 'Cobra por módulo (preços abaixo)' : `${brl(p.valor_mensal)}/mês · ${p.modulos.map(labelModulo).join(', ') || 'sem módulos'}`}
                </div>
              </div>
              {p.slug !== 'personalizado' && (
                <button className="btn btn-ghost" onClick={() => setEditando({ id: p.id, nome: p.nome, descricao: p.descricao || '', valorMensal: p.valor_mensal, modulos: p.modulos, limiteUsuarios: p.limite_usuarios ?? -1, ativo: p.ativo !== false, ordem: p.ordem })}>Editar</button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <b>Preço de cada módulo (avulso)</b>
        <p style={{ color: 'var(--muted)', fontSize: '.85rem', margin: '4px 0 10px' }}>Vale para o plano Personalizado e para módulos extras somados a um pacote. Altere e saia do campo para salvar.</p>
        {semTabela && <p style={{ color: '#f59e0b', fontWeight: 600 }}>Rode a migration 029 no Supabase para salvar os preços.</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 10 }}>
          {precos.map((p) => (
            <Field key={p.modulo} label={labelModulo(p.modulo)}>
              <input id={`adm-preco-${p.modulo}`} inputMode="decimal" defaultValue={String(p.preco_mensal).replace('.', ',')} disabled={semTabela}
                onBlur={(e) => { const v = e.target.value.replace(',', '.'); if (Number(v) !== p.preco_mensal) salvarPreco(p.modulo, v) }} />
            </Field>
          ))}
        </div>
      </div>

      {editando && (
        <Modal
          title={editando.id ? `Editar pacote ${editando.nome}` : 'Novo pacote'}
          onClose={() => setEditando(null)}
          maxW={680}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setEditando(null)}>Cancelar</button>
              <button className="btn btn-primary" onClick={salvarPlano} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar pacote'}</button>
            </>
          )}
        >
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
            <Field label="Nome *"><input id="pl-nome" value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} /></Field>
            <Field label="Valor mensal (R$)"><input id="pl-valor" inputMode="decimal" value={editando.valorMensal} onChange={(e) => setEditando({ ...editando, valorMensal: e.target.value })} /></Field>
            <Field label="Limite de usuários (-1 = ilimitado)"><input id="pl-lim" inputMode="numeric" value={editando.limiteUsuarios} onChange={(e) => setEditando({ ...editando, limiteUsuarios: e.target.value })} /></Field>
            <Field label="Descrição"><input id="pl-desc" value={editando.descricao} onChange={(e) => setEditando({ ...editando, descricao: e.target.value })} /></Field>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={editando.ativo} onChange={(e) => setEditando({ ...editando, ativo: e.target.checked })} /> Disponível para venda
            </label>
            <div style={{ gridColumn: '1/-1' }}>
              <div style={{ fontWeight: 600, fontSize: '.85rem', marginBottom: 8 }}>Módulos incluídos</div>
              <ChecksModulos valor={editando.modulos} onChange={(modulos) => setEditando({ ...editando, modulos })} precos={precos} />
              <p style={{ color: 'var(--muted)', fontSize: '.8rem' }}>
                Se vendidos avulsos: {brl(editando.modulos.reduce((t, m) => t + (precos.find((p) => p.modulo === m)?.preco_mensal || 0), 0))}/mês
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/* ---------------- Editar empresa (dados, módulos, usuários) ---------------- */
function EditarEmpresa({ empresa, planos, precos, onClose, onSalva, onAtualizada }) {
  const [dadosTeste, setDadosTeste] = useState(empresa)
  const [aba, setAba] = useState('dados')
  const [form, setForm] = useState({
    nome: empresa.nome || '',
    documento: empresa.cnpj || '',
    planoId: empresa.plano_id || '',
    status: empresa.status_assinatura || 'ativo',
    ativo: empresa.ativo !== false,
    modulos: Array.isArray(empresa.modulos) ? empresa.modulos : [],
    valorFixo: empresa.valor_mensal_fixo ?? '',
    observacaoCobranca: empresa.observacao_cobranca || '',
  })
  const planoSel = planos.find((p) => p.id === form.planoId) || null
  function escolherPlano(planoId) {
    const p = planos.find((x) => x.id === planoId)
    // Pacote aplica os módulos dele; Personalizado mantém os marcados.
    setForm((f) => ({ ...f, planoId, modulos: p && p.slug !== 'personalizado' ? [...new Set(['dashboard', ...p.modulos])] : f.modulos }))
  }
  const [salvando, setSalvando] = useState(false)
  const [usuarios, setUsuarios] = useState(null)
  const [convites, setConvites] = useState([])
  const [novo, setNovo] = useState({ nome: '', email: '', senha: '', cargo: 'vendedor' })
  const [criandoUsuario, setCriandoUsuario] = useState(false)

  const carregarUsuarios = useCallback(async () => {
    try {
      const r = await listarUsuariosAdmin(empresa.id)
      setUsuarios(r.usuarios)
      setConvites(r.convites)
    } catch (e) { toast(e.message); setUsuarios([]) }
  }, [empresa.id])

  useEffect(() => { if (aba === 'usuarios' && usuarios === null) carregarUsuarios() }, [aba, usuarios, carregarUsuarios])

  async function salvar() {
    setSalvando(true)
    try {
      const salva = await atualizarEmpresaAdmin(empresa.id, form)
      toast('Empresa salva ✓')
      onSalva(salva)
    } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  async function mudarCargo(u, cargo) {
    try {
      await atualizarUsuarioAdmin(u.id, { cargo })
      setUsuarios((l) => l.map((x) => (x.id === u.id ? { ...x, cargo, is_admin: ['dono', 'admin'].includes(cargo) } : x)))
      toast('Cargo salvo ✓')
    } catch (e) { toast(e.message) }
  }

  async function alternarPermissao(u, modulo) {
    const mapa = permissoesParaMapa(u.permissoes)
    mapa[modulo] = !mapa[modulo]
    try {
      await atualizarUsuarioAdmin(u.id, { permissoes: mapa })
      setUsuarios((l) => l.map((x) => (x.id === u.id ? { ...x, permissoes: mapa } : x)))
    } catch (e) { toast(e.message) }
  }

  async function criarUsuario() {
    let email
    try { email = validarEmail(novo.email) } catch (e) { toast(e.message); return }
    if (!novo.senha || novo.senha.length < 6) { toast('Senha com no mínimo 6 caracteres.'); return }
    setCriandoUsuario(true)
    let pendente = null
    try {
      const { data: { session } } = await supabase.auth.getSession()
      await criarConvite({ email, nome: novo.nome || email, organizacaoId: empresa.id, cargo: novo.cargo })
      pendente = email
      const { data, error } = await supabase.auth.signUp({ email, password: novo.senha, options: { data: { nome: novo.nome } } })
      // signUp troca a sessão: volta para o Super Admin antes de qualquer outra chamada.
      if (session?.access_token && session?.refresh_token) {
        await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
      }
      if (error) throw error
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        toast('Esse e-mail já tem conta. O convite ficou salvo: ele entra nesta empresa no próximo cadastro, ou ajuste o perfil dele no Supabase.')
        pendente = null
        carregarUsuarios()
        return
      }
      pendente = null
      if (data?.user) await vincularUsuarioEmpresa(data.user.id, empresa.id).catch(() => {})
      toast('Usuário criado ✓')
      setNovo({ nome: '', email: '', senha: '', cargo: 'vendedor' })
      carregarUsuarios()
    } catch (e) {
      if (pendente) await removerConvite(pendente).catch(() => {})
      toast('Erro: ' + (e.message || 'não foi possível criar o usuário.'))
    } finally { setCriandoUsuario(false) }
  }

  async function cancelarConvite(email) {
    try { await removerConvite(email); setConvites((l) => l.filter((c) => c.email !== email)); toast('Convite removido ✓') } catch (e) { toast(e.message) }
  }

  return (
    <Modal
      title={`Editar ${empresa.nome}`}
      subtitle="Dados, módulos contratados e usuários da empresa"
      onClose={onClose}
      maxW={820}
      footer={aba === 'usuarios'
        ? <button className="btn btn-ghost" onClick={onClose}>Fechar</button>
        : (
          <>
            <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar empresa'}</button>
          </>
        )}
    >
      <div className="seg" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        {[['dados', 'Dados e plano'], ['modulos', `Módulos (${form.modulos.length})`], ['usuarios', 'Usuários e permissões']].map(([v, r]) => (
          <button key={v} className={aba === v ? 'on' : ''} onClick={() => setAba(v)}>{r}</button>
        ))}
      </div>

      {aba === 'dados' && (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
          <Field label="Nome da empresa *"><input id="adm-nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Field>
          <Field label="CNPJ / CPF"><input id="adm-doc" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} /></Field>
          <Field label="Plano">
            <select id="adm-plano" value={form.planoId} onChange={(e) => escolherPlano(e.target.value)}>
              <option value="">Sem plano (cobra por módulo)</option>
              {planos.filter((p) => p.ativo !== false || p.id === form.planoId).map((p) => <option key={p.id} value={p.id}>{p.nome}{p.slug === 'personalizado' ? ' (por módulo)' : ` · ${brl(p.valor_mensal)}`}</option>)}
            </select>
          </Field>
          <Field label="Valor mensal fixo (opcional)">
            <input id="adm-fixo" inputMode="decimal" placeholder="Em branco = calculado" value={form.valorFixo} onChange={(e) => setForm({ ...form, valorFixo: e.target.value })} />
          </Field>
          <Field label="Observação de cobrança">
            <input id="adm-obs" maxLength={500} placeholder="Ex.: 3 meses com desconto" value={form.observacaoCobranca} onChange={(e) => setForm({ ...form, observacaoCobranca: e.target.value })} />
          </Field>
          <Field label="Status da assinatura">
            <select id="adm-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {STATUS_OPTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </Field>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
            Empresa ativa (desmarque para bloquear o acesso de todos os usuários)
          </label>
          <div style={{ gridColumn: '1/-1' }}><ResumoMensalidade plano={planoSel} modulos={form.modulos} precos={precos} valorFixo={form.valorFixo} /></div>
          <PeriodoTeste empresa={dadosTeste} onAtualizada={(r) => { setDadosTeste(r); onAtualizada?.(r) }} />
        </div>
      )}

      {aba === 'modulos' && (
        <>
          <p style={{ color: 'var(--muted)', fontSize: '.85rem', marginTop: 0 }}>Marque o que o cliente contratou. Só os módulos marcados aparecem no menu da empresa{situacaoTeste(dadosTeste).status === 'ativo' ? ' depois do período de teste (agora todos estão liberados)' : ''}.</p>
          <ChecksModulos valor={form.modulos} onChange={(modulos) => setForm({ ...form, modulos })} precos={precos} inclusos={planoSel && planoSel.slug !== 'personalizado' ? planoSel.modulos : []} />
          <div style={{ marginTop: 12 }}><ResumoMensalidade plano={planoSel} modulos={form.modulos} precos={precos} valorFixo={form.valorFixo} /></div>
        </>
      )}

      {aba === 'usuarios' && (
        <div style={{ display: 'grid', gap: 14 }}>
          {usuarios === null && <p style={{ color: 'var(--muted)' }}>Carregando usuários…</p>}
          {usuarios?.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhum usuário nesta empresa ainda. Crie o primeiro abaixo (normalmente o dono).</p>}
          {usuarios?.map((u) => {
            const mapa = permissoesParaMapa(u.permissoes)
            const admin = ['dono', 'admin', 'gestor'].includes(u.cargo) || u.is_admin
            const superAdm = u.cargo === 'super_admin'
            return (
              <div key={u.id} className="card" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div><b>{u.nome || u.email}</b><div style={{ color: 'var(--muted)', fontSize: '.8rem' }}>{u.email}{u.vinculado ? ' · vinculado de outra empresa' : ''}</div></div>
                  {superAdm
                    ? <Badge color="violet">Super Admin</Badge>
                    : (
                      <select className="select-mini" aria-label={`Cargo de ${u.nome || u.email}`} value={CARGOS_ADMIN.some((c) => c.id === u.cargo) ? u.cargo : 'vendedor'} onChange={(e) => mudarCargo(u, e.target.value)}>
                        {u.cargo === 'dono' && <option value="dono" disabled>Dono</option>}
                        {CARGOS_ATRIBUIVEIS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    )}
                </div>
                {admin || superAdm
                  ? <p style={{ color: 'var(--muted)', fontSize: '.8rem', margin: '8px 0 0' }}>Vê todos os módulos contratados pela empresa.</p>
                  : (
                    <div className="chips" style={{ marginTop: 8 }}>
                      {MODULOS_ADMIN.filter((m) => form.modulos.includes(m.id)).map((m) => (
                        <button key={m.id} type="button" className="chip" aria-pressed={!!mapa[m.id]} onClick={() => alternarPermissao(u, m.id)}
                          style={{ cursor: 'pointer', opacity: mapa[m.id] ? 1 : 0.5, fontWeight: mapa[m.id] ? 700 : 400 }}>
                          {mapa[m.id] ? '✓ ' : ''}{m.label}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            )
          })}

          {convites.length > 0 && (
            <div>
              <b style={{ fontSize: '.85rem' }}>Convites pendentes</b>
              {convites.map((c) => (
                <div key={c.email} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', fontSize: '.85rem' }}>
                  <span>{c.email} · {CARGOS_ADMIN.find((x) => x.id === c.cargo)?.label || c.cargo}</span>
                  <button className="btn btn-ghost" onClick={() => cancelarConvite(c.email)}>Remover</button>
                </div>
              ))}
            </div>
          )}

          <div className="card" style={{ padding: 12 }}>
            <b>Novo usuário nesta empresa</b>
            <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', marginTop: 10 }}>
              <Field label="Nome"><input id="adm-u-nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></Field>
              <Field label="E-mail *"><input id="adm-u-email" type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} /></Field>
              <Field label="Senha inicial *"><input type="password" autoComplete="new-password" value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} /></Field>
              <Field label="Cargo">
                <select id="adm-u-cargo" value={novo.cargo} onChange={(e) => setNovo({ ...novo, cargo: e.target.value })}>
                  {CARGOS_ATRIBUIVEIS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
            </div>
            <button className="btn btn-primary" style={{ marginTop: 10 }} onClick={criarUsuario} disabled={criandoUsuario}>{criandoUsuario ? 'Criando…' : 'Criar usuário'}</button>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ---------------- Solicitações de adesão ---------------- */
function Solicitacoes({ lista, erro, onAtualizar, onConverter }) {
  const [filtro, setFiltro] = useState('abertas')
  const visiveis = lista.filter((s) => (filtro === 'abertas' ? ['nova', 'em_contato'].includes(s.status) : filtro === 'todas' || s.status === filtro))
  if (erro) return <div className="card" style={{ padding: 20, color: 'var(--muted)' }}>{erro}</div>
  return (
    <>
      <div className="seg" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        {[['abertas', 'Em aberto'], ['convertida', 'Viraram cliente'], ['descartada', 'Descartadas'], ['todas', 'Todas']].map(([v, r]) => (
          <button key={v} className={filtro === v ? 'on' : ''} onClick={() => setFiltro(v)}>{r}</button>
        ))}
      </div>
      {visiveis.length === 0 && (
        <div className="card" style={{ padding: 20, color: 'var(--muted)' }}>
          Nenhuma solicitação aqui. Divulgue o link <b>{window.location.origin}/quero-assinar</b>: quem preencher aparece nesta lista.
        </div>
      )}
      <div style={{ display: 'grid', gap: 10 }}>
        {visiveis.map((s) => {
          const st = STATUS_SOLICITACAO.find((x) => x.id === s.status) || STATUS_SOLICITACAO[0]
          return (
            <div key={s.id} className="card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <b>{s.empresa || s.nome}</b> <Badge color={st.cor}>{st.label}</Badge>
                  <div style={{ color: 'var(--muted)', fontSize: '.85rem' }}>
                    {s.nome} · {s.email}{s.telefone ? ` · ${s.telefone}` : ''}{s.segmento ? ` · ${s.segmento}` : ''} · {dataBr(s.created_at)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select className="select-mini" aria-label="Status da solicitação" value={s.status} onChange={(e) => onAtualizar(s, { status: e.target.value })}>
                    {STATUS_SOLICITACAO.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                  {s.status !== 'convertida' && <button className="btn btn-primary" onClick={() => onConverter(s)}>Criar empresa</button>}
                </div>
              </div>
              {s.modulos_interesse?.length > 0 && (
                <div className="chips" style={{ marginTop: 8 }}>{s.modulos_interesse.map((m) => <span key={m} className="chip">{labelModulo(m)}</span>)}</div>
              )}
              {s.mensagem && <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap' }}>{s.mensagem}</p>}
            </div>
          )
        })}
      </div>
    </>
  )
}

/* ---------------- Tela principal ---------------- */
export default function AdminV2() {
  const { empresa: empresaAtual, trocarEmpresa } = useAuth()
  const navigate = useNavigate()
  const [aba, setAba] = useState('uso')
  const [alertasUso, setAlertasUso] = useState(null)
  const [atrasoCobranca, setAtrasoCobranca] = useState(null)
  const [filtroStatus, setFiltroStatus] = useState('todas')
  const [empresas, setEmpresas] = useState([])
  const [planos, setPlanos] = useState([])
  const [precos, setPrecos] = useState([])
  const [solicitacoes, setSolicitacoes] = useState([])
  const [erroSolic, setErroSolic] = useState('')
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [modalNova, setModalNova] = useState(null) // { nome, documento, modulos, planoId, solicitacao? }
  const [editando, setEditando] = useState(null)
  const [saving, setSaving] = useState(false)

  async function carregar() {
    setLoading(true)
    try {
      const [emps, pls, prs] = await Promise.all([listarEmpresasAdmin(), listarPlanosAdmin(), listarPrecosModulos()])
      setEmpresas(emps)
      setPlanos(pls)
      setPrecos(prs)
    } catch (e) { toast(e.message) } finally { setLoading(false) }
    listarSolicitacoes().then((l) => { setSolicitacoes(l); setErroSolic('') }).catch((e) => setErroSolic(e.message))
  }
  useEffect(() => { carregar() }, [])

  const novasSolic = solicitacoes.filter((s) => s.status === 'nova').length
  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase()
    const porStatus = (e) => {
      if (filtroStatus === 'ativo') return (e.status_assinatura || 'ativo') === 'ativo'
      if (filtroStatus === 'teste') return situacaoTeste(e).status === 'ativo'
      if (filtroStatus === 'problema') return ['suspenso', 'atrasado'].includes(e.status_assinatura)
      return true
    }
    return empresas.filter((e) => porStatus(e) && (!t || [e.nome, e.cnpj].filter(Boolean).some((v) => String(v).toLowerCase().includes(t))))
  }, [empresas, busca, filtroStatus])

  async function acessarComo(empresa) {
    try {
      await trocarEmpresa(empresa.id)
      toast(`Acessando como ${empresa.nome} ✓`)
      navigate('/')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function criar() {
    setSaving(true)
    try {
      const criada = await criarEmpresaAdmin(modalNova)
      const solic = modalNova.solicitacao
      if (solic) {
        await criarConvite({ email: solic.email, nome: solic.nome, organizacaoId: criada.id, cargo: 'admin' }).catch(() => {})
        await atualizarSolicitacao(solic.id, { status: 'convertida', organizacaoId: criada.id }).catch(() => {})
        setSolicitacoes((l) => l.map((s) => (s.id === solic.id ? { ...s, status: 'convertida', organizacao_id: criada.id } : s)))
      }
      toast(solic ? 'Empresa criada ✓ Agora crie o usuário do dono na aba Usuários.' : 'Empresa criada ✓')
      setModalNova(null)
      setEmpresas((l) => [criada, ...l])
      setAba('empresas')
      setEditando(criada)
    } catch (e) { toast(e.message) } finally { setSaving(false) }
  }

  async function atualizarSolic(s, mudanca) {
    try {
      await atualizarSolicitacao(s.id, mudanca)
      setSolicitacoes((l) => l.map((x) => (x.id === s.id ? { ...x, ...mudanca } : x)))
    } catch (e) { toast(e.message) }
  }

  async function deletar(id, nome) {
    const digitado = window.prompt(`⚠️ PERIGO: Você vai apagar a empresa "${nome}" e TODOS os dados dela.\n\nDigite o nome da empresa para confirmar:`)
    if (digitado === null) return
    if (digitado.trim() !== String(nome).trim()) { toast('O nome digitado não confere.'); return }
    if (!window.confirm(`Tem certeza absoluta? A empresa "${nome}" será destruída para sempre.`)) return
    setLoading(true)
    try {
      for (const t of ['convites', 'venda_itens', 'historico_estoque', 'lotes', 'clientes_contrato', 'vendas', 'despesas', 'contratos', 'produtos', 'categorias_produtos', 'marcas_produtos', 'perfis']) {
        await supabase.from(t).delete().eq('organizacao_id', id)
      }
      const { error } = await supabase.from('organizacoes').delete().eq('id', id)
      if (error) throw error
      toast('Empresa deletada ✓')
      carregar()
    } catch (e) { toast('Erro ao deletar: ' + e.message); setLoading(false) }
  }

  const statusOf = (e) => STATUS_OPTIONS.find((s) => s.key === (e.status_assinatura || 'ativo')) || STATUS_OPTIONS[0]
  const planoNome = (e) => planos.find((p) => p.id === e.plano_id)?.nome || 'Sem plano'

  return (
    <>
      <PageHead
        title="Super Admin"
        sub="Empresas, uso do sistema, módulos contratados, usuários e novos clientes"
        actions={(
          <>
            <button className="btn btn-ghost" onClick={() => setAba('planos')}>Planos e preços</button>
            <button className="btn btn-primary" onClick={() => setModalNova({ nome: '', documento: '', modulos: MODULOS_PADRAO, planoId: '', teste: false })}>+ Nova empresa</button>
          </>
        )}
      />

      <div className="seg" role="tablist" aria-label="Seções do Super Admin" style={{ margin: '0 0 18px' }}>
        <button type="button" role="tab" aria-selected={aba === 'uso'} className={aba === 'uso' ? 'on' : ''} onClick={() => setAba('uso')}>
          <Activity /> Uso e alertas {alertasUso ? <span className="seg-n alerta" title="Alertas que pedem ação">{alertasUso}</span> : null}
        </button>
        <button type="button" role="tab" aria-selected={aba === 'empresas'} className={aba === 'empresas' ? 'on' : ''} onClick={() => setAba('empresas')}>
          <Building2 /> Empresas <span className="seg-n">{empresas.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={aba === 'solicitacoes'} className={aba === 'solicitacoes' ? 'on' : ''} onClick={() => setAba('solicitacoes')}>
          <Inbox /> Solicitações de adesão {novasSolic ? <span className="seg-n alerta" title="Novas">{novasSolic}</span> : null}
        </button>
        <button type="button" role="tab" aria-selected={aba === 'planos'} className={aba === 'planos' ? 'on' : ''} onClick={() => setAba('planos')}>
          <Tags /> Planos e preços
        </button>
        <button type="button" role="tab" aria-selected={aba === 'cobranca'} className={aba === 'cobranca' ? 'on' : ''} onClick={() => setAba('cobranca')}>
          <Wallet /> Cobrança {atrasoCobranca ? <span className="seg-n alerta" title="Mensalidades em atraso">{atrasoCobranca}</span> : null}
        </button>
      </div>

      {aba === 'cobranca' && (
        <CobrancaAdmin empresas={empresas} planos={planos} precos={precos} onAtraso={setAtrasoCobranca} />
      )}

      {aba === 'uso' && (
        <UsoEmpresas empresas={empresas} onEditar={setEditando} onAcessar={acessarComo} onAlertas={setAlertasUso} />
      )}

      {aba === 'empresas' && (
        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,170px),1fr))' }}>
          {[
            ['todas', 'Empresas', empresas.length, null],
            ['ativo', 'Ativas', empresas.filter((e) => (e.status_assinatura || 'ativo') === 'ativo').length, 'var(--green)'],
            ['teste', 'Em teste', empresas.filter((e) => situacaoTeste(e).status === 'ativo').length, 'var(--blue)'],
            ['problema', 'Suspensas / atrasadas', empresas.filter((e) => ['suspenso', 'atrasado'].includes(e.status_assinatura)).length, 'var(--red)'],
          ].map(([k, rotulo, n, cor]) => (
            <button key={k} type="button" className={`card kpi clicavel${filtroStatus === k ? ' on' : ''}`} style={{ textAlign: 'left' }} onClick={() => setFiltroStatus(k)} aria-pressed={filtroStatus === k}>
              <div className="k-top"><span className="k-label">{rotulo}</span></div>
              <div className="k-value" style={n && cor ? { color: cor } : undefined}>{n}</div>
              <div className="k-delta" style={{ color: 'var(--muted)' }}>{filtroStatus === k ? 'Filtrando a lista' : 'Toque para filtrar'}</div>
            </button>
          ))}
          <button type="button" className="card kpi clicavel" style={{ textAlign: 'left' }} onClick={() => setAba('solicitacoes')}>
            <div className="k-top"><span className="k-label">Querem assinar</span></div>
            <div className="k-value" style={novasSolic ? { color: 'var(--amber)' } : undefined}>{novasSolic}</div>
            <div className="k-delta" style={{ color: 'var(--muted)' }}>Abrir solicitações</div>
          </button>
        </div>
      )}

      {aba === 'planos' && (
        <PlanosPrecos planos={planos} precos={precos} onPrecos={setPrecos} onPlanos={() => listarPlanosAdmin().then(setPlanos)} />
      )}

      {aba === 'solicitacoes' && (
        <Solicitacoes
          lista={solicitacoes}
          erro={erroSolic}
          onAtualizar={atualizarSolic}
          onConverter={(s) => setModalNova({ nome: s.empresa || s.nome, documento: s.documento || '', modulos: s.modulos_interesse?.length ? s.modulos_interesse : MODULOS_PADRAO, planoId: '', teste: true, solicitacao: s })}
        />
      )}

      {aba === 'empresas' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: 12 }}>
            <input id="adm-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar empresa por nome ou CNPJ…" style={{ width: '100%' }} />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr><th>Empresa</th><th>Plano</th><th>Mensalidade</th><th>Status</th><th>Módulos contratados</th><th>Cliente desde</th><th style={{ textAlign: 'right' }}>Ações</th></tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)' }}>Carregando empresas…</td></tr>}
                {!loading && filtradas.length === 0 && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)' }}>Nenhuma empresa encontrada.</td></tr>}
                {!loading && filtradas.map((e) => {
                  const st = statusOf(e)
                  const sitT = situacaoTeste(e)
                  return (
                    <tr key={e.id}>
                      <td>
                        <b>{e.nome}</b>
                        <div style={{ color: 'var(--muted)', fontSize: '.78rem' }}>{e.cnpj || 'sem CNPJ'}{e.id === empresaAtual?.id ? ' · empresa atual' : ''}{e.ativo === false ? ' · bloqueada' : ''}</div>
                      </td>
                      <td><span className="chip">{planoNome(e)}</span></td>
                      <td className="num">{brl(calcularMensalidade({ plano: planos.find((p) => p.id === e.plano_id), modulos: e.modulos || [], precos, valorFixo: e.valor_mensal_fixo }).total)}</td>
                      <td>
                        <Badge color={st.color}>{st.label}</Badge>
                        {sitT.status === 'ativo' && <div style={{ marginTop: 4 }}><Badge color="blue">{rotuloTeste(sitT)}</Badge></div>}
                        {sitT.status === 'vencido' && sitT.diasVencido <= 30 && <div style={{ marginTop: 4 }}><Badge color="gray">{rotuloTeste(sitT)}</Badge></div>}
                      </td>
                      <td>
                        <div className="chips">
                          {(e.modulos || []).length === 0 && <span className="chip">Nenhum</span>}
                          {(e.modulos || []).map((m) => <span key={m} className="chip">{labelModulo(m)}</span>)}
                        </div>
                      </td>
                      <td className="num">{dataBr(e.created_at)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button title="Editar empresa, módulos e usuários" aria-label={`Editar ${e.nome}`} onClick={() => setEditando(e)}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>
                          </button>
                          <button title="Acessar como esta empresa" aria-label={`Acessar como ${e.nome}`} onClick={() => acessarComo(e)}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                          </button>
                          <button title="Deletar empresa (confirme digitando o nome)" aria-label={`Deletar ${e.nome}`} className="danger" onClick={() => deletar(e.id, e.nome)}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editando && (
        <EditarEmpresa
          key={editando.id}
          empresa={editando}
          planos={planos}
          precos={precos}
          onClose={() => setEditando(null)}
          onSalva={(salva) => { setEmpresas((l) => l.map((x) => (x.id === salva.id ? salva : x))); setEditando(null) }}
          onAtualizada={(r) => setEmpresas((l) => l.map((x) => (x.id === r.id ? r : x)))}
        />
      )}

      {modalNova && (
        <Modal
          title={modalNova.solicitacao ? `Nova empresa para ${modalNova.solicitacao.nome}` : 'Nova empresa'}
          subtitle={modalNova.solicitacao ? 'O e-mail da solicitação entra como convite de Dono' : (modalNova.teste ? `Cliente entra em teste de ${DIAS_TESTE} dias` : 'Cliente entra como Ativo')}
          onClose={() => setModalNova(null)}
          maxW={680}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setModalNova(null)}>Cancelar</button>
              <button className="btn btn-primary" onClick={criar} disabled={saving}>{saving ? 'Criando…' : 'Criar empresa'}</button>
            </>
          )}
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="Nome da empresa *"><input id="adm-n-nome" value={modalNova.nome} onChange={(ev) => setModalNova({ ...modalNova, nome: ev.target.value })} placeholder="Empresa LTDA" /></Field>
            <Field label="CNPJ / CPF"><input id="adm-n-doc" value={modalNova.documento} onChange={(ev) => setModalNova({ ...modalNova, documento: ev.target.value })} placeholder="00.000.000/0001-00" /></Field>
            <Field label="Plano">
              <select id="adm-n-plano" value={modalNova.planoId} onChange={(ev) => {
                const p = planos.find((x) => x.id === ev.target.value)
                setModalNova({ ...modalNova, planoId: ev.target.value, modulos: p && p.slug !== 'personalizado' ? [...new Set(['dashboard', ...p.modulos])] : modalNova.modulos })
              }}>
                <option value="">Sem plano (cobra por módulo)</option>
                {planos.filter((p) => p.ativo !== false).map((p) => <option key={p.id} value={p.id}>{p.nome}{p.slug === 'personalizado' ? ' (por módulo)' : ` · ${brl(p.valor_mensal)}`}</option>)}
              </select>
            </Field>
            <div>
              <div style={{ fontWeight: 600, fontSize: '.85rem', marginBottom: 8 }}>Módulos contratados</div>
              <ChecksModulos valor={modalNova.modulos} onChange={(modulos) => setModalNova({ ...modalNova, modulos })} precos={precos} inclusos={planos.find((p) => p.id === modalNova.planoId && p.slug !== 'personalizado')?.modulos || []} />
            </div>
            <ResumoMensalidade plano={planos.find((p) => p.id === modalNova.planoId) || null} modulos={modalNova.modulos} precos={precos} valorFixo={null} />
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={!!modalNova.teste} onChange={(ev) => setModalNova({ ...modalNova, teste: ev.target.checked })} style={{ marginTop: 3 }} />
              <span>Começar com teste grátis de {DIAS_TESTE} dias<br /><small style={{ color: 'var(--muted)' }}>Todos os módulos ficam liberados. Depois a empresa fica só com os módulos marcados acima.</small></span>
            </label>
          </div>
        </Modal>
      )}
    </>
  )
}
