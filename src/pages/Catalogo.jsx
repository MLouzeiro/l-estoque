import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { ShoppingCart, Package, X, MapPin, Phone, User, MessageSquare, CheckCircle, Loader, ExternalLink, Copy, CalendarClock } from "lucide-react";
import QRCode from "react-qr-code";
import ModalOpcoesProduto from "../components/cardapio/ModalOpcoesProduto";
import {
  consultarStatusPedido,
  criarPedidoCatalogo,
  criarPedidoCatalogoMesa,
  dadosPixCatalogo,
  opcoesAgendamentoCatalogo,
  formasPagamentoCatalogo,
  gerarChaveIdempotencia,
  informarPagamentoCatalogo,
} from "../services/pedidoService";
import { gerarPixCopiaECola, TIPOS_CHAVE_PIX } from "../utils/pix";
import { formatarAgendamento, minimoAgendamento, paraInputLocal, validarAgendamento } from "../utils/agendamento";
import { calcularSinal } from "../utils/sinalEncomenda";
import {
  FORMAS_CATALOGO,
  lembrarPedido,
  rotuloForma,
  validarTroco,
} from "../utils/pagamentoCatalogo";
import { obterMesaPublica } from "../sistemas/lanchonete";
import {
  chaveItemCarrinho,
  precoMinimoProduto,
  produtoControlaEstoque,
  produtoTemOpcoes,
  resumirOpcoesSalvas,
} from "../utils/cardapioConfig";

// Na mesa o cliente paga ao atendente (ou já paga no Pix pelo celular).
const DESCRICAO_FORMA_MESA = {
  pix: "Pague agora pelo app do banco",
  dinheiro: "Pague ao atendente na mesa",
  cartao: "Débito ou crédito com o atendente na mesa",
};

function copiarTexto(texto, aviso) {
  try {
    navigator.clipboard.writeText(texto);
    alert(aviso);
  } catch {
    window.prompt("Copie:", texto);
  }
}

const MSG_MESA_INVALIDA = "Este QR Code não está mais ativo. Chame um atendente para pedir.";
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function formatBRL(valor) {
  return BRL.format(Number(valor) || 0);
}

export default function Catalogo() {
  const { organizacaoSlug } = useParams(); // URL: /catalogo/:organizacaoSlug
  const [searchParams] = useSearchParams();
  const mesaToken = searchParams.get("mesa");
  const navigate = useNavigate();
  
  const [empresa, setEmpresa] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [carrinho, setCarrinho] = useState([]);
  const [loading, setLoading] = useState(true);
  const [produtoOpcoes, setProdutoOpcoes] = useState(null);
  const [mesa, setMesa] = useState(null);
  const [mesaErro, setMesaErro] = useState("");
  
  // Dados do cliente
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [formaEntrega, setFormaEntrega] = useState("retirada");
  const [observacoes, setObservacoes] = useState("");
  const [formasPagamento, setFormasPagamento] = useState([]);
  const [formaPagamento, setFormaPagamento] = useState("");
  const [trocoPara, setTrocoPara] = useState("");
  const [informandoPix, setInformandoPix] = useState(false);
  const [dadosPix, setDadosPix] = useState(null);
  const [opcoesAgenda, setOpcoesAgenda] = useState({ modo: "desligado", antecedencia_horas: 0 });
  const [agendadoPara, setAgendadoPara] = useState("");
  
  // Estados do checkout
  const [etapa, setEtapa] = useState("catalogo"); // catalogo | checkout | pagamento | sucesso
  const [pedidoAtual, setPedidoAtual] = useState(null);
  const checkoutIdempotenciaRef = useRef({ assinatura: "", chave: "" });
  
  useEffect(() => {
    carregarCatalogo();
  }, [organizacaoSlug, mesaToken]);

  // Verificar pagamento a cada 5 segundos
  useEffect(() => {
    if (etapa === "pagamento" && pedidoAtual) {
      const interval = setInterval(verificarStatusPagamento, 5000);
      return () => clearInterval(interval);
    }
  }, [etapa, pedidoAtual]);

  async function carregarCatalogo() {
    try {
      setLoading(true);
      
      // Catalogo publico via RPC segura (sem acesso direto as tabelas)
      const { data, error: errCatalogo } = await supabase.rpc('obter_catalogo_publico', {
        p_identificador: organizacaoSlug,
      });

      if (errCatalogo || !data?.organizacao) {
        throw new Error("Catálogo não encontrado ou desativado.");
      }

      setEmpresa(data.organizacao);
      const formas = await formasPagamentoCatalogo(data.organizacao.id);
      // null = banco sem a migration 031: mantem o fluxo antigo (so Pix)
      const lista = formas === null ? (data.organizacao.chave_pix ? ["pix"] : []) : formas;
      setFormasPagamento(lista);
      setFormaPagamento((atual) => (lista.includes(atual) ? atual : lista[0] || ""));
      // Dados do Pix (titular, tipo e banco) pela 034; sem ela, usa a chave do catálogo.
      const pixRpc = await dadosPixCatalogo(data.organizacao.id).catch(() => null);
      setDadosPix(pixRpc || (data.organizacao.chave_pix
        ? { chave: data.organizacao.chave_pix, tipo: null, titular: data.organizacao.nome, banco: null, cidade: data.organizacao.cidade }
        : null));
      setOpcoesAgenda(await opcoesAgendamentoCatalogo(data.organizacao.id).catch(() => ({ modo: "desligado", antecedencia_horas: 0 })));
      setProdutos((data.produtos || []).filter((produto) =>
        produto.cardapio_ativo !== false &&
        (!produtoControlaEstoque(produto) || Number(produto.estoque) > 0)
      ));

      if (mesaToken) {
        try {
          const dadosMesa = await obterMesaPublica(data.organizacao.id, mesaToken);
          setMesa(dadosMesa);
          setMesaErro("");
        } catch (errMesa) {
          setMesa(null);
          console.error("Mesa indisponível:", errMesa);
          setMesaErro(MSG_MESA_INVALIDA);
        }
      } else {
        setMesa(null);
        setMesaErro("");
      }
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function verificarStatusPagamento() {
    if (!pedidoAtual) return;
    
    try {
      const status = await consultarStatusPedido(pedidoAtual.venda_id || pedidoAtual.id);
      if (status === 'concluida' || status === 'aprovado') {
        irParaAcompanhamento(pedidoAtual.venda_id || pedidoAtual.id);
      }
    } catch (error) {
      console.error("Erro ao verificar pagamento:", error);
    }
  }

  function irParaAcompanhamento(vendaId) {
    if (!vendaId) return;
    // O token da mesa segue junto para o botão "Pedir mais itens" voltar à mesma mesa.
    navigate(`/pedido/${vendaId}${mesa && mesaToken ? `?mesa=${encodeURIComponent(mesaToken)}` : ""}`);
  }

  async function avisarPixPago() {
    if (!pedidoAtual || informandoPix) return;
    setInformandoPix(true);
    try {
      await informarPagamentoCatalogo(pedidoAtual.venda_id, { forma: "pix", clientePagou: true });
      irParaAcompanhamento(pedidoAtual.venda_id);
    } catch (error) {
      alert(error.message);
    } finally {
      setInformandoPix(false);
    }
  }

  async function finalizarPedido() {
    if (mesaToken && !mesa) return alert(mesaErro || MSG_MESA_INVALIDA);
    if (!nome) return alert("Preencha seu nome!");
    if (!mesa && !telefone) return alert("Preencha seu WhatsApp!");
    if (!mesa && formaEntrega === 'entrega' && !endereco.trim()) return alert("Informe o endereço de entrega!");
    if (carrinho.length === 0) return alert("Carrinho vazio!");
    const usarForma = formasPagamento.length > 0;
    if (usarForma && !formasPagamento.includes(formaPagamento)) return alert("Escolha a forma de pagamento!");
    const trocoOk = usarForma && formaPagamento === 'dinheiro' ? validarTroco(trocoPara, totalCarrinho) : { ok: true, valor: null };
    if (!trocoOk.ok) return alert(trocoOk.erro);
    const agendaOk = mesa ? { ok: true, iso: null } : validarAgendamento(agendadoPara, opcoesAgenda);
    if (!agendaOk.ok) return alert(agendaOk.erro);
    
    try {
      setLoading(true);

      const itens = carrinho.map(item => ({
        produto_id: item.id,
        qtd: item.qtd,
        opcoes: item.opcoes || null,
        observacoes: item.observacoes || null,
      }));
      const assinatura = JSON.stringify({
        organizacaoId: empresa.id,
        mesaId: mesa?.id || null,
        cliente: nome,
        telefone,
        endereco: !mesa && formaEntrega === 'entrega' ? endereco : '',
        formaEntrega: mesa ? 'mesa' : formaEntrega,
        observacoes,
        itens,
        agendadoPara: agendaOk.iso,
      });
      const chave = checkoutIdempotenciaRef.current.assinatura === assinatura
        ? checkoutIdempotenciaRef.current.chave
        : gerarChaveIdempotencia(mesa ? 'mesa' : 'catalogo');
      checkoutIdempotenciaRef.current = { assinatura, chave };

      const pedido = mesa
        ? await criarPedidoCatalogoMesa({
            organizacaoId: empresa.id,
            mesaToken,
            cliente: nome,
            telefone,
            observacoes,
            itens,
            idempotencyKey: chave,
          })
        : await criarPedidoCatalogo({
            organizacaoId: empresa.id,
            cliente: nome,
            telefone,
            endereco,
            formaEntrega,
            observacoes,
            itens,
            idempotencyKey: chave,
            usarAgendamento: opcoesAgenda.modo !== 'desligado',
            agendadoPara: agendaOk.iso,
          });

      const totalPedido = Number(pedido.total || 0);
      const sinalPedido = Number(pedido.sinal_valor || 0);
      const pixData = gerarPix(pedido, totalPedido);
      lembrarPedido(window.localStorage, pedido.venda_id);

      if (usarForma) {
        try {
          await informarPagamentoCatalogo(pedido.venda_id, {
            forma: formaPagamento,
            trocoPara: formaPagamento === 'dinheiro' ? trocoOk.valor : null,
          });
        } catch (errPag) {
          // O pedido ja foi criado; a loja ve como "a combinar".
          console.error("Forma de pagamento nao registrada:", errPag);
        }
      }

      const resumoItens = carrinho.map(i => {
        const detalhes = i.resumo || resumirOpcoesSalvas(i.opcoes);
        const obs = i.observacoes ? ` (Obs: ${i.observacoes})` : '';
        return `${i.qtd}x ${i.nome}${detalhes ? ` [${detalhes}]` : ''}${obs}`;
      }).join('\n');
      const localPedido = mesa
        ? `*Mesa:* ${mesa.nome}`
        : `*Endereço:* ${formaEntrega === 'entrega' ? endereco : 'Retirada no balcão'}${agendaOk.iso ? `\n*${formaEntrega === 'entrega' ? 'Entrega' : 'Retirada'}:* ${formatarAgendamento(agendaOk.iso)}` : ''}`;
      const textoPagamentoZap = mesa
        ? (!usarForma ? 'no local' : formaPagamento === 'pix' ? 'PIX (aguardando)' : `${rotuloForma(formaPagamento)} na mesa`)
        : !usarForma
          ? 'a combinar'
          : formaPagamento === 'pix'
            ? 'PIX (aguardando)'
            : `${rotuloForma(formaPagamento)} na ${formaEntrega === 'entrega' ? 'entrega' : 'retirada'}${trocoOk.valor ? ` (troco para ${formatBRL(trocoOk.valor)})` : ''}`;
      const telefoneLinha = telefone ? `\n*Telefone:* ${telefone}` : '';
      const msgZap = `*NOVO PEDIDO ${mesa ? 'NA MESA' : 'ONLINE'}!*\nPedido: #${pedido.venda_id.slice(0, 6)}\n\n*Cliente:* ${nome}${telefoneLinha}\n${localPedido}\n\n*Itens:*\n${resumoItens}\n\n*Total:* ${formatBRL(totalPedido)}${sinalPedido > 0 ? `\n*Sinal (Pix):* ${formatBRL(sinalPedido)} · restante ${formatBRL(totalPedido - sinalPedido)} na ${formaEntrega === 'entrega' ? 'entrega' : 'retirada'}` : ''}\n*Pagamento:* ${textoPagamentoZap}\n\n_Enviado pelo Catálogo Online_`;

      const numeroLoja = empresa.telefone;
      let linkZap = null;
      if (numeroLoja) {
        linkZap = `https://wa.me/55${numeroLoja.replace(/\D/g, '')}?text=${encodeURIComponent(msgZap)}`;
      }

      setPedidoAtual({
        id: pedido.venda_id,
        venda_id: pedido.venda_id,
        total: totalPedido,
        status: pedido.status,
        pix_qrcode: pixData.qrcode,
        pix_codigo: pixData.codigo,
        linkZap,
        mesa: mesa?.nome || null,
      });

      if (mesa) {
        setCarrinho([]);
        setObservacoes("");
      }
      if (sinalPedido > 0) {
        // encomenda com sinal: o Pix do sinal fica na página do pedido
        irParaAcompanhamento(pedido.venda_id);
      } else if (usarForma && formaPagamento === 'pix' && pixData.codigo) {
        setEtapa('pagamento');
      } else if (mesa || usarForma) {
        irParaAcompanhamento(pedido.venda_id);
      } else {
        setEtapa('pagamento');
      }
      checkoutIdempotenciaRef.current = { assinatura: "", chave: "" };
      
    } catch (error) {
      console.error(error);
      const msg = String(error?.message || "");
      if (mesa && /mesa/i.test(msg)) {
        alert(MSG_MESA_INVALIDA);
      } else {
        alert("Erro ao criar pedido: " + (msg || "tente novamente."));
      }
    } finally {
      setLoading(false);
    }
  }

  function gerarPix(pedido, valor) {
    const pixCode = gerarPixCopiaECola({
      chave: dadosPix?.chave || empresa.chave_pix,
      tipo: dadosPix?.tipo || null,
      nome: dadosPix?.titular || empresa.nome,
      cidade: dadosPix?.cidade || empresa.cidade,
      txid: `PED${String(pedido.venda_id).slice(0, 6)}`,
      valor,
    });
    return { id: null, qrcode: pixCode, codigo: pixCode };
  }

  const totalCarrinho = carrinho.reduce((acc, item) => acc + (item.preco * item.qtd), 0);
  const totalItens = carrinho.reduce((acc, item) => acc + Number(item.qtd || 0), 0);

  function adicionarAoCarrinho(produto, payload = null) {
    const preco = Number(payload ? payload.preco : produto.preco);
    const observacao = payload?.observacao || "";
    const cartKey = payload?.chave || chaveItemCarrinho(produto.id, payload?.selecao, observacao);
    setCarrinho(prev => {
      const existente = prev.find(item => item.cartKey === cartKey);
      if (existente) {
        return prev.map(item => item.cartKey === cartKey ? { ...item, qtd: item.qtd + 1 } : item);
      }
      return [...prev, {
        ...produto,
        preco,
        cartKey,
        qtd: 1,
        selecao: payload?.selecao || null,
        opcoes: payload?.opcoes || null,
        resumo: payload?.resumo || "",
        observacoes: observacao,
      }];
    });
  }

  function escolherProduto(produto) {
    if (produtoTemOpcoes(produto)) {
      setProdutoOpcoes(produto);
      return;
    }
    adicionarAoCarrinho(produto);
  }

  if (loading) {
    return (
      <div className="pagina-publica min-h-screen bg-slate-100 flex items-center justify-center">
        <Loader className="animate-spin text-emerald-600" size={48} />
      </div>
    );
  }

  if (!empresa) {
    return (
      <div className="pagina-publica min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Catálogo não encontrado</h1>
          <p className="text-slate-500">Verifique o link e tente novamente</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina-publica min-h-screen bg-slate-50 text-slate-900">
      {/* HEADER */}
      <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 text-white p-6 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4">
            {empresa.logo_url && (
              <img src={empresa.logo_url} alt={empresa.nome} className="w-16 h-16 rounded-full bg-white p-2 object-contain" />
            )}
            <div>
              <h1 className="text-2xl font-bold">{empresa.nome}</h1>
              <p className="text-emerald-100 text-sm">Catálogo Online</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {mesa && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
            Você está na {mesa.nome}. Escolha seus itens, a forma de pagamento e envie: a gente leva até você.
          </div>
        )}
        {mesaErro && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-bold text-red-700">
            {mesaErro}
          </div>
        )}

        {/* ETAPA: CATÁLOGO */}
        {etapa === 'catalogo' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-28">
              {produtos.map(prod => {
                const imagem = prod.imagemurl || prod.img_url || prod.imagem_url;
                const comOpcoes = produtoTemOpcoes(prod);
                const precoExibido = comOpcoes ? precoMinimoProduto(prod) : Number(prod.preco);
                return (
                <div key={prod.id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                  <div className="aspect-square bg-slate-100 flex items-center justify-center">
                    {imagem ? (
                      <img src={imagem} alt={prod.nome} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="text-slate-300" size={48} />
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="font-bold text-sm text-slate-800 mb-1 line-clamp-2">{prod.nome}</h3>
                    {prod.descricao && (
                      <p className="mb-1 line-clamp-2 text-xs text-slate-500">{prod.descricao}</p>
                    )}
                    <div className="flex justify-between items-center">
                      <div>
                        {comOpcoes && <p className="text-[10px] font-bold uppercase text-slate-400">A partir de</p>}
                        <span className="text-emerald-600 font-black text-lg">{formatBRL(precoExibido)}</span>
                      </div>
                      <button
                        onClick={() => escolherProduto(prod)}
                        className="min-h-[44px] bg-emerald-600 text-white px-4 rounded-full text-sm font-bold hover:bg-emerald-700"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            {/* CARRINHO FIXO */}
            {carrinho.length > 0 && (
              <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-2xl p-4">
                <div className="max-w-4xl mx-auto flex justify-between items-center gap-4">
                  <div className="flex-1">
                    <p className="text-xs text-slate-500">{totalItens} {totalItens === 1 ? 'item' : 'itens'}</p>
                    <p className="text-2xl font-black text-slate-800">{formatBRL(totalCarrinho)}</p>
                  </div>
                  <button
                    onClick={() => {
                      if (mesaToken && !mesa) return alert(mesaErro || MSG_MESA_INVALIDA);
                      setEtapa('checkout');
                    }}
                    className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg font-bold flex items-center gap-2"
                  >
                    <ShoppingCart size={20} /> Ver pedido
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ETAPA: CHECKOUT */}
        {etapa === 'checkout' && (
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-lg mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-slate-800">Finalizar Pedido</h2>
              <button onClick={() => setEtapa('catalogo')} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4 mb-6">
              {carrinho.map(item => (
                <div key={item.cartKey || item.id} className="flex justify-between items-center pb-3 border-b">
                  <div className="flex-1">
                    <p className="font-bold text-sm">{item.nome}</p>
                    <p className="text-xs text-slate-500">{item.qtd}x {formatBRL(item.preco)}</p>
                    {(item.resumo || resumirOpcoesSalvas(item.opcoes)) && (
                      <p className="mt-0.5 text-xs text-slate-500">{item.resumo || resumirOpcoesSalvas(item.opcoes)}</p>
                    )}
                    {item.observacoes && (
                      <p className="mt-0.5 text-xs text-amber-700">Obs.: {item.observacoes}</p>
                    )}
                  </div>
                  <span className="font-bold">{formatBRL(item.qtd * item.preco)}</span>
                </div>
              ))}
              <div className="flex justify-between items-center text-lg font-black pt-2">
                <span>Total</span>
                <span className="text-emerald-600">{formatBRL(totalCarrinho)}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-2">
                  <User size={16} /> {mesa ? "Seu nome, para chamarmos você *" : "Seu Nome *"}
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={e => setNome(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-3 bg-white text-black placeholder:text-slate-400"
                  placeholder={mesa ? "Ex.: Ana" : "Nome completo"}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-2">
                  <Phone size={16} /> WhatsApp {mesa ? "(opcional)" : "*"}
                </label>
                <input
                  type="tel"
                  value={telefone}
                  onChange={e => setTelefone(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-3 bg-white text-black placeholder:text-slate-400"
                  placeholder="(00) 00000-0000"
                  required={!mesa}
                />
              </div>

              {!mesa && (
                <>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Forma de Entrega</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setFormaEntrega('retirada')}
                        className={`p-3 border-2 rounded-lg font-bold text-sm ${formaEntrega === 'retirada' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200'}`}
                      >
                        Retirar no Local
                      </button>
                      <button
                        onClick={() => setFormaEntrega('entrega')}
                        className={`p-3 border-2 rounded-lg font-bold text-sm ${formaEntrega === 'entrega' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200'}`}
                      >
                        Entrega
                      </button>
                    </div>
                  </div>

                  {formaEntrega === 'entrega' && (
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-2">
                        <MapPin size={16} /> Endereço de Entrega
                      </label>
                      <textarea
                        value={endereco}
                        onChange={e => setEndereco(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-3 bg-white text-black placeholder:text-slate-400"
                        rows={2}
                        placeholder="Rua, número, bairro"
                      />
                    </div>
                  )}
                </>
              )}

              {!mesa && opcoesAgenda.modo !== 'desligado' && (
                <div>
                  <label htmlFor="agendado-para" className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-2">
                    <CalendarClock size={16} /> {formaEntrega === 'entrega' ? 'Data e horário da entrega' : 'Data e horário da retirada'}
                    {opcoesAgenda.modo === 'opcional' && <span className="font-normal text-slate-500">(opcional)</span>}
                  </label>
                  <input
                    id="agendado-para"
                    type="datetime-local"
                    value={agendadoPara}
                    min={paraInputLocal(minimoAgendamento(opcoesAgenda.antecedencia_horas))}
                    onChange={(e) => setAgendadoPara(e.target.value)}
                    required={opcoesAgenda.modo === 'obrigatorio'}
                    className="w-full min-h-[44px] border border-slate-300 rounded-lg p-3 bg-white text-black"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {opcoesAgenda.antecedencia_horas > 0
                      ? `Pedidos com pelo menos ${opcoesAgenda.antecedencia_horas >= 24 ? `${opcoesAgenda.antecedencia_horas / 24} dia(s)` : `${opcoesAgenda.antecedencia_horas} h`} de antecedência: a partir de ${formatarAgendamento(minimoAgendamento(opcoesAgenda.antecedencia_horas))}.`
                      : opcoesAgenda.modo === 'opcional' ? 'Deixe em branco para o quanto antes.' : 'Escolha quando vai buscar.'}
                  </p>
                  {opcoesAgenda.sinal_percentual > 0 && agendadoPara && totalCarrinho > 0 && (() => {
                    const { sinal, restante } = calcularSinal(totalCarrinho, opcoesAgenda.sinal_percentual);
                    return (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900" role="note">
                        Encomenda com sinal de {opcoesAgenda.sinal_percentual}%: <b>{formatBRL(sinal)}</b> por Pix agora{restante > 0 ? <> e <b>{formatBRL(restante)}</b> na {formaEntrega === 'entrega' ? 'entrega' : 'retirada'}</> : null}.
                      </p>
                    );
                  })()}
                </div>
              )}

              {formasPagamento.length > 0 && (
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Forma de Pagamento</label>
                  <div className="grid gap-2">
                    {FORMAS_CATALOGO.filter((f) => formasPagamento.includes(f.id)).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormaPagamento(f.id)}
                        className={`min-h-[44px] p-3 border-2 rounded-lg text-left ${formaPagamento === f.id ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-700'}`}
                      >
                        <span className="block font-bold text-sm">{f.label}</span>
                        <span className="block text-xs text-slate-500">{mesa ? DESCRICAO_FORMA_MESA[f.id] : f.descricao}</span>
                      </button>
                    ))}
                  </div>
                  {formaPagamento === 'dinheiro' && (
                    <div className="mt-3">
                      <label className="block text-sm font-bold text-slate-700 mb-1">Troco para quanto? (opcional)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={trocoPara}
                        onChange={e => setTrocoPara(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg p-3 bg-white text-black placeholder:text-slate-400"
                        placeholder="Ex.: 50,00 — deixe vazio se não precisar"
                      />
                      {(() => {
                        const t = validarTroco(trocoPara, totalCarrinho);
                        if (!trocoPara.trim()) return null;
                        return t.ok
                          ? <p className="mt-1 text-xs font-semibold text-emerald-700">Troco: {formatBRL(t.troco)}</p>
                          : <p className="mt-1 text-xs font-semibold text-red-600">{t.erro}</p>;
                      })()}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1 flex items-center gap-2">
                  <MessageSquare size={16} /> Observações (opcional)
                </label>
                <textarea
                  value={observacoes}
                  onChange={e => setObservacoes(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-3 bg-white text-black placeholder:text-slate-400"
                  rows={2}
                  placeholder="Alguma observação sobre o pedido?"
                />
              </div>

              <button
                onClick={finalizarPedido}
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-lg font-bold text-lg disabled:opacity-50"
              >
                {loading
                  ? "Processando..."
                  : mesa
                    ? (formasPagamento.length > 0 && formaPagamento === 'pix' ? "Enviar pedido e pagar com Pix" : "Enviar pedido para a cozinha")
                    : formasPagamento.length === 0 || formaPagamento === 'pix'
                      ? "Gerar PIX para Pagamento"
                      : "Fazer pedido"}
              </button>
            </div>
          </div>
        )}

        {/* ETAPA: PAGAMENTO */}
        {etapa === 'pagamento' && pedidoAtual && (
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-lg mx-auto text-center">
            <p className="mb-2 text-sm font-bold text-emerald-700">
              Pedido #{String(pedidoAtual.venda_id || '').slice(0, 6).toUpperCase()} recebido{pedidoAtual.mesa ? ` · ${pedidoAtual.mesa}` : ''}
            </p>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Pague com PIX</h2>
            <p className="text-4xl font-black text-emerald-600 mb-4">{formatBRL(pedidoAtual.total ?? totalCarrinho)}</p>
            {dadosPix && (
              <dl className="mb-6 grid gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Recebedor</dt><dd className="font-semibold text-slate-900 text-right">{dadosPix.titular || empresa.nome}</dd></div>
                {dadosPix.banco && <div className="flex justify-between gap-3"><dt className="text-slate-500">Instituição</dt><dd className="font-semibold text-slate-900 text-right">{dadosPix.banco}</dd></div>}
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Chave{dadosPix.tipo ? ` (${TIPOS_CHAVE_PIX.find((t) => t.id === dadosPix.tipo)?.label || dadosPix.tipo})` : ''}</dt>
                  <dd className="font-mono text-xs font-semibold text-slate-900 break-all text-right">{dadosPix.chave}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => copiarTexto(dadosPix.chave, "Chave Pix copiada!")}
                  className="mt-1 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white text-sm font-bold text-emerald-700"
                >
                  <Copy size={16} /> Copiar chave Pix
                </button>
              </dl>
            )}
            
            {/* BOTÃO WHATSAPP - NOVO */}
            {pedidoAtual.linkZap && (
              <a 
                href={pedidoAtual.linkZap} 
                target="_blank" 
                rel="noreferrer"
                className="block w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-lg mb-6 flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <MessageSquare size={20} />
                Enviar Comprovante no WhatsApp
              </a>
            )}

            {pedidoAtual.pix_qrcode && (
              <div className="bg-white p-6 rounded-lg mb-4 inline-block border border-slate-100 shadow-sm">
                <QRCode value={pedidoAtual.pix_qrcode} size={250} />
              </div>
            )}
            
            {pedidoAtual.pix_qrcode ? (
              <p className="text-sm text-slate-600 mb-4">Escaneie o QR Code com o app do seu banco</p>
            ) : (
              <p className="text-sm text-slate-600 mb-4">A loja vai combinar a forma de pagamento com você.</p>
            )}
            
            {pedidoAtual.pix_codigo && (
              <div className="bg-slate-50 p-3 rounded-lg mb-4">
                <p className="text-xs text-slate-500 mb-1">Ou copie o código PIX:</p>
                <p className="text-xs font-mono break-all text-slate-700 mb-2 p-2 bg-white rounded border border-slate-200">{pedidoAtual.pix_codigo}</p>
                <button
                  type="button"
                  onClick={() => copiarTexto(pedidoAtual.pix_codigo, "Código Pix copiado!")}
                  className="inline-flex min-h-[40px] items-center gap-2 text-emerald-600 font-bold text-sm"
                >
                  <Copy size={16} /> Copiar código Pix (copia e cola)
                </button>
              </div>
            )}
            
            {pedidoAtual.pix_codigo && (
              <button
                type="button"
                onClick={avisarPixPago}
                disabled={informandoPix}
                className="min-h-[44px] w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg mt-2 disabled:opacity-50"
              >
                {informandoPix ? "Avisando a loja..." : "Já paguei"}
              </button>
            )}

            <button
              type="button"
              onClick={() => irParaAcompanhamento(pedidoAtual.venda_id)}
              className="min-h-[44px] w-full text-emerald-700 font-bold text-sm mt-2 hover:underline"
            >
              Acompanhar pedido
            </button>

            <div className="flex items-center justify-center gap-2 text-slate-500 mt-4 bg-yellow-50 p-3 rounded-lg text-yellow-700 text-xs">
              <Loader className="animate-spin" size={16} />
              <span>{pedidoAtual.mesa ? "O pagamento só é confirmado quando a loja conferir o Pix." : "Aguardando confirmação da loja..."}</span>
            </div>
          </div>
        )}

        {/* ETAPA: SUCESSO */}
        {etapa === 'sucesso' && (
          <div className="bg-white rounded-xl shadow-lg p-8 max-w-lg mx-auto text-center">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="text-emerald-600" size={48} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Pedido Recebido!</h2>
            <p className="text-slate-600 mb-6">A loja confirmou o recebimento do seu pedido.</p>
            
            {pedidoAtual?.linkZap && (
               <a 
               href={pedidoAtual.linkZap} 
               target="_blank" 
               rel="noreferrer"
               className="block w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-lg mb-4 flex items-center justify-center gap-2"
             >
               <MessageSquare size={20} />
               Falar com a Loja
             </a>
            )}
            
            <button
              onClick={() => window.location.reload()}
              className="mt-2 text-emerald-600 font-bold text-sm hover:underline"
            >
              Fazer Novo Pedido
            </button>
          </div>
        )}
      </div>

      {produtoOpcoes && (
        <ModalOpcoesProduto
          key={produtoOpcoes.id}
          produto={produtoOpcoes}
          onClose={() => setProdutoOpcoes(null)}
          onConfirm={(payload) => {
            adicionarAoCarrinho(payload.produto, payload);
            setProdutoOpcoes(null);
          }}
        />
      )}
    </div>
  );
}
