import { useCallback, useEffect, useMemo, useState } from 'react'
import { Modal, Badge, Field, toast } from '../../../components/v2/ui'
import {
  FORMAS_PAGAMENTO, competenciaDe, formatarData, hojeBrasilia, itensParaGerar, linkWhatsApp, mensagemLembrete,
  rankingsCobranca, resumoCobranca, rotuloCompetencia, situacaoMensalidade, textoSituacao, emTeste, diasEntre,
} from '../cobranca'
import {
  cancelarMensalidade, gerarMensalidades, listarMensalidades, obterConfigCobranca, registrarPagamentoMensalidade, salvarConfigCobranca,
} from '../cobrancaService'

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const COR = { paga: 'green', cancelada: 'gray', bloqueada: 'red', atrasada: 'red', vence_hoje: 'amber', vence_logo: 'amber', aberta: 'blue', teste: 'blue' }
const FILTROS = [
  ['todas', 'Todas'], ['atraso', 'Em atraso'], ['vence', 'Vence em breve'], ['abertas', 'Em aberto'], ['pagas', 'Pagas'], ['teste', 'Em teste'],
]
const somarMes = (comp, n) => {
  const [a, m] = comp.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return d.toISOString().slice(0, 10)
}

/** Super Admin → Cobrança: mensalidades de todas as empresas, pagamento manual, lembretes e ranking. */
export default function CobrancaAdmin({ empresas = [], planos = [], precos = [], onAtraso }) {
  const hoje = hojeBrasilia()
  const [mensalidades, setMensalidades] = useState([])
  const [cfg, setCfg] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [filtro, setFiltro] = useState('todas')
  const [competencia, setCompetencia] = useState(competenciaDe(hoje))
  const [pagando, setPagando] = useState(null)
  const [gerar, setGerar] = useState(null)
  const [editCfg, setEditCfg] = useState(null)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const [ms, c] = await Promise.all([listarMensalidades({ desde: somarMes(competenciaDe(hoje), -13) }), obterConfigCobranca()])
      setMensalidades(ms)
      setCfg(c)
      setErro('')
    } catch (e) { setErro(e.message) } finally { setCarregando(false) }
  }, [hoje])
  useEffect(() => { carregar() }, [carregar])

  const opc = { hoje, diasAviso: cfg?.dias_aviso ?? 5, diasBloqueio: cfg?.dias_bloqueio ?? 10 }
  const nome = useMemo(() => new Map(empresas.map((e) => [e.id, e])), [empresas])
  const resumo = useMemo(() => resumoCobranca({ empresas, mensalidades, competencia, ...opc }), [empresas, mensalidades, competencia, opc.diasAviso, opc.diasBloqueio, hoje]) // eslint-disable-line react-hooks/exhaustive-deps
  const ranks = useMemo(() => rankingsCobranca(mensalidades, empresas, { hoje }), [mensalidades, empresas, hoje])
  useEffect(() => { onAtraso?.(resumo.atrasadas) }, [resumo.atrasadas, onAtraso])

  // Linhas: mensalidades do mês escolhido + todas em atraso de meses anteriores + empresas em teste sem mensalidade.
  const linhas = useMemo(() => {
    const ls = mensalidades
      .filter((m) => m.competencia === competencia || (m.status === 'aberta' && m.vencimento < hoje))
      .map((m) => ({ tipo: 'mens', m, e: nome.get(m.organizacao_id), s: situacaoMensalidade(m, opc) }))
    const comMens = new Set(ls.map((l) => l.m.organizacao_id))
    const testes = empresas.filter((e) => emTeste(e, hoje) && !comMens.has(e.id)).map((e) => ({ tipo: 'teste', e, s: { id: 'teste', dias: diasEntre(hoje, e.trial_fim) } }))
    const peso = { bloqueada: 0, atrasada: 1, vence_hoje: 2, vence_logo: 3, aberta: 4, teste: 5, paga: 6, cancelada: 7 }
    return [...ls, ...testes]
      .filter((l) => {
        if (filtro === 'atraso') return ['atrasada', 'bloqueada'].includes(l.s.id)
        if (filtro === 'vence') return ['vence_hoje', 'vence_logo'].includes(l.s.id)
        if (filtro === 'abertas') return l.tipo === 'mens' && l.m.status === 'aberta'
        if (filtro === 'pagas') return l.s.id === 'paga'
        if (filtro === 'teste') return l.tipo === 'teste' || (l.e && emTeste(l.e, hoje))
        return true
      })
      .sort((a, b) => (peso[a.s.id] ?? 9) - (peso[b.s.id] ?? 9) || String(a.e?.nome || '').localeCompare(String(b.e?.nome || '')))
  }, [mensalidades, empresas, competencia, filtro, hoje, nome, opc.diasAviso, opc.diasBloqueio]) // eslint-disable-line react-hooks/exhaustive-deps

  function abrirGerar() {
    const itens = itensParaGerar({ empresas, planos, precos, mensalidades, competencia, diaVencimento: cfg?.dia_vencimento ?? 10 })
    setGerar({ itens, marcados: new Set(itens.map((i) => i.organizacao_id)) })
  }

  async function confirmarGerar() {
    setSalvando(true)
    try {
      const escolhidos = gerar.itens.filter((i) => gerar.marcados.has(i.organizacao_id))
      const n = await gerarMensalidades(competencia, escolhidos)
      toast(`${n} mensalidade(s) criada(s) ✓`)
      setGerar(null)
      carregar()
    } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  async function confirmarPagamento() {
    setSalvando(true)
    try {
      await registrarPagamentoMensalidade(pagando.m.id, pagando)
      toast('Pagamento lançado ✓')
      setPagando(null)
      carregar()
    } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  async function cancelar(m) {
    const motivo = window.prompt('Motivo do cancelamento desta mensalidade (ex.: cortesia, cliente saiu):')
    if (motivo === null) return
    try { await cancelarMensalidade(m.id, motivo); toast('Mensalidade cancelada ✓'); carregar() } catch (e) { toast(e.message) }
  }

  async function salvarCfg() {
    setSalvando(true)
    try { const c = await salvarConfigCobranca(editCfg); setCfg(c); setEditCfg(null); toast('Configuração salva ✓') } catch (e) { toast(e.message) } finally { setSalvando(false) }
  }

  if (erro) return <div className="card" style={{ padding: 18 }} role="alert"><b>{erro}</b></div>

  const kpis = [
    ['Receita do mês', brl(resumo.previsto), `recebido ${brl(resumo.recebido)} · falta ${brl(resumo.falta)}`, 'var(--green)'],
    ['Assinantes', resumo.assinantes, 'empresas pagantes fora do teste', null],
    ['Em teste grátis', resumo.emTeste, `${resumo.testeAcabaSemana} acabam em até 7 dias`, 'var(--blue)'],
    ['Em dia', resumo.emDia, `${resumo.percentualEmDia}% dos assinantes`, 'var(--green)'],
    ['Vence em breve', resumo.venceLogo, `até ${opc.diasAviso} dias`, 'var(--amber, #f59e0b)'],
    ['Em atraso', resumo.atrasadas, `${brl(resumo.valorAtraso)} · ${resumo.bloqueadas} bloqueada(s)`, 'var(--red)'],
  ]

  return (
    <div id="admin-cobranca" style={{ display: 'grid', gap: 16 }}>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,180px),1fr))' }}>
        {kpis.map(([rot, v, sub, cor]) => (
          <div key={rot} className="card kpi">
            <div className="k-top"><span className="k-label">{rot}</span></div>
            <div className="k-value" style={cor ? { color: cor } : undefined}>{v}</div>
            <div className="k-foot" style={{ fontSize: 12, color: 'var(--muted)' }}>{sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', alignItems: 'start' }}>
        <div className="card" style={{ padding: 16, display: 'grid', gap: 12, gridColumn: 'span 2', minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <b style={{ fontSize: 16, marginRight: 6 }}>Mensalidades</b>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompetencia(somarMes(competencia, -1))} aria-label="Mês anterior">‹</button>
            <span style={{ fontWeight: 700, minWidth: 130, textAlign: 'center' }}>{rotuloCompetencia(competencia)}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompetencia(somarMes(competencia, 1))} aria-label="Próximo mês">›</button>
            <span style={{ flex: 1 }} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditCfg({ ...cfg })}>Configurar cobrança</button>
            <button type="button" id="cobranca-gerar" className="btn btn-primary btn-sm" onClick={abrirGerar}>Gerar mensalidades de {rotuloCompetencia(competencia).split(' ')[0]}</button>
          </div>
          <div className="seg" role="tablist" aria-label="Filtrar mensalidades">
            {FILTROS.map(([k, r]) => (
              <button key={k} type="button" role="tab" aria-selected={filtro === k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{r}</button>
            ))}
          </div>
          {!cfg?.pix_chave && (
            <div style={{ fontSize: 13, padding: '8px 10px', borderRadius: 8, background: 'color-mix(in srgb, #f59e0b 14%, transparent)' }}>
              Cadastre a chave Pix da plataforma em "Configurar cobrança" para o cliente pagar pelo QR Code no aviso.
            </div>
          )}
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', minWidth: 760 }}>
              <thead><tr><th>Empresa</th><th>Valor</th><th>Vence</th><th>Situação</th><th style={{ textAlign: 'right' }}>Ações</th></tr></thead>
              <tbody>
                {carregando && <tr><td colSpan={5} style={{ color: 'var(--muted)' }}>Carregando…</td></tr>}
                {!carregando && linhas.length === 0 && (
                  <tr><td colSpan={5} style={{ color: 'var(--muted)' }}>Nada aqui. Use "Gerar mensalidades" para criar as do mês.</td></tr>
                )}
                {linhas.map((l) => {
                  const e = l.e
                  if (l.tipo === 'teste') {
                    return (
                      <tr key={`t-${e.id}`}>
                        <td><b>{e.nome}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>Teste grátis</div></td>
                        <td>—</td><td>acaba {formatarData(e.trial_fim)}</td>
                        <td><Badge color="blue">Em teste · {l.s.dias} {l.s.dias === 1 ? 'dia' : 'dias'}</Badge></td>
                        <td style={{ textAlign: 'right' }}>
                          {e.telefone && <a className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer" href={linkWhatsApp(e.telefone, `Olá! Como está o teste do L-Sistema na ${e.nome}? Posso ajudar a escolher o plano?`)}>WhatsApp</a>}
                        </td>
                      </tr>
                    )
                  }
                  const m = l.m
                  const aberta = m.status === 'aberta'
                  return (
                    <tr key={m.id}>
                      <td><b>{e?.nome || 'Empresa removida'}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>{m.descricao || rotuloCompetencia(m.competencia)}</div></td>
                      <td style={{ fontWeight: 700 }}>{brl(m.status === 'paga' ? (m.valor_pago ?? m.valor) : m.valor)}</td>
                      <td>{formatarData(m.vencimento)}</td>
                      <td><Badge color={COR[l.s.id] || 'gray'}>{textoSituacao(l.s, m)}</Badge></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {aberta && e?.telefone && (
                          <a className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer" href={linkWhatsApp(e.telefone, mensagemLembrete({ empresa: e.nome, mensalidade: m, situacao: l.s }))}>Lembrar</a>
                        )}
                        {aberta && <button type="button" className="btn btn-ghost btn-sm" onClick={() => cancelar(m)}>Cancelar</button>}
                        {aberta && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPagando({ m, valorPago: String(m.valor).replace('.', ','), pagoEm: hoje, forma: 'pix', observacao: '' })}>Pagou</button>
                        )}
                        {m.status !== 'aberta' && m.observacao && <span style={{ fontSize: 12, color: 'var(--muted)' }} title={m.observacao}>obs.</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <small style={{ color: 'var(--muted)' }}>
            Boleto automático (Asaas) entra quando a conta for conectada. Por enquanto: o cliente paga pelo Pix do aviso e você confirma em "Pagou".
          </small>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ padding: 16, display: 'grid', gap: 8 }}>
            <b style={{ fontSize: 16 }}>Ranking · quem mais pagou (12 meses)</b>
            {ranks.maisPagam.length === 0 && <span style={{ color: 'var(--muted)', fontSize: 13 }}>Sem pagamentos ainda.</span>}
            {ranks.maisPagam.map((r, i) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}><span><b>{i + 1}</b> {r.nome}</span><b>{brl(r.valor)}</b></div>
            ))}
            <b style={{ fontSize: 16, marginTop: 8 }}>Mais pontuais</b>
            {ranks.pontuais.length === 0 && <span style={{ color: 'var(--muted)', fontSize: 13 }}>Aparece com 2 ou mais pagamentos.</span>}
            {ranks.pontuais.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}><span>{r.nome}</span><span style={{ color: 'var(--green)', fontWeight: 700 }}>{r.emDia} de {r.total} em dia</span></div>
            ))}
          </div>
          <div className="card" style={{ padding: 16, display: 'grid', gap: 6, fontSize: 13 }}>
            <b style={{ fontSize: 16 }}>Régua de lembretes</b>
            <span>{cfg?.dias_aviso ?? 5} dias antes · aviso azul na tela do dono</span>
            <span>No dia · aviso amarelo</span>
            <span>1 a {(cfg?.dias_bloqueio ?? 10) - 1} dias de atraso · aviso vermelho que não some</span>
            <span>{cfg?.dias_bloqueio ?? 10} dias de atraso · tela de bloqueio até pagar</span>
            <span style={{ color: 'var(--muted)' }}>Vencimento padrão: dia {cfg?.dia_vencimento ?? 10}. Super Admin nunca é bloqueado.</span>
          </div>
        </div>
      </div>

      {pagando && (
        <Modal id="modal-pagamento-mensalidade" title={`Lançar pagamento · ${nome.get(pagando.m.organizacao_id)?.nome || ''}`} subtitle={pagando.m.descricao || rotuloCompetencia(pagando.m.competencia)} onClose={() => setPagando(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setPagando(null)}>Cancelar</button><button id="pagamento-confirmar" className="btn btn-primary" disabled={salvando} onClick={confirmarPagamento}>{salvando ? 'Salvando…' : 'Confirmar pagamento'}</button></>}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
              <Field label="Valor pago (R$)"><input inputMode="decimal" value={pagando.valorPago} onChange={(e) => setPagando({ ...pagando, valorPago: e.target.value })} /></Field>
              <Field label="Data do pagamento"><input type="date" max={hoje} value={pagando.pagoEm} onChange={(e) => setPagando({ ...pagando, pagoEm: e.target.value })} /></Field>
            </div>
            <div role="radiogroup" aria-label="Forma de pagamento" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {FORMAS_PAGAMENTO.map((f) => (
                <button key={f.id} type="button" role="radio" aria-checked={pagando.forma === f.id} className={`btn btn-sm ${pagando.forma === f.id ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPagando({ ...pagando, forma: f.id })}>{f.label}</button>
              ))}
            </div>
            <Field label="Observação"><input maxLength={300} value={pagando.observacao} placeholder="Ex.: Pix para a conta da empresa, comprovante no WhatsApp" onChange={(e) => setPagando({ ...pagando, observacao: e.target.value })} /></Field>
            <small style={{ color: 'var(--muted)' }}>Ao confirmar, a mensalidade fica Paga, o aviso some da tela do cliente e a empresa sai do teste ou da suspensão.</small>
          </div>
        </Modal>
      )}

      {gerar && (
        <Modal id="modal-gerar-mensalidades" title={`Gerar mensalidades · ${rotuloCompetencia(competencia)}`} subtitle="Empresas ativas, fora do teste e ainda sem mensalidade neste mês" onClose={() => setGerar(null)} maxW={640}
          footer={<><button className="btn btn-ghost" onClick={() => setGerar(null)}>Cancelar</button><button className="btn btn-primary" disabled={salvando || gerar.marcados.size === 0} onClick={confirmarGerar}>{salvando ? 'Gerando…' : `Gerar ${gerar.marcados.size}`}</button></>}>
          {gerar.itens.length === 0 ? <p style={{ color: 'var(--muted)' }}>Nenhuma empresa para gerar neste mês.</p> : (
            <div style={{ display: 'grid', gap: 6, maxHeight: '50vh', overflowY: 'auto' }}>
              {gerar.itens.map((i) => (
                <label key={i.organizacao_id} style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px' }}>
                  <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <input type="checkbox" checked={gerar.marcados.has(i.organizacao_id)} onChange={() => {
                      const s = new Set(gerar.marcados); if (s.has(i.organizacao_id)) s.delete(i.organizacao_id); else s.add(i.organizacao_id); setGerar({ ...gerar, marcados: s })
                    }} />
                    {i.nome}
                  </span>
                  <span><b>{brl(i.valor)}</b> · vence {formatarData(i.vencimento)}</span>
                </label>
              ))}
            </div>
          )}
        </Modal>
      )}

      {editCfg && (
        <Modal id="modal-config-cobranca" title="Configurar cobrança" subtitle="Vale para todas as empresas" onClose={() => setEditCfg(null)} maxW={600}
          footer={<><button className="btn btn-ghost" onClick={() => setEditCfg(null)}>Cancelar</button><button className="btn btn-primary" disabled={salvando} onClick={salvarCfg}>{salvando ? 'Salvando…' : 'Salvar'}</button></>}>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
            <Field label="Avisar quantos dias antes"><input type="number" min={0} max={30} value={editCfg.dias_aviso ?? 5} onChange={(e) => setEditCfg({ ...editCfg, dias_aviso: e.target.value })} /></Field>
            <Field label="Bloquear após (dias de atraso)"><input type="number" min={1} max={90} value={editCfg.dias_bloqueio ?? 10} onChange={(e) => setEditCfg({ ...editCfg, dias_bloqueio: e.target.value })} /></Field>
            <Field label="Dia do vencimento"><input type="number" min={1} max={28} value={editCfg.dia_vencimento ?? 10} onChange={(e) => setEditCfg({ ...editCfg, dia_vencimento: e.target.value })} /></Field>
            <Field label="Tipo da chave Pix">
              <select value={editCfg.pix_tipo || ''} onChange={(e) => setEditCfg({ ...editCfg, pix_tipo: e.target.value })}>
                <option value="">Escolha</option><option value="cnpj">CNPJ</option><option value="cpf">CPF</option><option value="email">E-mail</option><option value="telefone">Telefone</option><option value="aleatoria">Aleatória</option>
              </select>
            </Field>
            <Field label="Chave Pix da plataforma"><input maxLength={140} value={editCfg.pix_chave || ''} onChange={(e) => setEditCfg({ ...editCfg, pix_chave: e.target.value })} /></Field>
            <Field label="Titular do Pix"><input maxLength={120} value={editCfg.pix_titular || ''} onChange={(e) => setEditCfg({ ...editCfg, pix_titular: e.target.value })} /></Field>
            <Field label="Cidade do titular"><input maxLength={60} value={editCfg.pix_cidade || ''} onChange={(e) => setEditCfg({ ...editCfg, pix_cidade: e.target.value })} /></Field>
            <Field label="WhatsApp de atendimento"><input maxLength={30} inputMode="tel" value={editCfg.whatsapp_suporte || ''} onChange={(e) => setEditCfg({ ...editCfg, whatsapp_suporte: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}
