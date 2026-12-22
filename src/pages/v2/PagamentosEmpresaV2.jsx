import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { obterConfigPix, salvarConfigPix } from '../../services/empresaService'
import { TIPOS_CHAVE_PIX, validarChavePix, gerarPixCopiaECola } from '../../utils/pix'
import PagamentosCatalogo from '../../components/pedidos/PagamentosCatalogo'
import { PageHead, Field, toast } from '../../components/v2/ui'

const VAZIO = { chave: '', tipo: '', titular: '', banco: '' }

const DICA_TIPO = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  email: 'pix@suaempresa.com.br',
  telefone: '(85) 99999-0000',
  aleatoria: '123e4567-e89b-12d3-a456-426614174000',
}

// Configurações > Pagamentos e Pix: chave Pix da empresa e formas aceitas no
// catálogo/QR da mesa. A chave fica em organizacoes.chave_pix (a mesma que o
// PDV usa); tipo, titular e instituição vêm da migration 034.
export default function PagamentosEmpresaV2() {
  const { empresa, isOrgAdmin, isSuperAdmin, refreshEmpresa } = useAuth()
  const oid = empresa?.id
  const podeEditar = Boolean(isOrgAdmin || isSuperAdmin)
  const [form, setForm] = useState(VAZIO)
  const [extras, setExtras] = useState(true)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [cidade, setCidade] = useState('')

  useEffect(() => {
    if (!oid) return undefined
    let ativo = true
    setCarregando(true)
    obterConfigPix(oid)
      .then((c) => {
        if (!ativo) return
        setForm({ chave: c.chave, tipo: c.tipo, titular: c.titular, banco: c.banco })
        setExtras(c.temCamposExtras)
        setCidade(c.cidade)
      })
      .catch((e) => ativo && setErro(e.message))
      .finally(() => ativo && setCarregando(false))
    return () => { ativo = false }
  }, [oid])

  const validacao = form.chave.trim() ? validarChavePix(form.tipo, form.chave) : { ok: true }
  const exemplo = validacao.ok && form.chave.trim()
    ? gerarPixCopiaECola({ chave: form.chave, tipo: form.tipo, nome: form.titular || empresa?.nome, cidade, txid: 'TESTE', valor: 1 })
    : ''

  async function salvar(e) {
    e.preventDefault()
    if (!podeEditar) return
    if (!validacao.ok) { setErro(validacao.erro); return }
    setSalvando(true)
    setErro('')
    try {
      const salvo = await salvarConfigPix(oid, form, { temCamposExtras: extras })
      setForm(salvo)
      toast(salvo.chave ? 'Dados do Pix salvos ✓' : 'Pix removido do catálogo')
      refreshEmpresa?.()
    } catch (err) {
      setErro(err.message)
    } finally {
      setSalvando(false)
    }
  }

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }))

  return (
    <>
      <PageHead
        title="Pagamentos e Pix"
        sub="Chave Pix da empresa e formas de pagamento aceitas no catálogo e no QR Code das mesas."
      />

      {!podeEditar && (
        <div className="card" style={{ padding: '12px 16px', marginBottom: 16, fontSize: '.8rem' }}>
          Somente o administrador da empresa pode alterar estes dados. Você está vendo em modo leitura.
        </div>
      )}

      <form className="card" style={{ padding: 20, marginBottom: 16 }} onSubmit={salvar}>
        <h3 style={{ marginTop: 0, marginBottom: 4 }}>Chave Pix</h3>
        <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '.8rem' }}>
          O cliente vê o QR Code e a chave para pagar. O pedido só fica pago quando você confirmar o recebimento em Catálogo &amp; Pedidos.
        </p>

        {carregando ? (
          <p style={{ color: 'var(--muted)' }}>Carregando…</p>
        ) : (
          <>
            {!extras && (
              <p style={{ color: 'var(--amber)', fontSize: '.78rem' }}>
                Tipo da chave, titular e instituição ficam disponíveis depois da migration 034. A chave já pode ser salva.
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <Field label="Tipo da chave">
                <select value={form.tipo} onChange={set('tipo')} disabled={!podeEditar} aria-label="Tipo da chave Pix">
                  <option value="">Selecione…</option>
                  {TIPOS_CHAVE_PIX.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Chave Pix">
                <input
                  value={form.chave}
                  onChange={set('chave')}
                  disabled={!podeEditar}
                  placeholder={DICA_TIPO[form.tipo] || 'Escolha o tipo e digite a chave'}
                  aria-label="Chave Pix"
                  autoComplete="off"
                />
              </Field>
              <Field label="Nome do titular (aparece para o cliente)">
                <input value={form.titular} onChange={set('titular')} disabled={!podeEditar || !extras} maxLength={80} placeholder={empresa?.nome || 'Nome do recebedor'} aria-label="Nome do titular" />
              </Field>
              <Field label="Instituição financeira">
                <input value={form.banco} onChange={set('banco')} disabled={!podeEditar || !extras} maxLength={80} placeholder="Ex.: Nubank, Itaú, Caixa" aria-label="Instituição financeira" />
              </Field>
            </div>

            {form.chave.trim() && !validacao.ok && (
              <p style={{ color: 'var(--red)', fontSize: '.78rem', marginTop: 8 }}>{validacao.erro}</p>
            )}
            {exemplo && (
              <p style={{ color: 'var(--muted)', fontSize: '.72rem', marginTop: 8, wordBreak: 'break-all' }}>
                Chave válida. Exemplo de Pix copia e cola de R$ 1,00: <code>{exemplo.slice(0, 60)}…</code>
              </p>
            )}
            {erro && <p style={{ color: 'var(--red)', fontSize: '.8rem', marginTop: 8 }}>{erro}</p>}

            {podeEditar && (
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button type="submit" className="btn btn-primary" disabled={salvando || !validacao.ok}>
                  {salvando ? 'Salvando…' : 'Salvar dados do Pix'}
                </button>
                {form.chave && (
                  <button type="button" className="btn btn-ghost" disabled={salvando} onClick={() => setForm((f) => ({ ...f, chave: '', tipo: '' }))}>
                    Remover chave
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </form>

      <div className="card" style={{ padding: 20 }}>
        <h3 style={{ marginTop: 0, marginBottom: 4 }}>Formas de pagamento aceitas</h3>
        <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '.8rem' }}>
          Valem para o catálogo online e para os pedidos feitos pelo QR Code da mesa.
        </p>
        {oid && <PagamentosCatalogo organizacaoId={oid} temChavePix={Boolean(form.chave)} sempreAberto semLinkPix />}
      </div>
    </>
  )
}
