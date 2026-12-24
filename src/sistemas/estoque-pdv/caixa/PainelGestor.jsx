import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart2, RefreshCw, TrendingUp, TrendingDown, Clock, ShoppingBag, Wallet, ChefHat, XCircle } from "lucide-react";
import { calcularIndicadores } from "../../lanchonete/indicadoresGestor";
import { carregarDadosIndicadores, listarCaixasFechados } from "../caixaService";
import { TextoDiferenca } from "./ControleCaixa";

const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const CARD = "rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800";
const TIT = "mb-3 text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400";

function Variacao({ valor, rotulo }) {
  if (valor === null || valor === undefined) return <p className="mt-1 text-xs text-slate-400">{rotulo}: sem base para comparar</p>;
  const sobe = valor >= 0;
  const Icone = sobe ? TrendingUp : TrendingDown;
  return (
    <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${sobe ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
      <Icone size={14} /> {sobe ? "+" : ""}{valor}% {rotulo}
    </p>
  );
}

function Kpi({ titulo, valor, children, Icone, cor = "text-slate-800 dark:text-slate-100" }) {
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold uppercase text-slate-400 dark:text-slate-500">{titulo}</p>
        {Icone && <Icone size={18} className="text-slate-400" />}
      </div>
      <p className={`mt-1 text-2xl font-black ${cor}`}>{valor}</p>
      {children}
    </div>
  );
}

function Barras({ itens, valorDe = (x) => x.valor, rotuloDe = (x) => x.label, detalheDe }) {
  const max = Math.max(1, ...itens.map(valorDe));
  if (!itens.length) return <p className="text-sm text-slate-400">Sem vendas nos últimos 7 dias.</p>;
  return (
    <ul className="space-y-2.5">
      {itens.map((x) => (
        <li key={rotuloDe(x)}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="font-bold text-slate-700 dark:text-slate-200">{rotuloDe(x)}</span>
            <span className="text-slate-500 dark:text-slate-400">{detalheDe ? detalheDe(x) : brl(valorDe(x))}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700">
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.max(3, (valorDe(x) / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Indicadores do gestor no Dashboard do PDV (só administradores veem). */
export default function PainelGestor({ organizacaoId }) {
  const [dados, setDados] = useState(null);
  const [caixas, setCaixas] = useState([]);
  const [caixaIndisponivel, setCaixaIndisponivel] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    if (!organizacaoId) return;
    setCarregando(true);
    setErro("");
    try {
      setDados(await carregarDadosIndicadores(organizacaoId));
    } catch (e) { setErro(e.message); } finally { setCarregando(false); }
    listarCaixasFechados(organizacaoId, 5)
      .then((l) => { setCaixas(l); setCaixaIndisponivel(false); })
      .catch((e) => { setCaixas([]); setCaixaIndisponivel(Boolean(e.semMigration)); });
  }, [organizacaoId]);

  useEffect(() => { carregar(); }, [carregar]);

  const ind = useMemo(() => (dados ? calcularIndicadores(dados.vendas, dados.eventos) : null), [dados]);
  const horas = useMemo(() => {
    if (!ind) return [];
    const comVenda = ind.porHora.filter((h) => h.pedidos > 0).map((h) => h.hora);
    if (!comVenda.length) return [];
    const de = Math.min(...comVenda), ate = Math.max(...comVenda);
    return ind.porHora.slice(de, ate + 1);
  }, [ind]);
  const maxHora = Math.max(1, ...horas.map((h) => h.pedidos));

  return (
    <section aria-label="Indicadores do gestor" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-2xl font-black text-slate-800 dark:text-white"><BarChart2 size={22} /> Indicadores do gestor</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">Vendas pagas, sem canceladas. Comparação com o mesmo dia da semana passada e com os 7 dias anteriores.</p>
        </div>
        <button type="button" onClick={carregar} disabled={carregando} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
          <RefreshCw size={16} className={carregando ? "animate-spin" : ""} /> Atualizar
        </button>
      </div>

      {erro && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">{erro}</div>}
      {!ind && carregando && <p className="text-sm text-slate-500">Calculando indicadores…</p>}

      {ind && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Kpi titulo="Faturamento hoje" valor={brl(ind.hoje.faturamento)} Icone={Wallet} cor="text-emerald-600 dark:text-emerald-400">
              <Variacao valor={ind.hoje.variacao} rotulo="vs. mesmo dia da semana passada" />
            </Kpi>
            <Kpi titulo="Pedidos e ticket médio hoje" valor={`${ind.hoje.pedidos} · ${brl(ind.hoje.ticket)}`} Icone={ShoppingBag}>
              <p className="mt-1 text-xs text-slate-500">Ticket médio = faturamento ÷ pedidos</p>
            </Kpi>
            <Kpi titulo="Últimos 7 dias" valor={brl(ind.semana.faturamento)} Icone={TrendingUp}>
              <Variacao valor={ind.semana.variacao} rotulo="vs. 7 dias anteriores" />
              <p className="text-xs text-slate-500">{ind.semana.pedidos} pedidos · ticket {brl(ind.semana.ticket)}</p>
            </Kpi>
            <Kpi titulo="Mês atual" valor={brl(ind.mes.faturamento)}>
              <p className="mt-1 text-xs text-slate-500">{ind.mes.pedidos} pedidos · ticket {brl(ind.mes.ticket)}</p>
            </Kpi>
            <Kpi titulo="Tempo médio da cozinha (7 dias)" valor={ind.cozinha ? `${ind.cozinha.mediaMin} min` : "—"} Icone={ChefHat} cor={ind.cozinha && ind.cozinha.mediaMin > 20 ? "text-red-600 dark:text-red-400" : "text-slate-800 dark:text-slate-100"}>
              <p className="mt-1 text-xs text-slate-500">{ind.cozinha ? `${ind.cozinha.pedidos} pedidos · ${ind.cozinha.acima20}% passaram de 20 min` : "Aparece quando os pedidos passam pela cozinha (Em preparo → Pronto)."}</p>
            </Kpi>
            <Kpi titulo="Em aberto agora" valor={ind.abertos} Icone={Clock}>
              <p className="mt-1 text-xs text-slate-500">Pedidos na fila da cozinha ou sem pagamento (dos últimos dias)</p>
            </Kpi>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className={CARD}>
              <p className={TIT}>Mais vendidos (7 dias)</p>
              <Barras itens={ind.maisVendidos} valorDe={(x) => x.qtd} rotuloDe={(x) => x.nome} detalheDe={(x) => `${x.qtd} un · ${brl(x.valor)}`} />
            </div>
            <div className={CARD}>
              <p className={TIT}>Horário de pico (7 dias)</p>
              {horas.length ? (
                <>
                  <div className="flex h-32 items-end gap-1" role="img" aria-label={`Pedidos por hora; pico às ${ind.pico?.hora}h`}>
                    {horas.map((h) => (
                      <div key={h.hora} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                        <div className={`w-full rounded-t ${h.hora === ind.pico?.hora ? "bg-amber-500" : "bg-emerald-500/70"}`} style={{ height: `${Math.max(2, (h.pedidos / maxHora) * 100)}%` }} title={`${h.hora}h: ${h.pedidos} pedidos`} />
                        <span className="text-[10px] text-slate-500">{h.hora}h</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Pico às <b>{ind.pico.hora}h</b> ({ind.pico.pedidos} pedidos). Reforce a equipe e a massa antes desse horário.</p>
                </>
              ) : <p className="text-sm text-slate-400">Sem vendas nos últimos 7 dias.</p>}
            </div>
            <div className={CARD}>
              <p className={TIT}>Canais de venda (7 dias)</p>
              <Barras itens={ind.canais} detalheDe={(x) => `${x.pedidos} pedidos · ${brl(x.valor)} · ${x.percentual}%`} />
            </div>
            <div className={CARD}>
              <p className={TIT}>Jeitos de atender (7 dias)</p>
              <Barras itens={ind.modalidades} detalheDe={(x) => `${x.pedidos} · ${brl(x.valor)} · ${x.percentual}%`} />
            </div>
            <div className={CARD}>
              <p className={TIT}>Formas de pagamento (7 dias)</p>
              <Barras itens={ind.formas} detalheDe={(x) => `${brl(x.valor)} · ${x.percentual}%`} />
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><XCircle size={16} className="text-red-500" /> Cancelados: <b>{ind.cancelados.pedidos}</b> ({brl(ind.cancelados.valor)})</p>
            </div>
            <div className={CARD}>
              <p className={TIT}>Fechamentos de caixa</p>
              {caixaIndisponivel && <p className="text-sm text-slate-400">Rode a migration 039 para usar o controle de caixa.</p>}
              {!caixaIndisponivel && !caixas.length && <p className="text-sm text-slate-400">Nenhum caixa fechado ainda. Use "Abrir caixa" na Frente de caixa.</p>}
              <ul className="space-y-2">
                {caixas.map((c) => (
                  <li key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-900">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">{dataHora(c.fechado_em)}{c.fechado_por_nome ? ` · ${c.fechado_por_nome}` : ""}</span>
                      <TextoDiferenca valor={c.diferenca} />
                    </div>
                    <p className="text-xs text-slate-500">Vendas {brl(c.esperado?.total_vendas)} · dinheiro esperado {brl(c.esperado?.dinheiro)} · contado {brl(c.contado?.dinheiro)}{c.observacao_fechamento ? ` · "${c.observacao_fechamento}"` : ""}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
