import React, { useEffect, useState } from "react";
import { ReceiptText, Search, Loader2, FileText, Download, Ban, Plus } from "lucide-react";
import { jsPDF } from "jspdf";
import Header from "../components/Header";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import { listarNotas, cancelarNota } from "../services/notaService";
import ModalEmitirNfse from "../components/fiscal/ModalEmitirNfse";

const STATUS_CORES = {
  emitida: "bg-emerald-100 text-emerald-700",
  simulada: "bg-amber-100 text-amber-700",
  pendente: "bg-blue-100 text-blue-700",
  cancelada: "bg-slate-100 text-slate-500",
  erro: "bg-red-100 text-red-700",
};

const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function gerarPdfNota(nota) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 15;

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("NOTA FISCAL DE SERVICO ELETRONICA (NFS-e)", pageWidth / 2, y, { align: "center" });
  y += 8;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Numero: ${nota.numero || "-"}  |  Serie: ${nota.serie || "1"}  |  Competencia: ${nota.competencia ? new Date(nota.competencia + "T00:00:00").toLocaleDateString("pt-BR") : "-"}`, pageWidth / 2, y, { align: "center" });
  y += 6;

  if (nota.simulada) {
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.8);
    doc.rect(pageWidth - 55, 10, 40, 14);
    doc.setTextColor(217, 119, 6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("SIMULADA", pageWidth - 35, 18.5, { align: "center" });
    doc.setTextColor(0, 0, 0);
  }

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.5);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  const label = (t, x, yy) => { doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text(t, x, yy); };
  const valor = (v, x, yy) => { doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(String(v ?? "-"), x, yy); };
  const lineH = 5;
  const col1 = 15, col2 = 105, labelW = 30;

  label("Tomador:", col1, y); valor(nota.tomador_nome, col1 + labelW, y);
  label("Documento:", col2, y); valor(nota.tomador_documento, col2 + labelW, y);
  y += lineH;
  if (nota.tomador_endereco) {
    label("Endereco:", col1, y); valor(nota.tomador_endereco, col1 + labelW, y);
    y += lineH;
  }
  if (nota.tomador_email) {
    label("E-mail:", col1, y); valor(nota.tomador_email, col1 + labelW, y);
    y += lineH;
  }

  y += 4;
  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  label("Descricao do servico:", col1, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const linhas = doc.splitTextToSize(nota.descricao_servico || "-", pageWidth - 30);
  doc.text(linhas, col1, y);
  y += linhas.length * 4.5 + 4;

  label("Codigo de servico:", col1, y); valor(nota.codigo_servico || "-", col1 + labelW, y);
  y += lineH;

  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  label("Valor dos servicos:", col1, y); valor(fmtBRL(nota.valor_servicos), col1 + labelW, y);
  y += lineH;
  label("Deducoes:", col1, y); valor(fmtBRL(nota.valor_deducoes), col1 + labelW, y);
  y += lineH;
  label(`ISS (${nota.aliquota_iss || 0}%):`, col1, y); valor(fmtBRL(nota.valor_iss), col1 + labelW, y);
  y += lineH;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Valor liquido:", col1, y);
  doc.text(fmtBRL(nota.valor_liquido), col1 + labelW, y);
  y += 8;

  doc.setDrawColor(200, 200, 200);
  doc.line(15, y, pageWidth - 15, y);
  y += 8;

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  if (nota.codigo_verificacao) {
    doc.text(`Codigo de verificacao: ${nota.codigo_verificacao}`, col1, y);
    y += 4;
  }
  if (nota.chave_acesso) {
    const chaveLinhas = doc.splitTextToSize(`Chave de acesso: ${nota.chave_acesso}`, pageWidth - 30);
    doc.text(chaveLinhas, col1, y);
    y += chaveLinhas.length * 4;
  }
  if (nota.data_autorizacao) {
    doc.text(`Data autorizacao: ${new Date(nota.data_autorizacao).toLocaleString("pt-BR")}`, col1, y);
    y += 4;
  }
  doc.text(`Origem: ${nota.origem} | Emitido em: ${new Date(nota.created_at).toLocaleString("pt-BR")}`, col1, y);
  y += 6;

  if (nota.simulada) {
    doc.setTextColor(180, 83, 9);
    doc.setFontSize(8);
    doc.text("Documento SIMULADO - nao possui validade fiscal.", col1, y);
    doc.setTextColor(0, 0, 0);
  }

  doc.save(`NFSe_${nota.numero || nota.id}.pdf`);
}

export default function NotasFiscais() {
  const { user } = useAuth();
  const [notas, setNotas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [filtroOrigem, setFiltroOrigem] = useState("");
  const [detalhe, setDetalhe] = useState(null);
  const [oid, setOid] = useState(null);
  const [emitindoManual, setEmitindoManual] = useState(false);

  useEffect(() => {
    if (!user) return;
    carregar();
  }, [user, filtroStatus, filtroOrigem, busca]);

  async function carregar() {
    try {
      setLoading(true);
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oidAtual = getOrganizacaoID(perfil);
      setOid(oidAtual);
      if (!oidAtual) return;
      const dados = await listarNotas(oidAtual, {
        status: filtroStatus || undefined,
        origem: filtroOrigem || undefined,
        busca: busca || undefined,
      });
      setNotas(dados);
    } catch (e) {
      console.error("Erro ao carregar notas:", e);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelar(nota) {
    if (!confirm(`Cancelar a NFS-e nº ${nota.numero}?`)) return;
    try {
      await cancelarNota(nota);
      carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  const fmt = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 transition-colors duration-300">
      <Header />

      <div className="max-w-6xl mx-auto px-4 pt-16">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ReceiptText className="text-emerald-600" /> Notas Fiscais de Serviço
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">NFS-e emitidas pelo sistema</p>
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nº, cliente, documento..."
                className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm w-full md:w-72 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold"
            >
              <option value="">Todos</option>
              <option value="emitida">Emitidas</option>
              <option value="simulada">Simuladas</option>
              <option value="cancelada">Canceladas</option>
              <option value="erro">Erros</option>
            </select>
            <select
              value={filtroOrigem}
              onChange={(e) => setFiltroOrigem(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold"
            >
              <option value="">Todas origens</option>
              <option value="manual">Manual</option>
              <option value="financeiro">Financeiro</option>
              <option value="contrato">Contrato</option>
              <option value="pdv">PDV</option>
            </select>
            <button
              onClick={() => setEmitindoManual(true)}
              disabled={!oid}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 disabled:opacity-50 shrink-0"
            >
              <Plus size={16} /> Emitir
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-12 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
              <p className="text-sm text-slate-500">Carregando notas...</p>
            </div>
          ) : notas.length === 0 ? (
            <div className="p-12 flex flex-col items-center gap-3 text-center">
              <FileText className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">Nenhuma nota fiscal encontrada</p>
              <p className="text-xs text-slate-400 max-w-sm">
                Emite NFS-e pelo botão "Emitir", a partir do Financeiro, Contratos ou PDV. Configure o emitente fiscal na primeira emissão.
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Nº</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Tomador</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Origem</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Valor</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Status</th>
                  <th className="p-4 text-right text-xs font-bold text-slate-500 uppercase">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {notas.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="p-4 font-mono text-sm font-bold text-slate-800 dark:text-white">{n.numero || "—"}</td>
                    <td className="p-4">
                      <div className="text-sm font-bold text-slate-800 dark:text-white">{n.tomador_nome}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{n.tomador_documento}</div>
                    </td>
                    <td className="p-4">
                      <span className="text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-1 rounded uppercase">
                        {n.origem}
                      </span>
                    </td>
                    <td className="p-4 font-black text-sm text-slate-800 dark:text-white">{fmt(n.valor_servicos)}</td>
                    <td className="p-4">
                      <span className={`text-[10px] font-black px-2 py-1 rounded uppercase ${STATUS_CORES[n.status] || "bg-slate-100 text-slate-500"}`}>
                        {n.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => setDetalhe(n)} className="text-blue-500 hover:bg-blue-50 p-1.5 rounded" title="Ver detalhes">
                          <FileText size={16} />
                        </button>
                        {(n.status === "emitida" || n.status === "simulada") && (
                          <button onClick={() => handleCancelar(n)} className="text-red-400 hover:bg-red-50 p-1.5 rounded" title="Cancelar">
                            <Ban size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {detalhe && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setDetalhe(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-black text-slate-900 dark:text-white">NFS-e nº {detalhe.numero || "—"}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => gerarPdfNota(detalhe)}
                  className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded"
                  title="Baixar PDF"
                >
                  <Download size={16} />
                </button>
                <button onClick={() => setDetalhe(null)} className="text-slate-400 hover:text-red-500">✕</button>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <p><b>Status:</b> {detalhe.status}</p>
              <p><b>Tomador:</b> {detalhe.tomador_nome} ({detalhe.tomador_documento})</p>
              <p><b>Descrição:</b> {detalhe.descricao_servico}</p>
              <p><b>Valor:</b> {fmtBRL(detalhe.valor_servicos)}</p>
              <p><b>ISS:</b> {fmtBRL(detalhe.valor_iss)}</p>
              <p><b>Líquido:</b> {fmtBRL(detalhe.valor_liquido)}</p>
              {detalhe.codigo_verificacao && <p><b>Código Verificação:</b> <span className="font-mono">{detalhe.codigo_verificacao}</span></p>}
              {detalhe.chave_acesso && <p className="break-all"><b>Chave:</b> <span className="font-mono text-[11px]">{detalhe.chave_acesso}</span></p>}
              <p><b>Origem:</b> {detalhe.origem}</p>
              {detalhe.simulada && (
                <p className="text-amber-700 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-2 text-xs">
                  Documento simulado — não possui validade fiscal.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {emitindoManual && oid && (
        <ModalEmitirNfse
          organizacaoId={oid}
          origem="manual"
          origemId={null}
          onEmitido={() => {
            setEmitindoManual(false);
            carregar();
          }}
          onClose={() => setEmitindoManual(false)}
        />
      )}
    </div>
  );
}
