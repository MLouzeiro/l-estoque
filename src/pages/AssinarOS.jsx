import React, { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { getOrdemServicoPorToken, assinarOS } from "../services/ordemServicoService";
import { Check, PenLine, AlertCircle, Shield } from "lucide-react";

function SignaturePadCanvas({ onSave }) {
  const canvasRef = useRef(null);
  const [desenhando, setDesenhando] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function getPos(e) {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function startDraw(e) {
    e.preventDefault();
    const pos = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setDesenhando(true);
  }

  function draw(e) {
    e.preventDefault();
    if (!desenhando) return;
    const pos = getPos(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function stopDraw(e) {
    e.preventDefault();
    setDesenhando(false);
    if (onSave) {
      onSave(canvasRef.current.toDataURL("image/png"));
    }
  }

  function limpar() {
    const ctx = canvasRef.current.getContext("2d");
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    if (onSave) onSave(null);
  }

  return (
    <div>
      <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Assinatura *</label>
      <canvas ref={canvasRef} width={600} height={200}
        className="w-full h-32 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl bg-white touch-none cursor-crosshair"
        onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
        onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw} />
      <p className="text-xs text-slate-400 mt-1">Assine com o mouse, dedo ou caneta</p>
      <button type="button" onClick={limpar}
        className="mt-2 text-xs text-red-500 hover:text-red-700 font-bold">Limpar</button>
    </div>
  );
}

export default function AssinarOS() {
  const { token } = useParams();
  const [os, setOs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [form, setForm] = useState({ nome: "", cpf: "", cargo: "" });
  const [assinatura, setAssinatura] = useState(null);

  useEffect(() => {
    if (token) carregarOS();
  }, [token]);

  async function carregarOS() {
    try {
      const data = await getOrdemServicoPorToken(token);
      setOs(data);
    } catch (e) {
      setErro(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAssinar(e) {
    e.preventDefault();
    if (!form.nome.trim()) return alert("Preencha seu nome completo");
    if (!assinatura) return alert("Desenhe sua assinatura");

    setSalvando(true);
    try {
      const ip = await fetch("https://api.ipify.org?format=json").then((r) => r.json()).then((d) => d.ip).catch(() => "nao_detectado");

      await assinarOS(token, {
        nome: form.nome,
        cpf: form.cpf,
        cargo: form.cargo,
        assinatura,
        ip,
        assinado_em: new Date().toISOString(),
      });

      setSucesso(true);
    } catch (e) {
      alert("Erro ao assinar: " + e.message);
    } finally {
      setSalvando(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-bold">Carregando OS...</p>
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8 max-w-md w-full text-center border border-red-200">
          <AlertCircle size={48} className="mx-auto mb-4 text-red-500" />
          <h1 className="text-xl font-black text-slate-800 dark:text-white mb-2">Link Invalido</h1>
          <p className="text-slate-500">{erro}</p>
        </div>
      </div>
    );
  }

  if (sucesso) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8 max-w-md w-full text-center border border-emerald-200">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Check size={32} className="text-emerald-600" />
          </div>
          <h1 className="text-xl font-black text-slate-800 dark:text-white mb-2">Assinatura Confirmada!</h1>
          <p className="text-slate-500 mb-2">OS #{os.id} assinada por {form.nome}</p>
          <p className="text-xs text-slate-400">
            Data: {new Date().toLocaleString("pt-BR")}
          </p>
          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
            <Shield size={24} className="mx-auto mb-2 text-blue-600" />
            <p className="text-xs text-blue-700 dark:text-blue-300">
              Documento com valor juridico. Protocolo registrado em {new Date().toLocaleString("pt-BR")}.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-slate-900 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6 md:p-8 mb-6 border border-slate-200 dark:border-slate-700">
          <div className="text-center mb-6">
            {os.logo_url && (
              <img src={os.logo_url} alt="Logo" className="h-12 mx-auto mb-4 object-contain" />
            )}
            <h1 className="text-2xl font-black text-slate-800 dark:text-white">Ordem de Servico #{os.id}</h1>
            <p className="text-sm text-slate-400">Revise os dados abaixo e assine digitalmente</p>
          </div>

          <div className="space-y-4 mb-6 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase block">Cliente</span>
                <span className="font-bold text-slate-800 dark:text-white">{os.cliente_nome}</span>
              </div>
              {os.cliente_telefone && <div>
                <span className="text-xs font-bold text-slate-400 uppercase block">Telefone</span>
                <span className="text-slate-600 dark:text-slate-300">{os.cliente_telefone}</span>
              </div>}
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase block">Data Emissao</span>
                <span className="text-slate-600 dark:text-slate-300">{new Date(os.data_abertura).toLocaleDateString("pt-BR")}</span>
              </div>
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase block">Tipo Servico</span>
                <span className="text-slate-600 dark:text-slate-300">{os.prioridade}</span>
              </div>
            </div>

            {os.descricao && (
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase block">Descricao</span>
                <p className="text-sm text-slate-600 dark:text-slate-300">{os.descricao}</p>
              </div>
            )}

            {os.ordem_servico_itens && os.ordem_servico_itens.length > 0 && (
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase block mb-2">Itens</span>
                <div className="space-y-1">
                  {os.ordem_servico_itens.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-slate-600 dark:text-slate-300">{item.descricao} x{item.quantidade}</span>
                      <span className="font-bold text-slate-800 dark:text-white">R$ {Number(item.valor_total).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-600">
              <span className="font-bold text-slate-800 dark:text-white">Valor Total</span>
              <span className="text-xl font-black text-blue-600">R$ {Number(os.valor_total || 0).toFixed(2)}</span>
            </div>
          </div>

          <form onSubmit={handleAssinar} className="space-y-5">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nome Completo *</label>
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Seu nome completo" required
                className="w-full p-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-blue-500 dark:bg-slate-700 dark:text-white" />
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">CPF</label>
                <input value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })}
                  placeholder="000.000.000-00"
                  className="w-full p-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-blue-500 dark:bg-slate-700 dark:text-white" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cargo</label>
                <input value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })}
                  placeholder="Seu cargo"
                  className="w-full p-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm outline-none focus:border-blue-500 dark:bg-slate-700 dark:text-white" />
              </div>
            </div>

            <SignaturePadCanvas onSave={setAssinatura} />

            <button type="submit" disabled={salvando}
              className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2">
              <PenLine size={20} /> {salvando ? "Assinando..." : "Assinar Documento"}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-4">
            Ao assinar, voce confirma a leitura e concordancia com os termos desta Ordem de Servico.
            Sua assinatura digital tem valor juridico conforme MP 2.200-2/2001.
          </p>
        </div>
      </div>
    </div>
  );
}
