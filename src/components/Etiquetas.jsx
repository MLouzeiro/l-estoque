import React, { useState } from 'react';
import { 
  Barcode, Printer, Download, X, Copy, Check 
} from 'lucide-react';
import { gerarCodigoBarras } from '../sistemas/estoque-pdv/regras';

export default function Etiquetas({ produto, onFechar }) {
  const [codigo, setCodigo] = useState(produto?.codigo || gerarCodigoBarras());
  const [quantidade, setQuantidade] = useState(1);
  const [copiado, setCopiado] = useState(false);

  function copiarCodigo() {
    navigator.clipboard.writeText(codigo);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  function gerarNovoCodigo() {
    setCodigo(gerarCodigoBarras());
  }

  function imprimirEtiqueta() {
    const conteudo = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Etiqueta - ${produto?.nome}</title>
        <style>
          @page { size: 70mm 30mm; margin: 2mm; }
          body { 
            font-family: Arial, sans-serif; 
            font-size: 10px;
            margin: 0;
            padding: 5mm;
          }
          .etiqueta {
            border: 1px solid #ccc;
            padding: 3mm;
            width: 64mm;
            height: 24mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .nome {
            font-weight: bold;
            font-size: 11px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .codigo {
            font-family: monospace;
            font-size: 14px;
            letter-spacing: 2px;
          }
          .preco {
            font-size: 16px;
            font-weight: bold;
          }
          .barras {
            text-align: center;
            font-family: 'Libre Barcode 128', monospace;
            font-size: 32px;
          }
        </style>
      </head>
      <body>
        ${Array(quantidade).fill('').map(() => `
          <div class="etiqueta">
            <div class="nome">${produto?.nome || 'Produto'}</div>
            <div class="codigo">${codigo}</div>
            <div class="preco">R$ ${Number(produto?.preco || 0).toFixed(2)}</div>
          </div>
        `).join('')}
      </body>
      </html>
    `;

    const janela = window.open('', '_blank');
    janela.document.write(conteudo);
    janela.document.close();
    janela.print();
  }

  function gerarSVG() {
    // Simples representação visual do código de barras
    const largura = 200;
    const altura = 80;
    
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">`;
    svg += `<rect width="${largura}" height="${altura}" fill="white"/>`;
    
    // Gerar barras baseado no código
    const barWidth = largura / codigo.length;
    let x = 10;
    
    for (let i = 0; i < codigo.length; i++) {
      const num = parseInt(codigo[i]);
      if (num % 2 === 0) {
        svg += `<rect x="${x}" y="10" width="${barWidth * 0.8}" height="50" fill="black"/>`;
      }
      x += barWidth;
    }
    
    svg += `<text x="${largura/2}" y="75" text-anchor="middle" font-family="monospace" font-size="10">${codigo}</text>`;
    svg += '</svg>';
    
    return svg;
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={onFechar}>
      <div 
        className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2">
            <Barcode size={20} /> Código de Barras / Etiqueta
          </h3>
          <button onClick={onFechar} className="hover:bg-white/10 p-2 rounded-lg">
            <X size={20} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-6 space-y-6">
          {/* Produto */}
          {produto && (
            <div className="bg-slate-50 dark:bg-slate-700/50 p-4 rounded-xl">
              <p className="text-sm text-slate-500">Produto</p>
              <p className="font-bold text-slate-800 dark:text-white">{produto.nome}</p>
              {produto.codigo && (
                <p className="text-xs text-slate-400 font-mono mt-1">Código original: {produto.codigo}</p>
              )}
            </div>
          )}

          {/* Código de Barras */}
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
              Código de Barras
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codigo}
                onChange={e => setCodigo(e.target.value)}
                className="flex-1 p-3 border border-slate-300 dark:border-slate-600 rounded-xl font-mono text-lg tracking-wider"
              />
              <button
                onClick={gerarNovoCodigo}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600"
                title="Gerar novo código"
              >
                <Barcode size={20} />
              </button>
              <button
                onClick={copiarCodigo}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600"
                title="Copiar código"
              >
                {copiado ? <Check size={20} className="text-green-600" /> : <Copy size={20} />}
              </button>
            </div>
          </div>

          {/* Preview do Código */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
            <div 
              className="inline-block"
              dangerouslySetInnerHTML={{ __html: gerarSVG() }}
            />
          </div>

          {/* Quantidade de Etiquetas */}
          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
              Quantidade de Etiquetas
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={quantidade}
              onChange={e => setQuantidade(parseInt(e.target.value) || 1)}
              className="w-full p-3 border border-slate-300 dark:border-slate-600 rounded-xl text-center text-lg font-bold"
            />
          </div>

          {/* Preço (preview) */}
          {produto?.preco && (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl text-center">
              <p className="text-sm text-emerald-700 dark:text-emerald-400">Preço na etiqueta</p>
              <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400">
                R$ {Number(produto.preco).toFixed(2)}
              </p>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-3">
          <button
            onClick={onFechar}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
          >
            Fechar
          </button>
          <button
            onClick={imprimirEtiqueta}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700"
          >
            <Printer size={16} /> Imprimir Etiqueta
          </button>
        </div>
      </div>
    </div>
  );
}
