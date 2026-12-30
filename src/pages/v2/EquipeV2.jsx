import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { listarUsuariosDaEmpresa, vincularUsuarioEmpresa, desvincularUsuarioEmpresa, criarConvite, removerConvite } from '../../services/usuarioEmpresaService'
import { TELAS, FUNCOES, mapaDaFuncao, telasMarcadas, funcaoDoUsuario, moduloDaTela } from '../../utils/telas'
import { temModulo } from '../../core/featureFlags'
import { Modal, PageHead, Badge, Field, toast } from '../../components/v2/ui'

export default function EquipeV2() {
  const { empresa, user } = useAuth()
  const oid = empresa?.id
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [meuCargo, setMeuCargo] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', funcao: 'garcom' })
  const [saving, setSaving] = useState(false)
  const [expandido, setExpandido] = useState(null)

  // Cada empresa só enxerga as telas do que contratou.
  const tem = (m) => temModulo(empresa, m)
  const telasEmpresa = TELAS.filter((t) => { const m = moduloDaTela(t.key === 'pdv' ? 'caixa' : t.key, tem); return !m || tem(m) })
  const funcoesEmpresa = FUNCOES.filter((f) => f.id === 'gerente' || f.telas.some((k) => telasEmpresa.some((t) => t.key === k)))
  const nomesTelas = (chaves) => telasEmpresa.filter((t) => chaves.includes(t.key)).map((t) => t.label).join(', ')

  async function carregar() {
    if (!oid || !user) return
    setLoading(true)
    try {
      const lista = await listarUsuariosDaEmpresa(oid)
      setUsuarios(lista)
      const { data: perfil } = await supabase.from('perfis').select('cargo, is_admin').eq('id', user.id).single()
      setMeuCargo(perfil)
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [oid, user])

  const possoGerenciar = meuCargo?.cargo === 'super_admin' || meuCargo?.cargo === 'admin' || meuCargo?.cargo === 'dono' || meuCargo?.is_admin

  async function salvarAcesso(id, { permissoes, gerente }) {
    const cargo = gerente ? 'admin' : 'vendedor'
    const { data, error } = await supabase
      .from('perfis')
      .update({ permissoes, is_admin: gerente, cargo })
      .eq('id', id)
      .select('id')
    if (error) throw error
    if (!data?.length) throw new Error('Sem permissão para alterar este usuário.')
    setUsuarios((prev) => prev.map((x) => (x.id === id ? { ...x, permissoes, is_admin: gerente, cargo } : x)))
  }

  async function mudarFuncao(u, funcaoId) {
    if (!possoGerenciar) return toast('Sem permissão para gerenciar permissões.')
    try {
      await salvarAcesso(u.id, { permissoes: mapaDaFuncao(funcaoId, u.permissoes), gerente: funcaoId === 'gerente' })
      toast('Função salva ✓ — vale no próximo acesso do usuário')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function togglePermissao(u, key) {
    if (!possoGerenciar) return toast('Sem permissão para gerenciar permissões.')
    // Parte do que o usuário tem hoje (nomes antigos já convertidos) e grava todas as telas explícitas.
    const marcadas = funcaoDoUsuario(u) === 'total' ? TELAS.map((t) => t.key).filter((k) => k !== 'ver_precos' && k !== 'estoque_saida') : telasMarcadas(u.permissoes)
    const mapa = mapaDaFuncao(null, u.permissoes)
    marcadas.forEach((k) => { mapa[k] = true })
    mapa[key] = !marcadas.includes(key)
    try {
      await salvarAcesso(u.id, { permissoes: mapa, gerente: false })
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function adicionar() {
    if (!form.email?.trim() || !form.senha || form.senha.length < 6) {
      toast('Informe e-mail e senha (mínimo 6 caracteres).')
      return
    }
    setSaving(true)
    let convitePendente = null
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      const refresh = session?.refresh_token
      const emailNormalizado = form.email.trim().toLowerCase()
      const gerente = form.funcao === 'gerente'
      const cargoConvite = gerente ? 'admin' : 'vendedor'

      await criarConvite({
        email: emailNormalizado,
        nome: form.nome || emailNormalizado,
        organizacaoId: oid,
        cargo: cargoConvite,
      })
      convitePendente = emailNormalizado

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: emailNormalizado,
        password: form.senha,
        options: { data: { nome: form.nome } },
      })
      if (token && refresh) await supabase.auth.setSession({ access_token: token, refresh_token: refresh })

      if (authData?.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
        await removerConvite(emailNormalizado).catch(() => {})
        convitePendente = null
        toast('E-mail já existe no Auth. Só o super admin pode vincular manualmente (UUID).')
        return
      }

      if (authError) {
        await removerConvite(emailNormalizado).catch(() => {})
        convitePendente = null
        throw authError
      }
      convitePendente = null
      if (authData?.user) {
        await vincularUsuarioEmpresa(authData.user.id, oid)
        try {
          await salvarAcesso(authData.user.id, { permissoes: mapaDaFuncao(form.funcao), gerente })
          toast('Usuário criado e vinculado à empresa ✓')
        } catch {
          toast('Usuário criado, mas a função não foi salva. Escolha a função na lista.')
        }
        setModalOpen(false)
        setForm({ nome: '', email: '', senha: '', funcao: 'garcom' })
        carregar()
      }
    } catch (e) {
      if (convitePendente) await removerConvite(convitePendente).catch(() => {})
      toast('Erro: ' + e.message)
    } finally { setSaving(false) }
  }

  async function remover(u) {
    if (!possoGerenciar) return toast('Sem permissão.')
    if (!window.confirm(`Remover ${u.nome || u.email} desta empresa?`)) return
    try {
      await desvincularUsuarioEmpresa(u.id, oid)
      toast('Usuário removido ✓')
      carregar()
    } catch (e) { toast('Erro: ' + e.message) }
  }

  return (
    <>
      <PageHead
        title="Equipe & Permissões"
        sub={`${usuarios.length} ${usuarios.length === 1 ? 'membro' : 'membros'} na organização`}
        actions={possoGerenciar ? <button className="btn btn-primary" onClick={() => setModalOpen(true)}>+ Adicionar Membro</button> : null}
      />

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Membro</th>
              <th>Função</th>
              <th>Telas liberadas</th>
              {possoGerenciar && <th style={{ textAlign: 'right' }}>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={4} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando equipe…</td></tr>}
            {!loading && usuarios.length === 0 && <tr><td colSpan={4} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum membro encontrado.</td></tr>}
            {usuarios.map((u, i) => (
              <tr key={u.id}>
                <td>
                  <div className="person">
                    <div className={`avatar av-${(i % 6) + 1}`}>{(u.nome || u.email || '??').substring(0, 2).toUpperCase()}</div>
                    <div>
                      <b>{u.nome || '—'}</b>
                      <span>{u.email}</span>
                    </div>
                  </div>
                </td>
                <td>
                  {u.cargo === 'super_admin' ? <Badge color="v2">SUPER ADMIN</Badge>
                    : !possoGerenciar || u.id === user?.id ? (
                      <Badge color={funcaoDoUsuario(u) === 'gerente' ? 'violet' : 'gray'}>
                        {FUNCOES.find((f) => f.id === funcaoDoUsuario(u))?.label || (funcaoDoUsuario(u) === 'total' ? 'Acesso total' : 'Personalizado')}
                      </Badge>
                    ) : (
                      <select className="select-mini" aria-label={`Função de ${u.nome || u.email}`} value={funcaoDoUsuario(u)} onChange={(e) => mudarFuncao(u, e.target.value)}>
                        {funcaoDoUsuario(u) === 'total' && <option value="total" disabled>Acesso total (não definido)</option>}
                        {funcaoDoUsuario(u) === 'personalizado' && <option value="personalizado" disabled>Personalizado</option>}
                        {funcoesEmpresa.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                      </select>
                    )}
                </td>
                <td>
                  {u.cargo === 'super_admin' || funcaoDoUsuario(u) === 'gerente' ? (
                    <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>Tudo que a empresa contratou</span>
                  ) : !possoGerenciar || u.id === user?.id ? (
                    <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>{nomesTelas(telasMarcadas(u.permissoes)) || '—'}</span>
                  ) : (
                    <>
                      <button className="btn btn-ghost btn-sm" aria-expanded={expandido === u.id} onClick={() => setExpandido(expandido === u.id ? null : u.id)}>
                        {funcaoDoUsuario(u) === 'total' ? 'todas · ajustar' : `${telasEmpresa.filter((t) => telasMarcadas(u.permissoes).includes(t.key)).length} liberadas · ajustar`}
                      </button>
                      {expandido === u.id && (
                        <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {telasEmpresa.map((p) => {
                            const ativo = funcaoDoUsuario(u) === 'total' ? !['ver_precos', 'estoque_saida'].includes(p.key) : telasMarcadas(u.permissoes).includes(p.key)
                            return (
                              <button
                                key={p.key}
                                className={`chip${ativo ? ' chip-on' : ''}`}
                                aria-pressed={ativo}
                                onClick={() => togglePermissao(u, p.key)}
                                title={ativo ? 'Clique para remover' : 'Clique para liberar'}
                              >
                                {ativo ? '✓' : '○'} {p.label}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </>
                  )}
                </td>
                {possoGerenciar && (
                  <td style={{ textAlign: 'right' }}>
                    {u.id !== user?.id && u.cargo !== 'super_admin' && (
                      <button className="btn btn-red-ghost btn-sm" onClick={() => remover(u)}>Remover</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <Modal
          title="Adicionar Membro"
          subtitle="Cria o acesso e vincula à empresa atual"
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={adicionar} disabled={saving}>{saving ? 'Criando…' : 'Criar membro'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="Nome">
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome completo" />
            </Field>
            <Field label="E-mail *">
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="membro@empresa.com.br" />
            </Field>
            <Field label="Senha provisória (mín. 6)">
              <input type="password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} placeholder="••••••••" />
            </Field>
            <Field label="Função">
              <select value={form.funcao} onChange={(e) => setForm({ ...form, funcao: e.target.value })}>
                {funcoesEmpresa.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </Field>
            <p style={{ fontSize: '.76rem', color: 'var(--muted)', margin: 0 }}>
              {form.funcao === 'gerente'
                ? 'Vê tudo que a empresa contratou e gerencia a equipe.'
                : `Telas: ${nomesTelas(FUNCOES.find((f) => f.id === form.funcao)?.telas || []) || '—'}. Dá para ajustar tela por tela depois de criar.`}
            </p>
          </div>
        </Modal>
      )}
    </>
  )
}
