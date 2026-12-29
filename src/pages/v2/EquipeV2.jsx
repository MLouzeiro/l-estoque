import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { listarUsuariosDaEmpresa, vincularUsuarioEmpresa, desvincularUsuarioEmpresa, criarConvite, removerConvite } from '../../services/usuarioEmpresaService'
import { permissoesParaMapa } from '../../utils/permissoes'
import { Modal, PageHead, Badge, Field, toast } from '../../components/v2/ui'

const PERMISSOES = [
  { key: 'vendas', label: 'Vendas (PDV)' },
  { key: 'estoque', label: 'Estoque' },
  { key: 'estoque_saida', label: 'Lançar saídas do estoque' },
  { key: 'financeiro', label: 'Financeiro' },
  { key: 'ordens_servico', label: 'Ordens de Serviço' },
  { key: 'ver_precos', label: 'Ver preços/custos' },
]

export default function EquipeV2() {
  const { empresa, user } = useAuth()
  const oid = empresa?.id
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [meuCargo, setMeuCargo] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', senha: '', is_admin: false })
  const [saving, setSaving] = useState(false)
  const [expandido, setExpandido] = useState(null)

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

  async function toggleAdmin(u) {
    if (!possoGerenciar) return toast('Sem permissão para gerenciar cargos.')
    try {
      const novo = !u.is_admin
      const { data: atualizados, error } = await supabase
        .from('perfis')
        .update({ is_admin: novo, cargo: novo ? 'admin' : 'vendedor' })
        .eq('id', u.id)
        .select('id')
      if (error) throw error
      if (!atualizados?.length) throw new Error('Sem permissão para alterar o cargo.')
      setUsuarios((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_admin: novo, cargo: novo ? 'admin' : 'vendedor' } : x)))
      toast('Cargo atualizado ✓')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function togglePermissao(u, key) {
    if (!possoGerenciar) return toast('Sem permissão para gerenciar permissões.')
    const novas = permissoesParaMapa(u.permissoes)
    if (novas[key]) delete novas[key]
    else novas[key] = true
    try {
      const { data: atualizadas, error } = await supabase
        .from('perfis')
        .update({ permissoes: novas })
        .eq('id', u.id)
        .select('id')
      if (error) throw error
      if (!atualizadas?.length) throw new Error('Sem permissão para alterar permissões.')
      setUsuarios((prev) => prev.map((x) => (x.id === u.id ? { ...x, permissoes: novas } : x)))
      toast('Permissões salvas ✓')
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
      const cargoConvite = form.is_admin ? 'admin' : 'vendedor'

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
        toast('E-mail jǭ existe no Auth. S�� o super admin pode vincular manualmente (UUID).')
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
        toast('Usuário criado e vinculado à empresa ✓')
        setModalOpen(false)
        setForm({ nome: '', email: '', senha: '', is_admin: false })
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
              <th>Cargo</th>
              <th>Permissões</th>
              <th>Status admin</th>
              {possoGerenciar && <th style={{ textAlign: 'right' }}>Ações</th>}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando equipe…</td></tr>}
            {!loading && usuarios.length === 0 && <tr><td colSpan={5} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum membro encontrado.</td></tr>}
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
                  <Badge color={u.cargo === 'super_admin' ? 'v2' : u.is_admin ? 'violet' : 'gray'}>
                    {u.cargo === 'super_admin' ? 'SUPER ADMIN' : u.is_admin ? 'ADMIN' : 'VENDEDOR'}
                  </Badge>
                </td>
                <td>
                  {possoGerenciar ? (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setExpandido(expandido === u.id ? null : u.id)}>
                        {Object.values(permissoesParaMapa(u.permissoes)).filter(Boolean).length} concedidas · gerenciar
                      </button>
                      {expandido === u.id && (
                        <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {PERMISSOES.map((p) => {
                            const ativo = permissoesParaMapa(u.permissoes)[p.key] === true
                            return (
                              <button
                                key={p.key}
                                className={`chip${ativo ? ' chip-on' : ''}`}
                                onClick={() => togglePermissao(u, p.key)}
                                title={ativo ? 'Clique para remover' : 'Clique para conceder'}
                              >
                                {ativo ? '✓' : '○'} {p.label}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="badge b-gray">{Object.values(permissoesParaMapa(u.permissoes)).filter(Boolean).length} concedidas</span>
                  )}
                </td>
                <td>
                  {possoGerenciar && u.cargo !== 'super_admin' && u.id !== user?.id ? (
                    <button
                      onClick={() => toggleAdmin(u)}
                      className={`switch${u.is_admin ? ' on' : ''}`}
                      title={u.is_admin ? 'Remover admin' : 'Tornar admin'}
                    >
                      <span />
                    </button>
                  ) : (
                    <span style={{ fontSize: '.72rem', color: 'var(--muted)' }}>{u.id === user?.id ? 'você' : u.is_admin ? '—' : '—'}</span>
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
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '.78rem', color: 'var(--text-dim)', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.is_admin} onChange={(e) => setForm({ ...form, is_admin: e.target.checked })} style={{ accentColor: 'var(--accent)' }} />
              Criar como administrador
            </label>
          </div>
        </Modal>
      )}
    </>
  )
}
