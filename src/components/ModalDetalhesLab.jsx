import React, { useEffect, useState } from 'react';
import { X, FlaskConical, Calendar, User } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

export function ModalDetalhesLab({ financeiroId, onClose }) {
  const [detalhes, setDetalhes] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDetails() {
      if (!financeiroId) return;
      
      // Busca na tabela de integração usando o ID do financeiro
      const { data, error } = await supabase
        .from('integracao_lab')
        .select('*')
        .eq('financeiro_id', financeiroId)
        .single();

      if (data) {
        // O payload_json contém a lista de itens salva pelo webhook
        setDetalhes(data);
      }
      setLoading(false);
    }

    fetchDetails();
  }, [financeiroId]);

  if (!financeiroId) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
        
        {/* Cabeçalho */}
        <div className="bg-indigo-600 p-6 flex justify-between items-start">
          <div className="flex items-center gap-3 text-white">
            <div className="p-2 bg-indigo-500/50 rounded-lg">
              <FlaskConical size={24} />
            </div>
            <div>
              <h3 className="font-bold text-lg">Detalhes do Laboratório</h3>
              <p className="text-indigo-200 text-xs">Integração via API</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-6">
          {loading ? (
            <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div></div>
          ) : detalhes ? (
            <div className="space-y-6">
              
              {/* Info Paciente */}
              <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center gap-3">
                  <User className="text-slate-400" size={20} />
                  <div>
                    <p className="text-xs text-slate-500 font-bold uppercase">Paciente</p>
                    <p className="font-bold text-slate-800">{detalhes.paciente_nome}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500 font-bold uppercase">Protocolo</p>
                  <p className="font-mono text-sm text-slate-600">{detalhes.lab_atendimento_id}</p>
                </div>
              </div>

              {/* Lista de Itens */}
              <div>
                <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  Itens do Atendimento
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100 text-slate-500 font-bold text-xs uppercase">
                      <tr>
                        <th className="p-3">Exame</th>
                        <th className="p-3 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detalhes.payload_json?.itens?.map((item, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-3 text-slate-700">{item.exame}</td>
                          <td className="p-3 text-right font-bold text-slate-800">
                            R$ {Number(item.preco).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-indigo-50 text-indigo-900 font-bold">
                      <tr>
                        <td className="p-3 text-right">Total</td>
                        <td className="p-3 text-right">R$ {Number(detalhes.valor_total).toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Rodapé Data */}
              <div className="text-center">
                 <p className="text-xs text-slate-400 flex items-center justify-center gap-1">
                    <Calendar size={12} /> Importado em {new Date(detalhes.data_integracao).toLocaleString('pt-BR')}
                 </p>
              </div>

            </div>
          ) : (
            <div className="text-center text-slate-400 py-8">
              Detalhes não encontrados para este lançamento.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
