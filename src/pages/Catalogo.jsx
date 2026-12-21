import React, { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { ShoppingCart, Package, X, MapPin, Phone, User, MessageSquare, CheckCircle, Loader, ExternalLink } from "lucide-react";
import QRCode from "react-qr-code";
import ModalOpcoesProduto from "../components/cardapio/ModalOpcoesProduto";
import {
  consultarStatusPedido,
  criarPedidoCatalogo,
  criarPedidoCatalogoMesa,
  gerarChaveIdempotencia,
} from "../services/pedidoService";
import { obterMesaPublica } from "../sistemas/lanchonete";
import {
  chaveItemCarrinho,
  precoMinimoProduto,
  produtoControlaEstoque,
  produtoTemOpcoes,
  resumirOpcoesSalvas,
} from "../utils/cardapioConfig";

const MSG_MESA_INVALIDA = "Este QR Code não está mais ativo. Chame um atendente para pedir.";
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function formatBRL(valor) {
  return BRL.format(Number(valor) || 0);
}

export default function Catalogo() {
  const { organizacaoSlug } = useParams(); // URL: /catalogo/:organizacaoSlug
  const [searchParams] = useSearchParams();
  const mesaToken = searchParams.get("mesa");
  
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
  
  // Estados do checkout
  const [etapa, setEtapa] = useState("catalogo"); // catalogo | checkout | pagamento | sucesso
  const [pedidoAtual, setPedidoAtual] = useState(null);
  const checkoutIdempotenciaRef = useRef({ assinatura: "", chave: "" });
  const [mostrarPixMesa, setMostrarPixMesa] = useState(false);
  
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
        setEtapa('sucesso');
      }
    } catch (error) {
      console.error("Erro ao verificar pagamento:", error);
    }
  }

  async function finalizarPedido() {
    if (mesaToken && !mesa) return alert(mesaErro || MSG_MESA_INVALIDA);
    if (!nome) return alert("Preencha seu nome!");
    if (!mesa && !telefone) return alert("Preencha seu WhatsApp!");
    if (!mesa && formaEntrega === 'entrega' && !endereco.trim()) return alert("Informe o endereço de entrega!");
    if (carrinho.length === 0) return alert("Carrinho vazio!");
    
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
          });

      const totalPedido = Number(pedido.total || 0);
      const pixData = await gerarPix(pedido, totalPedido);

      const resumoItens = carrinho.map(i => {
        const detalhes = i.resumo || resumirOpcoesSalvas(i.opcoes);
        const obs = i.observacoes ? ` (Obs: ${i.observacoes})` : '';
        return `${i.qtd}x ${i.nome}${detalhes ? ` [${detalhes}]` : ''}${obs}`;
      }).join('\n');
      const localPedido = mesa
        ? `*Mesa:* ${mesa.nome}`
        : `*Endereço:* ${formaEntrega === 'entrega' ? endereco : 'Retirada no balcão'}`;
      const telefoneLinha = telefone ? `\n*Telefone:* ${telefone}` : '';
      const msgZap = `*NOVO PEDIDO ${mesa ? 'NA MESA' : 'ONLINE'}!*\nPedido: #${pedido.venda_id.slice(0, 6)}\n\n*Cliente:* ${nome}${telefoneLinha}\n${localPedido}\n\n*Itens:*\n${resumoItens}\n\n*Total:* ${formatBRL(totalPedido)}\n*Pagamento:* ${mesa ? 'no local' : 'PIX (Aguardando)'}\n\n_Enviado pelo Catálogo Online_`;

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
        setMostrarPixMesa(false);
        setEtapa('mesa_enviado');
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

  async function gerarPix(pedido, valor) {
    if (!empresa.chave_pix) return { id: null, qrcode: '', codigo: '' };

    const pix = new PixPayload(
      empresa.chave_pix,
      empresa.nome,
      empresa.cidade || 'Cidade',
      `PED${String(pedido.venda_id).slice(0, 6)}`,
      Number(valor || 0).toFixed(2)
    );
    
    const pixCode = pix.generate();
    
    return {
      id: null,
      qrcode: pixCode,
      codigo: pixCode
    };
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
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <Loader className="animate-spin text-emerald-600" size={48} />
      </div>
    );
  }

  if (!empresa) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Catálogo não encontrado</h1>
          <p className="text-slate-500">Verifique o link e tente novamente</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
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
            Você está na {mesa.nome}. Escolha seus itens e envie: a gente leva até você.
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
                {loading ? "Processando..." : mesa ? "Enviar pedido para a cozinha" : "Gerar PIX para Pagamento"}
              </button>
            </div>
          </div>
        )}

        {/* ETAPA: PAGAMENTO */}
        {etapa === 'pagamento' && pedidoAtual && (
          <div className="bg-white rounded-xl shadow-lg p-6 max-w-lg mx-auto text-center">
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Pague com PIX</h2>
            <p className="text-4xl font-black text-emerald-600 mb-6">{formatBRL(pedidoAtual.total ?? totalCarrinho)}</p>
            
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
                  onClick={() => {
                    navigator.clipboard.writeText(pedidoAtual.pix_codigo);
                    alert("Código copiado!");
                  }}
                  className="text-emerald-600 font-bold text-sm"
                >
                  Copiar Código
                </button>
              </div>
            )}
            
            <div className="flex items-center justify-center gap-2 text-slate-500 mt-6 bg-yellow-50 p-3 rounded-lg text-yellow-700 text-xs">
              <Loader className="animate-spin" size={16} />
              <span>Aguardando confirmação da loja...</span>
            </div>
          </div>
        )}

        {/* ETAPA: PEDIDO DA MESA ENVIADO */}
        {etapa === 'mesa_enviado' && pedidoAtual && (
          <div className="bg-white rounded-xl shadow-lg p-6 sm:p-8 max-w-lg mx-auto text-center">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="text-emerald-600" size={48} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-2">Pedido enviado!</h2>
            <p className="text-slate-600 mb-2">
              Seu pedido #{String(pedidoAtual.venda_id || '').slice(0, 6)} foi para a cozinha. O pagamento é feito no final, com o atendente.
            </p>
            <p className="text-3xl font-black text-emerald-600 mb-6">{formatBRL(pedidoAtual.total)}</p>

            <button
              type="button"
              onClick={() => { setPedidoAtual(null); setMostrarPixMesa(false); setEtapa('catalogo'); }}
              className="min-h-[44px] w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg mb-3"
            >
              Pedir mais itens
            </button>

            {pedidoAtual.linkZap && (
              <a
                href={pedidoAtual.linkZap}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] w-full border border-emerald-200 text-emerald-700 font-bold py-3 rounded-lg mb-3 flex items-center justify-center gap-2"
              >
                <MessageSquare size={18} /> Avisar a loja no WhatsApp
              </a>
            )}

            {pedidoAtual.pix_codigo && (
              <div className="mt-2">
                {!mostrarPixMesa ? (
                  <button
                    type="button"
                    onClick={() => setMostrarPixMesa(true)}
                    className="min-h-[44px] text-emerald-700 font-bold text-sm hover:underline"
                  >
                    Prefiro pagar agora com PIX
                  </button>
                ) : (
                  <div className="bg-slate-50 p-4 rounded-lg">
                    <div className="bg-white p-4 rounded-lg mb-3 inline-block border border-slate-100">
                      <QRCode value={pedidoAtual.pix_qrcode} size={200} />
                    </div>
                    <p className="text-sm text-slate-600 mb-2">Escaneie o QR Code com o app do seu banco ou copie o código:</p>
                    <p className="text-xs font-mono break-all text-slate-700 mb-2 p-2 bg-white rounded border border-slate-200">{pedidoAtual.pix_codigo}</p>
                    <button
                      type="button"
                      onClick={() => { navigator.clipboard.writeText(pedidoAtual.pix_codigo); alert("Código copiado!"); }}
                      className="min-h-[44px] text-emerald-700 font-bold text-sm"
                    >
                      Copiar código
                    </button>
                  </div>
                )}
              </div>
            )}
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

// Classe PixPayload
class PixPayload {
  constructor(chave, nome, cidade, txid, valor) {
    this.chave = this.formatarChave(chave);
    this.nome = nome ? nome.substring(0, 25).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "Recebedor";
    this.cidade = cidade ? cidade.substring(0, 15).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "Cidade";
    this.txid = txid || "***";
    this.valor = valor ? parseFloat(valor).toFixed(2) : null;
  }

  formatarChave(chave) {
    if (!chave) return "";
    const chaveLimpa = chave.trim();
    if (chaveLimpa.includes("@")) return chaveLimpa; // Email
    
    // CPF/CNPJ/Telefone (tenta limpar formatação)
    const numeros = chaveLimpa.replace(/\D/g, "");
    
    // CNPJ (14), CPF (11) ou Telefone (+55...)
    if (numeros.length === 11) {
        // Se tiver @ ou . pode ser email, mas aqui assumimos que se limpou e deu 11, é CPF ou celular
        // Dilema: CPF (11) vs Celular com DDD (11). 
        // Normalmente chave celular precisa do +55 antes. CPF não.
        // Se o usuário digitou (11)99999-9999 -> vira 11999999999.
        // O ideal é o usuário digitar com +55 se for telefone.
        // Vou assumir CPF se não tiver +55 explícito, ou tentar identificar.
        return numeros; 
    }
    
    // Celular formatado corretamente (+55...)
    if (chaveLimpa.startsWith("+")) return chaveLimpa;
    
    return chaveLimpa;
  }

  generate() {
    if(!this.chave || !this.valor) return "";
    const payload = [
      this.formatField("00", "01"),
      this.formatField("26", [this.formatField("00", "BR.GOV.BCB.PIX"), this.formatField("01", this.chave)].join("")),
      this.formatField("52", "0000"),
      this.formatField("53", "986"),
    ];
    if (this.valor) payload.push(this.formatField("54", this.valor));
    payload.push(this.formatField("58", "BR"));
    payload.push(this.formatField("59", this.nome));
    payload.push(this.formatField("60", this.cidade));
    payload.push(this.formatField("62", this.formatField("05", this.txid)));
    payload.push("6304"); 
    const payloadString = payload.join("");
    return payloadString + this.crc16(payloadString);
  }

  formatField(id, value) { return `${id}${value.length.toString().padStart(2, "0")}${value}`; }
  
  crc16(buffer) {
    let crc = 0xFFFF, polynomial = 0x1021;
    for (let i = 0; i < buffer.length; i++) {
        crc ^= (buffer.charCodeAt(i) << 8);
        for (let j = 0; j < 8; j++) crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ polynomial) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }
}
