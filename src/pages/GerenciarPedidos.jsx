import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import { Link } from "react-router-dom";
import { obterFoodConfig } from "../services/empresaService";
import { normalizarFoodConfig, etiquetaModalidade, numeroPedido, formatarSenha, BotaoImprimirPedido, useOuvinteImpressaoPedido } from "../sistemas/lanchonete";
import {
  Ban,
  Bell,
  CalendarClock,
  ChefHat,
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  Package,
  Phone,
  RefreshCw,
  Truck,
} from "lucide-react";
import {
  aceitarPedidoOnline,
  assinarPedidos,
  atualizarStatusPedido,
  cancelarPedido,
  carregarPainelPedidos,
  confirmarPagamentoPedido,
  confirmarSinalPedido,
  definirAgendamentoPedido,
} from "../services/pedidoService";
import { sinalAguardandoConfirmacao, situacaoSinal, valorAReceber } from "../utils/sinalEncomenda";
import EncomendasCatalogo from "../components/pedidos/EncomendasCatalogo";
import { formatarAgendamento, inputLocalParaIso, paraInputLocal, rotuloAgendamento, situacaoAgendamento } from "../utils/agendamento";

const COR_AGENDA = {
  atrasado: "bg-red-600 text-white",
  hoje: "bg-amber-400 text-black",
  amanha: "bg-sky-600 text-white",
  futuro: "bg-slate-700 text-white dark:bg-slate-600",
};
const pedidoEncerrado = (p) =>
  ["cancelada", "cancelado"].includes(p.status) || ["finalizado", "entregue", "cancelado"].includes(p.status_operacional);
import PagamentosCatalogo from "../components/pedidos/PagamentosCatalogo";
import { tocarAlertaCaixa } from "../utils/alertaSonoro";
import { pixAguardandoConfirmacao, rotuloForma } from "../utils/pagamentoCatalogo";
import { PERIODOS_PEDIDOS, COLUNAS_PEDIDOS, dentroDoPeriodo, agruparEmColunas, contarPorFiltro } from "../utils/painelPedidos";

// Quadro em colunas só no desktop (no celular fica a lista de cards).
const MQ_DESKTOP = "(min-width: 1024px)";
function assinarDesktop(cb) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const m = window.matchMedia(MQ_DESKTOP);
  m.addEventListener?.("change", cb);
  return () => m.removeEventListener?.("change", cb);
}
function ehDesktop() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(MQ_DESKTOP).matches;
}

const fmtBRL = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtData = (valor) => {
  if (!valor) return "";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? "" : data.toLocaleString("pt-BR");
};

const STATUS_PENDENTES = ["aguardando_confirmacao", "pendente_aprovacao", "pendente_pagamento"];
const STATUS_FINAIS = ["finalizado", "entregue"];
const STATUS_CANCELADOS = ["cancelado", "cancelada"];

const STATUS_INFO = {
  aguardando_confirmacao: {
    label: "Aguardando confirmação",
    Icone: Clock,
    classe: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200",
  },
  pendente_aprovacao: {
    label: "Aguardando confirmação",
    Icone: Clock,
    classe: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200",
  },
  pendente_pagamento: {
    label: "Aguardando pagamento",
    Icone: Clock,
    classe: "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-200",
  },
  em_preparo: {
    label: "Em preparo",
    Icone: Package,
    classe: "border-purple-300 bg-purple-50 text-purple-800 dark:border-purple-500/40 dark:bg-purple-500/10 dark:text-purple-200",
  },
  pronto: {
    label: "Pronto",
    Icone: Bell,
    classe: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200",
  },
  em_entrega: {
    label: "Em entrega",
    Icone: Truck,
    classe: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-200",
  },
  entregue: {
    label: "Entregue",
    Icone: CheckCircle,
    classe: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
  },
  finalizado: {
    label: "Finalizado",
    Icone: CheckCircle,
    classe: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
  },
  cancelado: {
    label: "Cancelado",
    Icone: Ban,
    classe: "border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200",
  },
  cancelada: {
    label: "Cancelado",
    Icone: Ban,
    classe: "border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200",
  },
};

const STATUS_PADRAO = {
  label: "Em andamento",
  Icone: Package,
  classe: "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200",
};

const MODALIDADES = {
  pdv: "Venda direta",
  delivery: "Delivery",
  retirada: "Para viagem",
  consumo_local: "Balcão (comer aqui)",
  mesa: "Mesa",
  comanda: "Comanda",
};

// Atendimentos de salão/balcão (escondidos por padrão quando cozinha_painel = false).
function pedidoDeSalao(pedido) {
  return Boolean(pedido?.mesa_ref || pedido?.comanda_ref)
    || ["consumo_local", "retirada", "mesa", "comanda"].includes(pedido?.modalidade);
}

const CANAIS = {
  pdv: "PDV",
  online: "Catálogo online",
  balcao: "Balcão",
};

const FILTROS_STATUS = [
  { id: "todos", label: "Todos" },
  { id: "pendentes", label: "Pendentes" },
  { id: "em_preparo", label: "Em preparo" },
  { id: "pronto", label: "Prontos" },
  { id: "em_entrega", label: "Em entrega" },
  { id: "finalizados", label: "Finalizados" },
  { id: "cancelados", label: "Cancelados" },
];

const CONFIRMA_PAGAMENTO_MESA = "Confirmar que o pagamento foi recebido e baixar o estoque?";

// Pedido de conta (mesa ou comanda): paga no fim.
function pedidoDeMesa(pedido) {
  return Boolean(pedido?.mesa_ref || pedido?.comanda_ref);
}

// 042: delivery anotado no caixa para pagar na entrega (anda até "saiu para entrega" sem pagar).
function pagaNaEntrega(pedido) {
  return pedido?.modalidade === "delivery"
    && pedido?.pagamento_detalhes?.pagar_na_entrega === true
    && pedido?.pagamento_status !== "pago";
}

function statusEfetivo(pedido) {
  // Pedido de mesa paga no fim: o status operacional anda antes do pagamento.
  if (
    pedidoDeMesa(pedido)
    && pedido.status === "pendente_pagamento"
    && pedido.status_operacional
    && pedido.status_operacional !== "aguardando_confirmacao"
  ) {
    return pedido.status_operacional;
  }
  if (pedido.status === "pendente_pagamento") return "pendente_pagamento";
  if (pedido.status_operacional) return pedido.status_operacional;
  if (pedido.status === "concluida") return "finalizado";
  if (pedido.status === "cancelada") return "cancelado";
  if (pedido.status === "pendente_aprovacao") return "aguardando_confirmacao";
  return pedido.status || "aguardando_confirmacao";
}

function infoStatus(pedido) {
  return STATUS_INFO[statusEfetivo(pedido)] || STATUS_PADRAO;
}

function passaFiltroStatus(pedido, filtro) {
  if (filtro === "todos") return true;
  const status = statusEfetivo(pedido);
  if (filtro === "pendentes") return STATUS_PENDENTES.includes(status);
  if (filtro === "finalizados") return STATUS_FINAIS.includes(status);
  if (filtro === "cancelados") return STATUS_CANCELADOS.includes(status);
  return status === filtro;
}

function proximaAcao(pedido) {
  const status = statusEfetivo(pedido);
  if (pedidoDeMesa(pedido)) {
    const pago = pedido.pagamento_status === "pago";
    if (STATUS_PENDENTES.includes(status)) {
      return {
        tipo: "status",
        status: "em_preparo",
        label: "Aceitar pedido",
        confirmacao: "Enviar este pedido para preparo?",
        Icone: CheckCircle,
      };
    }
    if (status === "pronto" && !pago) {
      return { tipo: "confirmar", label: pixAguardandoConfirmacao(pedido) ? "Confirmar Pix recebido" : "Receber pagamento", confirmacao: CONFIRMA_PAGAMENTO_MESA, Icone: CheckCircle };
    }
  }
  const sinal = situacaoSinal(pedido);
  if (sinal && !sinal.pago && STATUS_PENDENTES.includes(status) && pedido.origem === "online") {
    return {
      tipo: "sinal",
      label: sinal.informado ? "Confirmar sinal recebido" : "Confirmar sinal",
      confirmacao: `Confirma que recebeu o sinal de ${fmtBRL(sinal.valor)}? Ele entra no Financeiro e o restante (${fmtBRL(sinal.restante)}) fica para a retirada.`,
      Icone: CheckCircle,
    };
  }
  if (STATUS_PENDENTES.includes(status)) {
    const aceitarOnline = pedido.origem === "online" && status !== "pendente_pagamento";
    return {
      tipo: "confirmar",
      label: pixAguardandoConfirmacao(pedido)
        ? "Confirmar Pix recebido"
        : aceitarOnline ? "Aceitar pedido" : "Confirmar pagamento",
      Icone: CheckCircle,
    };
  }
  if (status === "em_preparo") {
    return { tipo: "status", status: "pronto", label: "Marcar pronto", Icone: Bell };
  }
  if (status === "pronto") {
    if (pedido.modalidade === "delivery" || pedido.forma_entrega === "entrega") {
      return { tipo: "status", status: "em_entrega", label: "Saiu para entrega", Icone: Truck };
    }
    return { tipo: "status", status: "finalizado", label: "Finalizar", Icone: CheckCircle };
  }
  if (status === "em_entrega") {
    if (pagaNaEntrega(pedido)) {
      return { tipo: "confirmar", label: "Receber pagamento", confirmacao: "O entregador recebeu o pagamento? O pedido fica pago e o estoque é baixado.", Icone: CheckCircle };
    }
    return { tipo: "status", status: "entregue", label: "Confirmar entrega", Icone: CheckCircle };
  }
  return null;
}

function pedidoFinalizado(pedido) {
  const status = statusEfetivo(pedido);
  return STATUS_FINAIS.includes(status) || STATUS_CANCELADOS.includes(status);
}

export default function GerenciarPedidos() {
  const { user, empresa } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [legados, setLegados] = useState([]);
  const [organizacaoId, setOrganizacaoId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroCanal, setFiltroCanal] = useState("todos");
  const [filtroModalidade, setFiltroModalidade] = useState("todos");
  const [soMesa, setSoMesa] = useState(false);
  const [acaoId, setAcaoId] = useState(null);
  const [foodConfig, setFoodConfig] = useState(() => normalizarFoodConfig({}));
  const [mostrarSalao, setMostrarSalao] = useState(true);
  const [alertaPix, setAlertaPix] = useState(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [periodo, setPeriodo] = useState("hoje");
  const [modoVisao, setModoVisao] = useState("colunas");
  const [editarData, setEditarData] = useState(null); // { pedido, valor, salvando, erro }
  const desktop = useSyncExternalStore(assinarDesktop, ehDesktop, () => false);
  const orgIdRef = useRef(null);
  const pedidosRef = useRef(pedidos);
  pedidosRef.current = pedidos;

  useOuvinteImpressaoPedido(
    (vendaId) => pedidosRef.current.find((pedido) => pedido.id === vendaId),
    empresa?.nome || "",
  );

  useEffect(() => {
    if (!organizacaoId) return undefined;
    let ativo = true;
    obterFoodConfig(organizacaoId)
      .then((cfg) => {
        if (!ativo) return;
        const normalizado = normalizarFoodConfig(cfg);
        setFoodConfig(normalizado);
        setMostrarSalao(normalizado.cozinha_painel !== false);
      })
      .catch(() => {});
    return () => { ativo = false; };
  }, [organizacaoId]);

  const carregarPedidos = useCallback(async (silencioso = false) => {
    if (!user?.id) return;
    if (!silencioso) setLoading(true);
    setErro(null);
    try {
      let oid = orgIdRef.current;
      if (!oid) {
        const { data: perfil, error: errPerfil } = await supabase
          .from("perfis")
          .select("*")
          .eq("id", user.id)
          .single();
        if (errPerfil) throw errPerfil;
        oid = getOrganizacaoID(perfil);
        if (!oid) throw new Error("Organização não identificada.");
        orgIdRef.current = oid;
        setOrganizacaoId(oid);
      }

      const painel = await carregarPainelPedidos(oid);
      setPedidos(painel.pedidos);
      setLegados(painel.legados);
    } catch (error) {
      console.error(error);
      setErro(error.message || "Não foi possível carregar os pedidos.");
    } finally {
      if (!silencioso) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;

    let ativo = true;
    let cancelarRealtime = null;

    async function iniciar() {
      await carregarPedidos();
      if (!ativo || !orgIdRef.current) return;
      cancelarRealtime = assinarPedidos(orgIdRef.current, (payload) => {
        if (!ativo) return;
        if (payload?.eventType === "UPDATE" && pixAguardandoConfirmacao(payload.new)) {
          const anterior = pedidosRef.current.find((p) => p.id === payload.new.id);
          if (!anterior || !pixAguardandoConfirmacao(anterior)) {
            tocarAlertaCaixa();
            setAlertaPix({ id: payload.new.id, cliente: payload.new.cliente, total: payload.new.total });
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification("Cliente informou pagamento Pix", {
                body: `${payload.new.cliente || "Cliente"} - ${fmtBRL(payload.new.total)}. Confira no banco e confirme.`,
                icon: "/logo.png",
              });
            }
          }
        }
        if (payload?.eventType === "UPDATE" && sinalAguardandoConfirmacao(payload.new)) {
          const anterior = pedidosRef.current.find((p) => p.id === payload.new.id);
          if (!anterior || !sinalAguardandoConfirmacao(anterior)) {
            tocarAlertaCaixa();
            setAlertaPix({ id: payload.new.id, cliente: payload.new.cliente, total: payload.new.sinal_valor, sinal: true });
          }
        }
        if (payload?.eventType === "INSERT" && payload.new?.origem === "online") {
          tocarAlertaCaixa();
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Novo pedido online", {
              body: `${payload.new.cliente || "Cliente"} - ${fmtBRL(payload.new.total)}`,
              icon: "/logo.png",
            });
          }
        }
        carregarPedidos(true);
      });
    }

    iniciar();

    if ("Notification" in window && Notification.permission === "default") {
      Promise.resolve(Notification.requestPermission?.()).catch(() => {});
    }

    return () => {
      ativo = false;
      cancelarRealtime?.();
    };
  }, [user?.id, carregarPedidos]);

  async function executarAcao(pedido, acao) {
    if (!acao || acaoId) return;
    if (acao.confirmacao) {
      if (!window.confirm(acao.confirmacao)) return;
    } else if (acao.tipo === "confirmar") {
      const sinalPago = situacaoSinal(pedido)?.pago;
      const texto = sinalPago
        ? `Sinal já recebido. Confirmar o restante de ${fmtBRL(valorAReceber(pedido))} e baixar o estoque deste pedido?`
        : "Confirmar o pagamento e baixar o estoque deste pedido?";
      if (!window.confirm(texto)) return;
    }

    setAcaoId(pedido.id);
    try {
      if (acao.tipo === "sinal") {
        await confirmarSinalPedido(pedido.id, "pix");
      } else if (acao.tipo === "confirmar") {
        if (pedidoDeMesa(pedido)) {
          await confirmarPagamentoPedido(pedido.id);
        } else if (pedido.origem === "online" && statusEfetivo(pedido) !== "pendente_pagamento") {
          await aceitarPedidoOnline(pedido.id);
        } else {
          await confirmarPagamentoPedido(pedido.id);
        }
      } else if (acao.tipo === "status") {
        await atualizarStatusPedido(pedido.id, acao.status);
      }
      await carregarPedidos(true);
    } catch (error) {
      const msg = String(error?.message || "");
      if (pedidoDeMesa(pedido) && /confirme o pagamento/i.test(msg)) {
        alert("Esta conta (mesa ou comanda) ainda precisa do pagamento antes de finalizar. Use \"Receber pagamento\" ou feche a conta no PDV.");
      } else {
        alert(msg || "Não foi possível atualizar o pedido.");
      }
    } finally {
      setAcaoId(null);
    }
  }

  async function cancelar(pedido) {
    if (acaoId) return;
    const motivo = window.prompt("Motivo do cancelamento (opcional):");
    if (motivo === null) return;

    setAcaoId(pedido.id);
    try {
      await cancelarPedido(pedido.id, motivo.trim() || null);
      await carregarPedidos(true);
    } catch (error) {
      alert(error.message || "Não foi possível cancelar o pedido.");
    } finally {
      setAcaoId(null);
    }
  }

  const canais = ["todos", ...new Set(pedidos.map((pedido) => pedido.origem).filter(Boolean))];
  const modalidades = ["todos", ...new Set(pedidos.map((pedido) => pedido.modalidade).filter(Boolean))];

  // Todos os filtros menos o de status (base dos contadores dos botões).
  const pedidosBase = useMemo(() => pedidos.filter((pedido) => {
    if (!dentroDoPeriodo(pedido, periodo, { emAberto: !pedidoFinalizado(pedido) })) return false;
    if (filtroCanal !== "todos" && pedido.origem !== filtroCanal) return false;
    if (filtroModalidade !== "todos" && pedido.modalidade !== filtroModalidade) return false;
    if (soMesa && !pedidoDeMesa(pedido)) return false;
    if (!mostrarSalao && pedidoDeSalao(pedido)) return false;
    return true;
  }), [pedidos, periodo, filtroCanal, filtroModalidade, soMesa, mostrarSalao]);
  const contagemStatus = useMemo(() => contarPorFiltro(pedidosBase, FILTROS_STATUS, passaFiltroStatus), [pedidosBase]);
  const pedidosFiltrados = pedidosBase.filter((pedido) => passaFiltroStatus(pedido, filtroStatus));
  const usarColunas = desktop && modoVisao === "colunas" && !["finalizados", "cancelados"].includes(filtroStatus);
  const quadro = usarColunas ? agruparEmColunas(pedidosFiltrados, statusEfetivo) : null;

  const filtrosExtrasAtivos =
    (filtroCanal !== "todos" ? 1 : 0) + (filtroModalidade !== "todos" ? 1 : 0) + (soMesa ? 1 : 0);

  async function salvarData(valor) {
    if (!editarData) return;
    const iso = valor ? inputLocalParaIso(valor) : null;
    if (valor && !iso) {
      setEditarData((d) => ({ ...d, erro: "Data inválida." }));
      return;
    }
    setEditarData((d) => ({ ...d, salvando: true, erro: null }));
    try {
      const r = await definirAgendamentoPedido(editarData.pedido.id, iso);
      const novo = r?.agendado_para ?? iso;
      setPedidos((lista) => lista.map((p) => (p.id === editarData.pedido.id ? { ...p, agendado_para: novo } : p)));
      setEditarData(null);
    } catch (e) {
      setEditarData((d) => ({ ...d, salvando: false, erro: e.message }));
    }
  }

  function renderPedido(pedido, compacto = false) {
    const info = infoStatus(pedido);
    const Icone = info.Icone;
    const acao = proximaAcao(pedido);
    const AcaoIcone = acao?.Icone;
    const ocupado = acaoId === pedido.id;
    const endereco = pedido.endereco_entrega;
    const itens = pedido.venda_itens || [];

    return (
      <div
        key={pedido.id}
        className={`rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${compacto ? "p-3" : "p-4"}`}
      >
        <div className={`flex flex-col justify-between gap-4 ${compacto ? "" : "md:flex-row"}`}>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {pedido.senha_chamada ? (
                <span className="rounded-full bg-amber-400 px-3 py-1 text-sm font-black text-black" title="Senha de chamada">
                  Senha #{formatarSenha(pedido.senha_chamada)}
                </span>
              ) : null}
              {pedido.agendado_para && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black ${COR_AGENDA[situacaoAgendamento(pedido.agendado_para)] || COR_AGENDA.futuro}`}
                  title={`${rotuloAgendamento(pedido)} agendada`}
                >
                  <CalendarClock size={13} /> {rotuloAgendamento(pedido)}: {formatarAgendamento(pedido.agendado_para)}
                </span>
              )}
              {pedido.mesa_ref && (
                <span className="rounded-full bg-violet-600 px-3 py-1 text-xs font-black uppercase tracking-wide text-white">
                  {/^mesa\b/i.test(pedido.mesa_ref) ? pedido.mesa_ref : `Mesa ${pedido.mesa_ref}`}
                </span>
              )}
              {pedido.comanda_ref && (
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-black uppercase tracking-wide text-white">
                  Comanda {pedido.comanda_ref}
                </span>
              )}
              {!pedido.mesa_ref && !pedido.comanda_ref && etiquetaModalidade(pedido) && (
                <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
                  {etiquetaModalidade(pedido)}
                </span>
              )}
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${info.classe}`}>
                <Icone size={14} /> {info.label}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {numeroPedido(pedido.id)}
              </span>
              <span className="text-xs text-slate-400">{fmtData(pedido.created_at)}</span>
            </div>

            <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-bold text-slate-800 dark:text-white">
                {pedido.cliente || "Consumidor final"}
              </p>
              {pedido.telefone_contato && (
                <p className="flex items-center gap-1">
                  <Phone size={14} /> {pedido.telefone_contato}
                </p>
              )}
              <p>
                {CANAIS[pedido.origem] || pedido.origem || "Canal não informado"}
                {" · "}
                {MODALIDADES[pedido.modalidade] || pedido.modalidade || "Modalidade não informada"}
              </p>
              {pedido.forma_entrega === "entrega" && endereco && (
                <p>Entrega: {endereco}</p>
              )}
              {pedido.forma_entrega === "retirada" && !pedido.mesa_ref && !pedido.comanda_ref && !["mesa", "comanda", "consumo_local"].includes(pedido.modalidade) && <p>Retirada no balcão</p>}
              {pedido.observacoes && (
                <p className="italic text-slate-500 dark:text-slate-400">
                  "{pedido.observacoes}"
                </p>
              )}
              {!pedido.mesa_ref && !pedido.comanda_ref && !pedidoEncerrado(pedido) && (
                <button
                  type="button"
                  onClick={() => setEditarData({ pedido, valor: pedido.agendado_para ? paraInputLocal(pedido.agendado_para) : "", salvando: false, erro: null })}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  <CalendarClock size={13} /> {pedido.agendado_para ? `Alterar data de ${rotuloAgendamento(pedido).toLowerCase()}` : `Definir data de ${rotuloAgendamento(pedido).toLowerCase()}`}
                </button>
              )}
            </div>

            <div className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              {itens.length > 0 ? (
                itens.map((item) => (
                  <p key={item.id} className="text-xs text-slate-700 dark:text-slate-300">
                    {item.qtd}x {item.nome_produto} - {fmtBRL(item.subtotal)}
                  </p>
                ))
              ) : (
                <p className="text-xs italic text-slate-400">
                  Detalhes dos itens não carregados.
                </p>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                {fmtBRL(pedido.total)}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                Pagamento: {pedido.pagamento_status === "pago" ? "pago" : pedido.pagamento_status === "estornado" ? "estornado" : "pendente"}
                {pedido.origem === "online" && pedido.pagamento_detalhes?.forma_escolhida && (
                  <> · {rotuloForma(pedido.pagamento_detalhes.forma_escolhida)}
                    {pedido.pagamento_detalhes.forma_escolhida !== "pix" && pedido.pagamento_status !== "pago" ? " na entrega/retirada" : ""}
                  </>
                )}
              </span>
              {pagaNaEntrega(pedido) && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                  Cobrar na entrega{pedido.pagamento_detalhes?.forma_escolhida ? ` · ${rotuloForma(pedido.pagamento_detalhes.forma_escolhida)}` : ""}
                </span>
              )}
              {Number(pedido.pagamento_detalhes?.taxa_entrega) > 0 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Taxa de entrega {fmtBRL(pedido.pagamento_detalhes.taxa_entrega)}
                </span>
              )}
              {pedido.pagamento_status !== "pago" && Number(pedido.pagamento_detalhes?.troco_para) > 0 && (
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                  Troco para {fmtBRL(pedido.pagamento_detalhes.troco_para)} ({fmtBRL(Number(pedido.pagamento_detalhes.troco_para) - valorAReceber(pedido))})
                </span>
              )}
              {(() => {
                const s = situacaoSinal(pedido);
                if (!s) return null;
                const cor = s.pago
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
                  : s.informado
                    ? "animate-pulse bg-amber-400 text-black"
                    : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200";
                const texto = s.pago
                  ? `Sinal ${fmtBRL(s.valor)} pago · restante ${fmtBRL(s.restante)}`
                  : s.informado
                    ? `Cliente informou o sinal de ${fmtBRL(s.valor)}: confira`
                    : `Sinal ${fmtBRL(s.valor)} aguardando`;
                return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${cor}`}>{texto}</span>;
              })()}
              {pixAguardandoConfirmacao(pedido) && (
                <span className="animate-pulse rounded-full bg-amber-400 px-2 py-0.5 text-xs font-black text-black">
                  Cliente informou Pix: confira
                </span>
              )}
            </div>
          </div>

          <div className={`flex flex-col gap-2 ${compacto ? "" : "md:w-44"}`}>
            {acao && (
              <button
                type="button"
                onClick={() => executarAcao(pedido, acao)}
                disabled={Boolean(acaoId)}
                className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {ocupado ? <Loader2 size={16} className="animate-spin" /> : AcaoIcone ? <AcaoIcone size={16} /> : null}
                {acao.label}
              </button>
            )}

            {(pedidoDeMesa(pedido) || pagaNaEntrega(pedido)) && pedido.pagamento_status !== "pago" && !pedidoFinalizado(pedido) && acao?.tipo !== "confirmar" && (
              <button
                type="button"
                onClick={() => executarAcao(pedido, { tipo: "confirmar", label: "Receber pagamento", confirmacao: pixAguardandoConfirmacao(pedido) ? "Confirma que o Pix caiu na conta? O pedido fica pago." : CONFIRMA_PAGAMENTO_MESA })}
                disabled={Boolean(acaoId)}
                className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
              >
                {pixAguardandoConfirmacao(pedido) ? "Confirmar Pix recebido" : "Receber pagamento"}
              </button>
            )}

            {foodConfig.cozinha_impressao && (
              <BotaoImprimirPedido
                pedido={pedido}
                empresa={empresa?.nome || ""}
                className="border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              />
            )}

            {pedido.telefone_contato && (
              <a
                href={`https://wa.me/55${pedido.telefone_contato.replace(/\D/g, "")}?text=${encodeURIComponent(
                  `Olá, sobre o pedido #${String(pedido.id).slice(0, 6)}...`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-green-100 px-4 py-2 text-center text-sm font-bold text-green-700 hover:bg-green-200 dark:bg-green-500/15 dark:text-green-300"
              >
                WhatsApp
              </a>
            )}

            {!pedidoFinalizado(pedido) && (
              <button
                type="button"
                onClick={() => cancelar(pedido)}
                disabled={Boolean(acaoId)}
                className="rounded-lg bg-red-100 px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-200 disabled:opacity-50 dark:bg-red-500/15 dark:text-red-300"
              >
                Cancelar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className={`mx-auto ${usarColunas ? "max-w-7xl" : "max-w-6xl"}`}>
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-bold text-slate-800 dark:text-white">
              <Package className="text-emerald-600" /> Pedidos
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Catálogo online, balcão, viagem, mesas, comandas e delivery em um só painel.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row">
          {foodConfig.cozinha_tela && (
            <Link
              to="/cozinha"
              className="flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 dark:bg-amber-400 dark:text-black dark:hover:bg-amber-300"
            >
              <ChefHat size={18} /> <span className="sm:hidden">Cozinha</span><span className="max-sm:hidden">Abrir tela da cozinha</span>
            </Link>
          )}
          {organizacaoId && (
            <a
              href={`/catalogo/${organizacaoId}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700"
            >
              <ExternalLink size={18} /> Ver Catálogo
            </a>
          )}
          </div>
        </div>

        {alertaPix && (
          <div className="mb-4 flex flex-col gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-900 sm:flex-row sm:items-center dark:bg-amber-500/10 dark:text-amber-200">
            <Bell size={20} className="animate-bounce" />
            <p className="flex-1 text-sm font-bold">
              {alertaPix.cliente || "Cliente"} avisou que pagou o {alertaPix.sinal ? "sinal" : "Pix"} de {fmtBRL(alertaPix.total)} (pedido {numeroPedido(alertaPix.id)}). Confira no app do banco e clique em "{alertaPix.sinal ? "Confirmar sinal recebido" : "Confirmar Pix recebido"}".
            </p>
            <button
              type="button"
              onClick={() => setAlertaPix(null)}
              className="rounded-lg bg-amber-400 px-3 py-2 text-sm font-black text-black"
            >
              Entendi
            </button>
          </div>
        )}

        {organizacaoId && (
          <PagamentosCatalogo organizacaoId={organizacaoId} temChavePix={empresa ? Boolean(empresa.chave_pix) : true} />
        )}
        {organizacaoId && <EncomendasCatalogo organizacaoId={organizacaoId} />}

        {editarData && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-data">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900">
              <h2 id="titulo-data" className="flex items-center gap-2 text-base font-black text-slate-800 dark:text-white">
                <CalendarClock size={18} className="text-emerald-600" /> Data de {rotuloAgendamento(editarData.pedido).toLowerCase()}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {numeroPedido(editarData.pedido.id)} · {editarData.pedido.cliente || "Consumidor final"}
              </p>
              <input
                type="datetime-local"
                aria-label="Data e horário"
                value={editarData.valor}
                onChange={(e) => setEditarData((d) => ({ ...d, valor: e.target.value, erro: null }))}
                className="mt-3 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {editarData.erro && <p className="mt-2 text-xs font-bold text-red-600 dark:text-red-400">{editarData.erro}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEditarData(null)}
                  disabled={editarData.salvando}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                {editarData.pedido.agendado_para && (
                  <button
                    type="button"
                    onClick={() => salvarData(null)}
                    disabled={editarData.salvando}
                    className="min-h-[44px] flex-1 rounded-xl border border-red-200 text-sm font-bold text-red-600 dark:border-red-500/40 dark:text-red-400"
                  >
                    Remover data
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => salvarData(editarData.valor)}
                  disabled={editarData.salvando || !editarData.valor}
                  className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 text-sm font-black text-white disabled:opacity-50"
                >
                  {editarData.salvando ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800" role="group" aria-label="Período">
            {PERIODOS_PEDIDOS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodo(p.id)}
                aria-pressed={periodo === p.id}
                className={`rounded-md px-3 py-1.5 text-sm font-bold ${periodo === p.id ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {desktop && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800" role="group" aria-label="Visualização">
              {[["colunas", "Colunas"], ["lista", "Lista"]].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModoVisao(id)}
                  aria-pressed={modoVisao === id}
                  className={`rounded-md px-3 py-1.5 text-sm font-bold ${modoVisao === id ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {periodo === "hoje" && (
          <p className="-mt-1 mb-3 text-xs text-slate-500 dark:text-slate-400">Pedidos de hoje e os que ainda estão em aberto.</p>
        )}

        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 sm:mb-4 sm:flex-wrap">
          {FILTROS_STATUS.map((filtro) => (
            <button
              key={filtro.id}
              type="button"
              onClick={() => setFiltroStatus(filtro.id)}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-bold ${
                filtroStatus === filtro.id
                  ? "bg-emerald-600 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {filtro.label}
              <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${filtroStatus === filtro.id ? "bg-white/25" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>
                {contagemStatus[filtro.id] ?? 0}
              </span>
            </button>
          ))}
        </div>

        <div className="mb-3 flex gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => setFiltrosAbertos((v) => !v)}
            aria-expanded={filtrosAbertos}
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {filtrosAbertos ? "Esconder filtros" : `Mais filtros${filtrosExtrasAtivos ? ` (${filtrosExtrasAtivos})` : ""}`}
          </button>
          <button
            type="button"
            onClick={() => carregarPedidos()}
            disabled={loading}
            aria-label="Atualizar pedidos"
            className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-slate-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className={`mb-6 flex-col gap-2 sm:flex sm:flex-row ${filtrosAbertos ? "flex" : "hidden"}`}>
          <select
            value={filtroCanal}
            onChange={(event) => setFiltroCanal(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {canais.map((canal) => (
              <option key={canal} value={canal}>
                {canal === "todos" ? "Todos os canais" : CANAIS[canal] || canal}
              </option>
            ))}
          </select>

          <select
            value={filtroModalidade}
            onChange={(event) => setFiltroModalidade(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {modalidades.map((modalidade) => (
              <option key={modalidade} value={modalidade}>
                {modalidade === "todos" ? "Todas as modalidades" : MODALIDADES[modalidade] || modalidade}
              </option>
            ))}
          </select>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input type="checkbox" checked={soMesa} onChange={(event) => setSoMesa(event.target.checked)} />
            Só mesas e comandas
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input type="checkbox" checked={mostrarSalao} onChange={(event) => setMostrarSalao(event.target.checked)} />
            Mostrar balcão e mesas
          </label>

          <button
            type="button"
            onClick={() => carregarPedidos()}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Atualizar
          </button>
        </div>

        {erro && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-200">
            {erro}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-emerald-600" size={36} />
          </div>
        ) : usarColunas ? (
          <div>
            <div className="grid grid-cols-3 gap-4">
              {COLUNAS_PEDIDOS.map((col) => (
                <section key={col.id} className="flex min-h-[200px] flex-col rounded-xl bg-slate-100/80 p-3 dark:bg-slate-900/50" aria-label={col.titulo}>
                  <h2 className="mb-3 flex items-center justify-between text-sm font-black uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {col.titulo}
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{quadro.colunas[col.id].length}</span>
                  </h2>
                  <div className="grid gap-3">
                    {quadro.colunas[col.id].map((pedido) => renderPedido(pedido, true))}
                    {quadro.colunas[col.id].length === 0 && (
                      <p className="py-8 text-center text-xs text-slate-400">Nenhum pedido.</p>
                    )}
                  </div>
                </section>
              ))}
            </div>
            {quadro.fora.length > 0 && (
              <button
                type="button"
                onClick={() => setFiltroStatus("finalizados")}
                className="mt-4 text-sm font-bold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {quadro.fora.length} pedido(s) finalizado(s) ou cancelado(s) no período. Ver finalizados
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            {pedidosFiltrados.map((pedido) => renderPedido(pedido))}

            {pedidosFiltrados.length === 0 && (
              <div className="py-20 text-center text-slate-400">
                Nenhum pedido encontrado para os filtros selecionados.
              </div>
            )}
          </div>
        )}

        {legados.length > 0 && (
          <section className="mt-10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white">Histórico legado</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Pedidos antigos preservados apenas para consulta.
                </p>
              </div>
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Somente leitura
              </span>
            </div>

            <div className="grid gap-3">
              {legados.map((pedido) => (
                <div
                  key={pedido.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-white">
                      {numeroPedido(pedido.id)}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {pedido.status || "sem status"}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-slate-700 dark:text-slate-200">
                    {pedido.cliente_nome || "Cliente não informado"}
                  </p>
                  {pedido.cliente_telefone && (
                    <p className="text-slate-500 dark:text-slate-400">{pedido.cliente_telefone}</p>
                  )}
                  {pedido.cliente_endereco && (
                    <p className="text-slate-500 dark:text-slate-400">{pedido.cliente_endereco}</p>
                  )}
                  <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {(pedido.pedido_itens || []).map((item) => (
                      <p key={item.id}>
                        {item.qtd}x {item.produtos?.nome || "Produto"} - {fmtBRL(item.preco_unitario)}
                      </p>
                    ))}
                  </div>
                  <p className="mt-2 font-black text-emerald-600 dark:text-emerald-400">
                    {fmtBRL(pedido.total)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
