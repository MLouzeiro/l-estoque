import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Loader2, Wallet } from "lucide-react";
import { obterPagamentosCatalogo, salvarPagamentosCatalogo } from "../../services/empresaService";
import { FORMAS_CATALOGO, rotuloForma } from "../../utils/pagamentoCatalogo";

// Configurações > Pagamentos e Pix (chave Pix da empresa).
export const ROTA_CONFIG_PIX = "/configuracoes/pagamentos";

// Formas de pagamento que o cliente pode escolher no catálogo público.
export default function PagamentosCatalogo({ organizacaoId, temChavePix, sempreAberto = false, semLinkPix = false }) {
  const [formas, setFormas] = useState(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!organizacaoId) return undefined;
    let ativo = true;
    obterPagamentosCatalogo(organizacaoId)
      .then((lista) => {
        if (!ativo) return;
        if (lista === null) setIndisponivel(true);
        else setFormas(lista);
      })
      .catch(() => ativo && setIndisponivel(true));
    return () => { ativo = false; };
  }, [organizacaoId]);

  if (indisponivel) return null;
  if (!formas) return null;

  const faltaChavePix = formas.includes("pix") && !temChavePix;
  // Sem nenhuma forma marcada o bloco fica aberto, pois o catálogo não teria como receber.
  const expandido = sempreAberto || aberto || formas.length === 0;

  const avisoPix = faltaChavePix && (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
      <AlertTriangle size={14} />
      <span className="flex-1">Sem chave Pix cadastrada, o Pix não aparece no catálogo.</span>
      {!semLinkPix && <Link to={ROTA_CONFIG_PIX} className="rounded-md bg-amber-400 px-2.5 py-1 font-black text-black hover:bg-amber-300">
        Cadastrar chave Pix
      </Link>}
    </div>
  );

  if (!expandido) {
    return (
      <section className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Wallet size={16} className="text-slate-500" />
          <span className="font-bold text-slate-700 dark:text-slate-200">Pagamento no catálogo:</span>
          <span className="text-slate-600 dark:text-slate-300">{formas.map(rotuloForma).join(" · ")}</span>
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="ml-auto rounded-md px-2 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
          >
            Editar
          </button>
        </div>
        {avisoPix}
      </section>
    );
  }

  async function alternar(id) {
    const nova = formas.includes(id) ? formas.filter((f) => f !== id) : [...formas, id];
    setSalvando(true);
    setMensagem(null);
    try {
      setFormas(await salvarPagamentosCatalogo(organizacaoId, nova));
      setMensagem({ tipo: "ok", texto: "Salvo." });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: e.message });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
        <Wallet size={16} /> Pagamento no catálogo
        {salvando && <Loader2 size={14} className="animate-spin" />}
        {mensagem && (
          <span className={`text-xs font-semibold ${mensagem.tipo === "ok" ? "text-emerald-600" : "text-red-600"}`}>
            {mensagem.texto}
          </span>
        )}
        {formas.length > 0 && !sempreAberto && (
          <button
            type="button"
            onClick={() => setAberto(false)}
            className="ml-auto rounded-md px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Fechar
          </button>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {FORMAS_CATALOGO.map((f) => (
          <label
            key={f.id}
            className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-emerald-500"
              checked={formas.includes(f.id)}
              disabled={salvando}
              onChange={() => alternar(f.id)}
            />
            {f.label}
          </label>
        ))}
      </div>
      {formas.length === 0 && (
        <p className="mt-2 text-xs font-semibold text-red-600">Marque ao menos uma forma para o cliente finalizar o pedido no catálogo.</p>
      )}
      {avisoPix}
    </section>
  );
}
