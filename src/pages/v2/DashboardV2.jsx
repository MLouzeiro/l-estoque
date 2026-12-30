import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import { Card, KpiCard, PageHead, toast } from '../../components/v2/ui'
import { resumoCompleto, centsToBRL } from '../../sistemas/financeiro/regras';
import { indicadoresEmpresa } from '../../sistemas/financeiro/regras';
import { toCents } from '../../utils/money'
import { diaFortaleza } from '../../utils/data'
import FluxoLoja from '../../components/v2/FluxoLoja'

const CHAVE_FLUXO_OCULTO = 'lsys_fluxo_oculto'
function fluxoOcultoSalvo() {
  try { return window.localStorage.getItem(CHAVE_FLUXO_OCULTO) === '1' } catch { return false }
}

// valores financeiros vêm em CENTAVOS; estoque em reais
const fmt = (centavos) =>
  (Math.round((Number(centavos) || 0) / 100)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const fmtFullC = (centavos) => centsToBRL(Number(centavos) || 0)

export default function DashboardV2() {
  const { user, empresa, verificarAcessoModulo } = useAuth()
  const navigate = useNavigate()
  const [fluxoOculto, setFluxoOculto] = useState(fluxoOcultoSalvo)
  const alternarFluxo = (oculto) => {
    setFluxoOculto(oculto)
    try { window.localStorage.setItem(CHAVE_FLUXO_OCULTO, oculto ? '1' : '0') } catch { /* sem localStorage */ }
  }
  const [loading, setLoading] = useState(true)
  const [mGeral, setMGeral] = useState({ saldo: 0, aReceber: 0, aPagar: 0, previsaoTotal: 0, aPagarAtrasado: 0, entradasPagas: 0, saidasPagas: 0 })
  const [mVendas, setMVendas] = useState({ totalHoje: 0, transacoesHoje: 0 })
  const [mEstoque, setMEstoque] = useState({ valorTotal: 0, criticos: 0, zerados: 0, totalItens: 0 })
  const [mContratos, setMContratos] = useState({ ativos: 0, atrasado: 0, atrasadosCount: 0, previsao: 0 })
  const [fluxo, setFluxo] = useState([])
  const [vencidos, setVencidos] = useState([])
  const [proximos, setProximos] = useState([])
  const [, setCProdutos] = useState([])

  useEffect(() => {
    let oid = empresa?.id
    if (!oid || !user) return
    ;(async () => {
      setLoading(true)
      try {
        const hoje = diaFortaleza()

        const [fin, resProdutos, resContratos, resVendasHoje] = await Promise.all([
          resumoCompleto(oid),
          supabase.from('produtos').select('*').eq('organizacao_id', oid),
          supabase.from('contratos').select('status').eq('organizacao_id', oid),
          supabase.from('vendas').select('created_at, total, status')
            .eq('organizacao_id', oid).gte('created_at', hoje),
        ])
        const { resumo, fluxo } = fin
        const indicadores = indicadoresEmpresa(fin, { de: `${hoje.slice(0, 7)}-01`, ate: hoje })
        const produtos = resProdutos.data || []
        const contratos = resContratos.data || []

        let contratosAtivos = 0
        contratos.forEach((c) => {
          const st = (c.status || '').toLowerCase()
          if (st === 'ativo' || st === 'vigente' || c.status === true) contratosAtivos++
        })

        // parcelas de contrato pendentes agora vivem em titulos (origem 'contrato')
        const pagoPorTitulo = new Map()
        for (const b of fin.baixas) {
          if (b.estornada) continue
          pagoPorTitulo.set(b.tituloId, (pagoPorTitulo.get(b.tituloId) || 0) + b.valor)
        }
        const pendentes = fin.titulos.filter((t) => {
          if (t.tipo !== 'receita' || t.status === 'cancelado') return false
          return t.valor - (pagoPorTitulo.get(t.id) || 0) > 0
        }).map((t) => ({ ...t, restante: t.valor - (pagoPorTitulo.get(t.id) || 0) }))
        const listaVencidos = pendentes.filter((t) => t.vencimento && t.vencimento < hoje)
        const listaProx = pendentes.filter((t) => !t.vencimento || t.vencimento >= hoje)

        const vendasHoje = (resVendasHoje.data || []).filter((v) => {
          if (!v.created_at || v.status === 'cancelada') return false
          if (String(v.status).startsWith('pendente')) return false
          return diaFortaleza(new Date(v.created_at)) === hoje
        })
        const totalHojeC = vendasHoje.reduce((a, v) => a + toCents(v.total), 0)

        let estoqueValorC = 0, criticos = 0, zerados = 0
        produtos.forEach((p) => {
          const qtd = Number(p.estoque || 0)
          estoqueValorC += toCents(p.custo || 0) * qtd
          if (qtd <= 0) zerados++
          else if (qtd <= Number(p.estoque_minimo || 5)) criticos++
        })

        setMGeral({
          saldo: indicadores.saldoContas,
          entradasPagas: indicadores.recebido,
          vendasTotal: totalHojeC,
          saidasPagas: indicadores.pago,
          aReceber: indicadores.aReceberTotal,
          previsaoTotal: indicadores.aReceberMes,
          aPagar: indicadores.aPagarMes,
          aPagarAtrasado: indicadores.aPagarAtrasado,
        })
        setMVendas({ totalHoje: totalHojeC, transacoesHoje: vendasHoje.length })
        setMEstoque({ valorTotal: estoqueValorC, criticos, zerados, totalItens: produtos.length })
        setMContratos({ ativos: contratosAtivos, atrasado: indicadores.aReceberAtrasado, atrasadosCount: resumo.atrasadosReceber.length, previsao: indicadores.aReceberMes })
        setFluxo(fluxo)
        setVencidos(listaVencidos.sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || '')).slice(0, 6).map((t) => ({
          id: t.id, descricao: t.descricao, sub: t.contraparte || '', valor: t.restante, valorPago: 0, data_vencimento: t.vencimento,
        })))
        setProximos(listaProx.sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || '')).slice(0, 6).map((t) => ({
          id: t.id, descricao: t.descricao, sub: t.contraparte || '', valor: t.restante, valorPago: 0, data_vencimento: t.vencimento,
        })))
        setCProdutos(produtos.filter((p) => {
          const q = Number(p.estoque || 0)
          return q > 0 && q <= Number(p.estoque_minimo || 5)
        }).slice(0, 6))
      } catch (e) {
        toast('Erro ao carregar dados: ' + e.message)
      } finally {
        setLoading(false)
      }
    })()
  }, [user, empresa])

  const maxFluxo = Math.max(...fluxo.map((f) => Math.max(f.entradas, f.saidas)), 1)
  const totalEstq = Math.max(mEstoque.criticos + mEstoque.zerados + (mEstoque.totalItens - mEstoque.criticos - mEstoque.zerados), 1)

  const quickActions = [
    { label: 'Nova venda no PDV', sub: 'Abre o caixa com scanner', to: '/pdv', color: 'var(--green)', tela: 'pdv' },
    { label: 'Cadastrar produto', sub: 'Produtos & Estoque', to: '/produtos', color: 'var(--accent-2)', tela: 'estoque' },
    { label: 'Nova despesa', sub: 'Financeiro', to: '/financeiro', color: 'var(--amber)', tela: 'financeiro' },
    { label: 'Nova ordem de serviço', sub: 'Ordens de Serviço', to: '/ordens-servico', color: 'var(--blue)', tela: 'ordens_servico' },
  ].filter((a) => verificarAcessoModulo(a.tela))

  return (
    <>
      <PageHead
        title="Dashboard"
        sub={`Visão geral · ${empresa?.nome || 'sua empresa'} · ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}`}
        actions={
          <>
            <button className="btn btn-ghost" onClick={() => window.location.reload()}>↻ Atualizar</button>
            {verificarAcessoModulo('pdv') && (
              <button className="btn btn-primary" onClick={() => navigate('/pdv')}>▲ Abrir PDV</button>
            )}
          </>
        }
      />

      {fluxoOculto ? (
        <div style={{ margin: '-4px 0 12px', textAlign: 'right' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => alternarFluxo(false)}>Como funciona sua loja</button>
        </div>
      ) : (
        <FluxoLoja onFechar={() => alternarFluxo(true)} />
      )}

      <div className="kpi-grid">
        <KpiCard label="Faturamento hoje" value={loading ? '…' : fmt(mVendas.totalHoje)} delta={`${mVendas.transacoesHoje} transações`} deltaUp icon={null} />
        <KpiCard label="Saldo em contas" value={loading ? '…' : fmt(mGeral.saldo)} footer={<span style={{ fontSize: '.64rem', color: 'var(--muted)' }}>▲ {fmt(mGeral.entradasPagas)} entradas (vendas incluídas) · ▼ {fmt(mGeral.saidasPagas)} saídas</span>} />
        <KpiCard label="Vou receber (contratos)" value={loading ? '…' : fmt(mGeral.aReceber)} delta={`Previsto no mês: ${fmt(mGeral.previsaoTotal)}`} deltaUp footer={<span style={{ fontSize: '.64rem', color: 'var(--muted)' }}>Contratos + entradas pendentes — não está no caixa ainda</span>} />
        <KpiCard label="Contas a pagar do mês" value={loading ? '…' : fmt(mGeral.aPagar)} delta={mGeral.aPagarAtrasado > 0 ? `Atrasado de meses passados: ${fmt(mGeral.aPagarAtrasado)}` : 'Nada atrasado'} deltaUp={!mGeral.aPagarAtrasado} />
      </div>

      <div className="alert-strip">
        <div className="alert-card" style={{ background: 'var(--red-soft)' }}>
          <div className="ic" style={{ background: 'rgba(248,113,113,.18)', color: 'var(--red)' }}>!</div>
          <div><b>{mEstoque.criticos}</b><span>produtos com estoque crítico · ver Produtos & Estoque</span></div>
        </div>
        <div className="alert-card" style={{ background: 'var(--amber-soft)' }}>
          <div className="ic" style={{ background: 'rgba(251,191,36,.18)', color: 'var(--amber)' }}>$</div>
          <div><b>{fmt(mContratos.atrasado)}</b><span>em recebimentos de contrato atrasados</span></div>
        </div>
        <div className="alert-card" style={{ background: 'var(--green-soft)' }}>
          <div className="ic" style={{ background: 'rgba(52,211,153,.18)', color: 'var(--green)' }}>✓</div>
          <div><b>{mContratos.ativos}</b><span>contratos ativos · previsto no mês {fmt(mContratos.previsao)}</span></div>
        </div>
      </div>

      <div className="grid-2">
        <Card className="panel">
          <div className="panel-head">
            <h3>Fluxo de caixa · 6 meses</h3>
            <span className="tag">entradas vs saídas</span>
          </div>
          {fluxo.length === 0 ? (
            <p style={{ fontSize: '.8rem', color: 'var(--muted)' }}>Sem dados financeiros ainda.</p>
          ) : (
            <div className="bars">
              {fluxo.map((f) => {
                const [ano, mes] = f.mes.split('-')
                const label = new Date(Number(ano), Number(mes) - 1, 2).toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase()
                return (
                  <div className="bar-row" key={f.mes}>
                    <span className="m">{label}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.max((f.entradas / maxFluxo) * 100, 2)}%` }} title={`Entradas ${fmtFullC(f.entradas)}`}>
                        {f.entradas > 0 && fmt(f.entradas)}
                      </div>
                    </div>
                    <div className="v">saídas<b>{fmt(f.saidas)}</b></div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="panel">
          <div className="panel-head">
            <h3>Composição do estoque</h3>
            <span className="tag">{mEstoque.totalItens} itens</span>
          </div>
          <div style={{ marginBottom: 14 }}>
            {[
              { label: 'Saudáveis', v: mEstoque.totalItens - mEstoque.criticos - mEstoque.zerados, c: 'var(--green)' },
              { label: 'Críticos', v: mEstoque.criticos, c: 'var(--amber)' },
              { label: 'Zerados', v: mEstoque.zerados, c: 'var(--red)' },
            ].map((r) => (
              <div key={r.label} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.7rem', color: 'var(--muted)', marginBottom: 4 }}>
                  <span>{r.label}</span><b style={{ color: 'var(--text-dim)' }}>{r.v}</b>
                </div>
                <div className="bar-track" style={{ height: 8 }}>
                  <div className="bar-fill" style={{ width: `${(r.v / totalEstq) * 100}%`, background: r.c, display: 'block' }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '.7rem', color: 'var(--muted)', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
            Valor em estoque (custo): <b style={{ color: 'var(--text)' }}>{fmt(mEstoque.valorTotal)}</b>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card className="panel">
          <div className="panel-head">
            <h3>Recebimentos · contratos</h3>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/contratos')}>Ver contratos →</button>
          </div>
          {vencidos.length === 0 && proximos.length === 0 ? (
            <p style={{ fontSize: '.8rem', color: 'var(--muted)' }}>Nenhuma parcela pendente. 🎉</p>
          ) : (
            <div>
              {vencidos.map((v) => (
                <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border-soft)' }}>
                  <span className="badge b-red">ATRASADO</span>
                  <span style={{ fontSize: '.78rem', flex: 1 }}>{v.descricao}<span style={{ color: 'var(--muted)', fontSize: '.66rem' }}> · {v.sub}</span></span>
                  <b style={{ fontSize: '.76rem' }}>{fmtFullC(v.valor)}</b>
                </div>
              ))}
              {proximos.slice(0, 3).map((v) => (
                <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--border-soft)' }}>
                  <span className="badge b-blue">PRÓXIMO</span>
                  <span style={{ fontSize: '.78rem', flex: 1 }}>{v.descricao}<span style={{ color: 'var(--muted)', fontSize: '.66rem' }}> · {v.sub}</span></span>
                  <span style={{ fontSize: '.68rem', color: 'var(--muted)' }}>{v.data_vencimento}</span>
                  <b style={{ fontSize: '.76rem' }}>{fmtFullC(v.valor)}</b>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="panel">
          <div className="panel-head"><h3>Ações rápidas</h3></div>
          <div style={{ display: 'grid', gap: 9 }}>
            {quickActions.map((a) => (
              <button key={a.label} className="quick-act" onClick={() => navigate(a.to)}>
                <span className="qa-dot" style={{ background: a.color }} />
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: '.76rem', display: 'block' }}>{a.label}</b>
                  <span style={{ fontSize: '.66rem', color: 'var(--muted)' }}>{a.sub}</span>
                </div>
                <span style={{ color: 'var(--muted)' }}>→</span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}
