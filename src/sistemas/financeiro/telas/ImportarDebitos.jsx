import { useMemo, useState } from 'react'
import { Badge, toast } from '../../../components/v2/ui'
import { hojeStr } from '../financeiroResumo'
import { criarDespesa, garantirCategoriaFinanceira } from '../financeiroService'
import { extrairDebitos, marcarJaLancados, despesaDoDebito, valorDeTexto, FONTES_DEBITO, ORIGENS_DEBITO } from '../debitosImport'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function ImportarDebitos({ organizacaoId, despesas = [], onSalvo }) {
  const [texto, setTexto] = useState('')
  const [lendo, setLendo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [debitos, setDebitos] = useState([])
  const hoje = hojeStr()

  const selecionados = useMemo(() => debitos.filter((d) => d.marcado), [debitos])
  const totalSel = selecionados.reduce((s, d) => s + (Number(d.valor) || 0), 0)

  function adicionar(lista) {
    setDebitos((atual) => {
      const chaves = new Set(atual.map((d) => d.chave))
      const novos = marcarJaLancados(lista, despesas).filter((d) => !chaves.has(d.chave)).map((d) => ({ ...d, marcado: !d.jaLancado, valorTxt: d.valor.toFixed(2).replace('.', ',') }))
      return [...atual, ...novos]
    })
    return lista.length
  }

  async function lerArquivos(files) {
    const lista = [...(files || [])]
    if (!lista.length) return
    setErro(''); setLendo(true)
    let achados = 0
    const falhas = []
    for (const f of lista) {
      try {
        let conteudo
        if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
          const { extrairTextoPdf } = await import('../leitorPdf')
          conteudo = await extrairTextoPdf(f)
        } else {
          conteudo = await f.text()
        }
        achados += adicionar(extrairDebitos(conteudo))
      } catch (e) {
        falhas.push(e.message)
      }
    }
    setLendo(false)
    if (falhas.length) setErro(falhas.join(' '))
    else if (!achados) setErro('Nenhum valor em reais encontrado. Confira se o arquivo é o relatório de débitos ou cole o texto abaixo.')
  }

  function lerTexto() {
    setErro('')
    const n = adicionar(extrairDebitos(texto))
    if (!n) setErro('Nenhum valor em reais encontrado no texto colado.')
    else setTexto('')
  }

  const alterar = (chave, campos) => setDebitos((l) => l.map((d) => (d.chave === chave ? { ...d, ...campos } : d)))

  async function lancar() {
    if (!selecionados.length) return
    setSalvando(true); setErro('')
    let ok = 0
    const falhas = []
    const categorias = new Set()
    for (const d of selecionados) {
      try {
        const dados = despesaDoDebito(d, hoje)
        if (!categorias.has(dados.categoria)) { await garantirCategoriaFinanceira(organizacaoId, dados.categoria, 'saida'); categorias.add(dados.categoria) }
        await criarDespesa(organizacaoId, dados)
        ok += 1
        setDebitos((l) => l.filter((x) => x.chave !== d.chave))
      } catch (e) {
        falhas.push(`${d.descricao}: ${e.message}`)
      }
    }
    setSalvando(false)
    if (ok) { toast(`${ok} débito(s) lançado(s) em contas a pagar ✓`); onSalvo?.() }
    if (falhas.length) setErro(falhas.slice(0, 3).join(' · '))
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card" style={{ padding: 16 }}>
        <h3 style={{ margin: '0 0 4px' }}>Importar débitos do CPF ou CNPJ</h3>
        <p style={{ margin: '0 0 12px', fontSize: '.82rem', color: 'var(--text-dim)' }}>
          Baixe os relatórios oficiais (são grátis com login gov.br) e envie aqui. O arquivo é lido no seu navegador e não é enviado a ninguém; só os débitos que você confirmar viram contas a pagar.
        </p>
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
          {FONTES_DEBITO.map((f) => (
            <div key={f.origem} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, fontSize: '.8rem' }}>
              <b>{f.nome}</b>
              <div style={{ color: 'var(--text-dim)', margin: '4px 0' }}>{f.onde}</div>
              {f.url ? <a href={f.url} target="_blank" rel="noopener noreferrer">Abrir site oficial ↗</a> : <span style={{ color: 'var(--muted)' }}>Varia por estado</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', alignItems: 'start' }}>
          <div className="field">
            <label htmlFor="deb-arquivo">Relatórios (PDF ou TXT, pode enviar vários)</label>
            <input id="deb-arquivo" type="file" multiple accept=".pdf,.txt,application/pdf,text/plain" disabled={lendo} onChange={(e) => { lerArquivos(e.target.files); e.target.value = '' }} />
          </div>
          <div className="field">
            <label htmlFor="deb-texto">Ou cole o texto do relatório</label>
            <textarea id="deb-texto" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Abra o PDF, Ctrl+A, Ctrl+C e cole aqui" />
            <button type="button" className="btn btn-sm btn-ghost" style={{ marginTop: 6 }} disabled={!texto.trim()} onClick={lerTexto}>Ler texto colado</button>
          </div>
        </div>
        {lendo && <div style={{ fontSize: '.8rem', color: 'var(--muted)', marginTop: 8 }}>Lendo arquivos…</div>}
        {erro && <div role="alert" style={{ color: 'var(--red)', fontSize: '.82rem', marginTop: 8 }}>{erro}</div>}
      </div>

      {debitos.length > 0 && (
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
            <div>
              <b>Confira os débitos encontrados</b>
              <div style={{ fontSize: '.78rem', color: 'var(--muted)' }}>Ajuste descrição, vencimento e valor. Linhas que não são débito: desmarque.</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDebitos([])} disabled={salvando}>Limpar</button>
              <button type="button" className="btn btn-primary" onClick={lancar} disabled={salvando || !selecionados.length}>
                {salvando ? 'Lançando…' : `Lançar ${selecionados.length} em contas a pagar · ${fmt(totalSel)}`}
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl" style={{ fontSize: '.82rem' }}>
              <thead><tr><th /><th>Origem</th><th>Descrição</th><th>Vencimento</th><th style={{ textAlign: 'right' }}>Valor (R$)</th><th>Situação</th></tr></thead>
              <tbody>
                {debitos.map((d) => {
                  const vencido = (d.vencimento || hoje) < hoje
                  return (
                    <tr key={d.chave} style={{ opacity: d.marcado ? 1 : 0.55 }}>
                      <td><input type="checkbox" aria-label={`Lançar ${d.descricao}`} checked={!!d.marcado} onChange={(e) => alterar(d.chave, { marcado: e.target.checked })} /></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{ORIGENS_DEBITO[d.origem]?.rotulo || d.origem}</td>
                      <td><input aria-label="Descrição" value={d.descricao} maxLength={120} onChange={(e) => alterar(d.chave, { descricao: e.target.value })} style={{ minWidth: 260, width: '100%' }} /></td>
                      <td><input aria-label="Vencimento" type="date" value={d.vencimento || ''} onChange={(e) => alterar(d.chave, { vencimento: e.target.value || null })} /></td>
                      <td style={{ textAlign: 'right' }}>
                        <input aria-label="Valor" inputMode="decimal" value={d.valorTxt} style={{ width: 110, textAlign: 'right' }}
                          onChange={(e) => alterar(d.chave, { valorTxt: e.target.value, valor: valorDeTexto(e.target.value) ?? 0 })} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {d.jaLancado ? <Badge color="gray">JÁ LANÇADO</Badge> : vencido ? <Badge color="red">VENCIDO</Badge> : <Badge color="amber">A VENCER</Badge>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: '.75rem', color: 'var(--muted)', margin: '8px 0 0' }}>
            Sem vencimento no relatório, o débito entra com a data de hoje. Ele aparece em Lançamentos como saída pendente (boleto) para você dar baixa quando pagar.
          </p>
        </div>
      )}
    </div>
  )
}
