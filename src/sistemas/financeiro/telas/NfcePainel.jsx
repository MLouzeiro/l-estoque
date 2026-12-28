import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Field, Modal, toast } from '../../../components/v2/ui'
import { listarEmitentes, salvarEmitente, salvarCertificadoEmitente } from '../notaService'
import {
  configNfceDoEmitente,
  salvarConfigNfce,
  salvarCscNfce,
  testarNfce,
  listarNfce,
  obterXmlNfce,
  cancelarNfce,
  pendenciasEmitenteNfce,
} from '../nfceService'
import { imprimirDanfeNfce, baixarXmlNfce } from '../nfceDanfe'

const fmt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtDataHora = (v) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

const STATUS = {
  autorizada: { label: 'AUTORIZADA', color: 'green' },
  processando: { label: 'ENVIANDO', color: 'amber' },
  rejeitada: { label: 'REJEITADA', color: 'red' },
  erro: { label: 'ERRO', color: 'red' },
  cancelada: { label: 'CANCELADA', color: 'gray' },
}

const CAMPOS_EMITENTE = [
  ['razao_social', 'Razão social', 2],
  ['nome_fantasia', 'Nome fantasia', 1],
  ['cnpj', 'CNPJ', 1],
  ['inscricao_estadual', 'Inscrição estadual', 1],
  ['telefone', 'Telefone', 1],
  ['endereco', 'Rua / avenida', 2],
  ['numero', 'Número', 1],
  ['complemento', 'Complemento', 1],
  ['bairro', 'Bairro', 1],
  ['cep', 'CEP', 1],
  ['municipio', 'Município', 1],
  ['municipio_codigo', 'Código IBGE (7 dígitos)', 1],
  ['uf', 'UF', 1],
]

function emitenteVazio() {
  return {
    tipo_pessoa: 'PJ', razao_social: '', nome_fantasia: '', cnpj: '', inscricao_estadual: '', telefone: '',
    endereco: '', numero: '', complemento: '', bairro: '', cep: '', municipio: 'São Luís', municipio_codigo: '2111300',
    uf: 'MA', regime_tributario: 'simples',
  }
}

export default function NfcePainel({ organizacaoId }) {
  const [emitente, setEmitente] = useState(null)
  const [formEmit, setFormEmit] = useState(emitenteVazio())
  const [config, setConfig] = useState(configNfceDoEmitente({}))
  const [csc, setCsc] = useState({ id: '', valor: '' })
  const [cert, setCert] = useState({ base64: '', senha: '', nome: '' })
  const [notas, setNotas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState('')
  const [teste, setTeste] = useState(null)
  const [cancelando, setCancelando] = useState(null)
  const [justificativa, setJustificativa] = useState('')

  const carregar = useCallback(async () => {
    if (!organizacaoId) return
    setCarregando(true)
    try {
      const lista = await listarEmitentes(organizacaoId)
      const e = lista.find((x) => x.ativo !== false && x.tipo_pessoa !== 'PF') || null
      setEmitente(e)
      setFormEmit(e ? { ...emitenteVazio(), ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v ?? ''])) } : emitenteVazio())
      setConfig(configNfceDoEmitente(e || {}))
      setCsc({ id: e?.nfce_csc_id || '', valor: '' })
      setNotas(await listarNfce(organizacaoId).catch(() => []))
    } catch (erro) {
      toast(erro.message)
    } finally {
      setCarregando(false)
    }
  }, [organizacaoId])

  useEffect(() => { carregar() }, [carregar])

  const pendencias = useMemo(() => pendenciasEmitenteNfce({ ...emitente, ...config }), [emitente, config])

  async function executar(chave, fn, sucesso) {
    setOcupado(chave)
    try {
      await fn()
      if (sucesso) toast(sucesso)
    } catch (erro) {
      toast(erro.message)
    } finally {
      setOcupado('')
    }
  }

  const salvarDadosEmitente = () => executar('emit', async () => {
    const campos = Object.fromEntries(CAMPOS_EMITENTE.map(([k]) => [k, String(formEmit[k] ?? '').trim() || null]))
    const dados = {
      ...(emitente?.id ? { id: emitente.id } : {}),
      ...campos,
      tipo_pessoa: formEmit.regime_tributario === 'mei' ? 'MEI' : 'PJ',
      regime_tributario: formEmit.regime_tributario,
      uf: String(formEmit.uf || '').toUpperCase().slice(0, 2),
      cnpj: String(formEmit.cnpj || '').replace(/\D/g, '') || null,
      ativo: true,
    }
    if (!dados.razao_social || !dados.cnpj) throw new Error('Informe razão social e CNPJ.')
    const salvo = await salvarEmitente(organizacaoId, dados)
    setEmitente(salvo)
  }, 'Dados da empresa salvos.')

  const salvarConfig = () => executar('config', async () => {
    if (!emitente?.id) throw new Error('Salve os dados da empresa primeiro.')
    if (config.nfce_ambiente === 'producao' && emitente.nfce_ambiente !== 'producao'
      && !window.confirm('Em produção a NFC-e tem valor fiscal e vai para a Sefaz de verdade. Confirmar?')) return
    const salvo = await salvarConfigNfce(organizacaoId, emitente.id, { ...config, inscricao_estadual: formEmit.inscricao_estadual })
    setEmitente(salvo)
    setConfig(configNfceDoEmitente(salvo))
  }, 'Configuração da NFC-e salva.')

  const salvarCsc = () => executar('csc', async () => {
    if (!emitente?.id) throw new Error('Salve os dados da empresa primeiro.')
    await salvarCscNfce(emitente.id, { cscId: csc.id, csc: csc.valor })
    setCsc((c) => ({ ...c, valor: '' }))
    await carregar()
  }, 'CSC guardado com segurança.')

  const enviarCert = () => executar('cert', async () => {
    if (!emitente?.id) throw new Error('Salve os dados da empresa primeiro.')
    if (!cert.base64 || !cert.senha) throw new Error('Escolha o arquivo .pfx e digite a senha.')
    await salvarCertificadoEmitente({ emitenteId: emitente.id, pfxBase64: cert.base64, senha: cert.senha })
    setCert({ base64: '', senha: '', nome: '' })
    await carregar()
  }, 'Certificado A1 enviado.')

  const testar = () => executar('teste', async () => {
    setTeste(null)
    const r = await testarNfce(emitente?.id)
    setTeste(r)
  })

  function lerPfx(e) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (arquivo.size > 512 * 1024) { toast('Arquivo .pfx muito grande (máx. 512 KB).'); return }
    const leitor = new FileReader()
    leitor.onload = () => setCert((c) => ({ ...c, nome: arquivo.name, base64: String(leitor.result || '').split(',').pop() }))
    leitor.readAsDataURL(arquivo)
  }

  const imprimir = (n) => executar(`imp-${n.id}`, async () => {
    const { xml_autorizado: xml } = await obterXmlNfce(organizacaoId, n.id)
    await imprimirDanfeNfce(xml)
  })

  const baixar = (n) => executar(`xml-${n.id}`, async () => {
    const { xml_autorizado: xml, chave } = await obterXmlNfce(organizacaoId, n.id)
    baixarXmlNfce(xml, chave)
  })

  const confirmarCancelamento = () => executar('cancelar', async () => {
    const r = await cancelarNfce(cancelando.id, justificativa)
    if (!r.ok) throw new Error(r.erro || 'Cancelamento recusado.')
    setCancelando(null)
    setJustificativa('')
    await carregar()
  }, 'NFC-e cancelada na Sefaz.')

  if (carregando) return <div className="card" style={{ padding: 24, color: 'var(--muted)' }}>Carregando NFC-e…</div>

  const inp = (k, extra = {}) => ({
    value: formEmit[k] ?? '',
    onChange: (e) => setFormEmit((f) => ({ ...f, [k]: e.target.value })),
    ...extra,
  })

  return (
    <div id="nfce-painel" style={{ display: 'grid', gap: 14 }}>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <b>NFC-e · cupom fiscal eletrônico</b>
          {emitente?.nfce_ativa
            ? <Badge color={emitente.nfce_ambiente === 'producao' ? 'green' : 'amber'}>{emitente.nfce_ambiente === 'producao' ? 'ATIVA · PRODUÇÃO' : 'ATIVA · HOMOLOGAÇÃO (TESTE)'}</Badge>
            : <Badge color="gray">DESATIVADA</Badge>}
        </div>
        <p style={{ margin: '6px 0 0', fontSize: '.75rem', color: 'var(--muted)', lineHeight: 1.5 }}>
          Para emitir no Maranhão: 1) dados da empresa com inscrição estadual · 2) certificado A1 (.pfx) · 3) CSC gerado no portal da Sefaz-MA ·
          4) ative em <b>homologação</b> e faça vendas de teste · 5) quando estiver tudo certo, troque para <b>produção</b>.
          Depois disso, o botão "Emitir NFC-e" aparece no fim de cada venda do caixa.
        </p>
        {pendencias.length > 0 && (
          <p style={{ margin: '8px 0 0', fontSize: '.75rem', color: 'var(--amber)' }}>Falta: {pendencias.join(' · ')}</p>
        )}
      </div>

      <div className="card" style={{ padding: 16 }}>
        <b style={{ fontSize: '.85rem' }}>1. Dados da empresa (emitente)</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 10, marginTop: 10 }}>
          {CAMPOS_EMITENTE.map(([k, rotulo, span]) => (
            <div key={k} style={{ gridColumn: span > 1 ? '1 / -1' : undefined, minWidth: 0 }}>
              <Field label={rotulo}><input id={`nfce-${k}`} {...inp(k)} /></Field>
            </div>
          ))}
          <Field label="Regime tributário">
            <select id="nfce-regime" {...inp('regime_tributario')}>
              <option value="simples">Simples Nacional</option>
              <option value="mei">MEI</option>
              <option value="presumido">Lucro presumido (ainda não emite NFC-e aqui)</option>
              <option value="real">Lucro real (ainda não emite NFC-e aqui)</option>
            </select>
          </Field>
        </div>
        <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} disabled={ocupado === 'emit'} onClick={salvarDadosEmitente}>
          {ocupado === 'emit' ? 'Salvando…' : 'Salvar dados da empresa'}
        </button>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <b style={{ fontSize: '.85rem' }}>2. Certificado digital A1</b>
        <p style={{ margin: '4px 0 8px', fontSize: '.75rem', color: 'var(--muted)' }}>
          {emitente?.certificado_ativo
            ? `Enviado: ${emitente.certificado_titular || 'certificado'} · válido até ${emitente.certificado_validade ? new Date(`${emitente.certificado_validade}T12:00:00`).toLocaleDateString('pt-BR') : '—'}. O mesmo certificado serve para NFS-e e NFC-e.`
            : 'Nenhum certificado enviado. O arquivo e a senha ficam criptografados no servidor.'}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
          <Field label="Arquivo .pfx"><input id="nfce-pfx" type="file" accept=".pfx,.p12" onChange={lerPfx} /></Field>
          <Field label="Senha do certificado"><input id="nfce-pfx-senha" type="password" autoComplete="new-password" value={cert.senha} onChange={(e) => setCert((c) => ({ ...c, senha: e.target.value }))} /></Field>
          <button className="btn btn-ghost btn-sm" disabled={ocupado === 'cert' || !emitente?.id} onClick={enviarCert}>
            {ocupado === 'cert' ? 'Enviando…' : emitente?.certificado_ativo ? 'Trocar certificado' : 'Enviar certificado'}
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <b style={{ fontSize: '.85rem' }}>3. CSC (código de segurança do contribuinte)</b>
        <p style={{ margin: '4px 0 8px', fontSize: '.75rem', color: 'var(--muted)' }}>
          Gerado no portal da Sefaz-MA (credenciamento da NFC-e). Vai no QR Code do cupom. {emitente?.nfce_csc_cifrado ? `Cadastrado (ID ${emitente.nfce_csc_id}). Para trocar, digite o novo.` : 'Ainda não cadastrado.'}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
          <Field label="ID do CSC"><input id="nfce-csc-id" inputMode="numeric" value={csc.id} onChange={(e) => setCsc((c) => ({ ...c, id: e.target.value }))} style={{ width: 110 }} /></Field>
          <Field label="CSC"><input id="nfce-csc" type="password" autoComplete="off" value={csc.valor} onChange={(e) => setCsc((c) => ({ ...c, valor: e.target.value }))} placeholder={emitente?.nfce_csc_cifrado ? '•••••••• (guardado)' : ''} /></Field>
          <button className="btn btn-ghost btn-sm" disabled={ocupado === 'csc' || !emitente?.id} onClick={salvarCsc}>{ocupado === 'csc' ? 'Salvando…' : 'Salvar CSC'}</button>
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <b style={{ fontSize: '.85rem' }}>4. Emissão</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))', gap: 10, marginTop: 10 }}>
          <Field label="NFC-e">
            <select id="nfce-ativa" value={config.nfce_ativa ? '1' : ''} onChange={(e) => setConfig((c) => ({ ...c, nfce_ativa: !!e.target.value }))}>
              <option value="">Desativada</option>
              <option value="1">Ativada</option>
            </select>
          </Field>
          <Field label="Ambiente">
            <select id="nfce-ambiente" value={config.nfce_ambiente} onChange={(e) => setConfig((c) => ({ ...c, nfce_ambiente: e.target.value }))}>
              <option value="homologacao">Homologação (teste, sem valor)</option>
              <option value="producao">Produção (valor fiscal)</option>
            </select>
          </Field>
          <Field label="Série"><input id="nfce-serie" type="number" min="0" max="999" value={config.nfce_serie} onChange={(e) => setConfig((c) => ({ ...c, nfce_serie: e.target.value }))} /></Field>
          <Field label="Começar do número"><input id="nfce-numero" type="number" min="1" value={config.nfce_numero_inicial} onChange={(e) => setConfig((c) => ({ ...c, nfce_numero_inicial: e.target.value }))} /></Field>
          <Field label="NCM padrão (8 dígitos)"><input id="nfce-ncm" inputMode="numeric" value={config.nfce_ncm_padrao || ''} onChange={(e) => setConfig((c) => ({ ...c, nfce_ncm_padrao: e.target.value }))} placeholder="ex.: 19059090" /></Field>
          <Field label="CFOP padrão"><input id="nfce-cfop" inputMode="numeric" value={config.nfce_cfop_padrao} onChange={(e) => setConfig((c) => ({ ...c, nfce_cfop_padrao: e.target.value }))} /></Field>
          <Field label="CSOSN padrão">
            <select id="nfce-csosn" value={config.nfce_csosn_padrao} onChange={(e) => setConfig((c) => ({ ...c, nfce_csosn_padrao: e.target.value }))}>
              <option value="102">102 · Simples sem crédito</option>
              <option value="103">103 · Isenção (faixa de receita)</option>
              <option value="300">300 · Imune</option>
              <option value="400">400 · Não tributada</option>
              <option value="500">500 · ICMS cobrado antes (ST)</option>
            </select>
          </Field>
          <Field label="QR Code">
            <select id="nfce-qr" value={String(config.nfce_qr_versao)} onChange={(e) => setConfig((c) => ({ ...c, nfce_qr_versao: Number(e.target.value) }))}>
              <option value="2">Versão 2 (com CSC)</option>
              <option value="3">Versão 3 (sem CSC)</option>
            </select>
          </Field>
        </div>
        <p style={{ margin: '8px 0 0', fontSize: '.72rem', color: 'var(--muted)' }}>
          NCM, CFOP e CSOSN do produto (cadastro de produtos) têm prioridade; sem eles vale o padrão daqui. Confirme os códigos com seu contador.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn btn-primary btn-sm" disabled={ocupado === 'config'} onClick={salvarConfig}>{ocupado === 'config' ? 'Salvando…' : 'Salvar configuração'}</button>
          <button className="btn btn-ghost btn-sm" disabled={ocupado === 'teste' || !emitente?.id} onClick={testar}>{ocupado === 'teste' ? 'Testando…' : 'Testar conexão com a Sefaz'}</button>
        </div>
        {teste && (
          <p id="nfce-teste" style={{ margin: '8px 0 0', fontSize: '.75rem', color: teste.ok ? 'var(--green)' : 'var(--red)' }}>
            {teste.ok ? 'Sefaz em operação' : 'Sefaz respondeu'}: {teste.cstat} - {teste.motivo}
            {teste.pendencias?.length ? ` · Falta: ${teste.pendencias.join(', ')}` : ''}
          </p>
        )}
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <b style={{ fontSize: '.85rem' }}>NFC-e emitidas</b>
          <span style={{ fontSize: '.72rem', color: 'var(--muted)' }}>{notas.filter((n) => n.status === 'autorizada').length} autorizada(s)</span>
          <div style={{ flex: 1 }} />
          <button className="btn btn-ghost btn-sm" onClick={carregar}>Atualizar</button>
        </div>
        <div style={{ overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr><th>Nº / série</th><th>Data</th><th>Ambiente</th><th style={{ textAlign: 'right' }}>Valor</th><th>Status</th><th style={{ textAlign: 'right' }}>Ações</th></tr>
          </thead>
          <tbody>
            {notas.length === 0 && <tr><td colSpan={6} style={{ padding: 20, color: 'var(--muted)', fontSize: '.8rem' }}>Nenhuma NFC-e ainda. Emita pelo botão no fim da venda, na Frente de caixa.</td></tr>}
            {notas.map((n) => {
              const st = STATUS[n.status] || { label: n.status, color: 'gray' }
              return (
                <tr key={n.id}>
                  <td>{n.numero} / {n.serie}</td>
                  <td>{fmtDataHora(n.autorizada_em || n.created_at)}</td>
                  <td>{n.ambiente === 'producao' ? 'Produção' : 'Teste'}</td>
                  <td style={{ textAlign: 'right' }}>{fmt(n.valor_total)}</td>
                  <td>
                    <Badge color={st.color}>{st.label}</Badge>
                    {['rejeitada', 'erro'].includes(n.status) && n.motivo && <div style={{ fontSize: '.7rem', color: 'var(--muted)', maxWidth: 320 }}>{n.motivo}</div>}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {n.status === 'autorizada' && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => imprimir(n)} disabled={ocupado === `imp-${n.id}`}>Imprimir</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => baixar(n)}>XML</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} onClick={() => { setCancelando(n); setJustificativa('') }}>Cancelar</button>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </div>

      {cancelando && (
        <Modal
          title={`Cancelar NFC-e nº ${cancelando.numero}`}
          subtitle="A Sefaz só aceita dentro do prazo dela (em geral 30 minutos depois da autorização)."
          onClose={() => setCancelando(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setCancelando(null)}>Voltar</button>
              <button className="btn btn-primary" disabled={ocupado === 'cancelar' || justificativa.trim().length < 15} onClick={confirmarCancelamento}>
                {ocupado === 'cancelar' ? 'Cancelando…' : 'Cancelar na Sefaz'}
              </button>
            </>
          }
        >
          <Field label="Motivo (mínimo 15 caracteres)">
            <textarea id="nfce-justificativa" rows={3} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} placeholder="Ex.: venda lançada errada, cliente desistiu" />
          </Field>
        </Modal>
      )}
    </div>
  )
}
