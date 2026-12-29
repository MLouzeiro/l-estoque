import React, { useState } from "react";
import { X } from "lucide-react";
import {
  calcularPrecoSelecao,
  chaveItemCarrinho,
  gruposAtivosCardapio,
  montarOpcoesSnapshot,
  normalizarSelecao,
  resumirSelecao,
  selecaoInicial,
  validarSelecao,
} from "../../../utils/cardapioConfig";

const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function precoChip(produto, grupo, opcao) {
  if (!opcao.preco) return "";
  if (grupo.regra_preco === "maior" && Number(produto?.preco || 0) === 0) return ` ${fmtBRL(opcao.preco)}`;
  return ` +${fmtBRL(opcao.preco)}`;
}

// Caixa da lanchonete: ajusta tamanho, bebida, adicionais e "sem cebola" na própria tela,
// sem abrir janela. Mesmo resultado do ModalOpcoesProduto (mesmas regras de preço e validação).
export default function PainelOpcoesInline({ produto, onAdicionar, onCancelar, disabled = false }) {
  const grupos = gruposAtivosCardapio(produto);
  const [selecao, setSelecao] = useState(() => selecaoInicial(produto));
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState("");

  function alternar(grupo, opcao) {
    setErro("");
    setSelecao((atual) => {
      const sel = atual[grupo.id] || [];
      if (grupo.tipo === "unico") {
        if (sel.includes(opcao.id) && grupo.min === 0) return { ...atual, [grupo.id]: [] };
        return { ...atual, [grupo.id]: [opcao.id] };
      }
      if (sel.includes(opcao.id)) return { ...atual, [grupo.id]: sel.filter((id) => id !== opcao.id) };
      if (sel.length >= grupo.max) {
        setErro(`Escolha no máximo ${grupo.max} em "${grupo.nome}".`);
        return atual;
      }
      return { ...atual, [grupo.id]: [...sel, opcao.id] };
    });
  }

  function adicionar() {
    const v = validarSelecao(produto, selecao);
    if (!v.ok) {
      setErro(v.mensagem);
      return;
    }
    const selecaoNormalizada = normalizarSelecao(produto, selecao);
    onAdicionar?.({
      produto,
      selecao: selecaoNormalizada,
      preco: calcularPrecoSelecao(produto, selecao),
      opcoes: montarOpcoesSnapshot(produto, selecao),
      resumo: resumirSelecao(produto, selecao),
      observacao: observacao.trim(),
      chave: chaveItemCarrinho(produto.id, selecaoNormalizada, observacao),
    });
  }

  const preco = calcularPrecoSelecao(produto, selecao);

  return (
    <section
      id="pdv-opcoes-inline"
      aria-label={`Opções de ${produto?.nome}`}
      className="mt-4 rounded-2xl border border-violet-400/50 bg-violet-50/60 p-3 dark:border-violet-500/40 dark:bg-violet-950/20"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-black text-slate-900 dark:text-white">{produto?.nome}</h3>
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Toque nas opções e adicione</p>
        </div>
        <button type="button" onClick={onCancelar} className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Cancelar opções">
          <X size={16} />
        </button>
      </div>

      <div className="mt-2 flex max-h-[38vh] flex-col gap-2.5 overflow-y-auto">
        {grupos.map((grupo) => {
          const sel = selecao[grupo.id] || [];
          const cheio = grupo.tipo === "multiplo" && sel.length >= grupo.max;
          return (
            <div key={grupo.id}>
              <p className="mb-1 text-[10px] font-black uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {grupo.nome}
                {grupo.min >= 1 ? " · obrigatório" : ""}
                {grupo.tipo === "multiplo" ? ` · até ${grupo.max}` : ""}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {grupo.opcoes.map((op) => {
                  const marcado = sel.includes(op.id);
                  const bloqueado = !marcado && cheio;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      aria-pressed={marcado}
                      disabled={disabled || bloqueado}
                      onClick={() => alternar(grupo, op)}
                      className={`min-h-[40px] rounded-full border px-3 text-xs font-bold transition-colors ${
                        marcado
                          ? "border-violet-500 bg-violet-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      } ${bloqueado ? "cursor-not-allowed opacity-45" : ""}`}
                    >
                      {op.nome}{precoChip(produto, grupo, op)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <input
          aria-label="Observação do item"
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          maxLength={180}
          placeholder="Observação do item (ex.: sem cebola, bem passado)"
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
      </div>

      {erro && <p className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">{erro}</p>}

      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onCancelar} className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
          Cancelar
        </button>
        <button id="pdv-opcoes-adicionar" type="button" onClick={adicionar} disabled={disabled} className="min-h-[44px] rounded-xl bg-violet-600 px-4 text-sm font-black text-white hover:bg-violet-500 disabled:opacity-50">
          Adicionar · {fmtBRL(preco)}
        </button>
      </div>
    </section>
  );
}
