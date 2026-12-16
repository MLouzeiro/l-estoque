import React, { useEffect, useMemo, useState } from "react";
import {
  FileText,
  X as XIcon,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Settings,
  ReceiptText,
  Download,
  Ban,
  Plus,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import {
  listarEmitentes,
  salvarEmitente,
  emitirNota,
  buscarNotaPorOrigem,
  buscarNotasContratoMes,
  cancelarNota,
  salvarCertificadoEmitente,
  removerCertificadoEmitente,
} from "../../services/notaService";
import {
  competenciaParaData,
  construirOrigemIdContratoMes,
  labelCompetencia,
} from "../../utils/notaContrato";
import { gerarPdfNota } from "../../utils/notaPdf";

const inputClass =
  "w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500";

const EMISSOR_NACIONAL_URL = "https://www.nfse.gov.br/EmissorNacional";

function AvisoEmissorNacional({ className = "" }) {
  return (
    <div
      className={`bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl p-3 space-y-2 ${className}`}
    >
      <div className="flex items-start gap-2">
        <ShieldCheck className="text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" size={16} />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-sky-900 dark:text-sky-200">
            Emitir de graça pelo gov.br (manual, sem certificado)
          </p>
          <p className="text-[11px] text-sky-800 dark:text-sky-300">
            Pessoa física autônoma pode emitir no Emissor Nacional com conta gov.br Prata/Ouro, conforme a legislação municipal. A emissão automática pelo L-Sistema é opcional e exige certificado A1 válido e modo real habilitado no servidor; sem isso, a nota gerada aqui é apenas uma prévia simulada, sem validade fiscal.
          </p>
        </div>
      </div>
      <a
        href={EMISSOR_NACIONAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 text-white font-bold text-xs hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
      >
        Abrir Emissor Nacional <ExternalLink size={13} />
      </a>
    </div>
  );
}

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
  const [notasMes, setNotasMes] = useState([]);
  const [notaContratoInteiro, setNotaContratoInteiro] = useState(null);
  const [emitirAdicional, setEmitirAdicional] = useState(false);
  const [acaoNotaId, setAcaoNotaId] = useState(null);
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
  const [certPfxBase64, setCertPfxBase64] = useState("");
  const [certSenha, setCertSenha] = useState("");
  const [certEnviando, setCertEnviando] = useState(false);
  const [certErro, setCertErro] = useState(null);
  const [certOk, setCertOk] = useState(null);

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

  const grupoAtual = useMemo(
    () => competenciasContrato.find((c) => c.competencia === competencia) || null,
    [competenciasContrato, competencia]
  );

  const totalEmitidoMes = useMemo(
    () => notasMes.reduce((acc, n) => acc + (Number(n.valor_servicos) || 0), 0),
    [notasMes]
  );

  const origemIdEfetivo = useMemo(() => {
    if (!temCompetencias) return origemId;
    return competencia ? construirOrigemIdContratoMes(origemId, competencia) : null;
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

  async function recarregarNotas() {
    if (temCompetencias) {
      if (!competencia) {
        setNotasMes([]);
        setNotaContratoInteiro(null);
        setNotaExistente(null);
        setEmitirAdicional(false);
        return;
      }
      setVerificandoNota(true);
      try {
        const res = await buscarNotasContratoMes(organizacaoId, origemId, competencia);
        setNotasMes(res.notasMes || []);
        setNotaContratoInteiro(res.notaContratoInteiro || null);
        setNotaExistente(null);
      } finally {
        setVerificandoNota(false);
      }
      return;
    }
    if (!origemIdEfetivo) {
      setNotaExistente(null);
      return;
    }
    setVerificandoNota(true);
    try {
      const existente = await buscarNotaPorOrigem(organizacaoId, origem, origemIdEfetivo);
      setNotaExistente(existente || null);
    } finally {
      setVerificandoNota(false);
    }
  }

  useEffect(() => {
    let vivo = true;
    setNotaExistente(null);
    setNotasMes([]);
    setNotaContratoInteiro(null);
    setEmitirAdicional(false);

    if (temCompetencias && !competencia) {
      setVerificandoNota(false);
      return undefined;
    }
    if (!temCompetencias && !origemIdEfetivo) {
      setVerificandoNota(false);
      return undefined;
    }

    setVerificandoNota(true);
    const promessa = temCompetencias
      ? buscarNotasContratoMes(organizacaoId, origemId, competencia).then((res) => {
          if (!vivo) return;
          setNotasMes(res.notasMes || []);
          setNotaContratoInteiro(res.notaContratoInteiro || null);
        })
      : buscarNotaPorOrigem(organizacaoId, origem, origemIdEfetivo).then((existente) => {
          if (!vivo) return;
          setNotaExistente(existente || null);
        });

    promessa
      .catch((e) => {
        if (vivo) setErro(e.message);
      })
      .finally(() => {
        if (vivo) setVerificandoNota(false);
      });

    return () => {
      vivo = false;
    };
  }, [organizacaoId, origem, origemId, origemIdEfetivo, temCompetencias, competencia]);

  useEffect(() => {
    if (!temCompetencias || !grupoAtual || emitirAdicional) return;
    const valorBase = grupoAtual.valor > 0 ? grupoAtual.valor : grupoAtual.valorPago || "";
    setFormServico((f) => ({
      ...f,
      valor: valorBase,
      descricao: `Contrato: ${formTomador.nome || tomadorInicial.nome || ""} — ${labelCompetencia(grupoAtual.competencia)}`,
    }));
  }, [competencia, temCompetencias, grupoAtual, emitirAdicional, formTomador.nome, tomadorInicial.nome]);

  function abrirFormEmitente() {
    setCertPfxBase64("");
    setCertSenha("");
    setCertErro(null);
    setCertOk(null);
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

  function selecionarArquivoPfx(e) {
    const arquivo = e.target.files?.[0];
    setCertErro(null);
    setCertOk(null);
    if (!arquivo) {
      setCertPfxBase64("");
      return;
    }
    if (arquivo.size > 512 * 1024) {
      setCertPfxBase64("");
      setCertErro("Arquivo .pfx muito grande (máx. 512 KB).");
      return;
    }
    const leitor = new FileReader();
    leitor.onload = () => {
      const resultado = String(leitor.result || "");
      setCertPfxBase64(
        resultado.includes(",") ? resultado.split(",").pop() : resultado
      );
    };
    leitor.onerror = () => setCertErro("Não foi possível ler o arquivo .pfx.");
    leitor.readAsDataURL(arquivo);
  }

  async function enviarCertificado() {
    if (!emitente?.id) return;
    if (!certPfxBase64 || !certSenha) {
      setCertErro("Selecione o arquivo .pfx e informe a senha.");
      return;
    }
    setCertEnviando(true);
    setCertErro(null);
    setCertOk(null);
    try {
      const resultado = await salvarCertificadoEmitente({
        emitenteId: emitente.id,
        pfxBase64: certPfxBase64,
        senha: certSenha,
      });
      const cert = resultado.certificado || {};
      const atualizado = {
        ...emitente,
        certificado_ativo: true,
        certificado_titular: cert.titular || null,
        certificado_validade: cert.validade || null,
      };
      setEmitente(atualizado);
      setEmitentes((lista) =>
        lista.map((x) => (x.id === emitente.id ? atualizado : x))
      );
      setCertPfxBase64("");
      setCertSenha("");
      setCertOk(
        `Certificado salvo${cert.titular ? ` (${cert.titular})` : ""}${
          cert.validade ? ` — válido até ${cert.validade}` : ""
        }.`
      );
    } catch (e2) {
      setCertErro(e2.message);
    } finally {
      setCertEnviando(false);
    }
  }

  async function removerCertificado() {
    if (!emitente?.id) return;
    if (!window.confirm("Remover o certificado A1 deste emitente?")) return;
    setCertEnviando(true);
    setCertErro(null);
    setCertOk(null);
    try {
      await removerCertificadoEmitente(emitente.id);
      const atualizado = {
        ...emitente,
        certificado_ativo: false,
        certificado_titular: null,
        certificado_validade: null,
      };
      setEmitente(atualizado);
      setEmitentes((lista) =>
        lista.map((x) => (x.id === emitente.id ? atualizado : x))
      );
      setCertOk("Certificado removido.");
    } catch (e2) {
      setCertErro(e2.message);
    } finally {
      setCertEnviando(false);
    }
  }

  function iniciarNotaAdicional() {
    setErro(null);
    setEmitirAdicional(true);
    if (grupoAtual) {
      const referencia = Math.max(grupoAtual.valorPago || 0, grupoAtual.valor || 0);
      const restante = referencia - totalEmitidoMes;
      const sugerido =
        restante > 0
          ? Number(restante.toFixed(2))
          : grupoAtual.valor > 0
            ? grupoAtual.valor
            : grupoAtual.valorPago || "";
      setFormServico((f) => ({
        ...f,
        valor: sugerido,
        descricao: `Contrato: ${formTomador.nome || tomadorInicial.nome || ""} — ${labelCompetencia(grupoAtual.competencia)} (Complemento)`,
      }));
    }
  }

  async function handleCancelarExistente(nota) {
    if (!window.confirm(`Cancelar a NFS-e nº ${nota.numero || nota.id}?`)) return;
    setAcaoNotaId(nota.id);
    setErro(null);
    try {
      await cancelarNota(nota);
      await recarregarNotas();
      if (onEmitido) onEmitido(null);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setAcaoNotaId(null);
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
      const origemIdParaEmissao =
        temCompetencias && emitirAdicional
          ? construirOrigemIdContratoMes(origemId, competencia, `extra-${Date.now()}`)
          : origemIdEfetivo;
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
        origemId: origemIdParaEmissao,
        competencia: competencia ? competenciaParaData(competencia) : undefined,
        contratoVinculado,
        permitirAdicional: emitirAdicional,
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
  const precisaEscolherMes = temCompetencias && !competencia;
  const bloqueadoPorNota = !temCompetencias ? !!notaExistente : notasMes.length > 0 && !emitirAdicional;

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
                  {labelCompetencia(c.competencia)} — Serviço: {fmt(c.valor)}
                  {c.valorPago > 0 ? ` · Pago: ${fmt(c.valorPago)}` : ""}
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
            <p className="text-sm text-slate-500 dark:text-slate-400">Carregando configuração fiscal...</p>
          </div>
        )}

        {!carregando && !notaEmitida && notaContratoInteiro && (
          <div className="px-5 pt-4">
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex items-start justify-between gap-3">
              <div className="text-xs text-amber-800 dark:text-amber-300">
                <p className="font-bold">
                  Existe uma NFS-e antiga do contrato inteiro (Nº {notaContratoInteiro.numero || "—"} · {fmt(notaContratoInteiro.valor_servicos)})
                </p>
                <p className="mt-0.5 opacity-90">
                  Você pode emitir as notas mensais normalmente ou cancelar a antiga se ela foi substituída.
                </p>
              </div>
              <button
                type="button"
                disabled={acaoNotaId === notaContratoInteiro.id}
                onClick={() => handleCancelarExistente(notaContratoInteiro)}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-bold text-[11px] hover:bg-amber-200 disabled:opacity-50"
              >
                {acaoNotaId === notaContratoInteiro.id ? "Cancelando..." : "Cancelar antiga"}
              </button>
            </div>
          </div>
        )}

        {!carregando && !notaEmitida && precisaEscolherMes && emitente && !editandoEmitente && (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Selecione acima o mês de competência para visualizar o valor do serviço, o valor pago e emitir a NFS-e.
          </div>
        )}

        {!carregando && bloqueadoPorNota && !notaEmitida && !precisaEscolherMes && (
          <div className="p-5 space-y-3">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4 space-y-3">
              <div className="flex gap-3">
                <FileText className="text-blue-600 shrink-0 mt-0.5" size={20} />
                <div className="flex-1">
                  <p className="font-bold text-blue-800 dark:text-blue-300 text-sm">
                    {temCompetencias
                      ? `Já existe NFS-e emitida em ${labelCompetencia(competencia)}`
                      : "NFS-e já emitida para este registro"}
                  </p>
                  {temCompetencias && grupoAtual && (
                    <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-1">
                      Serviço no mês: <b>{fmt(grupoAtual.valor)}</b> · Pago: <b>{fmt(grupoAtual.valorPago)}</b> · Em notas: <b>{fmt(totalEmitidoMes)}</b>
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {(temCompetencias ? notasMes : [notaExistente]).map((n) => (
                  <div
                    key={n.id}
                    className="bg-white/80 dark:bg-slate-900/60 border border-blue-200/80 dark:border-blue-800/60 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        Nº {n.numero || "—"} · {fmt(n.valor_servicos)}
                      </p>
                      <p className="text-[11px] text-slate-500 uppercase">
                        {n.status} • origem: {n.origem}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => gerarPdfNota(n)}
                        title="Baixar PDF"
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                      >
                        <Download size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={acaoNotaId === n.id}
                        onClick={() => handleCancelarExistente(n)}
                        title="Cancelar nota"
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-50"
                      >
                        {acaoNotaId === n.id ? <Loader2 size={15} className="animate-spin" /> : <Ban size={15} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {erro && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg flex gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {erro}
              </p>
            )}

            <div className="flex flex-col gap-2">
              {temCompetencias && emitente && (
                <button
                  type="button"
                  onClick={iniciarNotaAdicional}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 flex items-center justify-center gap-2"
                >
                  <Plus size={16} /> Emitir nova / complementar neste mês
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {!carregando && !bloqueadoPorNota && !notaEmitida && (!emitente || editandoEmitente) && (
          <form onSubmit={salvarEmitenteForm} className="p-5 space-y-4">
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex gap-2">
              <Settings className="text-amber-600 shrink-0 mt-0.5" size={16} />
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {emitente ? "Editando o emitente fiscal." : "Configure o emitente fiscal (quem emite a nota) antes de continuar."} Suporta <b>MEI</b>, <b>PJ</b> e <b>Pessoa Física</b>.
              </p>
            </div>

            <AvisoEmissorNacional />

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

            {emitente?.id && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  Certificado digital A1 (opcional — emissão automática)
                </p>
                {emitente.certificado_ativo ? (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Ativo
                    {emitente.certificado_titular
                      ? ` — ${emitente.certificado_titular}`
                      : ""}
                    {emitente.certificado_validade
                      ? ` — válido até ${emitente.certificado_validade}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nenhum certificado cadastrado. Use um <b>e-CPF A1</b> para emitente Pessoa Física ou <b>e-CNPJ A1</b> para MEI/PJ. Sem ele, a emissão automática fica simulada ou indisponível; a emissão manual gratuita continua disponível no Emissor Nacional do gov.br.
                  </p>
                )}
                <input
                  type="file"
                  accept=".pfx,.p12"
                  onChange={selecionarArquivoPfx}
                  className="w-full text-xs text-slate-600 dark:text-slate-300"
                />
                <input
                  type="password"
                  className={inputClass}
                  value={certSenha}
                  onChange={(e) => setCertSenha(e.target.value)}
                  placeholder="Senha do certificado"
                  autoComplete="off"
                />
                {certErro && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg">
                    {certErro}
                  </p>
                )}
                {certOk && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 p-2 rounded-lg">
                    {certOk}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={certEnviando}
                    onClick={enviarCertificado}
                    className="flex-1 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    {certEnviando ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    Enviar certificado
                  </button>
                  {emitente.certificado_ativo && (
                    <button
                      type="button"
                      disabled={certEnviando}
                      onClick={removerCertificado}
                      className="px-3 py-2 rounded-lg bg-red-50 text-red-600 dark:text-red-400 font-bold text-xs hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 disabled:opacity-60"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            )}

            {erro && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg">{erro}</p>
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

        {!carregando && !bloqueadoPorNota && !precisaEscolherMes && !notaEmitida && emitente && !editandoEmitente && (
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
                <span className="text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-2 py-1 rounded">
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

            <AvisoEmissorNacional />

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

            {grupoAtual && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFormServico((f) => ({ ...f, valor: grupoAtual.valor }))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 text-[11px] font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                  >
                    Valor do serviço ({fmt(grupoAtual.valor)})
                  </button>
                  {grupoAtual.valorPago > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormServico((f) => ({ ...f, valor: grupoAtual.valorPago }))}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    >
                      Valor pago ({fmt(grupoAtual.valorPago)})
                    </button>
                  )}
                  {emitirAdicional && totalEmitidoMes > 0 && grupoAtual.valorPago > totalEmitidoMes && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormServico((f) => ({
                          ...f,
                          valor: Number((grupoAtual.valorPago - totalEmitidoMes).toFixed(2)),
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 text-[11px] font-bold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    >
                      Diferença paga ({fmt(grupoAtual.valorPago - totalEmitidoMes)})
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Você pode digitar qualquer valor acima conforme o serviço realizado ou o pagamento recebido.
                </p>
              </div>
            )}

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
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded-lg flex gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {erro}
              </p>
            )}

            <div className="flex gap-2">
              {emitirAdicional && notasMes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEmitirAdicional(false)}
                  className="px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
                >
                  Voltar
                </button>
              )}
              <button
                type="submit"
                disabled={salvando || verificandoNota}
                className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ReceiptText size={16} />}
                {emitirAdicional ? "Emitir NFS-e adicional" : "Emitir NFS-e"}
              </button>
            </div>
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
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Nº <b>{notaEmitida.numero || "—"}</b>
                  {notaEmitida.codigo_verificacao && (
                    <> • Código: <b className="font-mono">{notaEmitida.codigo_verificacao}</b></>
                  )}
                </p>
              </div>
              {notaEmitida.simulada && (
                <div className="space-y-2 flex flex-col items-center">
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 max-w-sm">
                    Documento <b>não fiscal</b> em modo de homologação/simulado. Para emissão real automática, configure certificado A1 válido e modo real no servidor. Para emitir de graça agora, use o Emissor Nacional do gov.br com conta Prata/Ouro.
                  </p>
                  <a
                    href={EMISSOR_NACIONAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 text-white font-bold text-xs hover:bg-sky-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                  >
                    Abrir Emissor Nacional (grátis) <ExternalLink size={13} />
                  </a>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => gerarPdfNota(notaEmitida)}
                className="flex-1 py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 flex items-center justify-center gap-2"
              >
                <Download size={16} /> Baixar PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-sm hover:bg-slate-200"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
