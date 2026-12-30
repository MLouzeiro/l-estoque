import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle,
  ChefHat,
  Flame,
  Loader2,
  Maximize,
  Minimize,
  RefreshCw,
  Truck,
} from "lucide-react";
import { useAuth } from "../../../contexts/AuthContext";
import {
  aceitarPedidoOnline,
  assinarPedidosCozinha,
  atualizarStatusPedido,
  listarPedidosCozinha,
} from "../../../services/pedidoService";
import { obterFoodConfig } from "../../../services/empresaService";
import { formatarAgendamento, rotuloAgendamento, situacaoAgendamento } from "../../../utils/agendamento";
import { normalizarFoodConfig } from "../foodConfig";
import {
  erroDePagamento,
  etiquetaModalidade,
  formatarCronometro,
  formatarSenha,
  identificacaoPedido,
  itensDoPedido,
  minutosDesde,
  numeroPedido,
} from "../cozinha/pedidoCozinha";
import { BotaoImprimirPedido } from "../cozinha/CupomPedido";
import { useOuvinteImpressaoPedido } from "../cozinha/useOuvinteImpressaoPedido";
import { LARGURAS_CUPOM, imprimirPedido, larguraCupomSalva, salvarLarguraCupom } from "../cozinha/impressao";

const COLUNAS = [
  { id: "aguardando_confirmacao", titulo: "Novos", cor: "border-sky-400", chip: "bg-sky-500 text-black" },
  { id: "em_preparo", titulo: "Em preparo", cor: "border-amber-400", chip: "bg-amber-400 text-black" },
  { id: "pronto", titulo: "Prontos", cor: "border-emerald-400", chip: "bg-emerald-400 text-black" },
];

const CHAVE_SOM = "lsys_cozinha_som";
const CHAVE_SERVIDOS = "lsys_cozinha_servidos";
const POLLING_SEM_REALTIME_MS = 10000;
const POLLING_SEGURANCA_MS = 30000;

const MSG_PAGAMENTO =
  "Esta conta ainda não foi paga. Receba o pagamento no caixa (PDV ou Pedidos) para finalizar. Se o pedido já foi servido, toque em \"Servido\" para tirá-lo da tela.";

function pedidoDeConta(pedido) {
  return Boolean(pedido?.mesa_ref || pedido?.comanda_ref || ["mesa", "comanda"].includes(pedido?.modalidade));
}

function lerServidos() {
  try {
    const bruto = JSON.parse(window.localStorage.getItem(CHAVE_SERVIDOS) || "{}");
    const limite = Date.now() - 24 * 3600 * 1000;
    return Object.fromEntries(Object.entries(bruto).filter(([, t]) => Number(t) > limite));
  } catch {
    return {};
  }
}

function tocarAviso(ctx) {
  if (!ctx) return;
  try {
    const agora = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const inicio = agora + i * 0.18;
      ganho.gain.setValueAtTime(0.0001, inicio);
      ganho.gain.exponentialRampToValueAtTime(0.35, inicio + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.16);
      osc.connect(ganho).connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + 0.17);
    });
  } catch {
    /* som é opcional */
  }
}

function proximaAcao(pedido) {
  const status = pedido.status_operacional;
  if (status === "aguardando_confirmacao") return { status: "em_preparo", label: "Aceitar e preparar", Icone: Flame };
  if (status === "em_preparo") return { status: "pronto", label: "Pronto", Icone: Bell };
  if (status === "pronto") {
    if (pedido.modalidade === "delivery" || pedido.forma_entrega === "entrega") {
      return { status: "em_entrega", label: "Saiu para entrega", Icone: Truck };
    }
    return { status: "finalizado", label: "Entregue", Icone: CheckCircle };
  }
  return null;
}

function corDoTempo(minutos) {
  if (minutos > 20) return "bg-red-600 text-white";
  if (minutos > 10) return "bg-amber-400 text-black";
  return "bg-slate-700 text-white";
}

export default function CozinhaV2() {
  const { empresa, verificarAcessoModulo, signOut } = useAuth();
  const orgId = empresa?.id || null;
  const nomeEmpresa = empresa?.nome || "";

  const [pedidos, setPedidos] = useState([]);
  const [config, setConfig] = useState(() => normalizarFoodConfig({}));
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [acaoId, setAcaoId] = useState(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [novosIds, setNovosIds] = useState(() => new Set());
  const [servidos, setServidos] = useState(lerServidos);
  const [somAtivo, setSomAtivo] = useState(() => {
    try { return window.localStorage.getItem(CHAVE_SOM) === "1"; } catch { return false; }
  });
  const [telaCheia, setTelaCheia] = useState(false);
  const [largura, setLargura] = useState(larguraCupomSalva);
  const [semRealtime, setSemRealtime] = useState(false);

  const audioRef = useRef(null);
  const conhecidosRef = useRef(null);
  const configRef = useRef(config);
  const somRef = useRef(somAtivo);
  const pedidosRef = useRef(pedidos);
  configRef.current = config;
  somRef.current = somAtivo;
  pedidosRef.current = pedidos;

  useOuvinteImpressaoPedido((vendaId) => pedidosRef.current.find((p) => p.id === vendaId), nomeEmpresa);

  const carregar = useCallback(async (silencioso = false) => {
    if (!orgId) return;
    if (!silencioso) setLoading(true);
    try {
      const lista = (await listarPedidosCozinha(orgId)) || [];
      const conhecidos = conhecidosRef.current;
      if (conhecidos) {
        const chegaram = lista.filter((p) => !conhecidos.has(p.id));
        if (chegaram.length) {
          if (somRef.current) tocarAviso(audioRef.current);
          setNovosIds((atual) => new Set([...atual, ...chegaram.map((p) => p.id)]));
          setTimeout(() => {
            setNovosIds((atual) => {
              const prox = new Set(atual);
              chegaram.forEach((p) => prox.delete(p.id));
              return prox;
            });
          }, 15000);
          if (configRef.current.impressao_automatica) {
            chegaram.forEach((p) => imprimirPedido(p, { empresa: nomeEmpresa }).catch(() => {}));
          }
        }
      }
      conhecidosRef.current = new Set(lista.map((p) => p.id));
      setPedidos(lista);
      setErro(null);
    } catch (error) {
      setErro(error?.message || "Não foi possível carregar os pedidos da cozinha.");
    } finally {
      if (!silencioso) setLoading(false);
    }
  }, [orgId, nomeEmpresa]);

  // Configuração da empresa (padrões se a coluna ainda não existir).
  useEffect(() => {
    if (!orgId) return;
    let ativo = true;
    obterFoodConfig(orgId)
      .then((cfg) => { if (ativo) setConfig(normalizarFoodConfig(cfg)); })
      .catch(() => {});
    return () => { ativo = false; };
  }, [orgId]);

  // Carga inicial + realtime. Se o canal falhar, cai para polling de 10 s.
  useEffect(() => {
    if (!orgId) return undefined;
    carregar();
    let debounce = null;
    let cancelar = null;
    try {
      cancelar = assinarPedidosCozinha(
        orgId,
        () => {
          clearTimeout(debounce);
          debounce = setTimeout(() => carregar(true), 400);
        },
        (status) => {
          if (status === "SUBSCRIBED") setSemRealtime(false);
          else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) setSemRealtime(true);
        },
      );
    } catch {
      cancelar = null;
    }
    if (typeof cancelar !== "function") setSemRealtime(true);
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(true); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearTimeout(debounce);
      document.removeEventListener("visibilitychange", aoVoltar);
      if (typeof cancelar === "function") cancelar();
    };
  }, [orgId, carregar]);

  // Polling só com a aba visível: 10 s sem realtime, 30 s de segurança com realtime.
  useEffect(() => {
    if (!orgId) return undefined;
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") carregar(true);
    }, semRealtime ? POLLING_SEM_REALTIME_MS : POLLING_SEGURANCA_MS);
    return () => clearInterval(intervalo);
  }, [orgId, carregar, semRealtime]);

  // Cronômetro dos cards.
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const aoMudar = () => setTelaCheia(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", aoMudar);
    return () => document.removeEventListener("fullscreenchange", aoMudar);
  }, []);

  function alternarSom() {
    const ligar = !somAtivo;
    if (ligar) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx && !audioRef.current) audioRef.current = new Ctx();
        audioRef.current?.resume?.();
        tocarAviso(audioRef.current);
      } catch {
        /* navegador sem WebAudio */
      }
    }
    setSomAtivo(ligar);
    try { window.localStorage.setItem(CHAVE_SOM, ligar ? "1" : "0"); } catch { /* ignore */ }
  }

  // Som salvo como ligado: o navegador só libera o áudio após um toque na tela.
  useEffect(() => {
    if (!somAtivo || audioRef.current) return undefined;
    const liberar = () => {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx && !audioRef.current) audioRef.current = new Ctx();
        audioRef.current?.resume?.();
      } catch { /* ignore */ }
    };
    window.addEventListener("pointerdown", liberar, { once: true });
    return () => window.removeEventListener("pointerdown", liberar);
  }, [somAtivo]);

  function alternarTelaCheia() {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function trocarLargura(valor) {
    setLargura(valor);
    salvarLarguraCupom(valor);
  }

  function marcarServido(pedido) {
    const prox = { ...servidos, [pedido.id]: Date.now() };
    setServidos(prox);
    try { window.localStorage.setItem(CHAVE_SERVIDOS, JSON.stringify(prox)); } catch { /* ignore */ }
  }

  async function avancar(pedido) {
    const acao = proximaAcao(pedido);
    if (!acao || acaoId) return;
    setAcaoId(pedido.id);
    setAviso(null);
    try {
      const onlineSemPagamento =
        pedido.origem === "online" && !pedidoDeConta(pedido) && pedido.pagamento_status !== "pago"
        && pedido.status_operacional === "aguardando_confirmacao";
      if (onlineSemPagamento) await aceitarPedidoOnline(pedido.id);
      else await atualizarStatusPedido(pedido.id, acao.status);
      await carregar(true);
    } catch (error) {
      setAviso(erroDePagamento(error) && pedidoDeConta(pedido)
        ? MSG_PAGAMENTO
        : error?.message || "Não foi possível atualizar o pedido.");
    } finally {
      setAcaoId(null);
    }
  }

  const visiveis = useMemo(() => pedidos.filter((p) => !servidos[p.id]), [pedidos, servidos]);
  const porColuna = useMemo(() => {
    const mapa = Object.fromEntries(COLUNAS.map((c) => [c.id, []]));
    visiveis.forEach((p) => { if (mapa[p.status_operacional]) mapa[p.status_operacional].push(p); });
    Object.values(mapa).forEach((lista) => lista.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));
    return mapa;
  }, [visiveis]);

  const relogio = new Date(agora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const botaoTopo = "inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm font-bold text-slate-100 hover:bg-slate-800";

  if (!loading && !config.cozinha_tela) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070c] p-6 text-white">
        <div className="max-w-md rounded-2xl border border-amber-400/60 bg-slate-900 p-6 text-center">
          <ChefHat className="mx-auto mb-3 text-amber-300" size={40} />
          <h1 className="text-xl font-black">A tela da cozinha está desligada</h1>
          <p className="mt-2 text-sm text-slate-300">
            Ligue a opção "Tela da cozinha" nas configurações do PDV para acompanhar os pedidos aqui.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {verificarAcessoModulo('pdv') && (
              <Link to="/pdv?config=1" className="rounded-lg bg-amber-400 px-4 py-3 font-black text-black hover:bg-amber-300">
                Ativar nas configurações
              </Link>
            )}
            <Link to="/pedidos" className="rounded-lg border border-slate-600 px-4 py-3 font-bold text-slate-100 hover:bg-slate-800">
              Voltar aos pedidos
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#05070c] text-white" data-tela="cozinha">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <ChefHat className="text-amber-300" size={30} />
          <div>
            <h1 className="text-2xl font-black leading-none">Cozinha</h1>
            <p className="text-xs text-slate-400">
              {nomeEmpresa ? `${nomeEmpresa} · ` : ""}{visiveis.length} pedido(s) na tela
              {semRealtime ? " · atualiza a cada 10 s" : " · ao vivo"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-2xl font-black tabular-nums">{relogio}</span>
          <button type="button" onClick={alternarSom} className={`${botaoTopo} ${somAtivo ? "border-emerald-500 text-emerald-300" : ""}`} aria-pressed={somAtivo}>
            {somAtivo ? <Bell size={18} /> : <BellOff size={18} />} {somAtivo ? "Som ligado" : "Ativar som"}
          </button>
          {config.cozinha_impressao && (
            <select
              value={largura}
              onChange={(e) => trocarLargura(e.target.value)}
              aria-label="Largura do papel da impressora"
              className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-900 px-2 text-sm font-bold text-slate-100"
            >
              {LARGURAS_CUPOM.map((l) => <option key={l} value={l}>Papel {l}</option>)}
            </select>
          )}
          <button type="button" onClick={() => carregar()} className={botaoTopo} aria-label="Atualizar pedidos">
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
          <button type="button" onClick={alternarTelaCheia} className={botaoTopo}>
            {telaCheia ? <Minimize size={18} /> : <Maximize size={18} />} {telaCheia ? "Sair da tela cheia" : "Tela cheia"}
          </button>
          {verificarAcessoModulo("pedidos") ? (
            <Link to="/pedidos" className={`${botaoTopo} text-slate-300`}>
              <ArrowLeft size={18} /> Sair
            </Link>
          ) : (
            // Quem só tem a Cozinha não tem outra tela: o "Sair" encerra a sessão.
            <button type="button" onClick={() => signOut()} className={`${botaoTopo} text-slate-300`}>
              <ArrowLeft size={18} /> Sair da conta
            </button>
          )}
        </div>
      </header>

      {(erro || aviso) && (
        <div role="alert" className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-400 bg-red-950 p-3 text-sm font-semibold text-red-100">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span className="flex-1">{aviso || erro}</span>
          {aviso && <button type="button" onClick={() => setAviso(null)} className="font-bold underline">Ok</button>}
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="animate-spin text-amber-300" size={48} />
        </div>
      ) : (
        <main className="grid flex-1 gap-3 p-3 md:grid-cols-3">
          {COLUNAS.map((coluna) => {
            const lista = porColuna[coluna.id];
            return (
              <section key={coluna.id} className={`flex min-h-0 flex-col rounded-xl border-t-4 ${coluna.cor} bg-slate-900/70`}>
                <div className="flex items-center justify-between px-3 py-2">
                  <h2 className="text-lg font-black uppercase tracking-wide">{coluna.titulo}</h2>
                  <span className={`rounded-full px-3 py-0.5 text-sm font-black ${coluna.chip}`}>{lista.length}</span>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
                  {lista.length === 0 && (
                    <p className="py-10 text-center text-sm text-slate-500">
                      {coluna.id === "aguardando_confirmacao" ? "Nenhum pedido novo. Os pedidos aparecem aqui sozinhos." : "Nada por aqui."}
                    </p>
                  )}
                  {lista.map((pedido) => (
                    <CardPedido
                      key={pedido.id}
                      pedido={pedido}
                      agora={agora}
                      novo={novosIds.has(pedido.id)}
                      ocupado={acaoId === pedido.id}
                      bloqueado={Boolean(acaoId)}
                      podeImprimir={config.cozinha_impressao}
                      empresa={nomeEmpresa}
                      onAvancar={() => avancar(pedido)}
                      onServido={() => marcarServido(pedido)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </main>
      )}
    </div>
  );
}

function CardPedido({ pedido, agora, novo, ocupado, bloqueado, podeImprimir, empresa, onAvancar, onServido }) {
  const acao = proximaAcao(pedido);
  const AcaoIcone = acao?.Icone;
  const minutos = minutosDesde(pedido.created_at, agora);
  const itens = itensDoPedido(pedido);
  const titulo = identificacaoPedido(pedido);
  const etiqueta = etiquetaModalidade(pedido);
  const contaAberta = pedidoDeConta(pedido) && pedido.pagamento_status !== "pago";
  const mostrarSenha = pedido.senha_chamada && !titulo.startsWith("#");

  return (
    <article
      className={`rounded-xl border-2 bg-slate-950 p-3 shadow-lg transition ${
        novo ? "animate-pulse border-sky-300 ring-4 ring-sky-400/40" : "border-slate-700"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-3xl font-black leading-tight">{titulo}</p>
          <p className="text-sm font-bold text-slate-300">
            {[etiqueta, mostrarSenha ? `Senha #${formatarSenha(pedido.senha_chamada)}` : null, titulo !== numeroPedido(pedido.id) ? numeroPedido(pedido.id) : null, pedido.cliente].filter(Boolean).join(" · ")}
          </p>
          {pedido.agendado_para && (
            <p className={`mt-1 inline-block rounded px-2 py-0.5 text-base font-black ${["hoje", "atrasado"].includes(situacaoAgendamento(pedido.agendado_para)) ? "bg-amber-400 text-black" : "bg-sky-700 text-white"}`}>
              {rotuloAgendamento(pedido)}: {formatarAgendamento(pedido.agendado_para)}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-lg px-2 py-1 font-mono text-lg font-black tabular-nums ${corDoTempo(minutos)}`} title="Tempo desde o pedido">
          {formatarCronometro(pedido.created_at, agora)}
        </span>
      </div>

      <ul className="mt-3 space-y-2">
        {itens.map((item, i) => (
          <li key={item.id || i} className="text-lg leading-snug">
            <span className="mr-2 inline-block min-w-[2.2rem] rounded bg-white px-1.5 text-center font-black text-black">{item.quantidade}x</span>
            <span className="font-bold">{item.nome}</span>
            {item.opcoes && <p className="ml-11 text-base text-slate-300">{item.opcoes}</p>}
            {item.observacoes && (
              <p className="ml-11 mt-1 rounded bg-amber-400 px-2 py-0.5 text-base font-black uppercase text-black">
                {item.observacoes}
              </p>
            )}
          </li>
        ))}
        {itens.length === 0 && <li className="text-sm italic text-slate-500">Itens não carregados.</li>}
      </ul>

      {pedido.observacoes && (
        <p className="mt-2 rounded border border-amber-400 px-2 py-1 text-base font-bold text-amber-200">Obs.: {pedido.observacoes}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {acao && (
          <button
            type="button"
            onClick={onAvancar}
            disabled={bloqueado}
            className="inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 text-lg font-black text-black hover:bg-emerald-400 disabled:opacity-50"
          >
            {ocupado ? <Loader2 size={22} className="animate-spin" /> : <AcaoIcone size={22} />}
            {acao.label}
          </button>
        )}
        {pedido.status_operacional === "pronto" && contaAberta && (
          <button
            type="button"
            onClick={onServido}
            className="inline-flex min-h-[56px] items-center justify-center rounded-lg border-2 border-slate-500 px-4 text-base font-bold text-slate-100 hover:bg-slate-800"
            title="Tira da tela da cozinha; a conta continua aberta para pagamento"
          >
            Servido
          </button>
        )}
        {podeImprimir && (
          <BotaoImprimirPedido
            pedido={pedido}
            empresa={empresa}
            tamanho="grande"
            className="border-2 border-slate-500 text-slate-100 hover:bg-slate-800"
          />
        )}
      </div>
      {pedido.status_operacional === "pronto" && contaAberta && (
        <p className="mt-2 text-xs text-slate-400">Conta aberta: o pagamento é feito no caixa ao fechar a conta.</p>
      )}
      {pedidoDeConta(pedido) && pedido.pagamento_status === "pago" && (
        <p className="mt-2 text-xs font-bold text-emerald-400">Conta paga: é só preparar e servir.</p>
      )}
    </article>
  );
}
