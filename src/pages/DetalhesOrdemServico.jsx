import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useEmpresa } from "../contexts/EmpresaContext";
import { getOrdemServico, atualizarStatusOS, salvarAssinatura, gerarTokenAssinatura } from "../services/ordemServicoService";
import SignaturePad from "../components/SignaturePad";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import {
  ArrowLeft, Clock, CheckCircle2, XCircle, AlertCircle,
  Printer, User, Phone, Calendar, ShieldAlert, PenLine,
  ArrowUp, Wrench, Package, Check, Link, Fingerprint
} from "lucide-react";

const statusConfig = {
  aberta: { label: "Aberta", color: "bg-blue-100 text-blue-700 border-blue-200", icon: Clock, next: "em_andamento", nextLabel: "Iniciar" },
  em_andamento: { label: "Em Andamento", color: "bg-yellow-100 text-yellow-700 border-yellow-200", icon: AlertCircle, next: "concluida", nextLabel: "Concluir" },
  aguardando_assinatura: { label: "Aguardando Assinatura", color: "bg-purple-100 text-purple-700 border-purple-200", icon: Fingerprint, next: null },
  assinada: { label: "Assinada", color: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: CheckCircle2, next: "concluida", nextLabel: "Finalizar" },
  concluida: { label: "Concluída", color: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: CheckCircle2, next: null },
  cancelada: { label: "Cancelada", color: "bg-red-100 text-red-700 border-red-200", icon: XCircle, next: null },
};

export default function DetalhesOrdemServico() {
  const { id } = useParams();
  const { empresaAtiva } = useEmpresa();
  const navigate = useNavigate();
  const [os, setOs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalAssinatura, setModalAssinatura] = useState(false);
  const [assinaturaDados, setAssinaturaDados] = useState({ nome: "", cargo: "", cpf: "" });
  const [assinaturaImagem, setAssinaturaImagem] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (id) carregarOS();
  }, [id]);

  async function carregarOS() {
    try {
      setLoading(true);
      const data = await getOrdemServico(id);
      setOs(data);
    } catch (e) {
      console.error(e);
      alert("Erro ao carregar OS");
      navigate("/ordens-servico");
    } finally {
      setLoading(false);
    }
  }

  const assinaturaAtiva = empresaAtiva?.status_assinatura === "ativo";

  function abrirModalAssinatura() {
    setAssinaturaDados({ nome: os?.responsavel_nome || "", cargo: os?.responsavel_cargo || "", cpf: os?.responsavel_cpf || "" });
    setAssinaturaImagem(os?.responsavel_assinatura || null);
    setModalAssinatura(true);
  }

  async function handleConcluir() {
    if (!os) return;
    if (!assinaturaAtiva) {
      return alert("Assinatura inativa! Renove sua assinatura para concluir ordens de serviço.");
    }
    if (!assinaturaDados.nome.trim()) return alert("Preencha o nome do responsável!");
    if (!assinaturaImagem) return alert("Desenhe a assinatura!");
    setSalvando(true);
    try {
      const ip = await fetch("https://api.ipify.org?format=json").then((r) => r.json()).then((d) => d.ip).catch(() => null);
      await salvarAssinatura(os.id, {
        responsavel_nome: assinaturaDados.nome,
        responsavel_cargo: assinaturaDados.cargo,
        responsavel_cpf: assinaturaDados.cpf,
        responsavel_assinatura: assinaturaImagem,
        responsavel_ip: ip,
      });
      await atualizarStatusOS(os.id, "concluida", os.tecnico_responsavel);
      setModalAssinatura(false);
      await carregarOS();
    } catch (e) {
      alert("Erro ao concluir: " + e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function handleGerarLink() {
    try {
      const { token } = await gerarTokenAssinatura(os.id);
      const link = `${window.location.origin}/assinar-os/${token}`;
      try {
        await navigator.clipboard.writeText(link);
        alert(`Link de assinatura copiado!\n\n${link}\n\nVálido por 7 dias.`);
      } catch {
        alert(`Link gerado! Copie manualmente:\n\n${link}\n\nVálido por 7 dias.`);
      }
      await carregarOS();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  async function handleMudarStatus() {
    if (!os) return;
    const st = statusConfig[os.status];
    if (!st.next) return;
    if (st.next === "concluida" && os.status === "assinada") {
      // Client already signed via link, just finalizar
      setSalvando(true);
      try {
        await atualizarStatusOS(os.id, "concluida", os.tecnico_responsavel);
        await carregarOS();
      } catch (e) {
        alert("Erro ao finalizar: " + e.message);
      } finally {
        setSalvando(false);
      }
      return;
    }
    if (st.next === "concluida") return abrirModalAssinatura();
    if (!confirm(`Confirmar mudança para "${statusConfig[st.next].label}"?`)) return;
    try {
      await atualizarStatusOS(os.id, st.next, os.tecnico_responsavel);
      await carregarOS();
    } catch (e) {
      alert("Erro ao atualizar: " + e.message);
    }
  }

  async function handleCancelar() {
    if (!confirm("Tem certeza que deseja CANCELAR esta OS?")) return;
    try {
      await atualizarStatusOS(os.id, "cancelada", os.tecnico_responsavel);
      await carregarOS();
    } catch (e) {
      alert("Erro ao cancelar: " + e.message);
    }
  }

  async function gerarPDF() {
    const st = statusConfig[os.status];
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 15;

    const logoUrl = os.logo_url || empresaAtiva?.logo_url;
    if (logoUrl) {
      try {
        doc.addImage(logoUrl, "PNG", 15, y, 40, 15);
      } catch (e) {}
    }

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("ORDEM DE SERVICO", pageWidth / 2, y + 8, { align: "center" });
    y += 16;

    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.5);
    doc.line(15, y, pageWidth - 15, y);
    y += 8;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");

    const col1 = 15, col2 = 90, labelW = 25;
    const lineH = 5;

    doc.setFont("helvetica", "bold");
    doc.text("OS:", col1, y); doc.setFont("helvetica", "normal");
    doc.text(`#${os.id}`, col1 + labelW, y);
    doc.setFont("helvetica", "bold");
    doc.text("Status:", col2, y); doc.setFont("helvetica", "normal");
    doc.text(st?.label || os.status, col2 + labelW, y);
    y += lineH;

    doc.setFont("helvetica", "bold");
    doc.text("Cliente:", col1, y); doc.setFont("helvetica", "normal");
    doc.text(os.cliente_nome || "-", col1 + labelW, y);
    doc.setFont("helvetica", "bold");
    doc.text("Telefone:", col2, y); doc.setFont("helvetica", "normal");
    doc.text(os.cliente_telefone || "-", col2 + labelW, y);
    y += lineH;

    doc.setFont("helvetica", "bold");
    doc.text("Emissao:", col1, y); doc.setFont("helvetica", "normal");
    doc.text(new Date(os.data_abertura).toLocaleDateString("pt-BR"), col1 + labelW, y);
    if (os.data_prevista) {
      doc.setFont("helvetica", "bold");
      doc.text("Previsao:", col2, y); doc.setFont("helvetica", "normal");
      doc.text(new Date(os.data_prevista + "T00:00:00").toLocaleDateString("pt-BR"), col2 + labelW, y);
    }
    y += lineH;

    if (os.tecnico_responsavel) {
      doc.setFont("helvetica", "bold");
      doc.text("Tecnico:", col1, y); doc.setFont("helvetica", "normal");
      doc.text(os.tecnico_responsavel, col1 + labelW, y);
      y += lineH;
    }

    if (os.data_conclusao) {
      doc.setFont("helvetica", "bold");
      doc.text("Conclusao:", col1, y); doc.setFont("helvetica", "normal");
      doc.text(new Date(os.data_conclusao).toLocaleDateString("pt-BR"), col1 + labelW, y);
      y += lineH;
    }

    y += 4;
    doc.setDrawColor(200, 200, 200);
    doc.line(15, y, pageWidth - 15, y);
    y += 6;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Descricao do Servico", 15, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const descLines = doc.splitTextToSize(os.descricao || "Nao informado", pageWidth - 30);
    descLines.forEach((line) => { doc.text(line, 15, y); y += 4; });
    y += 4;

    doc.setDrawColor(200, 200, 200);
    doc.line(15, y, pageWidth - 15, y);
    y += 6;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Itens", 15, y);
    y += 6;

    if (os.itens && os.itens.length > 0) {
      const headers = [["Descricao", "Tipo", "Qtd", "Valor Unit.", "Total"]];
      const data = os.itens.map((item) => [
        item.descricao,
        item.tipo === "peca" ? "Peca" : "Servico",
        String(item.quantidade),
        `R$ ${Number(item.valor_unitario).toFixed(2)}`,
        `R$ ${Number(item.valor_total).toFixed(2)}`,
      ]);

      doc.autoTable({
        head: headers,
        body: data,
        startY: y,
        theme: "grid",
        headStyles: { fillColor: [37, 99, 235], fontSize: 8, fontStyle: "bold" },
        bodyStyles: { fontSize: 8 },
        margin: { left: 15, right: 15 },
      });

      y = doc.lastAutoTable.finalY + 6;
    } else {
      doc.setFontSize(9);
      doc.text("Nenhum item registrado", 15, y);
      y += 8;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(`Valor Total: R$ ${Number(os.valor_total || 0).toFixed(2)}`, pageWidth - 15, y, { align: "right" });
    y += 12;

    if (os.responsavel_nome || os.responsavel_assinatura || os.assinante_nome) {
      doc.setDrawColor(37, 99, 235);
      doc.setLineWidth(0.5);
      doc.line(15, y, pageWidth - 15, y);
      y += 6;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Assinatura", 15, y);
      y += 7;

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");

      if (os.responsavel_nome) {
        doc.text("Recebido por:", 35, y);
        doc.setFont("helvetica", "bold");
        doc.text(os.responsavel_nome, 35, y + 5);
        doc.setFont("helvetica", "normal");
        if (os.responsavel_cargo) doc.text(`Cargo: ${os.responsavel_cargo}`, 35, y + 10);
        if (os.responsavel_cpf) doc.text(`CPF: ${os.responsavel_cpf}`, 35, y + 15);
        if (os.responsavel_assinatura) {
          try {
            doc.addImage(os.responsavel_assinatura, "PNG", 35, y + 20, 60, 20);
          } catch (e) {}
        }
        y += 50;
      }

      if (os.assinante_nome) {
        if (y > doc.internal.pageSize.getHeight() - 60) { doc.addPage(); y = 20; }
        doc.setDrawColor(147, 51, 234);
        doc.setLineWidth(0.3);
        doc.line(15, y, pageWidth - 15, y);
        y += 6;
        doc.text("Assinatura do Cliente (Link):", 35, y);
        doc.setFont("helvetica", "bold");
        doc.text(os.assinante_nome, 35, y + 5);
        doc.setFont("helvetica", "normal");
        if (os.assinante_cargo) doc.text(`Cargo: ${os.assinante_cargo}`, 35, y + 10);
        if (os.assinante_cpf) doc.text(`CPF: ${os.assinante_cpf}`, 35, y + 15);
        if (os.assinado_em) doc.text(`Data: ${new Date(os.assinado_em).toLocaleString("pt-BR")}`, 35, y + 20);
        if (os.assinante_assinatura) {
          try {
            doc.addImage(os.assinante_assinatura, "PNG", 35, y + 25, 60, 20);
          } catch (e) {}
        }
        y += 50;
      }
    }

    y = Math.max(y, doc.internal.pageSize.getHeight() - 30);

    doc.setDrawColor(150, 150, 150);
    doc.setLineWidth(0.3);
    doc.line(15, doc.internal.pageSize.getHeight() - 20, pageWidth - 15, doc.internal.pageSize.getHeight() - 20);

    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text(`OS #${os.id} | Emitida em: ${new Date(os.data_abertura).toLocaleDateString("pt-BR")}`, 15, doc.internal.pageSize.getHeight() - 12);
    if (os.assinante_ip || os.responsavel_ip) {
      doc.text(`Assinado de: ${os.assinante_ip || os.responsavel_ip}`, pageWidth - 15, doc.internal.pageSize.getHeight() - 12, { align: "right" });
    }
    doc.text("Documento com valor juridico - Codemed Software Lab", pageWidth / 2, doc.internal.pageSize.getHeight() - 6, { align: "center" });

    doc.save(`OS_${os.id}.pdf`);
  }

  if (loading) {
    return <div className="text-center py-20 text-slate-400 font-bold">Carregando...</div>;
  }
  if (!os) return null;

  const st = statusConfig[os.status] || statusConfig.aberta;
  const Icon = st.icon;

  return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate("/ordens-servico")}
        className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-purple-600 mb-4 transition-colors">
        <ArrowLeft size={18} /> Voltar
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 mb-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
              OS #{os.id}
              <span className={`text-xs font-bold px-3 py-1 rounded-full border ${st.color}`}>
                <Icon size={14} className="inline mr-1" />
                {st.label}
              </span>
              {!assinaturaAtiva && (
                <span className="text-xs font-bold px-3 py-1 rounded-full border bg-red-50 text-red-600 border-red-200">
                  <ShieldAlert size={14} className="inline mr-1" />
                  Inativa
                </span>
              )}
            </h1>
          </div>
          <div className="flex gap-2">
            {st.next && (
              <button onClick={handleMudarStatus}
                disabled={st.next === "concluida" && !assinaturaAtiva}
                className={`px-4 py-2 rounded-xl font-bold text-sm transition-colors ${
                  st.next === "concluida" && !assinaturaAtiva
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                    : "bg-purple-600 text-white hover:bg-purple-700"
                }`}
                title={st.next === "concluida" && !assinaturaAtiva ? "Assinatura necessária para concluir" : st.nextLabel}>
                {st.next === "concluida" && !assinaturaAtiva && <ShieldAlert size={16} className="inline mr-1" />}
                {st.nextLabel}
              </button>
            )}
            {(os.status === "aberta" || os.status === "em_andamento") && (
              <button onClick={handleCancelar}
                className="bg-red-100 text-red-600 px-4 py-2 rounded-xl font-bold text-sm hover:bg-red-200 transition-colors">
                Cancelar
              </button>
            )}
            {(os.status === "aberta" || os.status === "em_andamento" || os.status === "aguardando_assinatura") && (
              <button onClick={handleGerarLink}
                className="px-4 py-2 text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl font-bold text-sm transition-colors flex items-center gap-2">
                <Link size={16} /> {os.status === "aguardando_assinatura" ? "Reenviar Link" : "Link Assinatura"}
              </button>
            )}
            <button onClick={gerarPDF}
              className="p-2 text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-xl transition-colors"
              title="Exportar PDF">
              <Printer size={20} />
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <User size={16} className="text-slate-400" />
              <span className="font-bold text-slate-700 dark:text-white">{os.cliente_nome || "Não informado"}</span>
            </div>
            {os.cliente_telefone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone size={16} className="text-slate-400" />
                <span className="text-slate-600 dark:text-slate-300">{os.cliente_telefone}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <Calendar size={16} className="text-slate-400" />
              <span className="text-slate-600 dark:text-slate-300">
                Abertura: {new Date(os.data_abertura).toLocaleDateString("pt-BR")}
              </span>
            </div>
          </div>
          <div className="space-y-3">
            {os.data_prevista && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar size={16} className="text-slate-400" />
                <span className="text-slate-600 dark:text-slate-300">
                  Previsão: {new Date(os.data_prevista + "T00:00:00").toLocaleDateString("pt-BR")}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <ArrowUp size={16} className="text-slate-400" />
              <span className="text-slate-600 dark:text-slate-300">
                Prioridade: <span className="font-bold">{os.prioridade}</span>
              </span>
            </div>
            {os.tecnico_responsavel && (
              <div className="flex items-center gap-2 text-sm">
                <Wrench size={16} className="text-slate-400" />
                <span className="text-slate-600 dark:text-slate-300">Técnico: {os.tecnico_responsavel}</span>
              </div>
            )}
          </div>
        </div>

        {os.descricao && (
          <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">Descrição:</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{os.descricao}</p>
          </div>
        )}

        <div className="mb-6">
          <h3 className="font-bold text-slate-700 dark:text-white mb-3 flex items-center gap-2">
            <Package size={18} className="text-purple-500" /> Itens da OS
          </h3>
          {(!os.itens || os.itens.length === 0) ? (
            <p className="text-sm text-slate-400 text-center py-6">Nenhum item registrado</p>
          ) : (
            <div className="space-y-2">
              {os.itens.map((item) => (
                <div key={item.id} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                  <div className="flex items-center gap-3">
                    {item.tipo === "peca" ? (
                      <Package size={16} className="text-orange-500" />
                    ) : (
                      <Wrench size={16} className="text-blue-500" />
                    )}
                    <div>
                      <p className="font-bold text-sm text-slate-700 dark:text-white">{item.descricao}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {item.tipo === "peca" ? "Peça" : "Serviço"} &bull; Qtd: {item.quantidade}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-slate-700 dark:text-white">
                    R$ {Number(item.valor_total).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {os.status === "concluida" && os.responsavel_nome && (
          <div className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
            <h3 className="font-bold text-emerald-700 dark:text-emerald-400 mb-3 flex items-center gap-2">
              <PenLine size={18} /> Recebido por
            </h3>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold">Nome</p>
                <p className="font-bold text-slate-800 dark:text-white">{os.responsavel_nome}</p>
              </div>
              {os.responsavel_cargo && (
                <div>
                  <p className="text-xs text-slate-500 uppercase font-bold">Cargo</p>
                  <p className="font-bold text-slate-800 dark:text-white">{os.responsavel_cargo}</p>
                </div>
              )}
              {os.responsavel_cpf && (
                <div>
                  <p className="text-xs text-slate-500 uppercase font-bold">CPF</p>
                  <p className="font-bold text-slate-800 dark:text-white">{os.responsavel_cpf}</p>
                </div>
              )}
            </div>
            {os.responsavel_assinatura && (
              <div className="mt-4">
                <p className="text-xs text-slate-500 uppercase font-bold mb-2">Assinatura</p>
                <img src={os.responsavel_assinatura} alt="Assinatura"
                  className="h-16 bg-white rounded-lg border border-emerald-200 dark:border-emerald-700 p-2" />
              </div>
            )}
          </div>
        )}

        {(os.status === "assinada" || os.status === "concluida") && os.assinante_nome && (
          <div className="mb-6 p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl">
            <h3 className="font-bold text-purple-700 dark:text-purple-400 mb-3 flex items-center gap-2">
              <Fingerprint size={18} /> Assinatura do Cliente (Link)
            </h3>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase font-bold">Nome</p>
                <p className="font-bold text-slate-800 dark:text-white">{os.assinante_nome}</p>
              </div>
              {os.assinante_cargo && (
                <div>
                  <p className="text-xs text-slate-500 uppercase font-bold">Cargo</p>
                  <p className="font-bold text-slate-800 dark:text-white">{os.assinante_cargo}</p>
                </div>
              )}
              {os.assinante_cpf && (
                <div>
                  <p className="text-xs text-slate-500 uppercase font-bold">CPF</p>
                  <p className="font-bold text-slate-800 dark:text-white">{os.assinante_cpf}</p>
                </div>
              )}
            </div>
            {os.assinante_assinatura && (
              <div className="mt-4">
                <p className="text-xs text-slate-500 uppercase font-bold mb-2">Assinatura</p>
                <img src={os.assinante_assinatura} alt="Assinatura do cliente"
                  className="h-16 bg-white rounded-lg border border-purple-200 dark:border-purple-700 p-2" />
              </div>
            )}
            {os.assinado_em && (
              <p className="text-xs text-slate-400 mt-3">Assinado em: {new Date(os.assinado_em).toLocaleString("pt-BR")}</p>
            )}
          </div>
        )}

        <div className="flex justify-end items-center gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
          <div className="text-2xl font-black text-slate-800 dark:text-white">
            Total: R$ {Number(os.valor_total || 0).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
        <h3 className="font-bold text-slate-700 dark:text-white mb-4 flex items-center gap-2">
          <Clock size={18} className="text-purple-500" /> Histórico
        </h3>
        {(!os.historico || os.historico.length === 0) ? (
          <p className="text-sm text-slate-400 text-center py-6">Nenhum registro de histórico</p>
        ) : (
          <div className="space-y-3">
            {os.historico.map((h) => (
              <div key={h.id} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                <div className="w-2 h-2 mt-2 rounded-full bg-purple-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-700 dark:text-white">
                    {h.status_anterior || "—"} → {h.status_novo}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {new Date(h.created_at).toLocaleString("pt-BR")} &bull; {h.alterado_por || "Sistema"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalAssinatura && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalAssinatura(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2">
              <PenLine className="text-purple-500" /> Concluir OS #{os.id}
            </h2>

            <div className="space-y-5">
              <p className="text-sm text-slate-500">Preencha os dados de quem recebeu o serviço e assine abaixo.</p>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nome do Responsável *</label>
                <input value={assinaturaDados.nome} onChange={(e) => setAssinaturaDados({ ...assinaturaDados, nome: e.target.value })}
                  placeholder="Ex: João Silva"
                  className="w-full p-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-purple-500 dark:text-white" />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cargo</label>
                  <input value={assinaturaDados.cargo} onChange={(e) => setAssinaturaDados({ ...assinaturaDados, cargo: e.target.value })}
                    placeholder="Ex: Gerente de TI"
                    className="w-full p-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-purple-500 dark:text-white" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">CPF</label>
                  <input value={assinaturaDados.cpf} onChange={(e) => setAssinaturaDados({ ...assinaturaDados, cpf: e.target.value })}
                    placeholder="000.000.000-00"
                    className="w-full p-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-purple-500 dark:text-white" />
                </div>
              </div>

              <SignaturePad onSave={setAssinaturaImagem} initialData={assinaturaImagem} />

              <div className="flex gap-3 pt-4">
                <button onClick={() => setModalAssinatura(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">
                  Cancelar
                </button>
                <button onClick={handleConcluir} disabled={salvando}
                  className="flex-1 bg-emerald-600 text-white py-3 rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  <Check size={20} /> {salvando ? "Concluindo..." : "Finalizar OS"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
