import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { listarClientes } from '../../services/crmClienteService'
import { PageHead, Badge } from '../../components/v2/ui'

export default function CrmClientesV2() {
  const { empresa } = useAuth()
  const navigate = useNavigate()
  const oid = empresa?.id
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [fStatus, setFStatus] = useState('todos')

  useEffect(() => {
    if (!oid) return
    ;(async () => {
      setLoading(true)
      try { setClientes(await listarClientes(oid)) } catch { /* silencioso */ } finally { setLoading(false) }
    })()
  }, [oid])

  const filtrados = useMemo(() => clientes.filter((c) => {
    if (fStatus !== 'todos' && c.status !== fStatus) return false
    if (busca) {
      const t = `${c.razao_social || ''} ${c.nome_fantasia || ''} ${c.cnpj_cpf || ''}`.toLowerCase()
      if (!t.includes(busca.toLowerCase())) return false
    }
    return true
  }), [clientes, fStatus, busca])

  return (
    <>
      <PageHead
        title="CRM · Clientes"
        sub={`${filtrados.length} clientes · ${filtrados.filter((c) => c.status === 'ativo').length} ativos`}
      />

      <div className="filter-bar">
        <div className="search-mini">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input placeholder="Buscar razão social, fantasia ou documento…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select className="select-mini" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="ativo">Ativos</option>
          <option value="prospect">Prospects</option>
          <option value="inativo">Inativos</option>
        </select>
        <div className="spacer" />
        <button className="btn btn-ghost" onClick={() => navigate('/crm/oportunidades')}>Ver pipeline →</button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Documento</th>
              <th>Contato</th>
              <th>Status</th>
              <th>Cadastrado em</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Carregando clientes…</td></tr>}
            {!loading && filtrados.length === 0 && <tr><td colSpan={5} style={{ padding: 24, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhum cliente encontrado.</td></tr>}
            {filtrados.map((c) => (
              <tr key={c.id} onClick={() => navigate(`/crm/clientes/${c.id}`)} style={{ cursor: 'pointer' }}>
                <td>
                  <div className="person">
                    <div className={`avatar av-${(c.razao_social?.length || 1) % 6 + 1}`}>{(c.razao_social || '??').substring(0, 2).toUpperCase()}</div>
                    <div>
                      <b>{c.razao_social}</b>
                      <span>{c.nome_fantasia || '—'}</span>
                    </div>
                  </div>
                </td>
                <td className="num">{c.cnpj_cpf || '—'}</td>
                <td style={{ fontSize: '.74rem' }}>{c.telefone || c.email || '—'}</td>
                <td><Badge color={c.status === 'ativo' ? 'green' : c.status === 'prospect' ? 'blue' : 'gray'}>{c.status || 'inativo'}</Badge></td>
                <td className="num">{(c.created_at || '').substring(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
