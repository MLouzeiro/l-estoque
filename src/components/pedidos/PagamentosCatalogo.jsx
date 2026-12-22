import React, { useEffect, useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { obterPagamentosCatalogo, salvarPagamentosCatalogo } from "../../services/empresaService";
import { FORMAS_CATALOGO } from "../../utils/pagamentoCatalogo";

// Formas de pagamento que o cliente pode escolher no catálogo público.
export default function PagamentosCatalogo({ organizacaoId, temChavePix }) {
  const [formas, setFormas] = useState(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState(null);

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
      {formas.includes("pix") && !temChavePix && (
        <p className="mt-2 text-xs font-semibold text-amber-600">
          Cadastre a chave Pix da empresa em Configurações para o Pix aparecer no catálogo.
        </p>
      )}
    </section>
  );
}
