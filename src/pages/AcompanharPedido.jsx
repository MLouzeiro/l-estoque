import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import QRCode from "react-qr-code";
import { CheckCircle, Clock, Copy, Link2, Loader, MessageSquare, Truck, XCircle } from "lucide-react";
import { acompanharPedidoPublico, assinarPedidoPublico, informarPagamentoCatalogo, informarSinalCatalogo } from "../services/pedidoService";
import { situacaoSinal, valorAReceber } from "../utils/sinalEncomenda";
import { gerarPixCopiaECola, TIPOS_CHAVE_PIX } from "../utils/pix";
import { etapasPedido, rotuloForma, situacaoPedido } from "../utils/pagamentoCatalogo";
import { formatarAgendamento, rotuloAgendamento } from "../utils/agendamento";

// Reserva caso o tempo real (Realtime broadcast da 034) não esteja disponível.
const INTERVALO_ATUALIZACAO_MS = 10000;

function copiarTexto(texto, aviso) {
  try {
    navigator.clipboard.writeText(texto);
    alert(aviso);
  } catch {
    window.prompt("Copie:", texto);
  }
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatBRL = (v) => BRL.format(Number(v) || 0);

const TEXTO_PAGAMENTO = {
  pago: "Pagamento confirmado pela loja",
  pix_informado: "Você avisou que pagou o Pix. A loja está conferindo.",
  na_entrega: "Pagamento na entrega/retirada",
  na_mesa: "Pagamento com o atendente, ao fechar a conta da mesa",
  pendente: "Pagamento pendente",
};

function CaixaPix({ empresa, rotuloTipoChave, pix, onAvisar, avisando, textoBotao }) {
  return (
    <div className="mt-4 text-center">
      <dl className="mb-3 grid gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left text-sm">
        <div className="flex justify-between gap-3"><dt className="text-slate-500">Recebedor</dt><dd className="font-semibold text-slate-900 text-right">{empresa.pix_titular || empresa.nome}</dd></div>
        {empresa.pix_banco && <div className="flex justify-between gap-3"><dt className="text-slate-500">Instituição</dt><dd className="font-semibold text-slate-900 text-right">{empresa.pix_banco}</dd></div>}
        <div className="flex justify-between gap-3"><dt className="text-slate-500">Chave{rotuloTipoChave ? ` (${rotuloTipoChave})` : ""}</dt><dd className="font-mono text-xs font-semibold text-slate-900 break-all text-right">{empresa.chave_pix}</dd></div>
        <button type="button" onClick={() => copiarTexto(empresa.chave_pix, "Chave Pix copiada!")} className="mt-1 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white text-sm font-bold text-emerald-700">
          <Copy size={16} /> Copiar chave Pix
        </button>
      </dl>
      <div className="bg-white p-4 rounded-lg inline-block border border-slate-100">
        <QRCode value={pix} size={200} />
      </div>
      <p className="text-xs font-mono break-all text-slate-700 my-2 p-2 bg-slate-50 rounded border border-slate-200">{pix}</p>
      <button
        type="button"
        onClick={() => copiarTexto(pix, "Código Pix copiado!")}
        className="min-h-[44px] text-emerald-700 font-bold text-sm"
      >
        Copiar código Pix
      </button>
      <button
        type="button"
        onClick={onAvisar}
        disabled={avisando}
        className="min-h-[44px] w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg mt-2 disabled:opacity-50"
      >
        {avisando ? "Avisando a loja..." : textoBotao}
      </button>
    </div>
  );
}

// Tela pública: o cliente acompanha o pedido feito no catálogo (/pedido/:id).
export default function AcompanharPedido() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const mesaToken = searchParams.get("mesa");
  const [pedido, setPedido] = useState(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [avisando, setAvisando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const dados = await acompanharPedidoPublico(id);
      if (!dados) setErro("Pedido não encontrado.");
      else { setPedido(dados); setErro(""); }
    } catch (e) {
      setErro(e.message || "Não foi possível carregar o pedido.");
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, INTERVALO_ATUALIZACAO_MS);
    let cancelar = () => {};
    try {
      cancelar = assinarPedidoPublico(id, carregar);
    } catch {
      // id inválido: a RPC já mostra "Pedido não encontrado".
    }
    return () => { clearInterval(t); cancelar(); };
  }, [carregar, id]);

  async function avisarPix() {
    setAvisando(true);
    try {
      await informarPagamentoCatalogo(id, { forma: "pix", clientePagou: true });
      await carregar();
    } catch (e) {
      alert(e.message);
    } finally {
      setAvisando(false);
    }
  }

  async function avisarSinal() {
    setAvisando(true);
    try {
      await informarSinalCatalogo(id);
      await carregar();
    } catch (e) {
      alert(e.message);
    } finally {
      setAvisando(false);
    }
  }

  if (carregando) {
    return (
      <div className="pagina-publica min-h-screen flex items-center justify-center bg-slate-50">
        <Loader className="animate-spin text-emerald-600" size={36} />
      </div>
    );
  }

  if (erro || !pedido) {
    return (
      <div className="pagina-publica min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white rounded-xl shadow p-6 text-center max-w-sm">
          <XCircle className="mx-auto text-red-500 mb-2" size={40} />
          <p className="font-bold text-slate-800">{erro || "Pedido não encontrado."}</p>
        </div>
      </div>
    );
  }

  const sit = situacaoPedido(pedido);
  const empresa = pedido.empresa || {};
  const numero = `#${String(pedido.id).slice(0, 6).toUpperCase()}`;
  const etapas = etapasPedido(pedido);
  const mesaNome = pedido.mesa_ref ? (/^mesa\b/i.test(pedido.mesa_ref) ? pedido.mesa_ref : `Mesa ${pedido.mesa_ref}`) : null;
  const linkPedido = typeof window !== "undefined" ? window.location.href : "";
  const rotuloTipoChave = TIPOS_CHAVE_PIX.find((t) => t.id === empresa.pix_tipo)?.label;
  const sinal = situacaoSinal(pedido);
  // com sinal pendente, o Pix da página é o do sinal; o do restante só depois
  const mostrarPix = !sit.cancelado && sit.forma === "pix" && sit.pagamento === "pendente" && (!sinal || sinal.pago) && valorAReceber(pedido) > 0;
  const pixSinal = sinal && !sinal.pago && !sit.cancelado && empresa.chave_pix
    ? gerarPixCopiaECola({
        chave: empresa.chave_pix,
        tipo: empresa.pix_tipo || null,
        nome: empresa.pix_titular || empresa.nome,
        cidade: empresa.cidade,
        txid: `SIN${String(pedido.id).slice(0, 6)}`,
        valor: sinal.valor,
      })
    : "";
  const pix = mostrarPix
    ? gerarPixCopiaECola({
        chave: empresa.chave_pix,
        tipo: empresa.pix_tipo || null,
        nome: empresa.pix_titular || empresa.nome,
        cidade: empresa.cidade,
        txid: `PED${String(pedido.id).slice(0, 6)}`,
        valor: valorAReceber(pedido),
      })
    : "";
  const zap = empresa.telefone
    ? `https://wa.me/55${String(empresa.telefone).replace(/\D/g, "")}?text=${encodeURIComponent(`Olá! Sobre o meu pedido ${numero}.`)}`
    : null;

  return (
    <div className="pagina-publica min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-emerald-600 text-white p-4 text-center">
        <p className="text-sm opacity-90">{empresa.nome}</p>
        <h1 className="text-xl font-black">Pedido {numero}</h1>
        {mesaNome && <p className="text-sm font-bold">{mesaNome}</p>}
        {pedido.agendado_para && (
          <p className="mt-1 inline-block rounded-full bg-white/20 px-3 py-1 text-sm font-bold">
            {rotuloAgendamento(pedido)} agendada: {formatarAgendamento(pedido.agendado_para)}
          </p>
        )}
        {pedido.senha_chamada ? (
          <p className="mt-1 inline-block rounded-full bg-amber-400 px-3 py-1 text-sm font-black text-black">
            Senha {String(pedido.senha_chamada).padStart(3, "0")}
          </p>
        ) : null}
      </header>

      <main className="max-w-lg mx-auto p-4 space-y-4">
        {sit.cancelado ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-center text-red-700 font-bold">
            Este pedido foi cancelado. Fale com a loja se tiver dúvidas.
          </div>
        ) : (
          <section className="bg-white rounded-xl shadow p-4">
            {sit.aguardandoLoja && (
              <p className="mb-3 flex items-center gap-2 rounded-lg bg-yellow-50 p-3 text-sm font-semibold text-yellow-800">
                <Clock size={16} /> Aguardando a loja aceitar o pedido...
              </p>
            )}
            <ol className="space-y-3">
              {etapas.map((etapa, i) => {
                const { feito, atual, label } = etapa;
                return (
                  <li key={etapa.id} className="flex items-center gap-3">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-black ${feito ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"}`}>
                      {feito ? <CheckCircle size={18} /> : i + 1}
                    </span>
                    <span className={`text-sm ${atual ? "font-black text-slate-900" : feito ? "font-semibold text-slate-700" : "text-slate-400"}`}>
                      {label}
                      {etapa.id === "pronto" && sit.saiuParaEntrega && (
                        <span className="ml-2 inline-flex items-center gap-1 text-emerald-700"><Truck size={14} /> saiu para entrega</span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {sinal && !sit.cancelado && (
          <section className="bg-white rounded-xl shadow p-4" aria-label="Sinal da encomenda">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold text-slate-500">Sinal da encomenda</span>
              <span className="text-sm font-black">{formatBRL(sinal.valor)}</span>
            </div>
            <p className={`mt-1 text-sm font-semibold ${sinal.pago ? "text-emerald-700" : sinal.informado ? "text-amber-700" : "text-slate-600"}`}>
              {sinal.pago
                ? "Sinal confirmado pela loja. Sua encomenda está garantida."
                : sinal.informado
                  ? "Você avisou que pagou o sinal. A loja está conferindo."
                  : "Pague o sinal por Pix para garantir a encomenda."}
            </p>
            {sinal.restante > 0 && (
              <p className="mt-1 text-xs text-slate-500">Restante: {formatBRL(sinal.restante)} na {rotuloAgendamento(pedido).toLowerCase()}.</p>
            )}
            {!sinal.pago && !sinal.informado && pixSinal && (
              <CaixaPix empresa={empresa} rotuloTipoChave={rotuloTipoChave} pix={pixSinal} onAvisar={avisarSinal} avisando={avisando} textoBotao="Já paguei o sinal" />
            )}
            {!sinal.pago && !pixSinal && (
              <p className="mt-2 text-xs text-slate-500">Combine o pagamento do sinal com a loja{zap ? " pelo WhatsApp" : ""}.</p>
            )}
          </section>
        )}

        <section className="bg-white rounded-xl shadow p-4">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-slate-500">Pagamento</span>
            <span className="text-sm font-bold">{rotuloForma(sit.forma)}</span>
          </div>
          <p className={`mt-1 text-sm font-semibold ${sit.pagamento === "pago" ? "text-emerald-700" : "text-slate-600"}`}>
            {TEXTO_PAGAMENTO[sit.pagamento]}
          </p>
          {pedido.troco_para ? (
            <p className="mt-1 text-xs text-slate-500">
              Troco para {formatBRL(pedido.troco_para)} ({formatBRL(Number(pedido.troco_para) - Number(pedido.total))})
            </p>
          ) : null}

          {mostrarPix && pix && (
            <CaixaPix empresa={empresa} rotuloTipoChave={rotuloTipoChave} pix={pix} onAvisar={avisarPix} avisando={avisando} textoBotao="Já paguei" />
          )}
        </section>

        <section className="bg-white rounded-xl shadow p-4">
          <ul className="divide-y divide-slate-100 text-sm">
            {(pedido.itens || []).map((item, i) => (
              <li key={i} className="flex justify-between py-2">
                <span>{Number(item.qtd)}x {item.nome}</span>
                <span className="font-semibold">{formatBRL(item.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between pt-2 text-lg font-black">
            <span>Total</span>
            <span className="text-emerald-600">{formatBRL(pedido.total)}</span>
          </div>
        </section>

        {zap && (
          <a href={zap} target="_blank" rel="noreferrer" className="min-h-[44px] flex items-center justify-center gap-2 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-lg">
            <MessageSquare size={18} /> Falar com a loja
          </a>
        )}
        {empresa.slug && (
          <Link
            to={`/catalogo/${empresa.slug}${mesaToken ? `?mesa=${encodeURIComponent(mesaToken)}` : ""}`}
            className="block text-center text-emerald-700 font-bold text-sm py-2 hover:underline"
          >
            {mesaToken ? "Pedir mais itens" : "Fazer novo pedido"}
          </Link>
        )}
        <section className="rounded-xl border border-slate-200 bg-white p-4 text-center">
          <p className="text-xs text-slate-500">Código do pedido</p>
          <p className="text-lg font-black tracking-wide text-slate-900">{numero}</p>
          <button
            type="button"
            onClick={() => copiarTexto(linkPedido, "Link do pedido copiado! Guarde para consultar depois.")}
            className="mt-2 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-bold text-slate-700"
          >
            <Link2 size={16} /> Copiar link do pedido
          </button>
        </section>
        <p className="text-center text-xs text-slate-400">Esta página atualiza sozinha. Guarde o link para consultar o pedido de novo.</p>
      </main>
    </div>
  );
}
