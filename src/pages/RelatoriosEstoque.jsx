import React, { useState, useEffect } from 'react';
import { 
  FileText, Download, Filter, Calendar, 
  TrendingUp, Package, AlertTriangle, BarChart3 
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { 
  calcularCurvaABC, 
  calcularGiroEstoque, 
  gerarCSV, 
  downloadCSV,
  buscarHistoricoEstoque 
} from '../sistemas/estoque-pdv/regras';

export default function RelatoriosEstoque({ empresaId, produtos, estoquesPorProduto }) {
  const [abaAtiva, setAbaAtiva] = useState('resumo');
  const [historico, setHistorico] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (empresaId) carregarHistorico();
  }, [empresaId]);

  async function carregarHistorico() {
    setLoading(true);
    try {
      const data = await buscarHistoricoEstoque(empresaId);
      setHistorico(data);
    } catch (err) {
      console.error('Erro ao carregar histórico:', err);
    } finally {
      setLoading(false);
    }
  }

  function exportarProdutos() {
    const csv = gerarCSV(produtos, estoquesPorProduto);
    downloadCSV(csv, `produtos_${new Date().toISOString().split('T')[0]}.csv`);
  }

  function exportarCurvaABC() {
    const curvaABC = calcularCurvaABC(produtos);
    const cabecalho = 'Produto,Código,Preço,Estoque,Valor Total,Classificação\n';
    const linhas = curvaABC.map(p => 
      `"${p.nome}","${p.codigo || ''}",${p.preco},${p.estoque},${p.valorVenda.toFixed(2)},${p.classificacao}`
    ).join('\n');
    downloadCSV(cabecalho + linhas, `curva_abc_${new Date().toISOString().split('T')[0]}.csv`);
  }

  function exportarHistorico() {
    const cabecalho = 'Data,Produto,Tipo,Quantidade,Motivo\n';
    const linhas = historico.map(h => 
      `"${new Date(h.created_at).toLocaleDateString('pt-BR')}","${h.produtos?.nome || ''}","${h.tipo}",${h.quantidade},"${h.motivo || ''}"`
    ).join('\n');
    downloadCSV(cabecalho + linhas, `historico_estoque_${new Date().toISOString().split('T')[0]}.csv`);
  }

  // Calcular Curva ABC
  const curvaABC = calcularCurvaABC(produtos);
  const classificacaoA = curvaABC.filter(p => p.classificacao === 'A');
  const classificacaoB = curvaABC.filter(p => p.classificacao === 'B');
  const classificacaoC = curvaABC.filter(p => p.classificacao === 'C');

  // Produtos mais movimentados
  const maisMovimentados = historico.reduce((acc, h) => {
    const nome = h.produtos?.nome || 'Desconhecido';
    if (!acc[nome]) acc[nome] = { nome, entradas: 0, saidas: 0 };
    if (h.tipo === 'entrada') acc[nome].entradas += h.quantidade;
    else acc[nome].saidas += h.quantidade;
    return acc;
  }, {});
  
  const topMovimentados = Object.values(maisMovimentados)
    .sort((a, b) => (b.entradas + b.saidas) - (a.entradas + a.saidas))
    .slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
            <BarChart3 size={28} className="text-purple-600" />
            Relatórios de Estoque
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Análises, curva ABC e exportações
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportarProdutos}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold text-sm hover:bg-emerald-700"
          >
            <Download size={16} /> Exportar Produtos
          </button>
          <button
            onClick={exportarCurvaABC}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700"
          >
            <Download size={16} /> Exportar Curva ABC
          </button>
          <button
            onClick={exportarHistorico}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg font-bold text-sm hover:bg-purple-700"
          >
            <Download size={16} /> Exportar Histórico
          </button>
        </div>
      </div>

      {/* Abas */}
      <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
        {[
          { id: 'resumo', nome: 'Resumo' },
          { id: 'curva_abc', nome: 'Curva ABC' },
          { id: 'movimentacao', nome: 'Movimentação' },
          { id: 'alertas', nome: 'Alertas' },
        ].map(aba => (
          <button
            key={aba.id}
            onClick={() => setAbaAtiva(aba.id)}
            className={`flex-1 py-2 px-4 rounded-lg font-bold text-sm transition-all ${
              abaAtiva === aba.id
                ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {aba.nome}
          </button>
        ))}
      </div>

      {/* Conteúdo das Abas */}
      {abaAtiva === 'resumo' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Resumo Geral */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Resumo Geral</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400">Total de Produtos</span>
                <span className="font-bold text-slate-800 dark:text-white">{produtos.length}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400">Estoque Total (unidades)</span>
                <span className="font-bold text-slate-800 dark:text-white">
                  {produtos.reduce((acc, p) => acc + (Number(p.estoque) || 0), 0)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400">Produtos Críticos</span>
                <span className="font-bold text-orange-600">
                  {produtos.filter(p => p.estoque > 0 && p.estoque <= (p.estoque_minimo || 5)).length}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-400">Produtos Zerados</span>
                <span className="font-bold text-red-600">
                  {produtos.filter(p => p.estoque <= 0).length}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-600 dark:text-slate-400">Movimentações (mês)</span>
                <span className="font-bold text-slate-800 dark:text-white">
                  {historico.length}
                </span>
              </div>
            </div>
          </div>

          {/* Top Movimentados */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Mais Movimentados</h3>
            <div className="space-y-2">
              {topMovimentados.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate">
                    {item.nome}
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-green-600">+{item.entradas}</span>
                    <span className="text-red-600">-{item.saidas}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {abaAtiva === 'curva_abc' && (
        <div className="space-y-6">
          {/* Legenda */}
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500 rounded" />
              <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Classe A ({classificacaoA.length} produtos - 80% do valor)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-orange-500 rounded" />
              <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Classe B ({classificacaoB.length} produtos - 15% do valor)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-blue-500 rounded" />
              <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Classe C ({classificacaoC.length} produtos - 5% do valor)
              </span>
            </div>
          </div>

          {/* Tabela Curva ABC */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 uppercase text-xs">
                <tr>
                  <th className="p-4 text-left">Produto</th>
                  <th className="p-4 text-right">Preço</th>
                  <th className="p-4 text-right">Estoque</th>
                  <th className="p-4 text-right">Valor Total</th>
                  <th className="p-4 text-right">% Acumulado</th>
                  <th className="p-4 text-center">Classe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {curvaABC.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                    <td className="p-4 font-medium text-slate-800 dark:text-white">{p.nome}</td>
                    <td className="p-4 text-right text-slate-600 dark:text-slate-400">
                      R$ {Number(p.preco || 0).toFixed(2)}
                    </td>
                    <td className="p-4 text-right text-slate-600 dark:text-slate-400">{p.estoque}</td>
                    <td className="p-4 text-right font-bold text-slate-800 dark:text-white">
                      R$ {p.valorVenda.toFixed(2)}
                    </td>
                    <td className="p-4 text-right text-slate-600 dark:text-slate-400">
                      {p.percentualAcumulado.toFixed(1)}%
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        p.classificacao === 'A' ? 'bg-red-100 text-red-700' :
                        p.classificacao === 'B' ? 'bg-orange-100 text-orange-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {p.classificacao}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {abaAtiva === 'movimentacao' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-400 uppercase text-xs">
              <tr>
                <th className="p-4 text-left">Data</th>
                <th className="p-4 text-left">Produto</th>
                <th className="p-4 text-center">Tipo</th>
                <th className="p-4 text-right">Quantidade</th>
                <th className="p-4 text-left">Motivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {historico.slice(0, 50).map((h) => (
                <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                  <td className="p-4 text-slate-600 dark:text-slate-400">
                    {new Date(h.created_at).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="p-4 font-medium text-slate-800 dark:text-white">
                    {h.produtos?.nome || '-'}
                  </td>
                  <td className="p-4 text-center">
                    <span className={`px-2 py-1 rounded text-xs font-bold ${
                      h.tipo === 'entrada' 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {h.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                    </span>
                  </td>
                  <td className="p-4 text-right font-bold text-slate-800 dark:text-white">
                    {h.quantidade}
                  </td>
                  <td className="p-4 text-slate-600 dark:text-slate-400 text-sm">
                    {h.motivo || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {abaAtiva === 'alertas' && (
        <div className="space-y-4">
          {/* Produtos Estoque Baixo */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <AlertTriangle size={20} className="text-orange-500" />
              Estoque Baixo
            </h3>
            <div className="space-y-2">
              {produtos
                .filter(p => p.estoque > 0 && p.estoque <= (p.estoque_minimo || 5))
                .map(p => (
                  <div key={p.id} className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-white">{p.nome}</span>
                      <span className="text-sm text-slate-500 ml-2">({p.codigo})</span>
                    </div>
                    <span className="font-bold text-orange-600">{p.estoque} un.</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Produtos Vencidos ou Vencendo */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Calendar size={20} className="text-purple-500" />
              Validade Próxima
            </h3>
            <div className="space-y-2">
              {produtos
                .filter(p => {
                  if (!p.validade) return false;
                  const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
                  return dias <= 30;
                })
                .map(p => {
                  const dias = Math.ceil((new Date(p.validade) - new Date()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={p.id} className={`flex items-center justify-between p-3 rounded-lg ${
                      dias < 0 ? 'bg-red-50 dark:bg-red-900/20' : 'bg-purple-50 dark:bg-purple-900/20'
                    }`}>
                      <div>
                        <span className="font-bold text-slate-800 dark:text-white">{p.nome}</span>
                        <span className="text-sm text-slate-500 ml-2">
                          Vence: {new Date(p.validade).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <span className={`font-bold ${dias < 0 ? 'text-red-600' : 'text-purple-600'}`}>
                        {dias < 0 ? 'Vencido' : `${dias} dias`}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
