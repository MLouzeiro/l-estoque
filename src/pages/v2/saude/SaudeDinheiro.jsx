// Aba Meu Dinheiro — contas, transações do mês e membros do espaço
import { useMemo, useRef, useState } from 'react'
import { Modal, Field, Badge, toast } from '../../../components/v2/ui'
import { centsToBRL } from '../../../utils/money'
import { saldoContas } from '../../../utils/saudeCalculos'
import * as saudeService from '../../../services/saudeService'
import { useAuth } from '../../../contexts/AuthContext'
import { diaFortaleza } from '../../../utils/data'
import { lerNotaFiscal } from '../../../utils/ocrNota'

const fmt = (c) => centsToBRL(c)
const TIPO_CONTA = { conta_corrente: 'Conta corrente', carteira: 'Carteira', cartao_credito: 'Cartão de crédito', investimento: 'Investimento', reserva: 'Reserva', emprestimo: 'Empréstimo', financiamento: 'Financiamento' }
const CLASSE_INV = { renda_fixa: 'Renda fixa', renda_variavel: 'Renda variável' }

const CATS_DESPESA = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Vestuário', 'Impostos', 'Outros']
const CATS_RECEITA = ['Salário', 'Freelance', 'Renda extra', 'Extra', 'Corrida', 'Dividendos', 'Presente', 'Outros']

export default function SaudeDinheiro({ espaco, dados, reload, pronto, inteligencia }) {
  const { user } = useAuth()
  const [modalT, setModalT] = useState(null) // null | {tipo}
  const [modalC, setModalC] = useState(false)
  const [modalM, setModalM] = useState(false)
  const [edit, setEdit] = useState(null)
  const [form, setForm] = useState({})
  const [membros, setMembros] = useState([])
  const [convite, setConvite] = useState('')
  const [foto, setFoto] = useState(null)
  const [lendoNota, setLendoNota] = useState(false)
  const fotoRef = useRef(null)
  const mesStr = diaFortaleza().slice(0, 7)
  const salvando = Boolean(form._saving)

  const saldos = useMemo(() => saldoContas(dados.contas, dados.transacoes), [dados.contas, dados.transacoes])
  const doMes = useMemo(() => (dados.transacoes || []).filter((t) => t.data.startsWith(mesStr)), [dados.transacoes, mesStr])
  const ehDono = espaco && user && espaco.dono_id === user.id

  if (!pronto) return null
  if (dados.loading) return <div className="card" style={{ padding: 24 }}>Carregando…</div>

  const novoT = (tipo) => {
    setForm({ tipo, data: mesStr + '-01', classificacao: 'variavel', fonte: 'recorrente', efetivada: true, categoria: tipo === 'receita' ? 'Salário' : 'Alimentação' })
    setFoto(null); setEdit(null); setModalT(tipo)
  }
  const abrirEdit = (t) => {
    setForm({ ...t, valor: String(t.valor ?? '') })
    setFoto(null); setEdit(t); setModalT(t.tipo)
  }

  async function escolherFoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const tipo = file.type || (/\.pdf$/i.test(file.name || '') ? 'application/pdf' : 'image/jpeg')
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(tipo)) {
      toast('Envie uma imagem JPG/PNG/WebP ou um PDF.')
      return
    }
    if (file.size > 10 * 1024 * 1024) { toast('O comprovante deve ter até 10 MB.'); return }
    if (tipo === 'application/pdf') {
      setFoto({ arquivo: file, preview: null, pdf: true, nome: file.name })
      toast('PDF anexado. Confira os dados manualmente.')
      return
    }
    setLendoNota(true)
    try {
      const nota = await lerNotaFiscal(file)
      setFoto(nota)
      setForm((f) => {
        const categoria = nota.categoria && CATS_DESPESA.includes(nota.categoria) ? nota.categoria : f.categoria
        return {
          ...f,
          descricao: nota.descricao || f.descricao,
          valor: nota.total > 0 ? String(nota.total) : f.valor,
          data: nota.data || f.data,
          categoria,
        }
      })
      if (nota.erro) toast(nota.erro)
      else if (nota.total > 0) toast(`Nota lida${nota.loja ? ': ' + nota.loja : ''} — confira os dados`)
      else toast('Foto anexada. Não encontrei o valor; preencha manualmente.')
    } catch (err) {
      toast('Erro: ' + err.message)
    } finally { setLendoNota(false) }
  }

  async function abrirNota(t) {
    const janela = window.open('', '_blank')
    try {
      const url = await saudeService.urlComprovante(t.comprovante_path)
      if (!url) { janela?.close(); return }
      if (janela) janela.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (e) { janela?.close(); toast('Erro: ' + e.message) }
  }

  const fecharModalT = () => {
    if (foto?.preview) URL.revokeObjectURL(foto.preview)
    setFoto(null); setModalT(null)
  }

  async function salvarT() {
    try {
      setForm((f) => ({ ...f, _saving: true }))
      let comprovante_path = form.comprovante_path || null
      if (foto?.arquivo) {
        try {
          comprovante_path = await saudeService.enviarComprovante(user.id, espaco.id, foto.arquivo)
        } catch (e) { toast(e.message); setForm((f) => ({ ...f, _saving: false })); return }
      }
      const patch = {
        tipo: form.tipo, valor: Number(form.valor || 0), categoria: form.categoria || (form.tipo === 'receita' ? 'Outros' : 'Outros'),
        classificacao: form.classificacao, fonte: form.fonte, descricao: form.descricao || '', data: form.data,
        efetivada: form.efetivada !== false, conta_id: form.conta_id || null,
        comprovante_path,
      }
      if (edit) await saudeService.atualizarTransacao(edit.id, patch)
      else await saudeService.criarTransacao(espaco.id, user.id, patch)
      setModalT(null); setFoto(null); await reload(); toast(edit ? 'Transação atualizada' : 'Transação registrada')
    } catch (e) { toast('Erro: ' + e.message); setForm((f) => ({ ...f, _saving: false })) }
  }

  async function excluirT(t) {
    if (!confirm('Excluir transação?')) return
    try { await saudeService.excluirTransacao(t.id); await reload(); toast('Excluída') } catch (e) { toast('Erro: ' + e.message) }
  }

  async function salvarC() {
    try {
      const tipoC = form.tipoC || 'conta_corrente'
      const patch = {
        nome: form.nome || 'Nova conta', tipo: tipoC,
        saldo_inicial: Number(form.saldo_inicial || 0),
        limite_cartao: tipoC === 'cartao_credito' && form.limite_cartao !== '' && form.limite_cartao != null
          ? Number(form.limite_cartao) : null,
      }
      if (inteligencia?.investimentos && (tipoC === 'investimento' || tipoC === 'reserva')) {
        patch.classe_investimento = form.classe_investimento || null
      }
      await saudeService.criarConta(espaco.id, patch)
      setModalC(false); await reload(); toast('Conta criada')
    } catch (e) { toast('Erro: ' + e.message) }
  }

  async function abrirMembros() {
    try { setMembros(await saudeService.listarMembros(espaco.id)); setModalM(true) } catch (e) { toast('Erro: ' + e.message) }
  }
  async function convidar() {
    if (!convite) return
    const r = await saudeService.convidarMembro(espaco.id, convite)
    if (r.ok) { toast(`${r.membro.nome || r.membro.email} agora é membro`); setConvite(''); setMembros(await saudeService.listarMembros(espaco.id)) }
    else toast({ USUARIO_NAO_ENCONTRADO: 'Usuário não encontrado (precisa ter conta no sistema)', JA_MEMBRO: 'Já é membro' }[r.motivo] || r.motivo)
  }
  async function removerM(m) {
    try { await saudeService.removerMembro(espaco.id, m.user_id); setMembros(await saudeService.listarMembros(espaco.id)); toast('Removido') } catch (e) { toast('Erro: ' + e.message) }
  }

  const cats = form.tipo === 'receita' ? CATS_RECEITA : CATS_DESPESA

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button className="btn btn-primary" onClick={() => novoT('receita')}>+ Receita</button>
        <button className="btn btn-primary" onClick={() => novoT('despesa')}>+ Despesa</button>
        <button className="btn btn-ghost" onClick={() => { setForm({}); setModalC(true) }}>+ Conta</button>
        {espaco?.tipo === 'familiar' && <button className="btn btn-ghost" onClick={abrirMembros}>Membros ({(membros.length || 0)})</button>}
      </div>

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        {saldos.map((c) => {
          const limite = Math.round(Number(c.limite_cartao || 0) * 100)
          const usado = Math.abs(Math.min(0, c.saldo))
          const usoPct = limite > 0 ? Math.round((usado / limite) * 100) : null
          return (
            <div key={c.id} className="card" style={{ padding: 14 }}>
              <div style={{ opacity: 0.7, fontSize: 12 }}>
                {c.nome} · {TIPO_CONTA[c.tipo]}
                {c.classe_investimento ? ` · ${CLASSE_INV[c.classe_investimento] || c.classe_investimento}` : ''}
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: c.saldo < 0 ? 'var(--danger, #e11d48)' : undefined }}>{fmt(c.saldo)}</div>
              {c.tipo === 'cartao_credito' && limite > 0 && (
                <small style={{ opacity: 0.7 }}>Limite {fmt(limite)} · uso {usoPct}%</small>
              )}
            </div>
          )
        })}
      </div>

      <table className="tbl">
        <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th style={{ textAlign: 'right' }}>Valor</th><th></th></tr></thead>
        <tbody>
          {doMes.length === 0 && <tr><td colSpan={6} style={{ opacity: 0.6 }}>Nenhuma movimentação neste mês.</td></tr>}
          {doMes.map((t) => (
            <tr key={t.id}>
              <td>{t.data}</td>
              <td>{t.descricao || '—'} {!t.efetivada && <Badge color="yellow">previsto</Badge>}</td>
              <td>{t.categoria} <Badge color="gray">{t.classificacao}{t.fonte === 'extra' ? ' · extra' : ''}</Badge></td>
              <td>{dados.contas.find((c) => c.id === t.conta_id)?.nome || '—'}</td>
              <td style={{ textAlign: 'right', fontWeight: 600, color: t.tipo === 'receita' ? 'var(--ok, #059669)' : undefined }}>
                {t.tipo === 'receita' ? '+' : '−'}{fmt(Math.round(t.valor * 100))}
              </td>
              <td className="row-actions">
                {t.comprovante_path && <button className="btn btn-ghost btn-sm" onClick={() => abrirNota(t)}>Ver nota</button>}
                <button className="btn btn-ghost btn-sm" onClick={() => abrirEdit(t)}>Editar</button>
                {ehDono && <button className="btn btn-ghost btn-sm" onClick={() => excluirT(t)}>Excluir</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {modalT && (
        <Modal id="saude-transacao" title={(edit ? 'Editar' : 'Nova') + (form.tipo === 'receita' ? ' receita' : ' despesa')}
          onClose={fecharModalT}
          footer={<>
            <button className="btn btn-ghost" onClick={fecharModalT}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvarT} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          </>}>
          <Field label="Comprovante / nota (foto ou PDF, opcional)">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => fotoRef.current?.click()} disabled={lendoNota}>
                {lendoNota ? 'Lendo nota…' : (foto || form.comprovante_path ? 'Trocar comprovante' : 'Tirar foto / enviar')}
              </button>
              <input ref={fotoRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={escolherFoto} />
              {foto?.preview && <img src={foto.preview} alt="Prévia da nota" style={{ height: 64, borderRadius: 8, border: '1px solid #d1d5db' }} />}
              {foto?.pdf && <small style={{ opacity: 0.75 }}>{foto.nome || 'Comprovante PDF'}</small>}
              {!foto && form.comprovante_path && <small style={{ opacity: 0.75 }}>Comprovante já anexado</small>}
              {foto && !foto.pdf && <small style={{ opacity: 0.75 }}>{foto.loja || 'Nota anexada'}{foto.total > 0 ? ` · R$ ${foto.total.toFixed(2).replace('.', ',')}` : ''}</small>}
            </div>
          </Field>
          <Field label="Descrição"><input className="inp" value={form.descricao || ''} onChange={(e) => setForm({ ...form, descricao: e.target.value })} placeholder="Ex.: Mercado" /></Field>
          <Field label="Valor (R$)"><input className="inp" type="number" min="0.01" step="0.01" value={form.valor ?? ''} onChange={(e) => setForm({ ...form, valor: e.target.value })} /></Field>
          <Field label="Categoria"><select className="inp" value={form.categoria || ''} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Conta"><select className="inp" value={form.conta_id || ''} onChange={(e) => setForm({ ...form, conta_id: e.target.value })}>
            <option value="">— sem conta —</option>
            {dados.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select></Field>
          <Field label="Data"><input className="inp" type="date" value={form.data || ''} onChange={(e) => setForm({ ...form, data: e.target.value })} /></Field>
          <Field label="Classificação">
            <select className="inp" value={form.classificacao || 'variavel'} onChange={(e) => setForm({ ...form, classificacao: e.target.value })}>
              <option value="fixa">Fixa</option><option value="variavel">Variável</option>
            </select>
          </Field>
          <Field label="Fonte">
            <select className="inp" value={form.fonte || 'recorrente'} onChange={(e) => setForm({ ...form, fonte: e.target.value })}>
              <option value="recorrente">Recorrente</option><option value="temporaria">Temporária</option><option value="extra">Extra</option>
            </select>
          </Field>
        </Modal>
      )}

      {modalC && (
        <Modal id="saude-conta" title="Nova conta" onClose={() => setModalC(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setModalC(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={salvarC}>Criar</button>
          </>}>
          <Field label="Nome"><input className="inp" value={form.nome || ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Field>
          <Field label="Tipo"><select className="inp" value={form.tipoC || 'conta_corrente'} onChange={(e) => setForm({ ...form, tipoC: e.target.value })}>
            {Object.entries(TIPO_CONTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></Field>
          <Field label="Saldo inicial (R$)"><input className="inp" type="number" step="0.01" value={form.saldo_inicial ?? ''} onChange={(e) => setForm({ ...form, saldo_inicial: e.target.value })} /></Field>
          {(form.tipoC || 'conta_corrente') === 'cartao_credito' && (
            <Field label="Limite do cartão (R$)">
              <input className="inp" type="number" min="0" step="0.01" value={form.limite_cartao ?? ''} onChange={(e) => setForm({ ...form, limite_cartao: e.target.value })} />
            </Field>
          )}
          {inteligencia?.investimentos && ['investimento', 'reserva'].includes(form.tipoC) && (
            <Field label="Classe do investimento">
              <select className="inp" value={form.classe_investimento || ''} onChange={(e) => setForm({ ...form, classe_investimento: e.target.value })}>
                <option value="">— não informar —</option>
                {Object.entries(CLASSE_INV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          )}
          {!inteligencia?.investimentos && ['investimento', 'reserva'].includes(form.tipoC) && (
            <small style={{ opacity: 0.65 }}>Classe de investimento disponível após a migration 012.</small>
          )}
        </Modal>
      )}

      {modalM && (
        <Modal id="saude-membros" title="Membros do espaço" onClose={() => setModalM(false)} footer={<button className="btn btn-ghost" onClick={() => setModalM(false)}>Fechar</button>}>
          {membros.map((m) => (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{m.usuario?.nome || m.usuario?.email || m.user_id} <Badge color="gray">{m.papel}</Badge></span>
              {ehDono && m.papel !== 'dono' && <button className="btn btn-ghost btn-sm" onClick={() => removerM(m)}>Remover</button>}
            </div>
          ))}
          {ehDono && (
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <input className="inp" placeholder="e-mail do usuário" value={convite} onChange={(e) => setConvite(e.target.value)} />
              <button className="btn btn-primary" onClick={convidar}>Convidar</button>
            </div>
          )}
          {!ehDono && <Badge color="gray">Somente o dono do espaço pode convidar membros.</Badge>}
        </Modal>
      )}
    </div>
  )
}
