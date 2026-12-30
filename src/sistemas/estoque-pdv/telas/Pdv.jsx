import { useNavigate } from "react-router-dom";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { useAuth } from "../../../contexts/AuthContext";
import { getOrganizacaoID, perfilAdministraOrganizacao } from "../../../utils/authHelper";
import { diaFortaleza } from "../../../utils/data";
import BarraTelaCheia from "../../../components/v2/BarraTelaCheia";
import QRCode from "react-qr-code";
import {
  Package, Search, Plus, Trash2, Edit, X, Layers,
  CheckCircle, AlertTriangle, DollarSign, Settings,
  Store, BarChart2, ShoppingCart, Send, Bell, Clock,
  Banknote, CreditCard, Wallet, ReceiptText, Minus, ScanLine,
  Tag, Loader2, ShoppingBag, ChevronRight, Printer, PanelLeftClose, PanelLeftOpen, UtensilsCrossed, Armchair } from "lucide-react";
import { ModalEmitirNfse, EmitirNfceModal } from "../../financeiro";
import { emitenteNfceAtivo } from "../../financeiro/regras";
import ModalOpcoesProduto from "../../../components/cardapio/ModalOpcoesProduto";
import {
  chaveItemCarrinho,
  precoMinimoProduto,
  produtoControlaEstoque,
  produtoTemOpcoes,
  resumirOpcoesSalvas,
} from "../../../utils/cardapioConfig";
import {
  calcularTotais,
  calcularTroco,
  encontrarProdutoPorCodigo,
  filtrarProdutos,
  parseValorMonetario,
  validarQuantidade,
  rotuloStatusVenda,
  somarFaturamento,
  categoriasDosProdutos,
  filtrarPorCategoria,
  ordenarProdutosPdv,
  rankingMaisVendidos,
  iniciaisProduto,
  corCategoria,
  SEM_CATEGORIA,
} from "../pdvCalculos";
import {
  aceitarPedidoOnline as aceitarPedidoOnlineService,
  assinarPedidos,
  criarPedidoUnificado,
  criarPedidoPagarNaRetirada,
  criarPedidoDeliveryCaixa,
  gerarChaveIdempotencia,
  listarPedidosPendentesOnline,
  listarUnidades,
  montarPayloadVendaPdv,
  listarContasAbertas,
  fecharConta,
  obterPedidosConta,
  obterPedidoCozinha,
} from "../../../services/pedidoService";
import { listarMesas, labelModalidade, normalizarFoodConfig, SeletorModalidade, TipoPedidoBar, modalidadeLancaNaConta, validarComandaRef, dadosClientePedido, podePagarNaRetirada, refContaRetirada, rotuloConta, montarResumoConta, imprimirConta, SenhaChamadaModal, ContasAbertasDrawer, ImprimirContaModal, FecharContaModal, MesasFaixa, ContaAbertaPainel, imprimirPedido, ConfigLanchonete, numeroPedido, MontadorPizza, ClienteDelivery, ehProdutoPizza, normalizarTaxaEntrega, totalComTaxa, validarClienteDelivery, itensParaRepetir, PainelOpcoesInline, CupomClienteSeletor, cupomEfetivo, lerCupomSalvo, salvarCupom, montarComprovanteVenda } from "../../lanchonete";
import { obterFoodConfig, salvarFoodConfig } from "../../../services/empresaService";
import CalculadoraTroco from "../../../components/pagamento/CalculadoraTroco";
import { gerarPixCopiaECola, TIPOS_CHAVE_PIX } from "../../../utils/pix";
import { ROTA_CONFIG_PIX } from "../../../components/pedidos/PagamentosCatalogo";
import ControleCaixa from "../caixa/ControleCaixa";
import PainelGestor from "../caixa/PainelGestor";

const MODALIDADES_CAIXA = ["pdv", "consumo_local", "retirada", "mesa", "comanda", "delivery"];

// Som de notificação
const playNotificationSound = () => {
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    audio.play().catch(() => {});
};

const fmtBRL = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Classes completas (o Tailwind só gera classes escritas por extenso).
const COR_CARTAO = {
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  slate: "bg-slate-100 text-slate-500 dark:bg-slate-800/70 dark:text-slate-400",
};

const TOM_STATUS = {
  ok: "text-emerald-600 dark:text-emerald-400",
  alerta: "text-amber-600 dark:text-amber-400",
  info: "text-sky-600 dark:text-sky-400",
  erro: "text-red-600 dark:text-red-400",
};

const NAV_ITENS = [
  { id: "dashboard", label: "Dashboard", Icone: BarChart2 },
  { id: "pdv", label: "Caixa", Icone: ShoppingCart },
  { id: "pedidos", label: "Pedidos", Icone: Bell },
  { id: "gestao", label: "Estoque", Icone: Layers },
];

const PAGAMENTOS = [
  { id: "dinheiro", label: "Dinheiro", Icone: Banknote },
  { id: "pix", label: "Pix", Icone: Wallet },
  { id: "debito", label: "Débito", Icone: CreditCard },
  { id: "credito", label: "Crédito", Icone: CreditCard },
];

export default function Sistema({ telaInicial } = {}) {
  const { user, verificarAcessoModulo } = useAuth();
  const podeTela = (id) => verificarAcessoModulo(id);
  // Menu do PDV: só as partes que o usuário pode abrir (o Caixa sempre, pois a rota já exige "pdv").
  // Rota /caixa: tela própria do caixa (sem Dashboard do PDV, com atalho para Mesas).
  const modoCaixa = telaInicial === "pdv";
  const navigate = useNavigate();
  const itensMenu = modoCaixa
    ? [...NAV_ITENS.filter((n) => n.id !== "dashboard")].flatMap((n) => (n.id === "pedidos" ? [n, { id: "mesas", label: "Mesas", Icone: Armchair }] : [n]))
    : NAV_ITENS;
  const navItens = itensMenu.filter((n) => n.id === "pdv" || podeTela(n.id === "gestao" ? "estoque" : n.id));
  const irPara = (id) => (id === "mesas" ? navigate("/mesas") : setTela(id));
  const searchInputRef = useRef(null);
  const qtdInputRef = useRef(null);
  const vendaEmAndamentoRef = useRef(false);
  const vendaIdempotenciaRef = useRef({ assinatura: "", chave: "" });

  // --- NAVEGAÇÃO ---
  const [tela, setTela] = useState(() => telaInicial || (verificarAcessoModulo("dashboard") ? 'dashboard' : 'pdv'));

  // --- DADOS ---
  const [produtos, setProdutos] = useState([]);
  const [empresa, setEmpresa] = useState(null);
  const [pedidosOnline, setPedidosOnline] = useState([]);
  const [ultimasVendas, setUltimasVendas] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [kpis, setKpis] = useState({ hoje: 0, mes: 0, pedidosPendentes: 0, estoqueBaixo: 0 });
  const [loading, setLoading] = useState(true);

  // --- ESTADOS PDV ---
  const [busca, setBusca] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [ordemGrade, setOrdemGrade] = useState("nome");
  const [rankingVendas, setRankingVendas] = useState({});
  const [qtdInput, setQtdInput] = useState(1);
  const [carrinho, setCarrinho] = useState([]);
  const [metodoPagamento, setMetodoPagamento] = useState("dinheiro");
  const [parcelas, setParcelas] = useState(1);
  const [desconto, setDesconto] = useState("");
  const [valorRecebido, setValorRecebido] = useState("");
  const [pixCode, setPixCode] = useState("");
  const [pixAmpliado, setPixAmpliado] = useState(false);
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);
  const [confirmarVendaOpen, setConfirmarVendaOpen] = useState(false);
  const [unidadeId, setUnidadeId] = useState("");
  const [processando, setProcessando] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // --- MODAIS E CONFIG ---
  const [modalConfigOpen, setModalConfigOpen] = useState(false);
  const [podeConfigurar, setPodeConfigurar] = useState(false);
  const [whatsappEditavel, setWhatsappEditavel] = useState("");
  const [catalogoAtivoEditavel, setCatalogoAtivoEditavel] = useState(true);
  const [modalProdutoOpen, setModalProdutoOpen] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [notaParaEmitir, setNotaParaEmitir] = useState(null);
  const [nfceEmitente, setNfceEmitente] = useState(null);
  const [nfceVenda, setNfceVenda] = useState(null);
  const [produtoOpcoesPendente, setProdutoOpcoesPendente] = useState(null);
  // Lanchonete: opções ajustadas na própria tela (sem janela).
  const [produtoInline, setProdutoInline] = useState(null);
  const [cupomEscolha, setCupomEscolha] = useState(null);

  // --- LANCHONETE / RESTAURANTE (food_config, migration 026) ---
  const [foodConfig, setFoodConfig] = useState(() => normalizarFoodConfig(null));
  const [foodDisponivel, setFoodDisponivel] = useState(false);
  const [foodConfigurado, setFoodConfigurado] = useState(false);
  const [modalidade, setModalidade] = useState("pdv");
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [obsPedido, setObsPedido] = useState("");
  const [clienteEndereco, setClienteEndereco] = useState("");
  const [taxaEntrega, setTaxaEntrega] = useState("0");
  const [mesaRef, setMesaRef] = useState("");
  const [comandaRef, setComandaRef] = useState("");
  const [mesas, setMesas] = useState([]);
  const [carregandoMesas, setCarregandoMesas] = useState(false);
  const [contas, setContas] = useState([]);
  const [contasOpen, setContasOpen] = useState(false);
  const [contaImprimirCaixa, setContaImprimirCaixa] = useState(null);
  // Caixa novo: menu lateral escondível, cardápio que abre/fecha e itens já lançados na conta ao lado.
  const [menuOculto, setMenuOculto] = useState(() => { try { return localStorage.getItem("pdv_menu_oculto") === "1"; } catch { return false; } });
  const [catalogoAberto, setCatalogoAberto] = useState(false);
  const [imprimirComanda, setImprimirComanda] = useState(() => { try { return localStorage.getItem("pdv_imprimir_comanda") !== "0"; } catch { return true; } });
  const [vendasConta, setVendasConta] = useState([]);
  const [carregandoVendasConta, setCarregandoVendasConta] = useState(false);
  const [erroVendasConta, setErroVendasConta] = useState("");
  const [contaFechar, setContaFechar] = useState(null);
  const [fechandoConta, setFechandoConta] = useState(false);

  function alternarMenu() {
    setMenuOculto((v) => { const novo = !v; try { localStorage.setItem("pdv_menu_oculto", novo ? "1" : "0"); } catch { /* sem localStorage */ } return novo; });
  }
  function alternarImprimirComanda(valor) {
    setImprimirComanda(valor);
    try { localStorage.setItem("pdv_imprimir_comanda", valor ? "1" : "0"); } catch { /* sem localStorage */ }
  }
  const [carregandoContas, setCarregandoContas] = useState(false);
  const [erroContas, setErroContas] = useState("");
  const [senhaInfo, setSenhaInfo] = useState(null);

  useEffect(() => { if (user) carregarDados(); }, [user]);

  // Atalho vindo de Mesas & QR (/pdv?config=1): abre as Configurações (catálogo online).
  useEffect(() => {
    if (!podeConfigurar) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('config') !== '1') return;
    setModalConfigOpen(true);
    params.delete('config');
    const resto = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${resto ? `?${resto}` : ''}`);
  }, [podeConfigurar]);

    // --- REALTIME E POLLING ---
  useEffect(() => {
    if (!empresa?.id) return;

    let ativo = true;
    const buscarPedidos = async () => {
        try {
            const pOnline = await listarPedidosPendentesOnline(empresa.id);
            if (!ativo) return;

            setPedidosOnline(prev => {
                if (pOnline.length > prev.length) {
                    playNotificationSound();
                }
                return pOnline;
            });
            setKpis(prev => ({ ...prev, pedidosPendentes: pOnline.length }));
        } catch (err) {
            console.error("Erro ao buscar pedidos:", err);
        }
    };

    buscarPedidos();
    const cancelarRealtime = assinarPedidos(empresa.id, buscarPedidos);
    const intervalo = setInterval(buscarPedidos, 5000);
    return () => {
        ativo = false;
        clearInterval(intervalo);
        cancelarRealtime();
    };
  }, [empresa]);

  // --- CARREGAMENTO DE DADOS ---
  async function carregarDados() {
    try {
      // setLoading(true); // Evita piscar a tela no refresh automatico
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      setPodeConfigurar(perfilAdministraOrganizacao(perfil));
      const oid = getOrganizacaoID(perfil);
      
      const { data: emp } = await supabase.from('organizacoes').select('*').eq('id', oid).single();
      setEmpresa(emp);
      if(emp) { 
          // CORREÇÃO: Usa campo 'telefone' já que whatsapp não existe
          setWhatsappEditavel(emp.telefone || ""); 
          setCatalogoAtivoEditavel(emp.catalogo_ativo !== false);
      }

      // Lanchonete: coluna food_config só existe após a migration 026.
      const temFood = Boolean(emp) && Object.prototype.hasOwnProperty.call(emp, "food_config");
      setFoodDisponivel(temFood);
      setFoodConfigurado(temFood && Array.isArray(emp.food_config?.modalidades));
      if (temFood) {
        try {
          setFoodConfig(await obterFoodConfig(oid));
        } catch (err) {
          console.error("Erro ao carregar configuração da lanchonete:", err);
          setFoodConfig(normalizarFoodConfig(emp.food_config));
        }
        carregarContas(oid);
      }

      // Produtos
      const { data: prods } = await supabase.from('produtos').select('*').eq('organizacao_id', oid).order('nome');
      setProdutos(prods || []);

      // Mais vendidos: itens das últimas 300 vendas (ordenação opcional da grade)
      try {
        const { data: vendasRanking, error: erroRanking } = await supabase
          .from('vendas')
          .select('status,status_operacional,venda_itens(produto_id,qtd,quantidade)')
          .eq('organizacao_id', oid)
          .order('created_at', { ascending: false })
          .limit(300);
        if (erroRanking) throw erroRanking;
        setRankingVendas(rankingMaisVendidos(vendasRanking || []));
      } catch (err) {
        console.error("Erro ao calcular mais vendidos:", err);
        setRankingVendas({});
      }

      // Unidades para vincular o estoque da venda
      try {
        setUnidades(await listarUnidades(oid));
      } catch (err) {
        console.error("Erro ao carregar unidades:", err);
        setUnidades([]);
      }

      // Pedidos Pendentes
      let pOnline = [];
      try {
        pOnline = await listarPedidosPendentesOnline(oid);
      } catch (err) {
        console.error("Erro ao carregar pedidos pendentes:", err);
      }
      setPedidosOnline(pOnline);

      // Últimas Vendas
      const { data: ultimas } = await supabase.from('vendas').select('*').eq('organizacao_id', oid).order('created_at', {ascending:false}).limit(10);
      setUltimasVendas(ultimas || []);

      // KPIs
      const hoje = diaFortaleza();
      const { data: vendasHoje } = await supabase.from('vendas').select('total,status,pagamento_status,status_operacional').eq('organizacao_id', oid).gte('created_at', hoje);
      const totalHoje = somarFaturamento(vendasHoje || []);
      
      setKpis({
          hoje: totalHoje,
          mes: 0, 
          pedidosPendentes: pOnline.length,
          estoqueBaixo: prods?.filter(p => Number(p.estoque) > 0 && Number(p.estoque) <= Number(p.estoque_minimo || 5)).length || 0
      });

    } catch (e) { console.error("Erro ao carregar:", e); } finally { setLoading(false); }
  }

  async function carregarContas(oid = empresa?.id) {
    if (!oid) return;
    setCarregandoContas(true);
    setErroContas("");
    try {
      setContas(await listarContasAbertas(oid));
    } catch (err) {
      setErroContas(err?.message || "Não foi possível carregar as contas abertas.");
    } finally {
      setCarregandoContas(false);
    }
  }

  // Modalidades exibidas no caixa: só quando a lanchonete foi configurada (senão, venda direta como sempre).
  const modalidadesPdv = useMemo(() => {
    if (!foodDisponivel) return ["pdv"];
    // Sem formas configuradas: venda direta e balcão (pedido que vai para a cozinha com senha).
    if (!foodConfigurado) return mesas.length ? ["pdv", "consumo_local", "mesa"] : ["pdv", "consumo_local"];
    const ligadas = (foodConfig.modalidades || []).filter((m) => MODALIDADES_CAIXA.includes(m));
    return ligadas.length ? ligadas : ["pdv"];
  }, [foodDisponivel, foodConfigurado, foodConfig, mesas.length]);
  const contasHabilitadas = foodDisponivel && (modalidadesPdv.includes("mesa") || modalidadesPdv.includes("comanda") || contas.length > 0);
  const lancaNaConta = modalidadeLancaNaConta(modalidade);
  const pedidoDeCliente = modalidade !== "pdv";
  // Mesa/comanda escolhida no caixa que já tem conta aberta: mostra o atalho "Imprimir conta".
  const contaDaRefCaixa = useMemo(() => {
    if (modalidade !== "mesa" && modalidade !== "comanda") return null;
    const ref = String(modalidade === "mesa" ? mesaRef : comandaRef).trim();
    if (!ref) return null;
    return contas.find((c) => c.tipo === modalidade && String(c.ref).trim().toLowerCase() === ref.toLowerCase()) || null;
  }, [contas, modalidade, mesaRef, comandaRef]);
  const catalogoVisivel = !foodDisponivel || catalogoAberto;
  const chaveContaCaixa = contaDaRefCaixa ? `${contaDaRefCaixa.tipo}:${contaDaRefCaixa.ref}:${(contaDaRefCaixa.venda_ids || []).join(",")}` : "";
  useEffect(() => {
    if (!chaveContaCaixa || !empresa?.id) { setVendasConta([]); setErroVendasConta(""); return undefined; }
    let ativo = true;
    setCarregandoVendasConta(true);
    setErroVendasConta("");
    obterPedidosConta(empresa.id, contaDaRefCaixa.venda_ids)
      .then((v) => { if (ativo) setVendasConta(v); })
      .catch((e) => { if (ativo) setErroVendasConta(e?.message || "Não foi possível carregar os itens da conta."); })
      .finally(() => { if (ativo) setCarregandoVendasConta(false); });
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveContaCaixa, empresa?.id]);
  useEffect(() => {
    if ((modalidade === "mesa" || modalidade === "comanda") && empresa?.id) carregarContas(empresa.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalidade, empresa?.id]);
  const pagarRetiradaOk = podePagarNaRetirada(modalidade);
  const contaMesmoNome = pagarRetiradaOk && clienteNome.trim()
    ? contas.find((c) => c.tipo === "retirada" && String(c.ref || "").toLowerCase() === refContaRetirada(clienteNome).toLowerCase())
    : null;

  useEffect(() => {
    if (!modalidadesPdv.includes(modalidade)) setModalidade(modalidadesPdv[0]);
  }, [modalidadesPdv, modalidade]);

  // Delivery: começa com a taxa de entrega configurada (o atendente pode mudar).
  useEffect(() => {
    if (modalidade === "delivery") setTaxaEntrega(String(foodConfig.taxa_entrega || 0));
  }, [modalidade, foodConfig.taxa_entrega]);

  // Pizzaria: produtos com opções Tamanho/Sabores aparecem no montador de pizza.
  const produtosPizza = useMemo(
    () => (foodConfig.tipo_loja === "pizzaria" ? produtos.filter((p) => p.ativo !== false && ehProdutoPizza(p)) : []),
    [foodConfig.tipo_loja, produtos],
  );

  // "Repetir último pedido" do delivery: usa o cadastro atual (preço/opções de hoje).
  function repetirPedidoCliente(itensPedido) {
    const { itens: candidatos, ignorados } = itensParaRepetir(itensPedido, produtos);
    // Mesma regra de estoque do "adicionar" (o servidor confere de novo ao vender).
    const usados = new Map();
    const itens = candidatos.filter(({ produto, qtd }) => {
      const jaNoCarrinho = carrinho.filter((i) => i.id === produto.id).reduce((acc, i) => acc + Number(i.qtd || 0), 0) + (usados.get(produto.id) || 0);
      const ok = validarQuantidade(produto, qtd, jaNoCarrinho, produtoControlaEstoque(produto)).ok;
      if (ok) usados.set(produto.id, (usados.get(produto.id) || 0) + qtd);
      else ignorados.push(`${produto.nome} (sem estoque)`);
      return ok;
    });
    if (!itens.length) {
      notificar("erro", "Os itens do último pedido não estão mais disponíveis.");
      return;
    }
    setCarrinho((prev) => {
      const lista = [...prev];
      for (const { produto, qtd, payload } of itens) {
        const cartKey = payload?.chave || chaveItemCarrinho(produto.id, null, "");
        const existente = lista.findIndex((i) => (i.cartKey || i.id) === cartKey);
        if (existente >= 0) {
          lista[existente] = { ...lista[existente], qtd: lista[existente].qtd + qtd };
          continue;
        }
        lista.push({
          id: produto.id,
          cartKey,
          nome: produto.nome,
          codigo: produto.codigo,
          img_url: produto.imagemurl || produto.img_url,
          preco: Number(payload ? payload.preco : produto.preco),
          estoque: Number(produto.estoque || 0),
          controlarEstoque: produtoControlaEstoque(produto),
          qtd,
          selecao: payload?.selecao || null,
          opcoes: payload?.opcoes?.length ? payload.opcoes : null,
          resumo: payload?.resumo || "",
          observacoes: payload?.observacao || "",
        });
      }
      return lista;
    });
    notificar(ignorados.length ? "erro" : "sucesso", ignorados.length
      ? `Pedido repetido sem: ${ignorados.join(", ")}.`
      : "Último pedido adicionado. Confira antes de enviar.");
  }

  // As mesas ficam sempre à vista no caixa; recarrega ao entrar em "Mesa" para atualizar a situação.
  const naMesa = modalidade === "mesa";
  useEffect(() => {
    if (!foodDisponivel || !empresa?.id) return;
    let ativo = true;
    setCarregandoMesas(true);
    listarMesas(empresa.id)
      .then((lista) => { if (ativo) setMesas((lista || []).filter((m) => m.ativa !== false)); })
      .catch((err) => { if (ativo) { setMesas([]); notificar("erro", err?.message || "Não foi possível carregar as mesas."); } })
      .finally(() => { if (ativo) setCarregandoMesas(false); });
    return () => { ativo = false; };
  }, [foodDisponivel, naMesa, empresa?.id]);

  // Toque na mesa da faixa: passa para "Mesa" e mostra o que já foi lançado nela.
  function escolherMesa(nome) {
    setModalidade("mesa");
    setMesaRef(nome);
  }

  // Comanda da mesa inteira: uma via para cada pedido já lançado.
  async function imprimirComandasConta(conta) {
    for (const id of conta?.venda_ids || []) await imprimirComandaPedido(id);
  }

  async function salvarConfigLanchonete(config) {
    if (!podeConfigurar) throw new Error("Você não tem permissão para alterar as configurações.");
    await salvarFoodConfig(empresa.id, config);
    setFoodConfig(normalizarFoodConfig(config));
    setFoodConfigurado(true);
  }

  async function imprimirContaAberta(conta, opcoes = {}) {
    try {
      const vendas = await obterPedidosConta(empresa?.id, conta.venda_ids);
      await imprimirConta(conta, montarResumoConta(vendas), { empresa: empresa?.nome || "", ...opcoes });
      return true;
    } catch (e) {
      notificar("erro", e?.message || "Não foi possível imprimir a conta.");
      return false;
    }
  }

  useEffect(() => {
    if (!empresa?.id) return;
    let ativo = true;
    emitenteNfceAtivo(empresa.id).then((e) => { if (ativo) setNfceEmitente(e); });
    return () => { ativo = false; };
  }, [empresa?.id]);

  async function imprimirComandaPedido(vendaId) {
    try {
      const pedido = await obterPedidoCozinha(vendaId);
      if (!pedido) throw new Error("Pedido não encontrado.");
      await imprimirPedido(pedido, { empresa: empresa?.nome || "" });
    } catch (e) {
      notificar("erro", e?.message || "Não foi possível imprimir a comanda.");
    }
  }

  async function confirmarFecharContaCaixa(pagamento) {
    if (!contaFechar) return;
    setFechandoConta(true);
    try {
      const ok = await fecharContaAberta(contaFechar, pagamento);
      if (ok !== false) setContaFechar(null);
    } finally {
      setFechandoConta(false);
    }
  }

  async function fecharContaAberta(conta, { formaPagamento, valorRecebido: recebido, imprimirComprovante = false }) {
    try {
      // Busca os itens antes de fechar: depois do fechamento a conta some da lista.
      const vendasConta = imprimirComprovante ? await obterPedidosConta(empresa?.id, conta.venda_ids).catch(() => null) : null;
      const r = await fecharConta({
        organizacaoId: empresa?.id,
        tipo: conta.tipo,
        ref: conta.ref,
        formaPagamento,
        valorRecebido: recebido,
      });
      const trocoConta = Number(r?.troco || 0);
      notificar("sucesso", `${rotuloConta(conta)} fechada: ${fmtBRL(r?.total ?? conta.total)}${trocoConta > 0 ? ` · troco ${fmtBRL(trocoConta)}` : ""}.`);
      if (imprimirComprovante && vendasConta) {
        imprimirConta(conta, montarResumoConta(vendasConta), {
          empresa: empresa?.nome || "",
          pagamento: { forma: formaPagamento, recebido: recebido ?? null, troco: trocoConta },
        }).catch(() => notificar("erro", "Conta fechada, mas não foi possível imprimir o comprovante."));
      }
      if (nfceEmitente && conta.venda_ids?.length) {
        setNfceVenda({ ids: conta.venda_ids, total: r?.total ?? conta.total, titulo: rotuloConta(conta) });
      }
      await carregarContas();
      carregarDados();
      return true;
    } catch (e) {
      notificar("erro", e?.message || "Não foi possível fechar a conta.");
      return false;
    }
  }

  // --- AÇÕES PDV ---
  const categoriasGrade = useMemo(() => {
    const lista = categoriasDosProdutos(produtos);
    if (lista.length && produtos.some((p) => !String(p?.categoria || "").trim())) lista.push(SEM_CATEGORIA);
    return lista;
  }, [produtos]);
  const produtosFiltrados = useMemo(
    () => ordenarProdutosPdv(filtrarPorCategoria(filtrarProdutos(produtos, busca), categoriaFiltro), ordemGrade, rankingVendas),
    [produtos, busca, categoriaFiltro, ordemGrade, rankingVendas],
  );
  const totais = useMemo(() => calcularTotais(carrinho, desconto), [carrinho, desconto]);
  const ehDelivery = modalidade === "delivery";
  const taxaDelivery = ehDelivery ? normalizarTaxaEntrega(taxaEntrega) : 0;
  // Delivery: o total cobrado inclui a taxa de entrega (o servidor soma igual, 042).
  const totalCarrinho = totalComTaxa(totais.total, taxaDelivery);
  const cupom = cupomEfetivo(cupomEscolha, { nfceAtivo: !!nfceEmitente });

  useEffect(() => {
    setCupomEscolha(lerCupomSalvo(empresa?.id));
  }, [empresa?.id]);

  function escolherCupom(valor) {
    setCupomEscolha(valor);
    salvarCupom(empresa?.id, valor);
  }
  const totalItens = carrinho.reduce((acc, item) => acc + Number(item.qtd || 0), 0);
  const troco = calcularTroco(totalCarrinho, valorRecebido);

  function notificar(tipo, mensagem) {
    setFeedback({ tipo, mensagem });
  }

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4200);
    return () => clearTimeout(timer);
  }, [feedback]);

  const adicionarAoCarrinho = (produto, quantidade = qtdInput, opcoesPayload = null) => {
    if (!produto) return;
    const controlarEstoque = produtoControlaEstoque(produto);
    const quantidadeNoCarrinho = carrinho
      .filter(item => item.id === produto.id)
      .reduce((acc, item) => acc + Number(item.qtd || 0), 0);
    const validacao = validarQuantidade(produto, quantidade, quantidadeNoCarrinho, controlarEstoque);
    if (!validacao.ok) {
      notificar("erro", validacao.mensagem);
      return;
    }
    const preco = Number(opcoesPayload ? opcoesPayload.preco : produto.preco);
    if (!Number.isFinite(preco) || preco < 0) {
      notificar("erro", "Produto com preço inválido. Revise o cadastro.");
      return;
    }

    const observacao = opcoesPayload?.observacao || "";
    const cartKey = opcoesPayload?.chave || chaveItemCarrinho(produto.id, opcoesPayload?.selecao, observacao);
    const itemExistente = carrinho.find(item => (item.cartKey || item.id) === cartKey);

    if (itemExistente) {
      setCarrinho(prev => prev.map(item =>
        (item.cartKey || item.id) === cartKey ? { ...item, qtd: item.qtd + validacao.quantidade } : item
      ));
    } else {
      setCarrinho(prev => [...prev, {
        id: produto.id,
        cartKey,
        nome: produto.nome,
        codigo: produto.codigo,
        img_url: produto.imagemurl || produto.img_url,
        preco,
        estoque: Number(produto.estoque || 0),
        controlarEstoque,
        qtd: validacao.quantidade,
        selecao: opcoesPayload?.selecao || null,
        opcoes: opcoesPayload?.opcoes || null,
        resumo: opcoesPayload?.resumo || "",
        observacoes: observacao,
      }]);
    }
    setBusca("");
    setQtdInput(1);
    searchInputRef.current?.focus();
  };

  const adicionarProduto = (produto) => {
    if (!produto) return;
    if (produtoTemOpcoes(produto)) {
      if (foodDisponivel) setProdutoInline(produto);
      else setProdutoOpcoesPendente(produto);
      return;
    }
    adicionarAoCarrinho(produto);
  };

  const removerDoCarrinho = (cartKey) => {
    setCarrinho(prev => prev.filter(item => (item.cartKey || item.id) !== cartKey));
  };

  const alterarQuantidade = (cartKey, novaQtd) => {
    const item = carrinho.find(i => (i.cartKey || i.id) === cartKey);
    if (!item) return;
    const qtd = Math.floor(Number(novaQtd));
    if (!Number.isFinite(qtd) || qtd < 1) {
      notificar("erro", "Informe uma quantidade válida.");
      return;
    }
    if (item.controlarEstoque !== false) {
      const outrasQuantidades = carrinho
        .filter(i => i.id === item.id && (i.cartKey || i.id) !== cartKey)
        .reduce((acc, i) => acc + Number(i.qtd || 0), 0);
      const estoque = Number(item.estoque || 0);
      if (outrasQuantidades + qtd > estoque) {
        notificar("erro", `Estoque insuficiente. Disponível: ${Math.max(0, estoque - outrasQuantidades)} un.`);
        return;
      }
    }
    setCarrinho(prev => prev.map(i => (i.cartKey || i.id) === cartKey ? { ...i, qtd } : i));
  };

  const limparCarrinho = () => {
    if (!carrinho.length) return;
    setCarrinho([]);
    setDesconto("");
    setValorRecebido("");
    setPixCode("");
    notificar("sucesso", "Carrinho limpo.");
  };

  const selecionarPagamento = (forma) => {
    setMetodoPagamento(forma);
    if (forma === "dinheiro" && !valorRecebido.trim()) {
      setValorRecebido(totalCarrinho.toFixed(2));
    }
  };

  const buscarNoCampo = () => {
    if (!busca.trim()) {
      searchInputRef.current?.focus();
      return;
    }
    const porCodigo = encontrarProdutoPorCodigo(produtos, busca);
    if (porCodigo) {
      adicionarProduto(porCodigo);
      return;
    }
    if (produtosFiltrados.length === 1) {
      adicionarProduto(produtosFiltrados[0]);
      return;
    }
    if (produtosFiltrados.length === 0) {
      notificar("erro", "Nenhum produto encontrado.");
    } else {
      notificar("erro", "Busca ambígua. Selecione um produto da lista.");
    }
  };

  const rotuloTipoPix = TIPOS_CHAVE_PIX.find((t) => t.id === empresa?.pix_tipo)?.label || "";

  useEffect(() => {
    if (metodoPagamento === 'pix' && totalCarrinho > 0 && empresa?.chave_pix) {
       setPixCode(gerarPixCopiaECola({
         chave: empresa.chave_pix,
         tipo: empresa.pix_tipo || null,
         nome: empresa.pix_titular || empresa.nome,
         cidade: empresa.cidade,
         txid: `PDV${Date.now().toString().slice(-4)}`,
         valor: totalCarrinho,
       }));
    } else setPixCode("");
  }, [metodoPagamento, totalCarrinho, empresa]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (produtoOpcoesPendente || senhaInfo || contasOpen) return;
      if (e.key === 'Escape') {
        if (confirmarVendaOpen) setConfirmarVendaOpen(false);
        else if (produtoInline) setProdutoInline(null);
        else if (carrinhoAberto) setCarrinhoAberto(false);
        return;
      }
      if (tela !== 'pdv') return;
      if (e.key === 'F2') {
        e.preventDefault();
        setCatalogoAberto(true);
        setTimeout(() => { searchInputRef.current?.focus(); searchInputRef.current?.select(); }, 0);
      }
      if (e.key === 'F3') {
        e.preventDefault();
        qtdInputRef.current?.focus();
        qtdInputRef.current?.select();
      }
      if (e.key === 'F5' || e.key === 'F8') {
        e.preventDefault();
        if (!processando) abrirConfirmacao();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tela, confirmarVendaOpen, carrinhoAberto, processando, carrinho, totalCarrinho, metodoPagamento, valorRecebido, totais.desconto, produtoOpcoesPendente, senhaInfo, contasOpen, modalidade, mesaRef, comandaRef, lancaNaConta, produtoInline]);

  function abrirConfirmacao() {
    if (carrinho.length === 0) {
      notificar("erro", "Carrinho vazio.");
      return;
    }
    if (!validarReferenciaConta()) return;
    if (!lancaNaConta && metodoPagamento === 'dinheiro' && valorRecebido.trim()) {
      const recebido = parseValorMonetario(valorRecebido);
      if (recebido < totalCarrinho) {
        notificar("erro", "Valor recebido menor que o total da venda.");
        return;
      }
    }
    setConfirmarVendaOpen(true);
  }

  function validarReferenciaConta() {
    if (modalidade === "mesa" && !mesaRef) {
      notificar("erro", "Selecione a mesa.");
      return false;
    }
    if (modalidade === "comanda" && !validarComandaRef(comandaRef)) {
      notificar("erro", "Informe o número da comanda (1 a 20 caracteres).");
      return false;
    }
    if (modalidade === "delivery") return validarDadosDelivery();
    return true;
  }

  function validarDadosDelivery() {
    const r = validarClienteDelivery({ nome: clienteNome, telefone: clienteTelefone, endereco: clienteEndereco });
    if (!r.ok) {
      notificar("erro", r.mensagem);
      document.getElementById("cliente-delivery")?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      return false;
    }
    return true;
  }

  async function buscarSenhaChamada(vendaId) {
    try {
      const { data, error } = await supabase.from('vendas').select('senha_chamada').eq('id', vendaId).maybeSingle();
      if (error) return null; // coluna ausente (migration 026 não aplicada)
      return data?.senha_chamada ?? null;
    } catch {
      return null;
    }
  }

  async function executarVenda({ pagarDepois = false } = {}) {
    if (vendaEmAndamentoRef.current || processando) return;
    if (carrinho.length === 0) {
      notificar("erro", "Carrinho vazio.");
      return;
    }
    const cli = dadosClientePedido({ nome: clienteNome, telefone: clienteTelefone, observacao: obsPedido });
    if (ehDelivery && !validarDadosDelivery()) return;
    if (pagarDepois && !ehDelivery && !cli.nome) {
      notificar("erro", "Para pagar na retirada, informe o nome do cliente.");
      return;
    }
    const naConta = lancaNaConta || pagarDepois;
    if (!pagarDepois && !validarReferenciaConta()) return;
    if (!naConta && metodoPagamento === 'dinheiro' && valorRecebido.trim()) {
      if (parseValorMonetario(valorRecebido) < totalCarrinho) {
        notificar("erro", "Valor recebido menor que o total da venda.");
        return;
      }
    }

    vendaEmAndamentoRef.current = true;
    setProcessando(true);
    try {
      const payloadBase = montarPayloadVendaPdv({
        organizacaoId: empresa?.id,
        carrinho,
        desconto: totais.desconto,
        formaPagamento: metodoPagamento,
        parcelas: metodoPagamento === "credito" ? parcelas : 1,
        valorRecebido: !naConta && metodoPagamento === "dinheiro" ? valorRecebido : null,
        unidadeId: unidadeId || null,
        idempotencyKey: "pdv-assinatura",
      });
      if (modalidade !== "pdv") {
        payloadBase.modalidade = modalidade;
        if (modalidade === "mesa") payloadBase.mesa_ref = mesaRef;
        if (modalidade === "comanda") payloadBase.comanda_ref = String(comandaRef).trim();
        if (lancaNaConta) {
          payloadBase.confirmar_pagamento = false;
          delete payloadBase.valor_recebido;
        }
        if (cli.nome) payloadBase.cliente = cli.nome;
        if (cli.telefone) payloadBase.telefone = cli.telefone;
        const obs = [pagarDepois ? `${labelModalidade(modalidade)} · ${ehDelivery ? "paga na entrega" : "paga na retirada"}` : null, cli.observacao || null].filter(Boolean).join(" · ");
        if (obs) payloadBase.observacoes = obs;
        if (pagarDepois) {
          // 040: continua Balcão/Para viagem (com senha); o servidor tira o pagamento,
          // manda para a cozinha e guarda o nome para Contas abertas.
          payloadBase.confirmar_pagamento = false;
          delete payloadBase.valor_recebido;
        }
        if (ehDelivery) {
          // 042: o servidor exige nome/telefone/endereço, soma a taxa e decide o pagamento.
          payloadBase.endereco = String(clienteEndereco).replace(/\s+/g, " ").trim().slice(0, 300);
          payloadBase.taxa_entrega = taxaDelivery;
          payloadBase.pagar_na_entrega = pagarDepois;
          if (pagarDepois && metodoPagamento === "dinheiro" && valorRecebido.trim()) {
            payloadBase.troco_para = parseValorMonetario(valorRecebido);
          }
        }
      }
      const assinatura = JSON.stringify({ ...payloadBase, idempotency_key: "" });
      const chave = vendaIdempotenciaRef.current.assinatura === assinatura
        ? vendaIdempotenciaRef.current.chave
        : gerarChaveIdempotencia("pdv");
      vendaIdempotenciaRef.current = { assinatura, chave };

      const criar = ehDelivery ? criarPedidoDeliveryCaixa : pagarDepois ? criarPedidoPagarNaRetirada : criarPedidoUnificado;
      const pedido = await criar({
        ...payloadBase,
        idempotency_key: chave,
      });
      vendaIdempotenciaRef.current = { assinatura: "", chave: "" };

      const vendaPaga = !pagarDepois && !lancaNaConta;
      const dadosComprovante = vendaPaga && cupom === "comprovante"
        ? {
            carrinho: [...carrinho],
            totais: { desconto: totais.desconto, taxa_servico: taxaDelivery, total: pedido.total ?? totalCarrinho },
            forma: metodoPagamento,
            recebido: metodoPagamento === "dinheiro" && valorRecebido.trim() ? parseValorMonetario(valorRecebido) : null,
          }
        : null;
      const imprimirComprovante = (rotulo) => {
        if (!dadosComprovante) return;
        const c = montarComprovanteVenda({ ...dadosComprovante, titulo: rotulo });
        imprimirConta(c.conta, c.resumo, { empresa: empresa?.nome || "", pagamento: c.pagamento })
          .catch(() => notificar("erro", "Venda feita, mas não foi possível imprimir o comprovante."));
      };

      setCarrinho([]);
      setDesconto("");
      setValorRecebido("");
      setPixCode("");
      setClienteNome("");
      setClienteTelefone("");
      setClienteEndereco("");
      setObsPedido("");
      setConfirmarVendaOpen(false);
      setCarrinhoAberto(false);
      const vendaId = pedido.venda_id || pedido.id;
      const numero = numeroPedido(vendaId);
      // Pedido que vai para a cozinha (balcão, viagem, mesa, comanda, delivery) pode sair já com a comanda impressa.
      if (pedidoDeCliente && imprimirComanda) imprimirComandaPedido(vendaId);
      if (cupom === "nfce" && nfceEmitente && vendaPaga) {
        setNfceVenda({ ids: [vendaId], total: pedido.total ?? totais.total, titulo: `Pedido ${numero}` });
      }
      if (ehDelivery) {
        const pagoNaEntrega = pagarDepois;
        if (!pagoNaEntrega) imprimirComprovante(`Delivery · ${cli.nome} · pedido ${numero}`);
        setSenhaInfo({
          empresa: empresa?.nome || "",
          vendaId,
          senha: null,
          titulo: `Delivery · ${cli.nome} · pedido ${numero}`,
          subtitulo: pagoNaEntrega
            ? `Enviado para a cozinha. Cobrar ${fmtBRL(pedido.total ?? totalCarrinho)} na entrega${payloadBase.troco_para ? ` (troco para ${fmtBRL(payloadBase.troco_para)})` : ""}. Acompanhe e receba em Pedidos.`
            : "Pago e enviado para a cozinha. Acompanhe a entrega em Pedidos.",
        });
        await carregarDados();
      } else if (pagarDepois) {
        const senha = pedido.senha_chamada ?? (await buscarSenhaChamada(vendaId));
        setSenhaInfo({
          empresa: empresa?.nome || "",
          vendaId,
          senha,
          titulo: `${labelModalidade(modalidade)} · ${cli.nome} · paga na retirada`,
          subtitulo: `Pedido ${numero} enviado para a cozinha. Na retirada, cobre em Contas abertas → ${labelModalidade(modalidade)} · ${refContaRetirada(cli.nome)} → Fechar conta.`,
        });
        await carregarDados();
        carregarContas();
      } else if (lancaNaConta) {
        carregarContas();
        const ref = modalidade === "mesa" ? mesaRef : String(comandaRef).trim();
        setComandaRef("");
        setSenhaInfo({
          empresa: empresa?.nome || "",
          vendaId,
          senha: null,
          titulo: `Lançado na ${modalidade === "mesa" ? "mesa" : "comanda"} ${ref}`,
          subtitulo: `Pedido ${numero} enviado para a cozinha. O pagamento é feito ao fechar a conta.`,
        });
        await carregarDados();
      } else if (modalidade === "consumo_local" || modalidade === "retirada") {
        const senha = pedido.senha_chamada ?? (await buscarSenhaChamada(vendaId));
        imprimirComprovante([labelModalidade(modalidade), cli.nome || null, senha ? `senha ${String(senha).padStart(3, "0")}` : `pedido ${numero}`].filter(Boolean).join(" · "));
        setSenhaInfo({
          empresa: empresa?.nome || "",
          vendaId,
          senha,
          titulo: `${labelModalidade(modalidade)}${cli.nome ? ` · ${cli.nome}` : ""} · pedido ${numero}`,
          subtitulo: senha ? "Chame o cliente por esta senha quando o pedido ficar pronto." : "Pedido pago e enviado para a cozinha.",
        });
        await carregarDados();
      } else {
        imprimirComprovante(`Venda ${numero}`);
        await carregarDados();
        notificar("sucesso", `Venda ${numero} finalizada com sucesso.`);
      }
    } catch (e) {
      notificar("erro", e.message || "Não foi possível finalizar a venda.");
    } finally {
      vendaEmAndamentoRef.current = false;
      setProcessando(false);
    }
  }

  async function aceitarPedidoOnline(pedido) {
    if (!confirm("Confirmar pagamento, aceitar o pedido e baixar o estoque?")) return;
    try {
      const atualizado = await aceitarPedidoOnlineService(pedido.id);
      await carregarDados();
      notificar(
        "sucesso",
        atualizado?.existente
          ? "Pedido já havia sido aceito."
          : "Pedido aceito, pagamento confirmado e estoque baixado.",
      );
    } catch (e) {
      notificar("erro", e.message || "Não foi possível aceitar o pedido.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070b12] font-sans text-slate-600 dark:text-slate-100 transition-colors duration-300">
      <BarraTelaCheia titulo={modoCaixa ? "Caixa" : "Ponto de venda"} />

      {/* MENU LATERAL COMPACTO */}
      {!menuOculto && (
      <aside className="fixed left-0 top-12 bottom-0 z-40 max-md:hidden w-[76px] flex-col items-center gap-2 border-r border-slate-200 bg-white py-4 dark:border-slate-800/80 dark:bg-[#0b111b] md:flex">
        {navItens.map((itemNav) => {
          const { id, label, Icone } = itemNav;
          const ativo = tela === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => irPara(id)}
              title={label}
              className={`relative flex w-14 flex-col items-center gap-1 rounded-xl py-2.5 text-[10px] font-bold transition-all ${
                ativo
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800/70 dark:hover:text-slate-200"
              }`}
            >
              <Icone size={20} />
              {label}
              {id === "pedidos" && pedidosOnline.length > 0 && (
                <span className="absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                  {pedidosOnline.length}
                </span>
              )}
              {ativo && <span className="absolute -left-2.5 h-6 w-1 rounded-r-full bg-emerald-500" />}
            </button>
          );
        })}
        {podeConfigurar && (
          <button
            type="button"
            onClick={() => setModalConfigOpen(true)}
            title={modoCaixa ? "Ajustes do caixa" : "Ajustes do PDV"}
            aria-label={modoCaixa ? "Ajustes do caixa" : "Ajustes do PDV"}
            className="mt-auto flex w-14 flex-col items-center gap-1 rounded-xl py-2.5 text-[10px] font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800/70 dark:hover:text-slate-200"
          >
            <Settings size={20} />
            Ajustes
          </button>
        )}
      </aside>
      )}

      {/* NAVEGAÇÃO INFERIOR (MOBILE) */}
      {!menuOculto && (
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800/80 dark:bg-[#0b111b]/95" style={{ gridTemplateColumns: `repeat(${navItens.length + (podeConfigurar ? 1 : 0)}, minmax(0, 1fr))` }}>
        {navItens.map((itemNav) => {
          const { id, label, Icone } = itemNav;
          const ativo = tela === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => irPara(id)}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold transition-colors ${
                ativo ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"
              }`}
            >
              <Icone size={19} />
              {label}
              {id === "pedidos" && pedidosOnline.length > 0 && (
                <span className="absolute right-3 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                  {pedidosOnline.length}
                </span>
              )}
              {ativo && <span className="absolute inset-x-4 top-0 h-0.5 rounded-b bg-emerald-500" />}
            </button>
          );
        })}
        {podeConfigurar && (
        <button
          type="button"
          onClick={() => setModalConfigOpen(true)}
          className="flex flex-col items-center gap-1 py-2.5 text-[9px] font-bold text-slate-400 transition-colors dark:text-slate-500"
        >
          <Settings size={19} />
          Ajustes
        </button>
        )}
      </nav>
      )}

      <div className={menuOculto ? "pt-12" : "pb-20 pt-12 md:pb-0 md:pl-[76px]"}>

      {/* --- TELA 1: DASHBOARD --- */}
      {tela === 'dashboard' && (
          <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in">
              <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-4">Visão Geral</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Faturamento Hoje</p><h3 className="text-2xl font-black text-emerald-600">{fmtBRL(kpis.hoje)}</h3></div>
                      <div className="bg-emerald-100 p-3 rounded-full text-emerald-600"><DollarSign size={24}/></div>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Pedidos Pendentes</p><h3 className="text-2xl font-black text-blue-600">{kpis.pedidosPendentes}</h3></div>
                      <div className="bg-blue-100 p-3 rounded-full text-blue-600"><Bell size={24}/></div>
                  </div>
                   <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Estoque Baixo</p><h3 className="text-2xl font-black text-red-500">{kpis.estoqueBaixo}</h3></div>
                      <div className="bg-red-100 p-3 rounded-full text-red-600"><AlertTriangle size={24}/></div>
                  </div>
                   <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Total Produtos</p><h3 className="text-2xl font-black text-slate-700 dark:text-slate-200">{produtos.length}</h3></div>
                      <div className="bg-slate-100 dark:bg-slate-700 p-3 rounded-full text-slate-600 dark:text-slate-300"><Package size={24}/></div>
                  </div>
              </div>

              {podeConfigurar && empresa?.id && <PainelGestor organizacaoId={empresa.id} />}

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                      <h3 className="font-bold text-lg text-slate-700 dark:text-slate-200">Últimas Vendas</h3>
                      <button onClick={carregarDados} className="text-blue-600 text-sm font-bold hover:underline">Atualizar</button>
                  </div>
                  <table className="w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase font-bold">
                          <tr><th className="p-4">ID</th><th className="p-4">Cliente</th><th className="p-4">Origem</th><th className="p-4">Valor</th><th className="p-4">Status</th><th className="p-4">Ações</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                          {ultimasVendas.map(v => (
                              <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                  <td className="p-4 text-xs font-mono text-slate-400 dark:text-slate-500">{numeroPedido(v.id)}</td>
                                  <td className="p-4 font-bold text-slate-700 dark:text-slate-200">{v.cliente || "Consumidor"}</td>
                                  <td className="p-4"><span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${v.origem==='online'?'bg-blue-100 text-blue-700':'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>{v.origem}</span></td>
                                  <td className="p-4 font-bold text-emerald-600">{fmtBRL(v.total)}</td>
                                  <td className="p-4 text-xs">{(() => { const st = rotuloStatusVenda(v); return <span className={`inline-flex items-center gap-1 font-bold ${TOM_STATUS[st.tom]}`}>{st.tom === 'ok' && <CheckCircle size={12}/>}{st.label}</span>; })()}</td>
                                  <td className="p-4">
                                      {v.status === 'concluida' && nfceEmitente && (
                                          <button onClick={() => setNfceVenda({ ids: [v.id], total: v.total, titulo: `Pedido ${numeroPedido(v.id)}` })} title="Emitir NFC-e (cupom fiscal)" className="text-sky-600 hover:bg-sky-50 p-1.5 rounded text-[10px] font-black">
                                              NFC-e
                                          </button>
                                      )}
                                      {v.status === 'concluida' && (
                                          <button onClick={() => setNotaParaEmitir(v)} title="Emitir NFS-e" className="text-emerald-500 hover:bg-emerald-50 p-1.5 rounded">
                                              <ReceiptText size={16}/>
                                          </button>
                                      )}
                                  </td>
                              </tr>
                          ))}
                          {ultimasVendas.length === 0 && <tr><td colSpan="6" className="p-8 text-center text-slate-400 dark:text-slate-500">Nenhuma venda registrada ainda.</td></tr>}
                      </tbody>
                  </table>
              </div>
          </div>
      )}

      {/* --- TELA 2: PDV (FRENTE DE CAIXA) --- */}
      {tela === 'pdv' && (
         <div className={`flex flex-col overflow-hidden lg:flex-row ${menuOculto ? "h-[calc(100dvh-3rem)]" : "h-[calc(100dvh-8rem)] md:h-[calc(100dvh-3rem)]"}`}>
             <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
                 <div className="border-b border-slate-200 bg-white px-4 py-4 dark:border-slate-800/80 dark:bg-[#0b111b] md:px-6">
                     <div className="flex flex-wrap items-center justify-between gap-3">
                         <div className="flex items-center gap-3">
                             <button
                                 type="button"
                                 onClick={alternarMenu}
                                 aria-label={menuOculto ? "Mostrar menu" : "Esconder menu"}
                                 title={menuOculto ? "Mostrar menu" : "Esconder menu"}
                                 className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                             >
                                 {menuOculto ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
                             </button>
                             <div>
                                 <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">{modoCaixa ? "Caixa" : "Ponto de venda"}</p>
                                 <h1 className="mt-0.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white">Frente de caixa</h1>
                             </div>
                         </div>
                         <div className="flex flex-wrap items-center gap-2">
                             <ControleCaixa organizacaoId={empresa?.id} />
                             {contasHabilitadas && (
                                 <button
                                     type="button"
                                     onClick={() => { setContasOpen(true); carregarContas(); }}
                                     className="flex min-h-[40px] items-center gap-2 rounded-xl border border-emerald-500/30 bg-white px-3 text-xs font-black text-emerald-700 shadow-sm hover:bg-emerald-50 dark:bg-transparent dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                                     title="Mesas e comandas com conta aberta"
                                 >
                                     <ReceiptText size={16} />
                                     Contas abertas
                                     <span className={`min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] ${contas.length ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}`}>{contas.length}</span>
                                 </button>
                             )}
                             <div className="max-sm:hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 sm:flex">
                                 <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                                 Operação online
                             </div>
                         </div>
                     </div>

                     <TipoPedidoBar modalidades={modalidadesPdv} valor={modalidade} onChange={setModalidade} disabled={processando} />

                     {foodDisponivel && modalidadesPdv.includes("mesa") && (
                         <MesasFaixa mesas={mesas} contas={contas} valor={naMesa ? mesaRef : ""} onChange={escolherMesa} disabled={processando} carregando={carregandoMesas} />
                     )}

                     {foodDisponivel && (
                         <button
                             type="button"
                             onClick={() => setCatalogoAberto((v) => !v)}
                             aria-expanded={catalogoVisivel}
                             className={`mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-sm font-black transition-colors ${catalogoAberto
                                 ? "border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                 : "border border-dashed border-emerald-500/60 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/15"}`}
                         >
                             <UtensilsCrossed size={17} aria-hidden="true" />
                             {catalogoAberto ? "Esconder cardápio" : "Abrir cardápio para adicionar itens"}
                         </button>
                     )}

                     {catalogoVisivel && produtosPizza.length > 0 && (
                         <MontadorPizza produtos={produtosPizza} disabled={processando} onAdicionar={(payload) => adicionarAoCarrinho(payload.produto, 1, payload)} />
                     )}

                     {produtoInline && (
                         <PainelOpcoesInline
                             key={produtoInline.id}
                             produto={produtoInline}
                             disabled={processando}
                             onCancelar={() => { setProdutoInline(null); searchInputRef.current?.focus(); }}
                             onAdicionar={(payload) => { adicionarAoCarrinho(payload.produto, qtdInput, payload); setProdutoInline(null); }}
                         />
                     )}

                     {catalogoVisivel && (<>
                     <div className="mt-4 flex gap-2.5">
                         <div className="w-[84px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/70">
                             <label className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-slate-400">
                                 Qtd <kbd className="rounded border border-slate-300 px-1 text-[8px] dark:border-slate-700">F3</kbd>
                             </label>
                             <input
                                 ref={qtdInputRef}
                                 type="number"
                                 min="1"
                                 inputMode="numeric"
                                 className="mt-1 w-full bg-transparent text-center text-xl font-black text-slate-900 outline-none dark:text-white"
                                 value={qtdInput}
                                 onChange={e => setQtdInput(e.target.value)}
                             />
                         </div>
                         <div className="relative flex-1">
                             <ScanLine size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400" />
                             <input
                                 ref={searchInputRef}
                                 className="h-full min-h-[58px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-24 text-base font-medium text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-900/70 dark:text-white"
                                 placeholder="Buscar produto"
                                 aria-label="Buscar por nome, código ou código de barras"
                                 value={busca}
                                 onChange={e => setBusca(e.target.value)}
                                 onKeyDown={e => {
                                     if (e.key === 'Enter') {
                                         e.preventDefault();
                                         buscarNoCampo();
                                     }
                                 }}
                             />
                             <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                                 {busca && (
                                     <button
                                         type="button"
                                         onClick={() => { setBusca(""); searchInputRef.current?.focus(); }}
                                         className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
                                         title="Limpar busca"
                                     >
                                         <X size={16} />
                                     </button>
                                 )}
                                 <kbd className="max-sm:hidden rounded-md border border-slate-300 px-1.5 py-0.5 text-[9px] font-bold text-slate-400 dark:border-slate-700 sm:block">F2</kbd>
                             </div>
                         </div>
                     </div>

                     <div className="mt-2.5 flex items-center justify-between gap-3 text-[10px] font-semibold text-slate-400">
                         <span>{produtosFiltrados.length} produto(s) encontrado(s)</span>
                         <span className="max-sm:hidden sm:inline">Leitor de código: pressione Enter para adicionar</span>
                     </div>

                     {produtos.length > 0 && (
                         <div className="mt-3 flex items-center gap-2">
                             <div className={`-mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]${categoriasGrade.length ? "" : " invisible"}`} role="group" aria-label="Filtrar por categoria">
                                 {["", ...categoriasGrade].map((cat) => {
                                     const ativo = categoriaFiltro === cat;
                                     return (
                                         <button
                                             key={cat || "todas"}
                                             type="button"
                                             onClick={() => setCategoriaFiltro(cat)}
                                             aria-pressed={ativo}
                                             className={`min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-bold transition-colors ${
                                                 ativo
                                                     ? "border-emerald-500 bg-emerald-500 text-white"
                                                     : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
                                             }`}
                                         >
                                             {cat || "Todos"}
                                         </button>
                                     );
                                 })}
                             </div>
                             <select
                                 value={ordemGrade}
                                 onChange={(e) => setOrdemGrade(e.target.value)}
                                 className="min-h-[34px] shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-600 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300"
                                 aria-label="Ordenar produtos"
                             >
                                 <option value="nome">A–Z</option>
                                 <option value="mais_vendidos">Mais vendidos</option>
                             </select>
                         </div>
                     )}
                     </>)}
                 </div>

                 <div className="flex flex-1 lg:min-h-0 lg:overflow-hidden">
                 {!catalogoVisivel && (
                     <div className="flex flex-1 justify-center p-3 pb-24 md:p-5 lg:min-h-0 lg:pb-5">
                         {contaDaRefCaixa ? (
                             <ContaAbertaPainel
                                 className="w-full max-w-2xl"
                                 conta={contaDaRefCaixa}
                                 vendas={vendasConta}
                                 carregando={carregandoVendasConta}
                                 erro={erroVendasConta}
                                 onImprimirComanda={imprimirComandaPedido}
                                 onImprimirComandas={imprimirComandasConta}
                                 nfceAtivo={!!nfceEmitente}
                                 onImprimirConta={(c) => setContaImprimirCaixa(c)}
                                 onFecharConta={(c) => setContaFechar(c)}
                             />
                         ) : (
                             <div className="flex w-full max-w-2xl flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center dark:border-slate-800">
                                 <UtensilsCrossed size={30} className="text-slate-400" aria-hidden="true" />
                                 <p className="mt-3 font-bold text-slate-700 dark:text-slate-200">{lancaNaConta ? "Escolha a mesa ou a comanda e abra o cardápio" : "Abra o cardápio para adicionar itens"}</p>
                                 <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Os itens escolhidos aparecem no pedido. Atalho: F2.</p>
                                 <button type="button" onClick={() => setCatalogoAberto(true)} className="mt-4 flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-black text-white hover:bg-emerald-500">
                                     <UtensilsCrossed size={16} aria-hidden="true" /> Abrir cardápio
                                 </button>
                             </div>
                         )}
                     </div>
                 )}
                 {catalogoVisivel && (<>
                 <div className="flex-1 p-3 pb-24 md:p-5 lg:min-h-0 lg:overflow-y-auto lg:pb-5">
                     {loading ? (
                         <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                             {Array.from({ length: 8 }).map((_, i) => (
                                 <div key={i} className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-slate-900/60" />
                             ))}
                         </div>
                     ) : produtosFiltrados.length === 0 ? (
                         <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 text-center dark:border-slate-800">
                             <Package size={34} className="text-slate-300 dark:text-slate-700" />
                             <p className="mt-3 font-bold text-slate-600 dark:text-slate-300">Nenhum produto encontrado</p>
                             <p className="mt-1 text-xs text-slate-400">Revise a busca ou cadastre um novo item no estoque.</p>
                         </div>
                     ) : (
                         <div className="grid grid-cols-2 content-start gap-3 md:grid-cols-3 xl:grid-cols-4">
                            {produtosFiltrados.map(prod => {
                                const controlarEstoque = produtoControlaEstoque(prod);
                                const semEstoque = controlarEstoque && Number(prod.estoque) <= 0;
                                const precoExibido = produtoTemOpcoes(prod) ? precoMinimoProduto(prod) : Number(prod.preco);
                                const imagemProduto = prod.imagemurl || prod.img_url;
                                return (
                                    <div
                                        key={prod.id}
                                        onClick={() => !semEstoque && adicionarProduto(prod)}
                                         className={`group relative flex h-40 flex-col overflow-hidden rounded-2xl border bg-white transition-all dark:bg-[#0d1522] ${
                                             semEstoque
                                                 ? "cursor-not-allowed border-slate-200 opacity-55 dark:border-slate-800/70"
                                                 : "cursor-pointer border-slate-200 hover:-translate-y-0.5 hover:border-emerald-400/70 hover:shadow-xl hover:shadow-emerald-950/10 dark:border-slate-800/80 dark:hover:border-emerald-500/50"
                                         }`}
                                     >
                                         <div className={`relative flex h-[72px] items-center justify-center overflow-hidden ${imagemProduto ? "bg-gradient-to-br from-slate-100 to-slate-50 p-2 dark:from-slate-800/70 dark:to-slate-900/50" : COR_CARTAO[corCategoria(prod.categoria)]}`}>
                                            {imagemProduto ? (
                                                <img src={imagemProduto} alt={prod.nome} className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                                            ) : (
                                                <span className="text-2xl font-black tracking-tight opacity-80" aria-hidden="true">{iniciaisProduto(prod.nome)}</span>
                                            )}
                                            <span className={`absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${
                                                semEstoque
                                                    ? "bg-red-500/90 text-white"
                                                    : controlarEstoque && Number(prod.estoque) <= Number(prod.estoque_minimo || 5)
                                                        ? "bg-amber-400/95 text-amber-950"
                                                        : "bg-slate-900/75 text-white dark:bg-black/60"
                                            }`}>
                                                {semEstoque ? "Sem estoque" : controlarEstoque ? `${prod.estoque} un.` : "Disponível"}
                                            </span>
                                         </div>
                                         <div className="flex flex-1 flex-col justify-between p-2.5">
                                             <div>
                                                 <h3 className="line-clamp-2 text-xs font-bold leading-tight text-slate-800 dark:text-slate-100">{prod.nome}</h3>
                                                 <p className="mt-0.5 truncate font-mono text-[9px] text-slate-400">{prod.codigo || "sem código"}</p>
                                             </div>
                                                <div className="mt-1 flex items-end justify-between gap-2">
                                                    <div className="min-w-0">
                                                        {produtoTemOpcoes(prod) && (
                                                            <p className="text-[9px] font-bold uppercase text-slate-400">A partir de</p>
                                                        )}
                                                        <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">{fmtBRL(precoExibido)}</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={e => {
                                                            e.stopPropagation();
                                                            if (!semEstoque) adicionarProduto(prod);
                                                        }}
                                                     disabled={semEstoque}
                                                     className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-white shadow-sm transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-800"
                                                     aria-label={`Adicionar ${prod.nome}`}
                                                 >
                                                     <Plus size={15} strokeWidth={3} />
                                                 </button>
                                             </div>
                                         </div>
                                     </div>
                                 );
                             })}
                         </div>
                     )}
                 </div>
                 {contaDaRefCaixa && (
                     <ContaAbertaPainel
                         className="my-3 mr-3 hidden w-[300px] shrink-0 xl:flex"
                         conta={contaDaRefCaixa}
                         vendas={vendasConta}
                         carregando={carregandoVendasConta}
                         erro={erroVendasConta}
                         onImprimirComanda={imprimirComandaPedido}
                         onImprimirComandas={imprimirComandasConta}
                         nfceAtivo={!!nfceEmitente}
                         onImprimirConta={(c) => setContaImprimirCaixa(c)}
                         onFecharConta={(c) => setContaFechar(c)}
                     />
                 )}
                 </>)}
                 </div>
             </section>

             {carrinhoAberto && (
                 <div
                     className="fixed inset-0 top-12 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
                     onClick={() => setCarrinhoAberto(false)}
                 />
             )}

             <aside className={`fixed bottom-0 right-0 top-12 z-50 flex w-[94vw] max-w-[420px] flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 dark:border-slate-800/80 dark:bg-[#0b111b] lg:static lg:z-auto lg:w-[390px] lg:max-w-none lg:translate-x-0 lg:shadow-none ${carrinhoAberto ? "translate-x-0" : "translate-x-full lg:translate-x-0"}`}>
                 <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800/80">
                     <div className="flex items-center gap-2.5">
                         <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                             <ShoppingCart size={18} />
                         </div>
                         <div>
                             <h2 className="text-sm font-black text-slate-900 dark:text-white">Carrinho</h2>
                             <p className="text-[10px] font-semibold text-slate-400">{totalItens} item(ns)</p>
                         </div>
                     </div>
                     <div className="flex items-center gap-1">
                         {carrinho.length > 0 && (
                             <button type="button" onClick={limparCarrinho} className="rounded-md px-2 py-1 text-[10px] font-black uppercase text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10">
                                 Limpar
                             </button>
                         )}
                         <button type="button" onClick={() => setCarrinhoAberto(false)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label="Fechar carrinho">
                             <X size={18} />
                         </button>
                     </div>
                 </div>

                 <div className="flex-1 overflow-y-auto bg-slate-50 p-3 dark:bg-[#080d16]">
                     {carrinho.length === 0 ? (
                         <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 text-center">
                             <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-200/70 text-slate-400 dark:bg-slate-800/70 dark:text-slate-600">
                                 <ShoppingBag size={26} />
                             </div>
                             <p className="mt-3 text-sm font-bold text-slate-600 dark:text-slate-300">Carrinho vazio</p>
                             <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Busque por nome, código ou leia o código de barras para iniciar a venda.</p>
                         </div>
                     ) : (
                         <div className="space-y-2">
                            {carrinho.map(item => {
                                const itemKey = item.cartKey || item.id;
                                const outrasQuantidades = carrinho
                                    .filter(i => i.id === item.id && (i.cartKey || i.id) !== itemKey)
                                    .reduce((acc, i) => acc + Number(i.qtd || 0), 0);
                                const limite = item.controlarEstoque === false
                                    ? Infinity
                                    : Math.max(0, Number(item.estoque || 0) - outrasQuantidades);
                                const detalhes = item.resumo || resumirOpcoesSalvas(item.opcoes);
                                return (
                                    <div key={itemKey} className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800/80 dark:bg-[#0d1522]">
                                        <div className="flex items-start gap-2.5">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                                                {item.img_url ? <img src={item.img_url} alt="" className="h-full w-full object-contain" /> : <Package size={18} className="text-slate-400" />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{item.nome}</p>
                                                        <p className="mt-0.5 text-[10px] text-slate-400">{fmtBRL(item.preco)} / un.</p>
                                                    </div>
                                                    <button type="button" onClick={() => removerDoCarrinho(itemKey)} className="shrink-0 rounded-md p-1 text-slate-300 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10" aria-label={`Remover ${item.nome}`}>
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                                {detalhes && (
                                                    <p className="mt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">{detalhes}</p>
                                                )}
                                                {item.observacoes && (
                                                    <p className="mt-0.5 text-[10px] leading-snug text-amber-700 dark:text-amber-400">Obs.: {item.observacoes}</p>
                                                )}
                                                <div className="mt-2 flex items-center justify-between gap-2">
                                                    <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                                                        <button type="button" onClick={() => alterarQuantidade(itemKey, item.qtd - 1)} disabled={item.qtd <= 1} className="flex h-7 w-7 items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800" aria-label={`Diminuir ${item.nome}`}>
                                                            <Minus size={12} strokeWidth={3} />
                                                        </button>
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max={Number.isFinite(limite) ? limite : undefined}
                                                            value={item.qtd}
                                                            onChange={e => alterarQuantidade(itemKey, e.target.value)}
                                                            onFocus={e => e.target.select()}
                                                            className="h-7 w-10 bg-transparent text-center text-xs font-black text-slate-800 outline-none dark:text-white"
                                                            aria-label={`Quantidade de ${item.nome}`}
                                                        />
                                                        <button type="button" onClick={() => alterarQuantidade(itemKey, item.qtd + 1)} disabled={item.qtd >= limite} className="flex h-7 w-7 items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800" aria-label={`Aumentar ${item.nome}`}>
                                                            <Plus size={12} strokeWidth={3} />
                                                        </button>
                                                    </div>
                                                    <span className="text-sm font-black text-slate-900 dark:text-white">{fmtBRL(Number(item.preco) * item.qtd)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                         </div>
                     )}
                 </div>

                 <div className="border-t border-slate-200 bg-white p-3.5 dark:border-slate-800/80 dark:bg-[#0b111b]">
                     <div className="space-y-1.5 text-xs">
                         <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                             <span>Subtotal</span>
                             <span className="font-bold text-slate-700 dark:text-slate-200">{fmtBRL(totais.subtotal)}</span>
                         </div>
                         <div className="flex items-center justify-between gap-3">
                             <label htmlFor="pdv-desconto" className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                 <Tag size={12} /> Desconto (R$)
                             </label>
                             <input
                                 id="pdv-desconto"
                                 type="text"
                                 inputMode="decimal"
                                 value={desconto}
                                 onChange={e => setDesconto(e.target.value)}
                                 placeholder="0,00"
                                 className="h-8 w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 text-right text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                             />
                         </div>
                         {totais.desconto > 0 && (
                             <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                                 <span>Desconto aplicado</span>
                                 <span className="font-bold">− {fmtBRL(totais.desconto)}</span>
                             </div>
                         )}
                         {ehDelivery && taxaDelivery > 0 && (
                             <div className="flex justify-between text-sky-700 dark:text-sky-300">
                                 <span>Taxa de entrega</span>
                                 <span className="font-bold">+ {fmtBRL(taxaDelivery)}</span>
                             </div>
                         )}
                     </div>

                     <div className="my-3 flex items-end justify-between rounded-xl border border-emerald-500/15 bg-emerald-500/10 px-3.5 py-2.5">
                         <div>
                             <p className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">{lancaNaConta ? "Total do lançamento" : "Total a pagar"}</p>
                             <p className="text-[9px] text-emerald-700/70 dark:text-emerald-400/60">{totalItens} item(ns) · {lancaNaConta ? "paga ao fechar a conta" : metodoPagamento}</p>
                         </div>
                         <span className="text-2xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">{fmtBRL(totalCarrinho)}</span>
                     </div>

                     {foodDisponivel && !foodConfigurado && podeConfigurar && (
                         <button
                             type="button"
                             onClick={() => setModalConfigOpen(true)}
                             className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-dashed border-emerald-500/40 px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                         >
                             <Store size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                             <span className="text-[11px] leading-tight text-slate-600 dark:text-slate-300">
                                 <b className="text-slate-800 dark:text-slate-100">Atende mesa, viagem ou delivery?</b> Ativar formas de atendimento
                             </span>
                             <ChevronRight size={14} className="ml-auto shrink-0 text-slate-400" />
                         </button>
                     )}

                     {ehDelivery && (
                         <ClienteDelivery
                             organizacaoId={empresa?.id}
                             nome={clienteNome} onNome={setClienteNome}
                             telefone={clienteTelefone} onTelefone={setClienteTelefone}
                             endereco={clienteEndereco} onEndereco={setClienteEndereco}
                             observacao={obsPedido} onObservacao={setObsPedido}
                             taxa={taxaEntrega} onTaxa={setTaxaEntrega}
                             onRepetir={repetirPedidoCliente}
                             disabled={processando}
                         />
                     )}

                     {pedidoDeCliente && !ehDelivery && (
                         <div className="mb-3 space-y-1.5 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                             <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-400">Cliente (opcional)</p>
                             <div className="grid grid-cols-2 gap-1.5">
                                 <input aria-label="Nome do cliente" placeholder="Nome para chamar" maxLength={60} value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} disabled={processando}
                                     className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                                 <input aria-label="Telefone do cliente" placeholder="Telefone" inputMode="tel" maxLength={30} value={clienteTelefone} onChange={(e) => setClienteTelefone(e.target.value)} disabled={processando}
                                     className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                             </div>
                             <input aria-label="Observação do pedido" placeholder="Observação para a cozinha (ex.: sem cebola)" maxLength={500} value={obsPedido} onChange={(e) => setObsPedido(e.target.value)} disabled={processando}
                                 className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                         </div>
                     )}

                     <SeletorModalidade
                         somenteDetalhes
                         modalidades={modalidadesPdv}
                         valor={modalidade}
                         onChange={setModalidade}
                         mesas={mesas}
                         carregandoMesas={carregandoMesas}
                         mesaRef={mesaRef}
                         onMesaRef={setMesaRef}
                         comandaRef={comandaRef}
                         onComandaRef={setComandaRef}
                         disabled={processando}
                     />

                     {contaDaRefCaixa && (
                         <button
                             type="button"
                             onClick={() => setContaImprimirCaixa(contaDaRefCaixa)}
                             disabled={processando}
                             className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                             title="Conferência da conta para levar ao cliente (não é documento fiscal)"
                         >
                             <Printer size={16} aria-hidden="true" />
                             Imprimir conta · {rotuloConta(contaDaRefCaixa)} · {Number(contaDaRefCaixa.total || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                         </button>
                     )}

                     {!lancaNaConta && (<>
                     <div className="grid grid-cols-4 gap-1.5">
                          {PAGAMENTOS.map((itemPagamento) => {
                              const { id, label, Icone } = itemPagamento;
                              return (
                                  <button
                                      key={id}
                                      type="button"
                                      onClick={() => selecionarPagamento(id)}
                                      className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[9px] font-bold transition-all ${
                                          metodoPagamento === id
                                              ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
                                              : "border-slate-200 bg-slate-50 text-slate-500 hover:border-emerald-300 hover:text-emerald-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400 dark:hover:border-emerald-500/40"
                                      }`}
                                  >
                                      <Icone size={15} />
                                      {label}
                                  </button>
                              );
                          })}
                     </div>

                     {metodoPagamento === 'pix' && pixCode && (
                         <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900/60">
                             <button type="button" onClick={() => setPixAmpliado(true)} className="shrink-0 rounded bg-white p-1" title="Ampliar QR Code Pix para o cliente">
                                 <QRCode value={pixCode} size={78} />
                             </button>
                             <div className="min-w-0 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                                 <p className="truncate font-bold text-slate-700 dark:text-slate-200">{empresa?.pix_titular || empresa?.nome}</p>
                                 {empresa?.pix_banco && <p className="truncate">{empresa.pix_banco}</p>}
                                 <p className="truncate">{rotuloTipoPix ? `${rotuloTipoPix}: ` : ""}{empresa?.chave_pix}</p>
                                 <button type="button" onClick={() => setPixAmpliado(true)} className="mt-1 font-bold text-emerald-700 hover:underline dark:text-emerald-400">Mostrar ao cliente</button>
                             </div>
                         </div>
                     )}
                     {metodoPagamento === 'pix' && totalCarrinho > 0 && !pixCode && (
                         <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                             {empresa?.chave_pix ? "A chave Pix cadastrada parece inválida; confira o tipo da chave." : "Sem chave Pix cadastrada: o QR Code não aparece."}
                             {podeConfigurar && <a href={ROTA_CONFIG_PIX} className="ml-1 font-bold underline">Configurar Pix</a>}
                         </div>
                     )}

                     {metodoPagamento === 'dinheiro' && (
                         <div className="mt-2">
                             <CalculadoraTroco compacto total={totalCarrinho} valor={valorRecebido} onChange={setValorRecebido} disabled={processando} />
                         </div>
                     )}

                     {metodoPagamento === 'credito' && (
                         <label className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                             Parcelas
                             <select
                                 value={parcelas}
                                 onChange={e => setParcelas(Number(e.target.value))}
                                 className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                             >
                                 {Array.from({ length: 12 }).map((_, i) => (
                                     <option key={i + 1} value={i + 1}>{i + 1}x</option>
                                 ))}
                             </select>
                         </label>
                     )}

                     <CupomClienteSeletor valor={cupom} onChange={escolherCupom} nfceAtivo={!!nfceEmitente} podeConfigurar={podeConfigurar} disabled={processando} />
                     </>)}

                     {pedidoDeCliente && (
                         <label className="mt-3 flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                             <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={imprimirComanda} onChange={(e) => alternarImprimirComanda(e.target.checked)} disabled={processando} />
                             {lancaNaConta ? "Imprimir comanda ao lançar" : "Imprimir comanda ao enviar"}
                         </label>
                     )}

                     <button
                         type="button"
                         onClick={abrirConfirmacao}
                         disabled={carrinho.length === 0 || processando}
                         className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-emerald-950/20 transition-all hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
                     >
                         {processando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle size={17} />}
                         {processando ? "Processando..." : modalidade === "mesa" ? "Lançar na conta" : modalidade === "comanda" ? "Lançar na comanda" : ehDelivery ? "Cobrar agora e enviar" : pedidoDeCliente ? "Enviar para a cozinha e cobrar" : "Finalizar venda"}
                         <kbd className="ml-1 rounded border border-white/25 px-1 py-0.5 text-[8px] font-bold opacity-80">F5</kbd>
                     </button>

                     {pagarRetiradaOk && (
                         <>
                             <button
                                 type="button"
                                 onClick={() => executarVenda({ pagarDepois: true })}
                                 disabled={carrinho.length === 0 || processando}
                                 className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/60 py-2.5 text-xs font-black uppercase tracking-wide text-amber-700 transition-all hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                                 title="Envia para a cozinha sem cobrar; o pagamento fica em Contas abertas com o nome do cliente"
                             >
                                 <ReceiptText size={15} /> Enviar para a cozinha · pagar na retirada
                             </button>
                             {contaMesmoNome && (
                                 <p className="mt-1 text-center text-[10px] font-semibold text-amber-700 dark:text-amber-300">Já existe conta aberta de "{contaMesmoNome.ref}": o pedido entra na mesma conta.</p>
                             )}
                         </>
                     )}

                     {ehDelivery && (
                         <button
                             type="button"
                             onClick={() => executarVenda({ pagarDepois: true })}
                             disabled={carrinho.length === 0 || processando}
                             className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/60 py-2.5 text-xs font-black uppercase tracking-wide text-sky-700 transition-all hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-500/10"
                             title="Envia para a cozinha sem cobrar; o entregador recebe e você dá baixa em Pedidos"
                         >
                             <ReceiptText size={15} /> Enviar para a cozinha · pagar na entrega
                         </button>
                     )}
                     {ehDelivery && metodoPagamento === "dinheiro" && (
                         <p className="mt-1 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">Pagar na entrega em dinheiro: o valor recebido vira "troco para" do entregador.</p>
                     )}

                     <div className="mt-2.5 flex items-center justify-center gap-3 text-[9px] font-semibold text-slate-400">
                         <span><kbd className="mr-1 rounded border border-slate-300 px-1 dark:border-slate-700">F2</kbd>buscar</span>
                         <span><kbd className="mr-1 rounded border border-slate-300 px-1 dark:border-slate-700">F3</kbd>qtd</span>
                         <span><kbd className="mr-1 rounded border border-slate-300 px-1 dark:border-slate-700">F5/F8</kbd>cobrar</span>
                     </div>
                 </div>
             </aside>

             <button
                 type="button"
                 onClick={() => setCarrinhoAberto(true)}
                 className={`fixed bottom-20 right-4 z-30 flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-xs font-black text-white shadow-xl shadow-emerald-950/30 lg:hidden ${carrinhoAberto ? "hidden" : "flex"}`}
             >
                 <ShoppingCart size={17} />
                 {totalItens > 0 ? `${totalItens} item(ns) · ${fmtBRL(totalCarrinho)}` : "Abrir carrinho"}
                 <ChevronRight size={15} />
             </button>
         </div>
      )}

      {/* --- TELA 3: PEDIDOS ONLINE --- */}
      {tela === 'pedidos' && (
          <div className="p-8 max-w-5xl mx-auto animate-in fade-in">
              <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2"><Store className="text-blue-600"/> Pedidos Online (Catálogo)</h2>
              {pedidosOnline.length === 0 ? <div className="text-center py-20 text-slate-400 dark:text-slate-500 border-2 border-dashed rounded-xl">Nenhum pedido pendente no momento.</div> : (
                  <div className="grid gap-4">
                      {pedidosOnline.map(pedido => (
                          <div key={pedido.id} className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md border-l-4 border-blue-500 animate-in slide-in-from-bottom-2">
                              <div className="flex justify-between items-start mb-4">
                                  <div>
                                      <span className="font-bold text-lg text-slate-800 dark:text-white">Pedido {numeroPedido(pedido.id)}</span>
                                      <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500 flex items-center gap-1"><Clock size={14}/> {new Date(pedido.created_at).toLocaleString()}</p>
                                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200 mt-1">{pedido.cliente} - {pedido.telefone_contato}</p>
                                      {pedido.observacoes && <p className="text-xs text-orange-600 font-bold mt-1 bg-orange-50 p-1 rounded inline-block">Obs: {pedido.observacoes}</p>}
                                  </div>
                                  <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold uppercase">Aguardando confirmação</span>
                              </div>
                              
                              {/* LISTA DE ITENS DO PEDIDO (NOVO) */}
                              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 mb-4">
                                  {pedido.venda_itens && pedido.venda_itens.length > 0 ? (
                                      <ul className="space-y-1">
                                          {pedido.venda_itens.map(item => {
                                              const detalhesItem = resumirOpcoesSalvas(item.opcoes);
                                              return (
                                              <li key={item.id} className="flex justify-between gap-3 text-sm">
                                                  <div className="min-w-0">
                                                      <span className="text-slate-700 dark:text-slate-200 font-medium">{item.qtd}x {item.nome_produto}</span>
                                                      {detalhesItem && <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">{detalhesItem}</p>}
                                                      {item.observacoes && <p className="text-[10px] leading-snug text-amber-700 dark:text-amber-400">Obs.: {item.observacoes}</p>}
                                                  </div>
                                                  <span className="shrink-0 text-slate-500 dark:text-slate-400 dark:text-slate-500 font-bold">{fmtBRL(item.subtotal)}</span>
                                              </li>
                                              );
                                          })}
                                      </ul>
                                  ) : (
                                      <p className="text-xs text-slate-400 dark:text-slate-500 italic">Detalhes dos itens não carregados.</p>
                                  )}
                              </div>

                              <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-700">
                                  <span className="font-black text-2xl text-slate-800 dark:text-white">{fmtBRL(pedido.total)}</span>
                                  <div className="flex gap-2">
                                      {/* Link do WhatsApp usando o telefone do cliente */}
                                      {pedido.telefone_contato && (
                                          <a href={`https://wa.me/55${pedido.telefone_contato.replace(/\D/g,'')}?text=Olá, vi seu pedido #${pedido.id.slice(0,4)}. Tudo certo!`} target="_blank" className="bg-green-100 text-green-700 px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm"><Send size={16}/> WhatsApp</a>
                                      )}
                                      <button onClick={()=>aceitarPedidoOnline(pedido)} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 shadow-lg flex items-center gap-2"><CheckCircle size={18}/> Aceitar pedido</button>
                                  </div>
                              </div>
                          </div>
                      ))}
                  </div>
              )}
          </div>
      )}

      {/* --- TELA 4: GESTÃO / ESTOQUE --- */}
      {tela === 'gestao' && (
          <div className="p-8 max-w-6xl mx-auto animate-in fade-in">
              <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-black text-slate-800 dark:text-white">Estoque</h2>
                  <button onClick={()=>{setProdutoEditando(null); setModalProdutoOpen(true)}} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2 items-center"><Plus size={18}/> Novo Produto</button>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <table className="w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/50 border-b"><tr><th className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Produto</th><th className="p-4 text-right text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Preço</th><th className="p-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Estoque</th><th className="p-4 text-center">Ações</th></tr></thead>
                      <tbody>
                          {produtos.map(p => (
                              <tr key={p.id} className="border-b hover:bg-slate-50 dark:bg-slate-800/50">
                                  <td className="p-4 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                      {(p.imagemurl || p.img_url) && <img src={p.imagemurl || p.img_url} className="w-8 h-8 rounded object-cover"/>}
                                      {p.nome}
                                  </td>
                                  <td className="p-4 text-right text-slate-600 dark:text-slate-300">{fmtBRL(p.preco)}</td>
                                  <td className="p-4 text-center"><span className={`px-2 py-1 rounded text-xs font-bold ${p.estoque>0?'bg-emerald-100 text-emerald-700':'bg-red-100 text-red-700'}`}>{p.estoque} un</span></td>
                                  <td className="p-4 text-center"><button onClick={()=>{setProdutoEditando(p); setModalProdutoOpen(true)}} className="text-slate-400 dark:text-slate-500 hover:text-blue-600"><Edit size={16}/></button></td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>
          </div>
      )}

      </div>

      {feedback && (
        <div className={`fixed left-1/2 top-16 z-[70] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-top-2 ${
          feedback.tipo === "erro"
            ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/80 dark:text-red-200"
            : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/80 dark:text-emerald-200"
        }`}>
          {feedback.tipo === "erro" ? <AlertTriangle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle size={18} className="mt-0.5 shrink-0" />}
          <span className="flex-1">{feedback.mensagem}</span>
          <button type="button" onClick={() => setFeedback(null)} className="shrink-0 opacity-60 hover:opacity-100" aria-label="Fechar aviso">
            <X size={15} />
          </button>
        </div>
      )}

      {/* --- MODAL DE CONFIRMAÇÃO DA VENDA --- */}
      {confirmarVendaOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => { if (!processando) setConfirmarVendaOpen(false); }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl animate-in zoom-in-95 dark:bg-[#0b111b]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800/80">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">Revisar venda</p>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  {modalidade === "mesa" ? `Lançar na mesa ${mesaRef}` : modalidade === "comanda" ? `Lançar na comanda ${String(comandaRef).trim()}` : "Confirmar finalização"}
                </h3>
                {modalidade !== "pdv" && (
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{labelModalidade(modalidade)}{clienteNome.trim() ? ` · ${clienteNome.trim()}` : ""}</p>
                )}
                {modalidade !== "pdv" && obsPedido.trim() && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Obs.: {obsPedido.trim()}</p>
                )}
              </div>
              <button type="button" onClick={() => !processando && setConfirmarVendaOpen(false)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[42vh] overflow-y-auto px-5 py-4">
              <ul className="space-y-2">
                {carrinho.map(item => (
                  <li key={item.cartKey || item.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-slate-600 dark:text-slate-300">
                      {item.qtd}x {item.nome}
                      {(item.resumo || resumirOpcoesSalvas(item.opcoes)) && (
                        <span className="block text-[10px] font-normal text-slate-400">
                          {item.resumo || resumirOpcoesSalvas(item.opcoes)}
                        </span>
                      )}
                      {item.observacoes && (
                        <span className="block text-[10px] font-normal text-amber-700 dark:text-amber-400">Obs.: {item.observacoes}</span>
                      )}
                    </span>
                    <span className="shrink-0 font-bold text-slate-800 dark:text-slate-100">{fmtBRL(Number(item.preco) * Number(item.qtd))}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5 border-t border-slate-200 px-5 py-3 text-sm dark:border-slate-800/80">
              <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>Subtotal</span><span>{fmtBRL(totais.subtotal)}</span></div>
              {totais.desconto > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><span>Desconto</span><span>- {fmtBRL(totais.desconto)}</span></div>
              )}
              {ehDelivery && taxaDelivery > 0 && (
                <div className="flex justify-between text-sky-700 dark:text-sky-300"><span>Taxa de entrega</span><span>+ {fmtBRL(taxaDelivery)}</span></div>
              )}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-bold uppercase text-slate-400">Total</span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{fmtBRL(totalCarrinho)}</span>
              </div>
              {lancaNaConta ? (
                <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  Vai para a cozinha agora; o pagamento é recebido ao fechar a conta.
                </div>
              ) : (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                <span>{PAGAMENTOS.find(p => p.id === metodoPagamento)?.label || metodoPagamento}</span>
                {metodoPagamento === "credito" && <span>{parcelas}x</span>}
                {metodoPagamento === "dinheiro" && valorRecebido.trim() && <span>Troco {fmtBRL(troco)}</span>}
              </div>
              )}
              {unidades.length > 0 && (
                <div className="mt-3">
                  <label htmlFor="pdv-unidade" className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Unidade / loja (opcional)
                  </label>
                  <select
                    id="pdv-unidade"
                    value={unidadeId}
                    onChange={(e) => setUnidadeId(e.target.value)}
                    disabled={processando}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="">Não vincular unidade</option>
                    {unidades.map((unidade) => (
                      <option key={unidade.id} value={unidade.id}>
                        {unidade.nome}{unidade.sigla ? ` (${unidade.sigla})` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Define de qual loja o estoque desta venda será baixado.
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-2 px-5 py-4">
              <button
                type="button"
                onClick={() => setConfirmarVendaOpen(false)}
                disabled={processando}
                className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={executarVenda}
                disabled={processando}
                className="flex flex-[1.4] items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-emerald-950/20 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-800"
              >
                {processando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle size={17} />}
                {processando ? (lancaNaConta ? "Lançando..." : "Finalizando...") : (lancaNaConta ? "Lançar" : "Confirmar")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL DE CONFIGURAÇÕES --- */}
      {modalConfigOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="bg-white dark:bg-slate-800 p-6 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95">
                  <div className="flex justify-between mb-4"><h3 className="font-bold text-lg">Configurações</h3><button onClick={()=>setModalConfigOpen(false)}><X size={20}/></button></div>
                  <div className="space-y-4">
                      
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded border border-slate-200 dark:border-slate-700 flex justify-between items-center">
                          <div>
                              <span className="block text-sm font-bold text-slate-700 dark:text-slate-200">Catálogo Online</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{catalogoAtivoEditavel ? "Sua loja está aberta" : "Sua loja está fechada"}</span>
                          </div>
                          <button onClick={()=>setCatalogoAtivoEditavel(!catalogoAtivoEditavel)} className={`w-12 h-6 rounded-full p-1 transition-colors ${catalogoAtivoEditavel ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                              <div className={`w-4 h-4 bg-white dark:bg-slate-800 rounded-full shadow transition-transform ${catalogoAtivoEditavel ? 'translate-x-6' : ''}`}></div>
                          </button>
                      </div>

                      <div className="rounded border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                          <span className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Pix da empresa</span>
                          {empresa?.chave_pix ? (
                            <p className="mt-1 break-all text-sm text-slate-700 dark:text-slate-200">{rotuloTipoPix ? `${rotuloTipoPix}: ` : ""}{empresa.chave_pix}{empresa?.pix_titular ? ` · ${empresa.pix_titular}` : ""}</p>
                          ) : (
                            <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">Nenhuma chave Pix cadastrada.</p>
                          )}
                          <a href={ROTA_CONFIG_PIX} className="mt-1 inline-block text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-400">{empresa?.chave_pix ? "Alterar chave, titular e banco" : "Cadastrar chave Pix"} em Pagamentos e Pix</a>
                      </div>
                      
                      {/* CORRIGIDO: Agora salva no campo 'telefone' */}
                      <div><label className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">WhatsApp / Telefone</label><input className="w-full border p-2 rounded" value={whatsappEditavel} onChange={e=>setWhatsappEditavel(e.target.value)} placeholder="55859..."/></div>
                      
                      {empresa?.id && (
                          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded border text-center">
                              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-2">Link do Catálogo</p>
                              <div className="bg-white dark:bg-slate-800 p-2 inline-block rounded border mb-2"><QRCode value={`${window.location.origin}/catalogo/${empresa.id}`} size={100}/></div>
                              <a href={`/catalogo/${empresa.id}`} target="_blank" className="block text-xs text-blue-600 font-bold underline">Abrir Link</a>
                          </div>
                      )}
                      <button onClick={async()=>{
                          if (!empresa?.id) return;
                          if (!podeConfigurar) { alert("Você não tem permissão para alterar as configurações."); return; }
                          const { data, error } = await supabase.from('organizacoes').update({
                              telefone:whatsappEditavel, 
                              catalogo_ativo: catalogoAtivoEditavel
                          }).eq('id',empresa.id).select('id');
                          if (error) { alert("Erro: " + error.message); return; }
                          if (!data || data.length === 0) {
                            alert("Você não tem permissão para alterar as configurações.");
                            return;
                          }
                          setEmpresa(prev => ({
                            ...prev,
                            telefone: whatsappEditavel,
                            catalogo_ativo: catalogoAtivoEditavel,
                          }));
                          setModalConfigOpen(false); alert("Configurações Salvas!");
                      }} className="w-full bg-slate-900 text-white py-3 rounded font-bold hover:bg-slate-800 transition-all">Salvar</button>

                      {podeConfigurar && (
                          <ConfigLanchonete config={foodConfig} disponivel={foodDisponivel} onSalvar={salvarConfigLanchonete} />
                      )}
                  </div>
              </div>
          </div>
      )}

      <SenhaChamadaModal dados={senhaInfo} onFechar={() => setSenhaInfo(null)} />
      {contaFechar && (
        <FecharContaModal conta={contaFechar} processando={fechandoConta} onCancelar={() => setContaFechar(null)} onConfirmar={confirmarFecharContaCaixa} />
      )}
      {contaImprimirCaixa && (
        <ImprimirContaModal conta={contaImprimirCaixa} onCancelar={() => setContaImprimirCaixa(null)} onImprimir={imprimirContaAberta} />
      )}
      <ContasAbertasDrawer
        aberto={contasOpen}
        contas={contas}
        carregando={carregandoContas}
        erro={erroContas}
        onFechar={() => setContasOpen(false)}
        onRecarregar={() => carregarContas()}
        onFecharConta={fecharContaAberta}
        onImprimirConta={imprimirContaAberta}
      />

      {/* --- MODAL PIX --- */}
      {pixAmpliado && pixCode && (
          <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-sm" onClick={()=>setPixAmpliado(false)}>
              <h2 className="text-white text-3xl font-bold mb-8">{fmtBRL(totalCarrinho)}</h2>
              <div className="bg-white p-4 rounded-xl shadow-2xl animate-in zoom-in"><QRCode value={pixCode} size={300} /></div>
              <p className="mt-6 text-center text-lg font-bold text-white">{empresa?.pix_titular || empresa?.nome}</p>
              {empresa?.pix_banco && <p className="text-center text-sm text-slate-300">{empresa.pix_banco}</p>}
              <p className="mt-1 text-center font-mono text-sm text-slate-300 break-all">{empresa?.chave_pix}</p>
              <p className="text-slate-400 dark:text-slate-500 mt-8 animate-pulse">Toque para fechar</p>
          </div>
      )}
      
      {/* --- MODAL NOVO/EDITAR PRODUTO (CORRIGIDO) --- */}
      {modalProdutoOpen && (
         <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
             <div className="bg-white dark:bg-slate-800 p-6 rounded-xl w-full max-w-md shadow-2xl animate-in zoom-in-95">
                 <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-white">{produtoEditando?"Editar":"Novo"} Produto</h3>
                 <form onSubmit={async(e)=>{
                     e.preventDefault();
                     const formData = new FormData(e.target);
                     
                     // Tratamento de Dados
                     const precoRaw = formData.get('preco');
                     const preco = parseFloat(precoRaw.replace(',', '.')); // Aceita virgula
                     const estoque = parseInt(formData.get('estoque') || 0);
                     const imgUrl = formData.get('img_url');

                     if (isNaN(preco)) return alert("Preço inválido");

                     const dados = {
                         nome: formData.get('nome'), 
                         preco: preco, 
                         organizacao_id: empresa.id,
                         // Lógica: Se é NOVO, insere estoque. Se é EDIÇÃO, não mexe no estoque (só via movimentação)
                         ...(produtoEditando ? {} : { estoque: estoque }), 
                         img_url: imgUrl || null // Envia null se vazio para não dar erro
                     };

                     let error = null;

                     try {
                        if(produtoEditando) {
                            const res = await supabase.from('produtos').update(dados).eq('id', produtoEditando.id);
                            error = res.error;
                        } else {
                            const res = await supabase.from('produtos').insert(dados);
                            error = res.error;
                        }

                        if(error) {
                            console.error("Erro Supabase:", error);
                            alert("Erro ao salvar: " + error.message);
                        } else {
                            setModalProdutoOpen(false); 
                            carregarDados();
                            alert("Produto salvo com sucesso!");
                        }
                     } catch (err) {
                         alert("Erro inesperado: " + err.message);
                     }
                 }} className="space-y-4">
                     
                     <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Nome do Produto</label>
                        <input name="nome" defaultValue={produtoEditando?.nome} className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none" required/>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Preço (R$)</label>
                            <input name="preco" type="number" step="0.01" defaultValue={produtoEditando?.preco} className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none" required/>
                        </div>
                        {!produtoEditando && (
                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Estoque Inicial</label>
                                <input name="estoque" type="number" className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none"/>
                            </div>
                        )}
                     </div>

                     <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">URL da Imagem (Opcional)</label>
                        <input name="img_url" defaultValue={produtoEditando?.img_url} placeholder="https://..." className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none"/>
                     </div>

                     <button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-bold transition-all shadow-lg mt-2">Salvar Produto</button>
                 </form>
                 <button onClick={()=>setModalProdutoOpen(false)} className="w-full mt-3 text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm hover:text-slate-800 dark:text-white font-bold">Cancelar</button>
             </div>
         </div>
      )}

      {nfceVenda && !senhaInfo && (
        <EmitirNfceModal
          venda={nfceVenda}
          ambiente={nfceEmitente?.nfce_ambiente}
          onFechar={() => setNfceVenda(null)}
        />
      )}

      {notaParaEmitir && empresa?.id && (
        <ModalEmitirNfse
          organizacaoId={empresa.id}
          origem="pdv"
          origemId={String(notaParaEmitir.id)}
          tomadorInicial={{ nome: notaParaEmitir.cliente || "Consumidor Final", documento: "", tipoPessoa: "juridica" }}
          servicoInicial={{ descricao: `Venda PDV ${numeroPedido(notaParaEmitir.id)}`, valor: notaParaEmitir.total }}
          onEmitido={() => carregarDados()}
          onClose={() => setNotaParaEmitir(null)}
        />
      )}

      {produtoOpcoesPendente && (
        <ModalOpcoesProduto
          key={produtoOpcoesPendente.id}
          produto={produtoOpcoesPendente}
          onClose={() => {
            setProdutoOpcoesPendente(null);
            searchInputRef.current?.focus();
          }}
          onConfirm={(payload) => {
            adicionarAoCarrinho(payload.produto, qtdInput, payload);
            setProdutoOpcoesPendente(null);
          }}
        />
      )}
    </div>
  );
}
