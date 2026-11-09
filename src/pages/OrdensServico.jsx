import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import { useEmpresa } from "../contexts/EmpresaContext";
import {
  Wrench, Plus, Search, Clock, CheckCircle2, XCircle,
  AlertCircle, ArrowUp, ShieldAlert
} from "lucide-react";
import { listarOrdensServico, getKPIs } from "../services/ordemServicoService";

const statusConfig = {
  aberta: { label: "Aberta", color: "bg-blue-100 text-blue-700", icon: Clock },
  em_andamento: { label: "Em Andamento", color: "bg-yellow-100 text-yellow-700", icon: AlertCircle },
  concluida: { label: "Concluída", color: "bg-emerald-100 text-emerald-700", icon: CheckCircle2 },
  cancelada: { label: "Cancelada", color: "bg-red-100 text-red-700", icon: XCircle },
};

const prioridadeConfig = {
  baixa: "text-slate-400",
  normal: "text-blue-500",
  alta: "text-orange-500",
  urgente: "text-red-500",
};

export default function OrdensServico() {
  const { user } = useAuth();
  const { empresaAtiva } = useEmpresa();
  const navigate = useNavigate();
  const assinaturaAtiva = empresaAtiva?.status_assinatura === "ativo";
  const [ordens, setOrdens] = useState([]);
  const [kpis, setKpis] = useState({ abertas: 0, andamento: 0, concluidas: 0, totalFaturado: 0 });
  const [loading, setLoading] = useState(true);
  const [filtroStatus, setFiltroStatus] = useState("todas");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    if (user) carregarDados();
  }, [user, filtroStatus, busca]);

  async function carregarDados() {
    const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
    const oid = getOrganizacaoID(perfil);
    if (!oid) return;
    setLoading(true);
    try {
      const [ordensData, kpisData] = await Promise.all([
        listarOrdensServico(oid, { status: filtroStatus, busca }),
        getKPIs(oid),
      ]);
      setOrdens(ordensData);
      setKpis(kpisData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const KPICard = ({ titulo, valor, cor, icon: Icon }) => (
    <div className={`bg-white p-5 rounded-2xl border border-slate-100 shadow-sm ${cor}`}>
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-current bg-opacity-10">
          <Icon size={24} className="text-current" />
        </div>
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase">{titulo}</p>
          <p className="text-2xl font-black text-slate-800">{valor}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
            <Wrench className="text-purple-600" /> Ordens de Serviço
          </h1>
          <p className="text-slate-500 text-sm">Gerencie os serviços da sua empresa</p>
        </div>
        <button
          onClick={() => navigate("/ordens-servico/nova")}
          className="bg-purple-600 text-white px-5 py-3 rounded-xl font-bold hover:bg-purple-700 shadow-lg shadow-purple-200 flex items-center gap-2 transition-all active:scale-95"
        >
          <Plus size={20} /> Nova OS
        </button>
      </div>

      {!assinaturaAtiva && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-2xl mb-6 flex items-center gap-3">
          <ShieldAlert size={24} className="text-red-500 flex-shrink-0" />
          <div>
            <p className="font-bold text-red-700 dark:text-red-400 text-sm">Assinatura Inativa</p>
            <p className="text-xs text-red-600 dark:text-red-300">Renove sua assinatura para poder concluir ordens de serviço.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard titulo="Abertas" valor={kpis.abertas} cor="text-blue-600" icon={Clock} />
        <KPICard titulo="Em Andamento" valor={kpis.andamento} cor="text-yellow-600" icon={AlertCircle} />
        <KPICard titulo="Concluídas" valor={kpis.concluidas} cor="text-emerald-600" icon={CheckCircle2} />
        <KPICard titulo="Faturado" valor={`R$ ${kpis.totalFaturado.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} cor="text-purple-600" icon={Wrench} />
      </div>

      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por cliente ou descrição..."
            className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-purple-500 outline-none"
          />
        </div>
        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 outline-none"
        >
          <option value="todas">Todas</option>
          <option value="aberta">Abertas</option>
          <option value="em_andamento">Em Andamento</option>
          <option value="concluida">Concluídas</option>
          <option value="cancelada">Canceladas</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400 font-bold">Carregando...</div>
      ) : ordens.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Wrench size={48} className="mx-auto mb-4 opacity-30" />
          <p className="font-bold">Nenhuma ordem de serviço encontrada</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ordens.map((os) => {
            const st = statusConfig[os.status] || statusConfig.aberta;
            const pr = prioridadeConfig[os.prioridade] || "text-slate-400";
            const StIcon = st.icon;
            return (
              <div
                key={os.id}
                onClick={() => navigate(`/ordens-servico/${os.id}`)}
                className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg hover:border-purple-200 dark:hover:border-purple-700 transition-all cursor-pointer active:scale-[0.98]"
              >
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-mono font-bold text-slate-400">#{os.id}</span>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${st.color}`}>
                    <StIcon size={12} className="inline mr-1" />
                    {st.label}
                  </span>
                </div>
                <h3 className="font-bold text-slate-800 dark:text-white mb-1">{os.cliente_nome || "Cliente não informado"}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">{os.descricao}</p>
                <div className="flex justify-between items-center text-xs text-slate-400 pt-3 border-t border-slate-50 dark:border-slate-700">
                  <span className="flex items-center gap-1">
                    <ArrowUp size={14} className={pr} />
                    {os.prioridade || "normal"}
                  </span>
                  <span className="font-bold text-slate-700 dark:text-white">
                    R$ {Number(os.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
