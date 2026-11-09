import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import Header from "../components/Header";
import { Filter, Calendar, CreditCard, Search, ArrowLeft } from "lucide-react";

export default function Vendas() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [vendas, setVendas] = useState([]);
  const [filtroData, setFiltroData] = useState("");
  const [filtroForma, setFiltroForma] = useState("todas");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchVendas();
  }, [user, filtroData, filtroForma]);

  const fetchVendas = async () => {
    try {
      setLoading(true);
      
      // 1. Identificar Empresa (User ou Admin Espião)
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      let oid = perfil?.organizacao_id;
      
      // Modo Espião
      const spyId = localStorage.getItem('admin_selected_org');
      if (perfil?.cargo === 'super_admin' && spyId) {
          oid = spyId;
      }

      if (!oid) return; // Segurança

      // 2. Busca filtrada
      let query = supabase
         .from("vendas_completas") // View ou Tabela
         .select("*")
         .eq("organizacao_id", oid); // FILTRO DE SEGURANÇA
      
      if (filtroData) {
        const dataInicio = new Date(filtroData).toISOString();
        query = query.gte("created_at", dataInicio);
      }
      
      if (filtroForma !== "todas") {
        // Mapeia para o valor salvo no banco se necessário (ex: 'dinheiro', 'credito')
        query = query.ilike("pagamento", `%${filtroForma}%`);
      }
      
      const { data, error } = await query.order("created_at", { ascending: false }).limit(50);
      
      if (error) console.error(error);
      else setVendas(data || []);
      
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatarData = (data) => new Date(data).toLocaleString('pt-BR');
  const formatarMoeda = (val) => Number(val).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});

  return (
    <div className="min-h-screen bg-slate-100">
      <Header />
      
      <div className="pt-16 px-4 pb-12 max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <div>
             <h1 className="text-3xl font-black text-slate-800 flex items-center gap-2">
                <CreditCard className="text-purple-600" /> Histórico de Vendas
             </h1>
             <p className="text-slate-500">Consulte todas as vendas realizadas no PDV.</p>
          </div>
          <Link to="/pdv" className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg hover:shadow-emerald-200 transition-all flex items-center gap-2">
             <Search size={18} /> Ir para o PDV
          </Link>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mb-8">
          <div className="flex flex-col md:flex-row gap-4 items-end">
             <div className="flex-1 w-full">
                <label className="text-xs font-bold text-slate-400 uppercase mb-1 flex items-center gap-1"><Calendar size={12}/> Data Inicial</label>
                <input
                  type="date"
                  value={filtroData}
                  onChange={(e) => setFiltroData(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 focus:border-purple-400 outline-none font-bold text-slate-700"
                />
             </div>
             <div className="flex-1 w-full">
                <label className="text-xs font-bold text-slate-400 uppercase mb-1 flex items-center gap-1"><Filter size={12}/> Forma Pagamento</label>
                <select
                  value={filtroForma}
                  onChange={(e) => setFiltroForma(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 focus:border-purple-400 outline-none font-bold text-slate-700"
                >
                  <option value="todas">Todas as Formas</option>
                  <option value="pix">Pix</option>
                  <option value="debito">Débito</option>
                  <option value="credito">Crédito</option>
                  <option value="dinheiro">Dinheiro</option>
                </select>
             </div>
             <button onClick={fetchVendas} className="w-full md:w-auto px-8 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-all">
               Filtrar
             </button>
          </div>
        </div>

        {/* Lista Vendas */}
        {loading ? (
           <div className="text-center py-20 text-slate-400">Carregando vendas...</div>
        ) : (
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             {vendas.map((venda) => (
               <div key={venda.id} className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-md transition-all relative overflow-hidden group">
                 <div className={`absolute top-0 left-0 w-1.5 h-full ${venda.pagamento?.includes('credito') ? 'bg-purple-500' : venda.pagamento?.includes('debito') ? 'bg-blue-500' : 'bg-emerald-500'}`}></div>
                 
                 <div className="flex justify-between items-start mb-4 pl-3">
                    <span className="text-xs font-mono bg-slate-100 text-slate-500 px-2 py-1 rounded">#{venda.id.slice(0,8)}</span>
                    <span className="text-xs font-bold text-slate-400">{formatarData(venda.created_at)}</span>
                 </div>

                 <div className="pl-3 mb-4">
                    <p className="text-3xl font-black text-slate-800">{formatarMoeda(venda.total)}</p>
                    <p className="text-sm font-bold text-slate-500 uppercase flex items-center gap-1 mt-1">
                       {venda.pagamento} 
                       {venda.parcelas > 1 && <span className="text-purple-600">({venda.parcelas}x)</span>}
                    </p>
                 </div>

                 <details className="pl-3 text-sm border-t border-slate-50 pt-3">
                   <summary className="cursor-pointer font-bold text-slate-600 hover:text-purple-600 list-none flex items-center justify-between">
                      Ver Itens <span>▼</span>
                   </summary>
                   <div className="mt-2 bg-slate-50 p-3 rounded-xl space-y-2 max-h-40 overflow-y-auto">
                      {/* Tenta fazer parse se for string JSON ou usa direto se for objeto JOIN */}
                      {/* Ajuste conforme seu banco retorna os itens (via join ou campo json) */}
                      {venda.venda_itens ? (
                         venda.venda_itens.map((item, i) => (
                            <div key={i} className="flex justify-between text-xs text-slate-600 border-b border-slate-200 last:border-0 pb-1 last:pb-0">
                               <span>{item.quantidade}x {item.nome_produto}</span>
                               <span className="font-bold">{formatarMoeda(item.subtotal)}</span>
                            </div>
                         ))
                      ) : (
                         <p className="text-xs text-slate-400 italic">Detalhes não carregados (verifique sua View)</p>
                      )}
                   </div>
                 </details>
               </div>
             ))}
           </div>
        )}

        {vendas.length === 0 && !loading && (
          <div className="text-center py-20 text-slate-400 bg-white rounded-3xl border-2 border-dashed border-slate-200">
            <div className="text-5xl mb-4 opacity-30">🧾</div>
            <h2 className="text-xl font-bold mb-2">Nenhuma venda encontrada</h2>
            <p className="text-sm">Tente mudar os filtros ou realize uma venda no PDV.</p>
          </div>
        )}
      </div>
    </div>
  );
}
