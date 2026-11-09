import React, { useState, useEffect } from 'react';
import { 
  Search, Filter, QrCode, FileText, CheckCircle2, 
  Clock, AlertTriangle, XCircle, Eye, RefreshCw, 
  Download, ExternalLink, Calendar, DollarSign
} from 'lucide-react';
import { useCobranca } from '../hooks/useCobranca';

// Configuração de status
const statusConfig = {
  pendente: { 
    label: 'Pendente', 
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    icon: Clock 
  },
  pago: { 
    label: 'Pago', 
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    icon: CheckCircle2 
  },
  atrasado: { 
    label: 'Atrasado', 
    color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    icon: AlertTriangle 
  },
  cancelado: { 
    label: 'Cancelado', 
    color: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400',
    icon: XCircle 
  },
};

// Configuração de tipo
const tipoConfig = {
  PIX: { label: 'PIX', icon: QrCode, color: 'text-emerald-600' },
  BOLETO: { label: 'Boleto', icon: FileText, color: 'text-blue-600' },
  CARTAO: { label: 'Cartão', icon: FileText, color: 'text-purple-600' },
};

/**
 * Lista de cobranças com filtros e ações
 */
export function ListaCobrancas({ onGerarNova }) {
  const { cobrancas, loading, listarCobrancas, calcularTotais } = useCobranca();
  
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [ordenacao, setOrdenacao] = useState('recentes');

  useEffect(() => {
    listarCobrancas();
  }, []);

  // Filtrar cobranças
  const cobrancasFiltradas = cobrancas
    .filter(c => {
      // Filtro de busca
      if (busca) {
        const buscaLower = busca.toLowerCase();
        if (
          !c.descricao?.toLowerCase().includes(buscaLower) &&
          !c.asaas_payment_id?.toLowerCase().includes(buscaLower)
        ) {
          return false;
        }
      }
      
      // Filtro de status
      if (filtroStatus !== 'todos' && c.status !== filtroStatus) {
        return false;
      }
      
      // Filtro de tipo
      if (filtroTipo !== 'todos' && c.tipo !== filtroTipo) {
        return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      // Ordenação
      switch (ordenacao) {
        case 'recentes':
          return new Date(b.created_at) - new Date(a.created_at);
        case 'antigos':
          return new Date(a.created_at) - new Date(b.created_at);
        case 'valor_maior':
          return Number(b.valor) - Number(a.valor);
        case 'valor_menor':
          return Number(a.valor) - Number(b.valor);
        case 'vencimento':
          return new Date(a.data_vencimento) - new Date(b.data_vencimento);
        default:
          return 0;
      }
    });

  const totais = calcularTotais();

  // Formatar valor
  const formatarValor = (v) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  // Formatar data
  const formatarData = (d) => {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('pt-BR');
  };

  return (
    <div>
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total</p>
          <p className="text-2xl font-black text-slate-800 dark:text-white">{totais.total}</p>
          <p className="text-xs text-slate-500">{formatarValor(totais.valorTotal)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <p className="text-xs text-yellow-500 mb-1">Pendentes</p>
          <p className="text-2xl font-black text-yellow-600">{totais.pendentes}</p>
          <p className="text-xs text-yellow-500">{formatarValor(totais.valorPendente)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <p className="text-xs text-green-500 mb-1">Pagas</p>
          <p className="text-2xl font-black text-green-600">{totais.pagas}</p>
          <p className="text-xs text-green-500">{formatarValor(totais.valorPago)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <p className="text-xs text-red-500 mb-1">Atrasadas</p>
          <p className="text-2xl font-black text-red-600">{totais.atrasadas}</p>
          <p className="text-xs text-red-500">{formatarValor(totais.valorAtrasado)}</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 mb-4">
        <div className="flex flex-wrap gap-4">
          {/* Busca */}
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar cobrança..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Filtro Status */}
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="px-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="todos">Todos os Status</option>
            <option value="pendente">Pendentes</option>
            <option value="pago">Pagas</option>
            <option value="atrasado">Atrasadas</option>
            <option value="cancelado">Canceladas</option>
          </select>

          {/* Filtro Tipo */}
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="px-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="todos">Todos os Tipos</option>
            <option value="PIX">PIX</option>
            <option value="BOLETO">Boleto</option>
            <option value="CARTAO">Cartão</option>
          </select>

          {/* Ordenação */}
          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value)}
            className="px-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="recentes">Mais Recentes</option>
            <option value="antigos">Mais Antigos</option>
            <option value="valor_maior">Maior Valor</option>
            <option value="valor_menor">Menor Valor</option>
            <option value="vencimento">Vencimento</option>
          </select>
        </div>
      </div>

      {/* Botão Nova Cobrança */}
      <div className="flex justify-end mb-4">
        <button
          onClick={onGerarNova}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg font-bold text-sm hover:bg-purple-700 transition-colors"
        >
          <QrCode size={16} />
          Nova Cobrança
        </button>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : cobrancasFiltradas.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <QrCode size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
          <p className="text-slate-500 dark:text-slate-400">Nenhuma cobrança encontrada</p>
          <button
            onClick={onGerarNova}
            className="mt-4 px-4 py-2 bg-purple-600 text-white rounded-lg font-bold text-sm hover:bg-purple-700 transition-colors"
          >
            Gerar Primeira Cobrança
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {cobrancasFiltradas.map((cobranca) => {
            const StatusIcon = statusConfig[cobranca.status]?.icon || Clock;
            const TipoIcon = tipoConfig[cobranca.tipo]?.icon || FileText;
            
            return (
              <div
                key={cobranca.id}
                className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between gap-4">
                  {/* Info */}
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {/* Tipo */}
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-700 ${tipoConfig[cobranca.tipo]?.color || 'text-slate-500'}`}>
                      <TipoIcon size={20} />
                    </div>
                    
                    {/* Detalhes */}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-800 dark:text-white truncate">
                        {cobranca.descricao || 'Cobrança'}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{cobranca.tipo}</span>
                        <span>•</span>
                        <span>{formatarData(cobranca.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Valor e Status */}
                  <div className="text-right">
                    <p className="font-bold text-slate-800 dark:text-white">
                      {formatarValor(cobranca.valor)}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <StatusIcon size={12} />
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${statusConfig[cobranca.status]?.color || 'bg-slate-100 text-slate-600'}`}>
                        {statusConfig[cobranca.status]?.label || cobranca.status}
                      </span>
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="flex items-center gap-2">
                    {cobranca.boleto_url && (
                      <a
                        href={cobranca.boleto_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                        title="Baixar Boleto"
                      >
                        <Download size={16} />
                      </a>
                    )}
                    <button
                      className="p-2 text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
                      title="Ver Detalhes"
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ListaCobrancas;
