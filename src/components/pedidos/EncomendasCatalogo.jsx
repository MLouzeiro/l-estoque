import React, { useEffect, useState } from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import { obterConfigAgendamento, obterConfigSinal, salvarConfigAgendamento, salvarConfigSinal } from "../../services/empresaService";
import { MODOS_AGENDAMENTO } from "../../utils/agendamento";
import { PERCENTUAIS_SINAL, rotuloPercentualSinal } from "../../utils/sinalEncomenda";

const ANTECEDENCIAS = [0, 1, 2, 4, 12, 24, 48, 72];
const rotuloHoras = (h) => (h === 0 ? "Sem antecedência" : h < 24 ? `${h} h antes` : `${h / 24} dia${h > 24 ? "s" : ""} antes`);

// Encomendas com data e horário de retirada/entrega no catálogo (migration 035).
export default function EncomendasCatalogo({ organizacaoId, podeEditar = true }) {
  const [cfg, setCfg] = useState(null);
  const [sinal, setSinal] = useState({ percentual: 0, disponivel: false });
  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState(null);

  useEffect(() => {
    if (!organizacaoId) return undefined;
    let ativo = true;
    obterConfigAgendamento(organizacaoId)
      .then((c) => ativo && setCfg(c))
      .catch(() => ativo && setCfg({ disponivel: false }));
    obterConfigSinal(organizacaoId)
      .then((s) => ativo && setSinal(s))
      .catch(() => {});
    return () => { ativo = false; };
  }, [organizacaoId]);

  if (!cfg || !cfg.disponivel) return null;

  const resumo = cfg.modo === "desligado"
    ? "Desligado"
    : `${cfg.modo === "obrigatorio" ? "Obrigatória" : "Opcional"} · ${rotuloHoras(cfg.antecedencia_horas)}${sinal.disponivel && sinal.percentual > 0 ? ` · ${rotuloPercentualSinal(sinal.percentual)}` : ""}`;

  async function salvar(novo) {
    const proximo = { ...cfg, ...novo };
    setSalvando(true);
    setMensagem(null);
    try {
      const salvo = await salvarConfigAgendamento(organizacaoId, proximo);
      setCfg({ ...salvo, disponivel: true });
      setMensagem({ tipo: "ok", texto: "Salvo." });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: e.message });
    } finally {
      setSalvando(false);
    }
  }

  async function salvarSinal(pct) {
    setSalvando(true);
    setMensagem(null);
    try {
      const salvo = await salvarConfigSinal(organizacaoId, pct);
      setSinal({ percentual: salvo, disponivel: true });
      setMensagem({ tipo: "ok", texto: "Salvo." });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: e.message });
    } finally {
      setSalvando(false);
    }
  }

  if (!aberto) {
    return (
      <section className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <CalendarClock size={16} className="text-slate-500" />
          <span className="font-bold text-slate-700 dark:text-slate-200">Data de retirada no catálogo:</span>
          <span className="text-slate-600 dark:text-slate-300">{resumo}</span>
          {podeEditar && (
            <button
              type="button"
              onClick={() => setAberto(true)}
              className="ml-auto rounded-md px-2 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
            >
              Editar
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2">
        <CalendarClock size={18} className="text-emerald-600" />
        <h2 className="text-sm font-black text-slate-800 dark:text-slate-100">Data de retirada no catálogo (encomendas)</h2>
        {salvando && <Loader2 size={14} className="animate-spin text-slate-400" />}
        <button type="button" onClick={() => setAberto(false)} className="ml-auto rounded-md px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
          Fechar
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        O cliente escolhe o dia e o horário em que vai retirar (ou receber) o pedido. Útil para bolos e encomendas.
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pedir data de retirada">
        {MODOS_AGENDAMENTO.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={salvando}
            onClick={() => salvar({ modo: m.id })}
            aria-pressed={cfg.modo === m.id}
            className={`min-h-[40px] rounded-lg border px-3 text-sm font-bold ${
              cfg.modo === m.id
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {cfg.modo !== "desligado" && (
        <label className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
          Antecedência mínima
          <select
            value={cfg.antecedencia_horas}
            disabled={salvando}
            onChange={(e) => salvar({ antecedencia_horas: Number(e.target.value) })}
            aria-label="Antecedência mínima da encomenda"
            className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            {[...new Set([...ANTECEDENCIAS, cfg.antecedencia_horas])].sort((a, b) => a - b).map((h) => (
              <option key={h} value={h}>{rotuloHoras(h)}</option>
            ))}
          </select>
        </label>
      )}
      {cfg.modo !== "desligado" && sinal.disponivel && (
        <div className="mt-3">
          <label className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
            Sinal da encomenda
            <select
              value={sinal.percentual}
              disabled={salvando}
              onChange={(e) => salvarSinal(Number(e.target.value))}
              aria-label="Sinal da encomenda"
              className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {[...new Set([...PERCENTUAIS_SINAL, sinal.percentual])].sort((a, b) => a - b).map((p) => (
                <option key={p} value={p}>{rotuloPercentualSinal(p)}</option>
              ))}
            </select>
          </label>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Vale para pedidos com data de retirada. O cliente paga o sinal por Pix ao pedir e o restante na retirada. Você confirma o sinal no pedido e ele entra no Financeiro.
          </p>
        </div>
      )}
      {mensagem && (
        <p className={`mt-2 text-xs font-bold ${mensagem.tipo === "ok" ? "text-emerald-600" : "text-red-600"}`}>{mensagem.texto}</p>
      )}
    </section>
  );
}
