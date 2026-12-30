import { useCallback, useEffect, useMemo, useState } from "react";
import { Wallet, X, ArrowDownCircle, ArrowUpCircle, Lock, RefreshCw, CheckCircle, AlertTriangle } from "lucide-react";
import { abrirCaixa, fecharCaixa, listarCaixasFechados, movimentarCaixa, obterCaixaAtual } from "../caixaService";
import { FORMAS_CAIXA, conferirFechamento, lerValorCaixa } from "../caixaCalculos";

const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "");
const dataHora = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

const INPUT = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const BTN = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-black disabled:opacity-50";

export function TextoDiferenca({ valor, className = "" }) {
  const n = Number(valor) || 0;
  if (Math.abs(n) < 0.01) return <span className={`font-black text-emerald-600 dark:text-emerald-400 ${className}`}>Bateu</span>;
  return n > 0
    ? <span className={`font-black text-blue-600 dark:text-blue-400 ${className}`}>Sobrou {brl(n)}</span>
    : <span className={`font-black text-red-600 dark:text-red-400 ${className}`}>Faltou {brl(Math.abs(n))}</span>;
}

/** Botão "Caixa" do PDV + janela de abertura, sangria/reforço e fechamento conferido. */
export default function ControleCaixa({ organizacaoId }) {
  const [atual, setAtual] = useState(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState("painel"); // painel | sangria | reforco | fechar | resultado
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [historico, setHistorico] = useState([]);
  const [fundo, setFundo] = useState("");
  const [obs, setObs] = useState("");
  const [mov, setMov] = useState({ valor: "", motivo: "" });
  const [contado, setContado] = useState({});
  const [resultado, setResultado] = useState(null);

  const carregar = useCallback(async () => {
    if (!organizacaoId) return;
    setCarregando(true);
    setErro("");
    try {
      setAtual(await obterCaixaAtual(organizacaoId));
      setIndisponivel(false);
    } catch (e) {
      if (e.semMigration) setIndisponivel(true);
      else setErro(e.message);
    } finally { setCarregando(false); }
  }, [organizacaoId]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    if (!aberto) return undefined;
    const esc = (e) => { if (e.key === "Escape" && !salvando) setAberto(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto, salvando]);

  function abrirJanela() {
    setModo("painel");
    setErro("");
    setAberto(true);
    carregar();
    if (organizacaoId) listarCaixasFechados(organizacaoId, 3).then(setHistorico).catch(() => setHistorico([]));
  }

  async function executar(fn) {
    setSalvando(true);
    setErro("");
    try { await fn(); } catch (e) { setErro(e.message); } finally { setSalvando(false); }
  }

  const resumo = atual?.resumo || null;
  const conferencia = useMemo(() => conferirFechamento(resumo || {}, contado), [resumo, contado]);

  if (indisponivel || !organizacaoId) return null;

  const estaAberto = Boolean(atual?.sessao);

  return (
    <>
      <button
        type="button"
        onClick={abrirJanela}
        className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-black shadow-sm ${estaAberto
          ? "border-emerald-500/30 bg-white text-emerald-700 hover:bg-emerald-50 dark:bg-transparent dark:text-emerald-400 dark:hover:bg-emerald-500/10"
          : "border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300"}`}
        title={estaAberto ? "Caixa aberto: ver resumo, sangria, reforço ou fechar" : "Abrir o caixa com o fundo de troco"}
      >
        <Wallet size={16} />
        {estaAberto ? <>Caixa aberto <span className="font-bold opacity-70 max-sm:hidden">desde {hora(atual.sessao.aberto_em)}</span></> : "Abrir caixa"}
      </button>

      {aberto && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) setAberto(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Controle de caixa" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl dark:bg-[#0f1623] sm:rounded-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">Controle de caixa</p>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  {modo === "fechar" ? "Fechar o caixa" : modo === "sangria" ? "Sangria (retirar dinheiro)" : modo === "reforco" ? "Reforço (colocar dinheiro)" : modo === "resultado" ? "Caixa fechado" : estaAberto ? "Caixa aberto" : "Abrir o caixa"}
                </h2>
                {estaAberto && modo !== "resultado" && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Aberto às {hora(atual.sessao.aberto_em)}{atual.sessao.aberto_por_nome ? ` por ${atual.sessao.aberto_por_nome}` : ""}</p>
                )}
              </div>
              <button type="button" aria-label="Fechar janela" onClick={() => !salvando && setAberto(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button>
            </div>

            {erro && <div role="alert" className="mb-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">{erro}</div>}
            {carregando && !atual && <p className="text-sm text-slate-500">Carregando…</p>}

            {/* Abrir */}
            {!estaAberto && modo !== "resultado" && !carregando && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">Informe o dinheiro que está na gaveta para começar (fundo de troco). No fechamento, o sistema compara o que você contou com o que deveria ter.</p>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">Fundo de troco (R$)
                  <input autoFocus inputMode="decimal" placeholder="Ex.: 100,00" value={fundo} onChange={(e) => setFundo(e.target.value)} className={`${INPUT} mt-1`} />
                </label>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">Observação (opcional)
                  <input maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} className={`${INPUT} mt-1 font-normal`} placeholder="Ex.: turno da noite" />
                </label>
                <button type="button" disabled={salvando} className={`${BTN} w-full bg-emerald-600 text-white hover:bg-emerald-700`}
                  onClick={() => executar(async () => {
                    const v = lerValorCaixa(fundo);
                    if (!Number.isFinite(v) || v < 0) throw new Error("Valor do fundo de troco inválido.");
                    setAtual(await abrirCaixa(organizacaoId, { valorAbertura: v, observacao: obs }));
                    setFundo(""); setObs("");
                  })}>
                  <Wallet size={18} /> {salvando ? "Abrindo…" : "Abrir caixa"}
                </button>
                {historico.length > 0 && (
                  <div className="pt-2">
                    <p className="mb-2 text-xs font-black uppercase tracking-wider text-slate-500">Últimos fechamentos</p>
                    <ul className="space-y-1.5 text-sm">
                      {historico.map((h) => (
                        <li key={h.id} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900">
                          <span className="text-slate-600 dark:text-slate-300">{dataHora(h.fechado_em)}{h.fechado_por_nome ? ` · ${h.fechado_por_nome}` : ""}</span>
                          <TextoDiferenca valor={h.diferenca} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Painel do caixa aberto */}
            {estaAberto && modo === "painel" && resumo && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50 p-4 dark:bg-emerald-500/10">
                  <p className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Dinheiro que deve estar na gaveta</p>
                  <p className="text-3xl font-black text-emerald-700 dark:text-emerald-300">{brl(resumo.dinheiro)}</p>
                  <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-200/80">
                    Fundo {brl(resumo.abertura)} + vendas em dinheiro {brl(resumo.vendas_dinheiro)} + reforços {brl(resumo.reforcos)} − sangrias {brl(resumo.sangrias)}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[["Pix", resumo.pix], ["Cartão", resumo.cartao], ["Outros", resumo.outros]].map(([l, v]) => (
                    <div key={l} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-[10px] font-black uppercase text-slate-500">{l}</p>
                      <p className="font-black text-slate-800 dark:text-slate-100">{brl(v)}</p>
                    </div>
                  ))}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300"><b>{resumo.qtd_vendas}</b> venda(s) paga(s) neste caixa · total <b>{brl(resumo.total_vendas)}</b></p>

                {atual.movimentos?.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-black uppercase tracking-wider text-slate-500">Sangrias e reforços</p>
                    <ul className="space-y-1 text-sm">
                      {atual.movimentos.map((m) => (
                        <li key={m.id} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-900">
                          <span className="text-slate-600 dark:text-slate-300">{hora(m.created_at)} · {m.tipo === "sangria" ? "Sangria" : "Reforço"}{m.motivo ? ` · ${m.motivo}` : ""}</span>
                          <b className={m.tipo === "sangria" ? "text-red-600" : "text-blue-600"}>{m.tipo === "sangria" ? "−" : "+"}{brl(m.valor)}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={`${BTN} border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`} onClick={() => { setMov({ valor: "", motivo: "" }); setModo("sangria"); }}><ArrowUpCircle size={18} /> Sangria</button>
                  <button type="button" className={`${BTN} border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`} onClick={() => { setMov({ valor: "", motivo: "" }); setModo("reforco"); }}><ArrowDownCircle size={18} /> Reforço</button>
                  <button type="button" className={`${BTN} border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800`} onClick={carregar} disabled={carregando}><RefreshCw size={16} /> Atualizar</button>
                  <button type="button" className={`${BTN} bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500`} onClick={() => { setContado({}); setObs(""); carregar(); setModo("fechar"); }}><Lock size={16} /> Fechar caixa</button>
                </div>
              </div>
            )}

            {/* Sangria / reforço */}
            {estaAberto && (modo === "sangria" || modo === "reforco") && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {modo === "sangria" ? "Retire o excesso de dinheiro da gaveta (ex.: levar para o cofre ou pagar um fornecedor)." : "Coloque mais dinheiro na gaveta (ex.: mais troco)."}
                </p>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">Valor (R$)
                  <input autoFocus inputMode="decimal" value={mov.valor} onChange={(e) => setMov({ ...mov, valor: e.target.value })} className={`${INPUT} mt-1`} placeholder="0,00" />
                </label>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">Motivo
                  <input maxLength={200} value={mov.motivo} onChange={(e) => setMov({ ...mov, motivo: e.target.value })} className={`${INPUT} mt-1 font-normal`} placeholder={modo === "sangria" ? "Ex.: cofre, pagamento do gás" : "Ex.: troco extra"} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={`${BTN} border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200`} onClick={() => setModo("painel")}>Voltar</button>
                  <button type="button" disabled={salvando} className={`${BTN} bg-emerald-600 text-white hover:bg-emerald-700`}
                    onClick={() => executar(async () => {
                      const v = lerValorCaixa(mov.valor);
                      setAtual(await movimentarCaixa(organizacaoId, { tipo: modo, valor: v, motivo: mov.motivo }));
                      setModo("painel");
                    })}>
                    {salvando ? "Salvando…" : `Registrar ${modo === "sangria" ? "sangria" : "reforço"}`}
                  </button>
                </div>
              </div>
            )}

            {/* Fechar */}
            {estaAberto && modo === "fechar" && resumo && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">Conte o dinheiro da gaveta e confira o Pix e o cartão. Digite o que você encontrou: o sistema mostra a diferença.</p>
                {conferencia.linhas.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-black text-slate-800 dark:text-slate-100">{l.label}</p>
                        <p className="text-[11px] text-slate-500">{l.dica} Esperado: <b>{brl(l.esperado)}</b></p>
                      </div>
                      <input aria-label={`Valor contado em ${l.label}`} inputMode="decimal" placeholder="0,00" value={contado[l.id] ?? ""} onChange={(e) => setContado({ ...contado, [l.id]: e.target.value })} className={`${INPUT} w-32 text-right`} />
                    </div>
                    {(contado[l.id] ?? "") !== "" && Number.isFinite(l.diferenca) && <p className="mt-1 text-right text-xs"><TextoDiferenca valor={l.diferenca} /></p>}
                  </div>
                ))}
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                  <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Total esperado {brl(conferencia.totalEsperado)}</span>
                  {conferencia.validas ? <TextoDiferenca valor={conferencia.diferenca} /> : <span className="text-xs font-bold text-red-600">Valor inválido</span>}
                </div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500">Observação (opcional)
                  <input maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} className={`${INPUT} mt-1 font-normal`} placeholder="Ex.: faltou R$ 2 de troco" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={`${BTN} border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200`} onClick={() => setModo("painel")}>Voltar</button>
                  <button type="button" disabled={salvando || !conferencia.validas} className={`${BTN} bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500`}
                    onClick={() => executar(async () => {
                      const r = await fecharCaixa(organizacaoId, { contado, observacao: obs });
                      setResultado(r);
                      setAtual(null);
                      setModo("resultado");
                      setObs("");
                    })}>
                    <Lock size={16} /> {salvando ? "Fechando…" : "Confirmar fechamento"}
                  </button>
                </div>
              </div>
            )}

            {/* Resultado */}
            {modo === "resultado" && resultado && (
              <div className="space-y-3 text-center">
                {Math.abs(Number(resultado.diferenca) || 0) < 0.01
                  ? <CheckCircle className="mx-auto text-emerald-500" size={44} />
                  : <AlertTriangle className="mx-auto text-amber-500" size={44} />}
                <p className="text-lg"><TextoDiferenca valor={resultado.diferenca} /></p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Vendas no caixa: {brl(resultado.esperado?.total_vendas)} ({resultado.esperado?.qtd_vendas || 0}) · Dinheiro esperado {brl(resultado.esperado?.dinheiro)} · contado {brl(resultado.contado?.dinheiro)}
                </p>
                <p className="text-xs text-slate-500">O fechamento fica salvo e aparece para o gestor no Dashboard do PDV.</p>
                <button type="button" className={`${BTN} w-full bg-emerald-600 text-white hover:bg-emerald-700`} onClick={() => { setAberto(false); setModo("painel"); }}>Concluir</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
