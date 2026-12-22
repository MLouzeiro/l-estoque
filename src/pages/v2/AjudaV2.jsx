import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { PageHead, Card } from '../../components/v2/ui'
import { CATEGORIAS_AJUDA, GUIAS_AUTOAJUDA, buscarGuias } from '../../data/autoajudaGuias'
import { GuiaAutoajudaView } from '../../components/ajuda/GuiaAutoajudaView'
import { EVENTO_ABRIR_TOUR } from '../../data/tourPrimeiroAcesso'

export default function AjudaV2() {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('todas')
  const [guiaId, setGuiaId] = useState(GUIAS_AUTOAJUDA[0].id)

  const guias = useMemo(() => buscarGuias(busca, categoria), [busca, categoria])
  const selecionado = guias.find((g) => g.id === guiaId) || guias[0] || null

  return (
    <>
      <PageHead
        title="Central de Autoajuda"
        sub="Guias visuais com prints das telas e passo a passo para usar todo o sistema sem treinamento"
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_TOUR))}>
            Ver tour de boas-vindas
          </button>
        }
      />

      <div className="filter-bar" style={{ marginBottom: 14 }}>
        <div className="search-mini" style={{ minWidth: 260 }}>
          <Search size={14} />
          <input
            placeholder="Buscar tela ou dúvida (nota, uber, pix, estoque…)"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CATEGORIAS_AJUDA.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoria(cat.id)}
              className={`btn btn-sm ${categoria === cat.id ? 'btn-primary' : 'btn-ghost'}`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="spacer" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 310px) minmax(0, 1fr)', gap: 14, alignItems: 'start' }}>
        <Card style={{ padding: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.65, padding: '6px 8px', textTransform: 'uppercase' }}>
            {guias.length} guia(s) disponíveis
          </div>
          {guias.length === 0 && (
            <p style={{ fontSize: 12, opacity: 0.65, padding: 10 }}>
              Nenhum guia encontrado para "{busca}".
            </p>
          )}
          <div style={{ display: 'grid', gap: 4 }}>
            {guias.map((g) => {
              const ativo = selecionado?.id === g.id
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGuiaId(g.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid ' + (ativo ? 'var(--accent)' : 'transparent'),
                    background: ativo ? 'var(--accent-soft)' : 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{g.titulo}</div>
                  <div style={{ fontSize: 11, opacity: 0.7, marginTop: 2 }}>{g.subtitulo}</div>
                </button>
              )
            })}
          </div>
        </Card>

        <Card style={{ padding: 18 }}>
          {selecionado ? (
            <GuiaAutoajudaView guia={selecionado} onNavegar={(rota) => navigate(rota)} />
          ) : (
            <p style={{ fontSize: 13, opacity: 0.7 }}>Selecione um guia ao lado ou limpe o filtro de busca.</p>
          )}
        </Card>
      </div>
    </>
  )
}
