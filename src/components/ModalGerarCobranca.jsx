import React, { useState } from 'react';
import { X, QrCode, FileText, Copy, Check, Loader2, AlertCircle, Download } from 'lucide-react';
import QRCode from 'react-qr-code';
import { useCobranca } from '../hooks/useCobranca';

/**
 * Modal para gerar PIX ou Boleto
 * @param {Object} props
 * @param {boolean} props.isOpen - Se o modal está aberto
 * @param {function} props.onClose - Função ao fechar
 * @param {Object} props.cliente - Dados do cliente
 * @param {function} props.onSuccess - Callback após sucesso
 */
export function ModalGerarCobranca({ isOpen, onClose, cliente, onSuccess }) {
  const { gerarPIX, gerarBoleto, loading, erro, limparErro } = useCobranca();
  
  const [tipo, setTipo] = useState('PIX'); // PIX ou BOLETO
  const [valor, setValor] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [descricao, setDescricao] = useState('');
  const [resultado, setResultado] = useState(null);
  const [copiado, setCopiado] = useState(false);

  if (!isOpen) return null;

  const handleGerar = async () => {
    if (!valor || !dataVencimento) return;

    limparErro();
    
    const dados = {
      cliente: {
        id: cliente?.id,
        nome: cliente?.razao_social || cliente?.nome || 'Cliente',
        cpf_cnpj: cliente?.cnpj_cpf,
        email: cliente?.email,
        telefone: cliente?.telefone,
        asaas_customer_id: cliente?.asaas_customer_id,
      },
      valor: parseFloat(valor),
      dataVencimento,
      descricao: descricao || `Cobrança - ${cliente?.razao_social || cliente?.nome || 'Cliente'}`,
    };

    let res;
    if (tipo === 'PIX') {
      res = await gerarPIX(dados);
    } else {
      res = await gerarBoleto(dados);
    }

    if (res.sucesso) {
      setResultado(res);
      if (onSuccess) onSuccess(res);
    }
  };

  const handleCopiar = (texto) => {
    navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const handleFechar = () => {
    setResultado(null);
    setValor('');
    setDataVencimento('');
    setDescricao('');
    limparErro();
    onClose();
  };

  // Formatar valor para exibição
  const formatarValor = (v) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            {tipo === 'PIX' ? <QrCode size={20} /> : <FileText size={20} />}
            Gerar {tipo === 'PIX' ? 'PIX' : 'Boleto'}
          </h2>
          <button
            onClick={handleFechar}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X size={20} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-4 overflow-y-auto max-h-[calc(90vh-140px)]">
          {!resultado ? (
            <>
              {/* Seletor de Tipo */}
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setTipo('PIX')}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                    tipo === 'PIX'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <QrCode size={18} />
                  PIX
                </button>
                <button
                  onClick={() => setTipo('BOLETO')}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                    tipo === 'BOLETO'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <FileText size={18} />
                  Boleto
                </button>
              </div>

              {/* Dados do Cliente */}
              <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3 mb-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Cliente</p>
                <p className="font-bold text-slate-800 dark:text-white">
                  {cliente?.razao_social || cliente?.nome || 'Cliente'}
                </p>
                {cliente?.cnpj_cpf && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {cliente.cnpj_cpf}
                  </p>
                )}
              </div>

              {/* Valor */}
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Data de Vencimento */}
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Data de Vencimento
                </label>
                <input
                  type="date"
                  value={dataVencimento}
                  onChange={(e) => setDataVencimento(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Descrição */}
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Descrição (opcional)
                </label>
                <input
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descrição da cobrança"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Erro */}
              {erro && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm mb-4">
                  <AlertCircle size={16} />
                  {erro}
                </div>
              )}
            </>
          ) : (
            /* Resultado */
            <div className="text-center">
              {tipo === 'PIX' && resultado.qrCode ? (
                <>
                  {/* QR Code PIX */}
                  <div className="bg-white p-4 rounded-xl inline-block mb-4">
                    <QRCode value={resultado.copiaCola || ''} size={200} />
                  </div>
                  
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
                    Escaneie o QR Code ou copie o código PIX
                  </p>

                  {/* Código PIX Copia e Cola */}
                  <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-3 mb-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">PIX Copia e Cola</p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={resultado.copiaCola || ''}
                        className="flex-1 text-xs bg-transparent text-slate-800 dark:text-white truncate"
                      />
                      <button
                        onClick={() => handleCopiar(resultado.copiaCola)}
                        className="p-2 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg hover:bg-purple-200 dark:hover:bg-purple-900/50"
                      >
                        {copiado ? <Check size={16} /> : <Copy size={16} />}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                /* Boleto */
                <div className="mb-4">
                  <div className="w-16 h-16 mx-auto mb-4 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                    <FileText size={32} className="text-blue-600 dark:text-blue-400" />
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mb-4">
                    Boleto gerado com sucesso!
                  </p>
                  
                  {resultado.bankSlipUrl && (
                    <a
                      href={resultado.bankSlipUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg font-bold text-sm hover:bg-blue-600 transition-colors"
                    >
                      <Download size={16} />
                      Baixar Boleto
                    </a>
                  )}
                </div>
              )}

              {/* Valor e Vencimento */}
              <div className="bg-slate-50 dark:bg-slate-700 rounded-xl p-4 mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-slate-500">Valor:</span>
                  <span className="font-bold text-slate-800 dark:text-white">
                    {formatarValor(valor)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-500">Vencimento:</span>
                  <span className="font-bold text-slate-800 dark:text-white">
                    {new Date(dataVencimento + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </span>
                </div>
              </div>

              {/* Link da Fatura */}
              {resultado.invoiceUrl && (
                <a
                  href={resultado.invoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-purple-600 dark:text-purple-400 hover:underline"
                >
                  Ver fatura completa
                </a>
              )}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700">
          {!resultado ? (
            <div className="flex gap-2">
              <button
                onClick={handleFechar}
                className="flex-1 py-3 px-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleGerar}
                disabled={!valor || !dataVencimento || loading}
                className="flex-1 py-3 px-4 bg-purple-600 text-white rounded-xl font-bold text-sm hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Gerando...
                  </>
                ) : (
                  `Gerar ${tipo}`
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={handleFechar}
              className="w-full py-3 px-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ModalGerarCobranca;
