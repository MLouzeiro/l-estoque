import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { Modal, PageHead, Badge, Field, toast } from '../../components/v2/ui'

const fmtFull = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const MASTER_PASSWORD = import.meta.env.VITE_MASTER_PASSWORD || 'Senha@123'

const STATUS_OPTIONS = [
  { key: 'ativo', label: 'Ativo', color: 'green' },
  { key: 'atrasado', label: 'Atrasado', color: 'amber' },
  { key: 'suspenso', label: 'Suspenso', color: 'red' },
]

export default function AdminV2() {
  const { empresa: empresaAtual, trocarEmpresa } = useAuth()
  const navigate = useNavigate()
  const [empresas, setEmpresas] = useState([])
  const [planos, setPlanos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ nome: '', documento: '' })
  const [saving, setSaving] = useState(false)

  async function carregar() {
    setLoading(true)
    try {
      const [{ data }, { data: planosData }] = await Promise.all([
        supabase.from('organizacoes').select('*').order('created_at', { ascending: false }),
        supabase.from('planos').select('id, nome, slug').order('ordem', { ascending: true }).then((r) => ({ data: r.data || [] })),
      ])
      setEmpresas(data || [])
      setPlanos(planosData || [])
    } catch (e) { toast('Erro: ' + e.message) } finally { setLoading(false) }
  }
  useEffect(() => { carregar() }, [])

  async function mudarStatus(id, novoStatus) {
    try {
      const { data, error } = await supabase
        .from('organizacoes')
        .update({ status_assinatura: novoStatus })
        .eq('id', id)
        .select('id')
      if (error) throw error
      if (!data?.length) throw new Error('Empresa não encontrada ou sem permissão para alterar.')
      setEmpresas((prev) => prev.map((e) => (e.id === id ? { ...e, status_assinatura: novoStatus } : e)))
      toast('Status atualizado ✓')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function acessarComo(empresa) {
    try {
      await trocarEmpresa(empresa.id)
      toast(`Acessando como ${empresa.nome} ✓`)
      navigate('/')
    } catch (e) {
      toast('Erro: ' + e.message)
    }
  }

  async function criar() {
    if (!form.nome?.trim()) { toast('Informe o nome da empresa.'); return }
    setSaving(true)
    try {
      const { error } = await supabase.from('organizacoes').insert([{
        nome: form.nome.trim(),
        cnpj: form.documento || null,
        ativo: true,
        status_assinatura: 'ativo',
        modulos: ['pdv', 'estoque', 'financeiro'],
      }])
      if (error) throw error
      toast('Empresa criada ✓')
      setModalOpen(false)
      setForm({ nome: '', documento: '' })
      carregar()
    } catch (e) { toast('Erro: ' + e.message) } finally { setSaving(false) }
  }

  async function deletar(id, nome) {
    const senha = window.prompt(`⚠️ PERIGO: Você vai apagar a empresa "${nome}" e TODOS os dados dela.\n\nDigite a SENHA MASTER para confirmar:`)
    if (senha === null) return
    if (senha !== MASTER_PASSWORD) { toast('Senha master incorreta.'); return }
    if (!window.confirm(`Tem certeza absoluta? A empresa "${nome}" será destruída para sempre.`)) return
    setLoading(true)
    try {
      await supabase.from('convites').delete().eq('organizacao_id', id)
      await supabase.from('venda_itens').delete().eq('organizacao_id', id)
      await supabase.from('historico_estoque').delete().eq('organizacao_id', id)
      await supabase.from('lotes').delete().eq('organizacao_id', id)
      await supabase.from('clientes_contrato').delete().eq('organizacao_id', id)
      await supabase.from('vendas').delete().eq('organizacao_id', id)
      await supabase.from('despesas').delete().eq('organizacao_id', id)
      await supabase.from('contratos').delete().eq('organizacao_id', id)
      await supabase.from('produtos').delete().eq('organizacao_id', id)
      await supabase.from('categorias_produtos').delete().eq('organizacao_id', id)
      await supabase.from('marcas_produtos').delete().eq('organizacao_id', id)
      await supabase.from('perfis').delete().eq('organizacao_id', id)
      await supabase.from('organizacoes').delete().eq('id', id)
      toast('Empresa deletada ✓')
      carregar()
    } catch (e) { toast('Erro ao deletar: ' + e.message) } finally { setLoading(false) }
  }

  const statusOf = (e) => STATUS_OPTIONS.find((s) => s.key === (e.status_assinatura || 'ativo')) || STATUS_OPTIONS[0]
  const planoNome = (e) => planos.find((p) => p.id === e.plano_id)?.nome || 'Sem plano'

  return (
    <>
      <PageHead
        title="Super Admin"
        sub="Controle de clientes, status e acessos do sistema"
        actions={<button className="btn btn-primary" onClick={() => setModalOpen(true)}>+ Nova Empresa</button>}
      />

      <div className="kpi-grid">
        <div className="card kpi"><div className="k-top"><span className="k-label">Empresas</span></div><div className="k-value">{empresas.length}</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Ativas</span></div><div className="k-value">{empresas.filter((e) => (e.status_assinatura || 'ativo') === 'ativo').length}</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Suspensas</span></div><div className="k-value">{empresas.filter((e) => e.status_assinatura === 'suspenso').length}</div></div>
        <div className="card kpi"><div className="k-top"><span className="k-label">Atrasadas</span></div><div className="k-value">{empresas.filter((e) => e.status_assinatura === 'atrasado').length}</div></div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Empresa</th>
              <th>CNPJ</th>
              <th>Plano</th>
              <th>Status</th>
              <th>M��dulos adquiridos</th>
              <th>Cliente desde</th>
              <th style={{ textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando empresas…</td></tr>}
            {!loading && empresas.length === 0 && <tr><td colSpan={7} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhuma empresa cadastrada.</td></tr>}
            {empresas.map((e) => {
              const st = statusOf(e)
              return (
                <tr key={e.id}>
                  <td>
                    <div className="person">
                      <div className="prod-img">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                      </div>
                      <div>
                        <b>{e.nome}</b>
                        <span>{e.id === empresaAtual?.id ? 'empresa atual' : '—'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="num">{e.cnpj || '—'}</td>
                  <td><span className="chip">{planoNome(e)}</span></td>
                  <td>
                    <select className="select-mini" value={e.status_assinatura || 'ativo'} onChange={(ev) => mudarStatus(e.id, ev.target.value)}>
                      {STATUS_OPTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </td>
                  <td>
                    <div className="chips">
                      {(e.modulos || []).length === 0 && <span className="chip">Nenhum</span>}
                      {(e.modulos || []).map((m) => <span key={m} className="chip" title={`Módulo adquirido: ${m}`}>{m}</span>)}
                    </div>
                  </td>
                  <td className="num">{(e.created_at || '').substring(0, 10)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                      <button title="Acessar como esta empresa" onClick={() => acessarComo(e)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                      </button>
                      <button title="Deletar empresa (requer senha master)" className="danger" onClick={() => deletar(e.id, e.nome)}>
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

      {modalOpen && (
        <Modal
          title="Nova Empresa"
          subtitle="Cliente entra como Ativo por padrão"
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={criar} disabled={saving}>{saving ? 'Criando…' : 'Criar empresa'}</button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="Nome da empresa *">
              <input value={form.nome} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} placeholder="Empresa LTDA" />
            </Field>
            <Field label="CNPJ">
              <input value={form.documento} onChange={(ev) => setForm({ ...form, documento: ev.target.value })} placeholder="00.000.000/0001-00" />
            </Field>
          </div>
        </Modal>
      )}
    </>
  )
}
