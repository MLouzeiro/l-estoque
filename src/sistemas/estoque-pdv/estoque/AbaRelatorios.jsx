import { useState } from 'react'
import { Badge } from '../../../components/v2/ui'
import { listaDeCompra, produtosParados, curvaAbcPorSaida, valorPorCategoria, lotesVencendo, gerarCsvEstoque } from '../estoqueCalculos'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtQtd = (v) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
const fmtDia = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '—')

function baixarCsv(nome, conteudo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const RELATORIOS_ESTOQUE = [
  ['compra', 'Lista de compra'],
  ['validade', 'Lotes e validade'],
  ['parados', 'Produtos parados'],
  ['abc', 'Curva ABC (mais vendidos)'],
  ['categoria', 'Valor por categoria'],
]

/** Relatórios do estoque, cada um com exportação para planilha (CSV). */
export default function AbaRelatorios({ produtos = [], lotes = [], resumo = [], fornecedores = [], hoje, relatorioInicial = 'compra', diasResumo = 90 }) {
  const [rel, setRel] = useState(relatorioInicial)
  const [diasParado, setDiasParado] = useState(60)
  const forn = new Map(fornecedores.map((f) => [f.id, f.nome]))

  const compra = listaDeCompra(produtos)
  const vencendo = lotesVencendo(lotes, hoje, 60)
  const parados = produtosParados(produtos, resumo, { hoje, dias: diasParado })
  const abc = curvaAbcPorSaida(produtos, resumo)
  const cats = valorPorCategoria(produtos)
  const totalCats = cats.reduce((s, c) => s + c.valor, 0)

  function exportar() {
    const mapa = {
      compra: [compra, [{ titulo: 'Produto', valor: 'nome' }, { titulo: 'Fornecedor', valor: (p) => forn.get(p.fornecedor_id) || p.fornecedor || '' }, { titulo: 'Estoque', valor: 'estoque' }, { titulo: 'Mínimo', valor: 'estoque_minimo' }, { titulo: 'Comprar', valor: 'sugestao' }, { titulo: 'Custo previsto', valor: (p) => String(p.custoPrevisto).replace('.', ',') }]],
      validade: [vencendo, [{ titulo: 'Produto', valor: (l) => l.produtos?.nome || '' }, { titulo: 'Lote', valor: 'numero_lote' }, { titulo: 'Quantidade', valor: 'quantidade' }, { titulo: 'Validade', valor: (l) => fmtDia(l.validade) }, { titulo: 'Dias', valor: 'dias' }]],
      parados: [parados, [{ titulo: 'Produto', valor: 'nome' }, { titulo: 'Estoque', valor: 'estoque' }, { titulo: 'Última saída', valor: (p) => fmtDia(p.ultimaSaida) }, { titulo: 'Valor parado', valor: (p) => String(p.valorParado).replace('.', ',') }]],
      abc: [abc, [{ titulo: 'Classe', valor: 'classe' }, { titulo: 'Produto', valor: 'nome' }, { titulo: 'Quantidade vendida', valor: 'qtdSaida' }, { titulo: 'Valor vendido', valor: (p) => String(p.valorSaida).replace('.', ',') }, { titulo: '%', valor: (p) => String(p.percentual).replace('.', ',') }]],
      categoria: [cats, [{ titulo: 'Categoria', valor: 'categoria' }, { titulo: 'Valor (custo)', valor: (c) => String(c.valor).replace('.', ',') }]],
    }
    const [linhas, colunas] = mapa[rel]
    baixarCsv(`estoque-${rel}-${hoje}.csv`, gerarCsvEstoque(linhas, colunas))
  }

  const vazio = (txt) => <tr><td colSpan={6} style={{ padding: 20, color: 'var(--muted)' }}>{txt}</td></tr>

  return (
    <div id="aba-relatorios-estoque">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12, alignItems: 'center' }}>
        {RELATORIOS_ESTOQUE.map(([v, r]) => (
          <button key={v} className={`btn btn-sm ${rel === v ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={rel === v} onClick={() => setRel(v)}>{r}</button>
        ))}
        <div style={{ flex: 1 }} />
        <button id="rel-exportar" className="btn btn-ghost btn-sm" onClick={exportar}>⬇ Exportar planilha</button>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        {rel === 'compra' && (
          <table className="tbl" style={{ minWidth: 560 }}>
            <thead><tr><th>Produto</th><th>Fornecedor</th><th style={{ textAlign: 'right' }}>Estoque</th><th style={{ textAlign: 'right' }}>Mínimo</th><th style={{ textAlign: 'right' }}>Comprar</th><th style={{ textAlign: 'right' }}>Custo previsto</th></tr></thead>
            <tbody>
              {!compra.length && vazio('Nada abaixo do mínimo. Defina o "Estoque mínimo" no cadastro dos produtos para receber o alerta.')}
              {compra.map((p) => (
                <tr key={p.id}><td><b>{p.nome}</b></td><td>{forn.get(p.fornecedor_id) || p.fornecedor || '—'}</td><td style={{ textAlign: 'right' }}>{fmtQtd(p.estoque)} {p.sigla || 'UN'}</td><td style={{ textAlign: 'right' }}>{fmtQtd(p.estoque_minimo)}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{fmtQtd(p.sugestao)}</td><td style={{ textAlign: 'right' }}>{fmt(p.custoPrevisto)}</td></tr>
              ))}
              {compra.length > 0 && <tr><td colSpan={5} style={{ textAlign: 'right' }}><b>Total previsto</b></td><td style={{ textAlign: 'right' }}><b>{fmt(compra.reduce((s, p) => s + p.custoPrevisto, 0))}</b></td></tr>}
            </tbody>
          </table>
        )}

        {rel === 'validade' && (
          <table className="tbl" style={{ minWidth: 520 }}>
            <thead><tr><th>Produto</th><th>Lote</th><th style={{ textAlign: 'right' }}>Quantidade</th><th>Validade</th><th>Situação</th></tr></thead>
            <tbody>
              {!vencendo.length && vazio('Nenhum lote vencendo nos próximos 60 dias. Informe lote e validade na entrada de estoque.')}
              {vencendo.map((l) => (
                <tr key={l.id}><td><b>{l.produtos?.nome || '—'}</b></td><td>{l.numero_lote || '—'}</td><td style={{ textAlign: 'right' }}>{fmtQtd(l.quantidade)} {l.produtos?.sigla || ''}</td><td>{fmtDia(l.validade)}</td>
                  <td><Badge color={l.dias < 0 ? 'red' : l.dias <= 30 ? 'amber' : 'gray'}>{l.dias < 0 ? 'Vencido' : l.dias === 0 ? 'Vence hoje' : `${l.dias} dias`}</Badge></td></tr>
              ))}
            </tbody>
          </table>
        )}

        {rel === 'parados' && (<>
          <div style={{ padding: '10px 14px', display: 'flex', gap: 8, alignItems: 'center', fontSize: '.82rem', flexWrap: 'wrap' }}>
            <label htmlFor="rel-dias">Sem saída há</label>
            <select id="rel-dias" value={diasParado} onChange={(e) => setDiasParado(Number(e.target.value))}>
              {[30, 60, 90].map((d) => <option key={d} value={d}>{d} dias</option>)}
            </select>
            <span style={{ color: 'var(--muted)' }}>· considera os últimos {diasResumo} dias de movimentação</span>
          </div>
          <table className="tbl" style={{ minWidth: 520 }}>
            <thead><tr><th>Produto</th><th style={{ textAlign: 'right' }}>Estoque</th><th>Última saída</th><th style={{ textAlign: 'right' }}>Valor parado (custo)</th></tr></thead>
            <tbody>
              {!parados.length && vazio('Nenhum produto parado nesse período.')}
              {parados.map((p) => (
                <tr key={p.id}><td><b>{p.nome}</b></td><td style={{ textAlign: 'right' }}>{fmtQtd(p.estoque)} {p.sigla || 'UN'}</td><td>{p.ultimaSaida ? fmtDia(p.ultimaSaida) : `nenhuma em ${diasResumo} dias`}</td><td style={{ textAlign: 'right' }}>{fmt(p.valorParado)}</td></tr>
              ))}
            </tbody>
          </table>
        </>)}

        {rel === 'abc' && (
          <table className="tbl" style={{ minWidth: 520 }}>
            <thead><tr><th>Classe</th><th>Produto</th><th style={{ textAlign: 'right' }}>Vendido ({diasResumo} dias)</th><th style={{ textAlign: 'right' }}>Valor</th><th style={{ textAlign: 'right' }}>%</th></tr></thead>
            <tbody>
              {!abc.length && vazio('Sem saídas no período.')}
              {abc.map((p) => (
                <tr key={p.id}><td><Badge color={p.classe === 'A' ? 'green' : p.classe === 'B' ? 'amber' : 'gray'}>{p.classe}</Badge></td><td><b>{p.nome}</b></td><td style={{ textAlign: 'right' }}>{fmtQtd(p.qtdSaida)} {p.sigla || 'UN'}</td><td style={{ textAlign: 'right' }}>{fmt(p.valorSaida)}</td><td style={{ textAlign: 'right' }}>{p.percentual.toLocaleString('pt-BR')}%</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {rel === 'categoria' && (
          <table className="tbl" style={{ minWidth: 420 }}>
            <thead><tr><th>Categoria</th><th style={{ textAlign: 'right' }}>Valor (custo)</th><th style={{ textAlign: 'right' }}>%</th></tr></thead>
            <tbody>
              {!cats.length && vazio('Sem produtos.')}
              {cats.map((c) => (
                <tr key={c.categoria}><td><b>{c.categoria}</b></td><td style={{ textAlign: 'right' }}>{fmt(c.valor)}</td><td style={{ textAlign: 'right' }}>{totalCats ? Math.round((c.valor / totalCats) * 1000) / 10 : 0}%</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rel === 'abc' && <p style={{ fontSize: '.74rem', color: 'var(--muted)' }}>A = produtos que somam 80% do valor vendido; B = os próximos 15%; C = o restante.</p>}
    </div>
  )
}
