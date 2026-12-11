import React, { useEffect, useMemo, useState } from "react";
import { FileText, X as XIcon, Loader2, CheckCircle2, AlertTriangle, Settings, ReceiptText } from "lucide-react";
import { listarEmitentes, salvarEmitente, emitirNota, buscarNotaPorOrigem } from "../../services/notaService";
import { competenciaParaData, labelCompetencia } from "../../utils/notaContrato";

const inputClass =
  "w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500";

export default function ModalEmitirNfse({
  organizacaoId,
  origem,
  origemId,
  tomadorInicial = {},
  servicoInicial = {},
  contratoVinculado = null,
  competencias = [],
  competenciaInicial = "",
  onEmitido,
  onClose,
}) {
  const [carregando, setCarregando] = useState(true);
  const [verificandoNota, setVerificandoNota] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [emitente, setEmitente] = useState(null);
  const [emitentes, setEmitentes] = useState([]);
  const [editandoEmitente, setEditandoEmitente] = useState(false);
  const [notaExistente, setNotaExistente] = useState(null);
  const [notaEmitida, setNotaEmitida] = useState(null);
  const [erro, setErro] = useState(null);
  const [competencia, setCompetencia] = useState(competenciaInicial || "");

  const [formEmitente, setFormEmitente] = useState({
    tipo_pessoa: "MEI",
    razao_social: "",
    cnpj: "",
    cpf: "",
    municipio: "",
    municipio_codigo: "",
    uf: "",
    codigo_servico: "",
    aliquota_iss: 0,
    inscricao_municipal: "",
    regime_tributario: "mei",
  });

  const [formTomador, setFormTomador] = useState({
    nome: tomadorInicial.nome || "",
    documento: tomadorInicial.documento || "",
    tipoPessoa: tomadorInicial.tipoPessoa || "juridica",
    email: tomadorInicial.email || "",
  });

  const [formServico, setFormServico] = useState({
    descricao: servicoInicial.descricao || "",
    valor: servicoInicial.valor || "",
    codigo: servicoInicial.codigo || "",
  });

  const competenciasContrato = useMemo(
    () => (Array.isArray(competencias) ? competencias : []),
    [competencias]
  );
  const temCompetencias = origem === "contrato" && competenciasContrato.length > 0;

  const origemIdEfetivo = useMemo(() => {
    if (!temCompetencias) return origemId;
    return competencia ? `${origemId}:${competencia}` : null;
  }, [temCompetencias, origemId, competencia]);

  useEffect(() => {
    let vivo = true;
    setCarregando(true);
    (async () => {
      try {
        const lista = await listarEmitentes(organizacaoId);
        if (!vivo) return;
        if (lista.length) {
          setEmitentes(lista);
          setEmitente(lista[0]);
        } else {
          const orgs = await import("../../lib/supabaseClient");
          const { data: org } = await orgs.supabase
            .from("organizacoes")
            .select("nome, cnpj")
            .eq("id", organizacaoId)
            .single();
          setFormEmitente((f) => ({
            ...f,
            razao_social: org?.nome || "",
            cnpj: org?.cnpj || "",
          }));
        }
      } catch (e) {
        setErro(e.message);
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [organizacaoId]);

  useEffect(() => {
    let vivo = true;
    if (!origemIdEfetivo) {
      setNotaExistente(null);
      return undefined;
    }
    setNotaExistente(null);
    setVerificandoNota(true);
    buscarNotaPorOrigem(organizacaoId, origem, origemIdEfetivo)
      .then((existente) => {
        if (vivo) setNotaExistente(existente || null);
      })
      .catch((e) => {
        if (vivo) setErro(e.message);
      })
      .finally(() => {
        if (vivo) setVerificandoNota(false);
      });
    return () => {
      vivo = false;
    };
  }, [organizacaoId, origem, origemIdEfetivo]);

  useEffect(() => {
    if (!temCompetencias || !competencia) return;
    const grupo = competenciasContrato.find((c) => c.competencia === competencia);
    if (!grupo) return;
    setFormServico((f) => ({
      ...f,
      valor: grupo.valor,
      descricao: `Contrato: ${formTomador.nome || tomadorInicial.nome || ""} — ${labelCompetencia(grupo.competencia)}`,
    }));
  }, [competencia, temCompetencias, competenciasContrato, formTomador.nome, tomadorInicial.nome]);

  function abrirFormEmitente() {
    if (emitente) {
      setFormEmitente({
        tipo_pessoa: emitente.tipo_pessoa || "MEI",
        razao_social: emitente.razao_social || "",
        cnpj: emitente.cnpj || "",
        cpf: emitente.cpf || "",
        municipio: emitente.municipio || "",
        municipio_codigo: emitente.municipio_codigo || "",
        uf: emitente.uf || "",
        codigo_servico: emitente.codigo_servico || "",
        aliquota_iss: emitente.aliquota_iss || 0,
        inscricao_municipal: emitente.inscricao_municipal || "",
        regime_tributario: emitente.regime_tributario || "mei",
      });
    }
    setEditandoEmitente(true);
  }

  async function salvarEmitenteForm(e) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const dados = {
        ...formEmitente,
        aliquota_iss: Number(formEmitente.aliquota_iss) || 0,
        ativo: true,
      };
      if (dados.tipo_pessoa === "PF") delete dados.cnpj;
      else delete dados.cpf;
      const salvo = await salvarEmitente(organizacaoId, dados);
      setEmitente(salvo);
      setEmitentes((lista) => {
        const jaExiste = lista.some((x) => x.id === salvo.id);
        return jaExiste ? lista.map((x) => (x.id === salvo.id ? salvo : x)) : [salvo, ...lista];
      });
      setEditandoEmitente(false);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setSalvando(false);
    }
  }

  async function emitir(e) {
    e.preventDefault();
    setErro(null);
    if (temCompetencias && !competencia) {
      setErro("Selecione o mês de competência da NFS-e.");
      return;
    }
    setSalvando(true);
    try {
      const nota = await emitirNota({
        organizacaoId,
        emitente,
        tomador: formTomador,
        servico: {
          ...formServico,
          valor: Number(formServico.valor),
          codigo: formServico.codigo || emitente.codigo_servico,
          aliquota: emitente.aliquota_iss,
        },
        origem,
        origemId: origemIdEfetivo,
        competencia: competencia ? competenciaParaData(competencia) : undefined,
        contratoVinculado,
      });
      setNotaEmitida(nota);
      if (onEmitido) onEmitido(nota);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setSalvando(false);
    }
  }

  const fmt = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-gradient-to-r from-emerald-600 to-emerald-700 p-5 flex items-center justify-between">
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <ReceiptText size={20} /> Emitir NFS-e
          </h2>
          <button onClick={onClose} className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors">
            <XIcon size={18} />
          </button>
        </div>

        {!notaEmitida && temCompetencias && (
          <div className="px-5 pt-5">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              Mês de competência
            </label>
            <select
              className={inputClass}
              value={competencia}
              onChange={(e) => {
                setCompetencia(e.target.value);
                setErro(null);
              }}
            >
              <option value="">Selecione o mês...</option>
              {competenciasContrato.map((c) => (
                <option key={c.competencia} value={c.competencia}>
                  {labelCompetencia(c.competencia)} — {fmt(c.valor)}
                </option>
              ))}
            </select>
            {verificandoNota && (
              <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" /> Verificando NFS-e deste mês...
              </p>
            )}
          </div>
        )}

        {carregando && (
          <div className="p-8 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-sm text-slate-500">Carregando configuração fiscal...</p>
          </div>
        )}

        {!carregando && notaExistente && !notaEmitida && (
          <div className="p-6 space-y-3">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex gap-3">
              <FileText className="text-blue-600 shrink-0" size={20} />
              <div>
                <p className="font-bold text-blue-800 dark:text-blue-300 text-sm">
                  NFS-e já emitida {temCompetencias ? "para este mês" : "para este registro"}
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                  Nº {notaExistente.numero || "—"} • Status: {notaExistente.status}
                </p>
                {temCompetencias && (
                  <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                    Selecione outro mês acima para emitir uma nova nota.
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
            >
              Fechar
            </button>
          </div>
        )}

        {!carregando && !notaExistente && !notaEmitida && (!emitente || editandoEmitente) && (
          <form onSubmit={salvarEmitenteForm} className="p-5 space-y-4">
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex gap-2">
              <Settings className="text-amber-600 shrink-0 mt-0.5" size={16} />
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {emitente ? "Editando o emitente fiscal." : "Configure o emitente fiscal (quem emite a nota) antes de continuar."} Suporta <b>MEI</b>, <b>PJ</b> e <b>Pessoa Física</b>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Tipo de Pessoa</label>
              <div className="flex gap-2">
                {["MEI", "PJ", "PF"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFormEmitente((f) => ({ ...f, tipo_pessoa: t }))}
                    className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all ${
                      formEmitente.tipo_pessoa === t
                        ? "bg-emerald-600 text-white shadow"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {t === "PF" ? "Pessoa Física" : t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Razão Social / Nome</label>
              <input
                required
                className={inputClass}
                value={formEmitente.razao_social}
                onChange={(e) => setFormEmitente((f) => ({ ...f, razao_social: e.target.value }))}
              />
            </div>

            {formEmitente.tipo_pessoa === "PF" ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">CPF</label>
                <input
                  required
                  className={inputClass}
                  value={formEmitente.cpf}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, cpf: e.target.value }))}
                  placeholder="000.000.000-00"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">CNPJ</label>
                <input
                  required
                  className={inputClass}
                  value={formEmitente.cnpj}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, cnpj: e.target.value }))}
                  placeholder="00.000.000/0000-00"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Município</label>
                <input
                  className={inputClass}
                  value={formEmitente.municipio}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, municipio: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">UF</label>
                <input
                  maxLength={2}
                  className={inputClass}
                  value={formEmitente.uf}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, uf: e.target.value.toUpperCase() }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Código IBGE (7 dígitos)</label>
                <input
                  className={inputClass}
                  value={formEmitente.municipio_codigo}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, municipio_codigo: e.target.value }))}
                  placeholder="Ex.: 3550308"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Alíquota ISS (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className={inputClass}
                  value={formEmitente.aliquota_iss}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, aliquota_iss: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Código de Serviço (NBS) padrão</label>
              <input
                className={inputClass}
                value={formEmitente.codigo_servico}
                onChange={(e) => setFormEmitente((f) => ({ ...f, codigo_servico: e.target.value }))}
                placeholder="Ex.: 01.07.01"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Inscrição Municipal</label>
                <input
                  className={inputClass}
                  value={formEmitente.inscricao_municipal}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, inscricao_municipal: e.target.value }))}
                  placeholder="Opcional"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Regime Tributário</label>
                <select
                  className={inputClass}
                  value={formEmitente.regime_tributario}
                  onChange={(e) => setFormEmitente((f) => ({ ...f, regime_tributario: e.target.value }))}
                >
                  <option value="mei">MEI</option>
                  <option value="simples">Simples Nacional</option>
                  <option value="presumido">Lucro Presumido</option>
                  <option value="real">Lucro Real</option>
                  <option value="isento">Isento</option>
                </select>
              </div>
            </div>

            {erro && (
              <p className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg">{erro}</p>
            )}

            <button
              type="submit"
              disabled={salvando}
              className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 size={16} />}
              Salvar Emitente
            </button>
            {emitente && (
              <button
                type="button"
                onClick={() => setEditandoEmitente(false)}
                className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
              >
                Voltar para emissão
              </button>
            )}
          </form>
        )}

        {!carregando && !notaExistente && !notaEmitida && emitente && !editandoEmitente && (
          <form onSubmit={emitir} className="p-5 space-y-4">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase font-bold text-slate-400">Emitente</p>
                {emitentes.length > 1 ? (
                  <select
                    className="w-full mt-0.5 bg-transparent text-sm font-bold text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus:outline-none"
                    value={emitente.id}
                    onChange={(e) => setEmitente(emitentes.find((x) => x.id === e.target.value) || emitente)}
                  >
                    {emitentes.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.razao_social} — {emp.tipo_pessoa === "PF" ? emp.cpf : emp.cnpj}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <p className="text-sm font-bold text-slate-800 dark:text-white truncate">{emitente.razao_social}</p>
                    <p className="text-[11px] text-slate-500 font-mono truncate">
                      {emitente.tipo_pessoa === "PF" ? `CPF ${emitente.cpf}` : `CNPJ ${emitente.cnpj}`}
                    </p>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-1 rounded">
                  {emitente.tipo_pessoa}
                </span>
                <button
                  type="button"
                  onClick={abrirFormEmitente}
                  title="Configurar emitente"
                  className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                >
                  <Settings size={15} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Tomador (cliente)</label>
              <input
                required
                className={inputClass}
                value={formTomador.nome}
                onChange={(e) => setFormTomador((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Nome / Razão social do cliente"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">CPF/CNPJ</label>
                <input
                  required
                  className={inputClass}
                  value={formTomador.documento}
                  onChange={(e) => setFormTomador((f) => ({ ...f, documento: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Tipo</label>
                <select
                  className={inputClass}
                  value={formTomador.tipoPessoa}
                  onChange={(e) => setFormTomador((f) => ({ ...f, tipoPessoa: e.target.value }))}
                >
                  <option value="juridica">PJ (CNPJ)</option>
                  <option value="fisica">PF (CPF)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">E-mail do Tomador (opcional)</label>
              <input
                type="email"
                className={inputClass}
                value={formTomador.email}
                onChange={(e) => setFormTomador((f) => ({ ...f, email: e.target.value }))}
                placeholder="cliente@email.com"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Descrição do Serviço</label>
              <textarea
                required
                rows={2}
                className={inputClass}
                value={formServico.descricao}
                onChange={(e) => setFormServico((f) => ({ ...f, descricao: e.target.value }))}
                placeholder="Descrição do serviço prestado"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Valor (R$)</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  className={inputClass}
                  value={formServico.valor}
                  onChange={(e) => setFormServico((f) => ({ ...f, valor: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Código NBS</label>
                <input
                  className={inputClass}
                  value={formServico.codigo || emitente.codigo_servico || ""}
                  onChange={(e) => setFormServico((f) => ({ ...f, codigo: e.target.value }))}
                />
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p className="flex justify-between">
                <span>Valor do serviço:</span>
                <b className="text-slate-800 dark:text-white">{fmt(formServico.valor)}</b>
              </p>
              <p className="flex justify-between">
                <span>ISS estimado ({emitente.aliquota_iss}%):</span>
                <b className="text-slate-800 dark:text-white">
                  {fmt((Number(formServico.valor) || 0) * (Number(emitente.aliquota_iss) || 0) / 100)}
                </b>
              </p>
            </div>

            {erro && (
              <p className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg flex gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={salvando}
              className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ReceiptText size={16} />}
              Emitir NFS-e
            </button>
          </form>
        )}

        {!carregando && notaEmitida && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <CheckCircle2 className="text-emerald-600" size={28} />
              </div>
              <div>
                <p className="font-black text-slate-900 dark:text-white text-lg">
                  NFS-e {notaEmitida.simulada ? "Simulada" : "Emitida"}!
                </p>
                <p className="text-sm text-slate-500">
                  Nº <b>{notaEmitida.numero || "—"}</b>
                  {notaEmitida.codigo_verificacao && (
                    <> • Código: <b className="font-mono">{notaEmitida.codigo_verificacao}</b></>
                  )}
                </p>
              </div>
              {notaEmitida.simulada && (
                <p className="text-[11px] text-amber-700 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 max-w-sm">
                  Documento <b>não fiscal</b> em modo de homologação/simulado. Para emissão real, configure
                  certificado A1 e credenciamento gov.br.
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
            >
              Fechar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
