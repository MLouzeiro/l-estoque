import { useRef, useState } from 'react'
import { Modal, toast } from '../../../components/v2/ui'
import { parsearPlanilhaProdutos, separarExistentes, gerarCsvEstoque } from '../estoqueCalculos'
import { criarProduto } from '../produtoService'

const MODELO = [
  { nome: 'Leite condensado 395 g', codigo: '7891000100103', categoria: 'Mercearia', marca: 'Marca', unidade: 'UN', preco: '8,90', custo: '6,49', estoque: '24', minimo: '12' },
]

/** Importa produtos de uma planilha CSV (Excel → Salvar como CSV). O estoque inicial vai para o histórico. */
export default function ModalImportar({ organizacaoId, existentes = [], onClose, onImportado }) {
  const [lido, setLido] = useState(null)
  const [importando, setImportando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const arquivoRef = useRef(null)

  async function lerArquivo(e) {
    const arq = e.target.files?.[0]
    e.target.value = ''
    if (!arq) return
    if (arq.size > 5 * 1024 * 1024) { toast('Arquivo maior que 5 MB.'); return }
    try {
      const texto = await arq.text()
      const r = parsearPlanilhaProdutos(texto)
      setLido({ ...r, ...separarExistentes(r.produtos, existentes), arquivo: arq.name })
    } catch (err) { toast(err.message); setLido(null) }
  }

  function baixarModelo() {
    const csv = gerarCsvEstoque(MODELO, ['nome', 'codigo', 'categoria', 'marca', 'unidade', 'preco', 'custo', 'estoque', 'minimo'].map((c) => ({ titulo: c, valor: c })))
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-produtos.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function importar() {
    if (!lido?.novos?.length) return
    setImportando(true)
    let ok = 0
    const falhas = []
    for (const p of lido.novos) {
      try { await criarProduto(organizacaoId, p); ok++ } catch (e) { falhas.push(`${p.nome}: ${e.message}`) }
      setProgresso(ok + falhas.length)
    }
    setImportando(false)
    toast(`${ok} produto(s) importado(s)${falhas.length ? `, ${falhas.length} com erro` : ''} ✓`)
    onImportado?.()
    onClose?.()
  }

  return (
    <Modal id="modal-importar" title="Importar produtos da planilha" subtitle="CSV salvo do Excel ou do Google Planilhas" onClose={onClose} maxW={620}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose} disabled={importando}>Cancelar</button>
        <button id="imp-confirmar" className="btn btn-primary" onClick={importar} disabled={importando || !lido?.novos?.length}>
          {importando ? `Importando ${progresso}/${lido?.novos?.length || 0}…` : `Importar ${lido?.novos?.length || 0} produto(s)`}
        </button>
      </>}>
      <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: '.84rem', display: 'grid', gap: 4 }}>
        <li>Baixe o modelo ou use sua planilha com a coluna <b>nome</b> (as outras são opcionais: código, categoria, marca, unidade, preço, custo, estoque, mínimo).</li>
        <li>No Excel: Arquivo → Salvar como → <b>CSV</b>.</li>
        <li>Escolha o arquivo abaixo, confira e importe. Produtos com o mesmo código ou nome são pulados.</li>
      </ol>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button className="btn btn-ghost" onClick={baixarModelo}>⬇ Baixar modelo</button>
        <button type="button" className="btn btn-primary" onClick={() => arquivoRef.current?.click()}>Escolher arquivo CSV</button>
        <input ref={arquivoRef} id="imp-arquivo" type="file" accept=".csv,text/csv" onChange={lerArquivo} hidden />
      </div>
      {lido && (
        <div id="imp-resumo" className="card" style={{ padding: 12, fontSize: '.84rem', display: 'grid', gap: 4 }}>
          <b>{lido.arquivo}</b>
          <span>{lido.novos.length} novo(s) para importar</span>
          {lido.repetidos.length > 0 && <span>{lido.repetidos.length} já cadastrado(s), serão pulados</span>}
          {lido.erros.length > 0 && <span style={{ color: 'var(--red)' }}>{lido.erros.length} linha(s) com problema: {lido.erros.slice(0, 5).map((e) => `linha ${e.linha} (${e.erro})`).join(', ')}{lido.erros.length > 5 ? '…' : ''}</span>}
          {lido.novos.slice(0, 5).map((p) => <small key={p.nome} style={{ color: 'var(--muted)' }}>{p.nome} · {p.estoque} {p.sigla} · R$ {p.preco.toFixed(2).replace('.', ',')}</small>)}
        </div>
      )}
    </Modal>
  )
}
