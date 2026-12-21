import React, { useState, useRef } from 'react';
import { 
  Upload, FileText, Check, X, AlertTriangle, 
  Download, Loader2 
} from 'lucide-react';
import { parsearCSV, importarProdutos } from '../sistemas/estoque-pdv/regras';

export default function ImportacaoProdutos({ empresaId, onImportado, onFechar }) {
  const [arquivo, setArquivo] = useState(null);
  const [preview, setPreview] = useState([]);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const fileInputRef = useRef(null);

  function handleArquivo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setArquivo(file);
    setResultado(null);
    setErro(null);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const conteudo = event.target.result;
        const produtos = parsearCSV(conteudo);
        setPreview(produtos);
      } catch (err) {
        setErro('Erro ao ler arquivo: ' + err.message);
        setPreview([]);
      }
    };
    reader.readAsText(file);
  }

  async function handleImportar() {
    if (!preview.length) return;
    
    setImportando(true);
    setErro(null);
    
    try {
      const resultado = await importarProdutos(empresaId, preview);
      setResultado(resultado);
      
      if (resultado.sucessos > 0 && onImportado) {
        onImportado();
      }
    } catch (err) {
      setErro('Erro na importação: ' + err.message);
    } finally {
      setImportando(false);
    }
  }

  function baixarModelo() {
    const modelo = 'Nome,Código,Preço,Custo,Estoque,Categoria,Marca\n'
      + 'Produto Exemplo,7891234567890,29.90,15.00,100,Geral,Marca\n'
      + 'Outro Produto,7891234567891,49.90,25.00,50,Eletrônicos,OutraMarca\n';
    
    const blob = new Blob([modelo], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'modelo_importacao.csv';
    link.click();
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={onFechar}>
      <div 
        className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2">
            <Upload size={20} /> Importar Produtos
          </h3>
          <button onClick={onFechar} className="hover:bg-white/10 p-2 rounded-lg">
            <X size={20} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-6 overflow-y-auto flex-1">
          {!resultado ? (
            <>
              {/* Instruções */}
              <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl mb-6">
                <h4 className="font-bold text-blue-800 dark:text-blue-300 mb-2">
                  Como importar:
                </h4>
                <ol className="text-sm text-blue-700 dark:text-blue-400 space-y-1 list-decimal list-inside">
                  <li>Baixe o modelo de planilha abaixo</li>
                  <li>Preencha com seus produtos</li>
                  <li>Salve como CSV (separado por vírgulas)</li>
                  <li>Selecione o arquivo e clique em Importar</li>
                </ol>
                <button
                  onClick={baixarModelo}
                  className="mt-3 flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700"
                >
                  <Download size={16} /> Baixar Modelo CSV
                </button>
              </div>

              {/* Upload */}
              <div 
                className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-8 text-center hover:border-purple-400 transition-colors cursor-pointer mb-6"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={handleArquivo}
                />
                <FileText size={48} className="mx-auto text-slate-400 mb-4" />
                {arquivo ? (
                  <div>
                    <p className="font-bold text-slate-800 dark:text-white">{arquivo.name}</p>
                    <p className="text-sm text-slate-500">{preview.length} produtos encontrados</p>
                  </div>
                ) : (
                  <div>
                    <p className="font-bold text-slate-700 dark:text-slate-300">
                      Arraste ou clique para selecionar
                    </p>
                    <p className="text-sm text-slate-500">Formato: CSV (.csv)</p>
                  </div>
                )}
              </div>

              {/* Erro */}
              {erro && (
                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl mb-6 flex items-center gap-2 text-red-700 dark:text-red-300">
                  <AlertTriangle size={16} />
                  {erro}
                </div>
              )}

              {/* Preview */}
              {preview.length > 0 && (
                <div>
                  <h4 className="font-bold text-slate-800 dark:text-white mb-3">
                    Preview ({preview.length} produtos)
                  </h4>
                  <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-700 sticky top-0">
                        <tr>
                          <th className="p-3 text-left text-xs font-bold text-slate-600 dark:text-slate-400">Nome</th>
                          <th className="p-3 text-left text-xs font-bold text-slate-600 dark:text-slate-400">Código</th>
                          <th className="p-3 text-right text-xs font-bold text-slate-600 dark:text-slate-400">Preço</th>
                          <th className="p-3 text-right text-xs font-bold text-slate-600 dark:text-slate-400">Estoque</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {preview.slice(0, 20).map((p, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                            <td className="p-3 font-medium text-slate-800 dark:text-white">{p.nome}</td>
                            <td className="p-3 text-slate-500 font-mono text-xs">{p.codigo || '-'}</td>
                            <td className="p-3 text-right text-slate-600 dark:text-slate-400">
                              R$ {p.preco.toFixed(2)}
                            </td>
                            <td className="p-3 text-right text-slate-600 dark:text-slate-400">{p.estoque}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {preview.length > 20 && (
                    <p className="text-sm text-slate-500 mt-2">
                      ...e mais {preview.length - 20} produtos
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Resultado */
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={40} className="text-green-600" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">
                Importação Concluída!
              </h3>
              <div className="space-y-2 text-slate-600 dark:text-slate-400">
                <p>
                  <span className="font-bold text-green-600">{resultado.sucessos}</span> produtos importados com sucesso
                </p>
                {resultado.erros.length > 0 && (
                  <p>
                    <span className="font-bold text-red-600">{resultado.erros.length}</span> erros encontrados
                  </p>
                )}
              </div>
              
              {resultado.erros.length > 0 && (
                <div className="mt-6 text-left bg-red-50 dark:bg-red-900/20 p-4 rounded-xl max-h-48 overflow-y-auto">
                  <h4 className="font-bold text-red-700 dark:text-red-300 mb-2">Erros:</h4>
                  {resultado.erros.map((e, idx) => (
                    <p key={idx} className="text-sm text-red-600 dark:text-red-400">
                      • {e.produto}: {e.erro}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button
            onClick={onFechar}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
          >
            {resultado ? 'Fechar' : 'Cancelar'}
          </button>
          {!resultado && (
            <button
              onClick={handleImportar}
              disabled={!preview.length || importando}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {importando ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Importando...
                </>
              ) : (
                <>
                  <Upload size={16} /> Importar {preview.length} Produtos
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
