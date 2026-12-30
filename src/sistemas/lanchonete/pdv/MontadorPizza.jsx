import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pizza, Plus } from "lucide-react";
import { selecaoInicial } from "../../../utils/cardapioConfig";
import {
  CORES_FATIAS,
  alternarSabor,
  fracaoSabor,
  gradienteFatias,
  gruposPizza,
  montarItemPizza,
  opcoesQtdSabores,
  rotuloQtdSabores,
} from "./pizza";

const fmt = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const passoCls = "mb-1.5 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400";
const numCls = "flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white";
const pill = (ativo) =>
  `min-h-[40px] rounded-xl border px-3 text-sm font-bold transition-colors disabled:opacity-50 ${
    ativo
      ? "border-emerald-500 bg-emerald-500 text-white"
      : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
  }`;

function estadoInicial(produto) {
  const g = gruposPizza(produto);
  const qtds = opcoesQtdSabores(g.sabores);
  const inicial = selecaoInicial(produto);
  const outros = {};
  for (const grupo of g.outros) outros[grupo.id] = inicial[grupo.id] || [];
  return {
    tamanhoId: g.tamanho?.opcoes?.[0]?.id || null,
    qtdSabores: qtds[0],
    sabores: [],
    bordaId: null,
    outros,
    observacao: "",
  };
}

// Montador de pizza (tamanho → sabores → borda) no topo da Frente de caixa.
export default function MontadorPizza({ produtos = [], onAdicionar, disabled = false }) {
  const [produtoId, setProdutoId] = useState(() => produtos[0]?.id || null);
  const [aberto, setAberto] = useState(true);
  const produto = useMemo(() => produtos.find((p) => p.id === produtoId) || produtos[0] || null, [produtos, produtoId]);
  const [escolhas, setEscolhas] = useState(() => (produto ? estadoInicial(produto) : null));
  const [erro, setErro] = useState("");

  // Trocou o produto (ex.: Pizza → Pizza doce): recomeça as escolhas.
  const [escolhasDe, setEscolhasDe] = useState(produto?.id || null);
  if (produto && escolhasDe !== produto.id) {
    setEscolhasDe(produto.id);
    setEscolhas(estadoInicial(produto));
    setErro("");
  }

  if (!produto || !escolhas) return null;
  const g = gruposPizza(produto);
  const qtds = opcoesQtdSabores(g.sabores);
  const tentativa = montarItemPizza(produto, escolhas, escolhas.observacao);
  const precoParcial = tentativa.ok ? tentativa.payload.preco : null;

  const mudar = (parcial) => { setErro(""); setEscolhas((e) => ({ ...e, ...parcial })); };
  const nomeOpcao = (grupo, id) => grupo?.opcoes.find((o) => o.id === id)?.nome || "";

  function adicionar() {
    const r = montarItemPizza(produto, escolhas, escolhas.observacao);
    if (!r.ok) { setErro(r.mensagem); return; }
    onAdicionar?.(r.payload);
    // Mantém tamanho e quantidade de sabores (pedidos em sequência costumam repetir).
    setEscolhas((e) => ({ ...estadoInicial(produto), tamanhoId: e.tamanhoId, qtdSabores: e.qtdSabores }));
  }

  return (
    <section id="montador-pizza" aria-label="Montar pizza" className="mt-4 rounded-2xl border border-amber-300/60 bg-amber-50/60 p-3 dark:border-amber-500/30 dark:bg-amber-500/5">
      <div className="flex items-center gap-2">
        <Pizza size={18} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <p className="text-sm font-black text-slate-800 dark:text-slate-100">Montar pizza</p>
        {produtos.length > 1 && (
          <div className="ml-2 flex flex-wrap gap-1.5" role="group" aria-label="Produto">
            {produtos.map((p) => (
              <button key={p.id} type="button" onClick={() => setProdutoId(p.id)} disabled={disabled}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${p.id === produto.id ? "border-amber-500 bg-amber-500 text-white" : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"}`}>
                {p.nome}
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => setAberto((a) => !a)} className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-white dark:hover:bg-slate-900" aria-expanded={aberto}>
          {aberto ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {aberto ? "Recolher" : "Abrir"}
        </button>
      </div>

      {aberto && (
        <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_220px]">
          <div className="min-w-0 space-y-3">
            {g.tamanho && (
              <div>
                <p className={passoCls}><span className={numCls}>1</span>Tamanho</p>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tamanho">
                  {g.tamanho.opcoes.map((o) => (
                    <button key={o.id} type="button" role="radio" aria-checked={escolhas.tamanhoId === o.id} disabled={disabled}
                      onClick={() => mudar({ tamanhoId: o.id })} className={pill(escolhas.tamanhoId === o.id)}>
                      {o.nome}{o.preco > 0 && <span className="ml-1 text-[11px] font-semibold opacity-80">{fmt(o.preco)}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {g.sabores && (
              <div>
                <p className={passoCls}><span className={numCls}>{g.tamanho ? 2 : 1}</span>Sabores
                  {g.sabores.regra_preco === "maior" && escolhas.qtdSabores > 1 && <span className="normal-case tracking-normal text-amber-700 dark:text-amber-300">· cobra pelo sabor mais caro</span>}
                </p>
                {qtds.length > 1 && (
                  <div className="mb-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Quantidade de sabores">
                    {qtds.map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={escolhas.qtdSabores === n} disabled={disabled}
                        onClick={() => mudar({ qtdSabores: n, sabores: escolhas.sabores.slice(0, n) })}
                        className={`rounded-full border px-3 py-1 text-xs font-bold ${escolhas.qtdSabores === n ? "border-slate-800 bg-slate-800 text-white dark:border-emerald-500 dark:bg-emerald-600 dark:text-white" : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"}`}>
                        {rotuloQtdSabores(n)}
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-4">
                  {g.sabores.opcoes.map((o) => {
                    const pos = escolhas.sabores.indexOf(o.id);
                    const ativo = pos >= 0;
                    return (
                      <button key={o.id} type="button" aria-pressed={ativo} disabled={disabled}
                        onClick={() => mudar({ sabores: alternarSabor(escolhas.sabores, o.id, escolhas.qtdSabores) })}
                        className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-sm font-bold transition-colors ${ativo ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-100" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}>
                        {ativo && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: CORES_FATIAS[pos % CORES_FATIAS.length] }} aria-hidden="true" />}
                        <span className="min-w-0 flex-1 truncate">{o.nome}</span>
                        {ativo && fracaoSabor(escolhas.qtdSabores) && <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300">{fracaoSabor(escolhas.qtdSabores)}</span>}
                        {!ativo && o.preco > 0 && <span className="text-[10px] font-semibold text-slate-400">{fmt(o.preco)}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {g.borda && (
              <div>
                <p className={passoCls}><span className={numCls}>{(g.tamanho ? 1 : 0) + (g.sabores ? 1 : 0) + 1}</span>Borda</p>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Borda">
                  {g.borda.min < 1 && (
                    <button type="button" role="radio" aria-checked={!escolhas.bordaId} disabled={disabled} onClick={() => mudar({ bordaId: null })} className={pill(!escolhas.bordaId)}>Sem borda</button>
                  )}
                  {g.borda.opcoes.map((o) => (
                    <button key={o.id} type="button" role="radio" aria-checked={escolhas.bordaId === o.id} disabled={disabled}
                      onClick={() => mudar({ bordaId: o.id })} className={pill(escolhas.bordaId === o.id)}>
                      {o.nome}{o.preco > 0 && <span className="ml-1 text-[11px] font-semibold opacity-80">+{fmt(o.preco)}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {g.outros.map((grupo) => {
              const sel = escolhas.outros[grupo.id] || [];
              const alternarOutro = (id) => {
                let novo;
                if (grupo.tipo === "unico") novo = sel.includes(id) && grupo.min < 1 ? [] : [id];
                else novo = sel.includes(id) ? sel.filter((x) => x !== id) : sel.length >= grupo.max ? sel : [...sel, id];
                mudar({ outros: { ...escolhas.outros, [grupo.id]: novo } });
              };
              return (
                <div key={grupo.id}>
                  <p className={passoCls}>{grupo.nome}{grupo.tipo === "multiplo" && grupo.max > 1 && <span className="normal-case tracking-normal">· até {grupo.max}</span>}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {grupo.opcoes.map((o) => (
                      <button key={o.id} type="button" aria-pressed={sel.includes(o.id)} disabled={disabled} onClick={() => alternarOutro(o.id)} className={pill(sel.includes(o.id))}>
                        {o.nome}{o.preco > 0 && <span className="ml-1 text-[11px] font-semibold opacity-80">+{fmt(o.preco)}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            <input aria-label="Observação da pizza" placeholder="Observação da pizza (ex.: sem cebola, bem assada)" maxLength={500}
              value={escolhas.observacao} onChange={(e) => mudar({ observacao: e.target.value })} disabled={disabled}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </div>

          <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-3 text-center dark:bg-slate-900">
            <div className="h-28 w-28 rounded-full border-4 border-amber-200 shadow-inner dark:border-amber-500/40"
              style={{ background: gradienteFatias(escolhas.qtdSabores, escolhas.sabores) }} aria-hidden="true" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {[nomeOpcao(g.tamanho, escolhas.tamanhoId), rotuloQtdSabores(escolhas.qtdSabores)].filter(Boolean).join(" · ")}
            </p>
            <p className="min-h-[2rem] text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              {escolhas.sabores.length ? escolhas.sabores.map((id) => nomeOpcao(g.sabores, id)).join(" / ") : "Escolha os sabores"}
              {escolhas.bordaId ? ` · Borda ${nomeOpcao(g.borda, escolhas.bordaId)}` : ""}
            </p>
            <p className="text-xl font-black text-emerald-700 dark:text-emerald-300">{precoParcial != null ? fmt(precoParcial) : "—"}</p>
            {erro && <p role="alert" className="text-[11px] font-bold text-red-600 dark:text-red-400">{erro}</p>}
            <button type="button" onClick={adicionar} disabled={disabled}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-sm font-black text-white hover:bg-emerald-400 disabled:opacity-50">
              <Plus size={16} /> Adicionar ao pedido
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
