import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { 
  Building2, Plus, ShieldCheck, Trash2, Settings, Upload, Check, X, ToggleLeft
} from "lucide-react";
import { atualizarModulosEmpresa, uploadLogo } from "../services/empresaService";
import Header from "../components/Header";

const MASTER_PASSWORD = import.meta.env.VITE_MASTER_PASSWORD || "Senha@123";

export default function Admin() {
  const navigate = useNavigate();
  const [empresas, setEmpresas] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [modalOpen, setModalOpen] = useState(false);
  const [novaEmpresa, setNovaEmpresa] = useState({ nome: "", documento: "" });
  const [editandoModulos, setEditandoModulos] = useState(null);
  const [modulosTemp, setModulosTemp] = useState([]);
  const [logosUpload, setLogosUpload] = useState({});

  const MODULOS_DISPONIVEIS = [
    { key: "dashboard", label: "Dashboard" },
    { key: "financeiro", label: "Financeiro" },
    { key: "estoque", label: "Estoque" },
    { key: "contratos", label: "Contratos" },
    { key: "pdv", label: "PDV" },
    { key: "relatorios", label: "Relatorios" },
    { key: "ordens_servico", label: "Ordens de Servico" },
    { key: "crm", label: "CRM" },
  ];

  useEffect(() => {
    carregarEmpresas();
  }, []);

  async function carregarEmpresas() {
    setLoading(true);
    // Ordena por criação para as mais novas aparecerem primeiro
    const { data } = await supabase.from('organizacoes').select('*').order('created_at', { ascending: false });
    setEmpresas(data || []);
    setLoading(false);
  }

  // --- FUNÇÃO PARA MUDAR STATUS (ATIVO/SUSPENSO) ---
  async function mudarStatus(empresaId, novoStatus) {
    try {
      // Atualiza no banco
      const { error } = await supabase
        .from('organizacoes')
        .update({ status_assinatura: novoStatus }) // Verifique se criou esta coluna no SQL!
        .eq('id', empresaId);

      if (error) throw error;
      
      // Atualiza lista localmente
      setEmpresas(empresas.map(emp => 
        emp.id === empresaId ? { ...emp, status_assinatura: novoStatus } : emp
      ));
      
      // Feedback visual simples (opcional: trocar por toast)
      // alert("Status atualizado para: " + novoStatus.toUpperCase());
    } catch (error) {
      alert("Erro ao mudar status: " + error.message);
    }
  }

  // --- FUNÇÃO PARA ACESSAR COMO ESPIÃO (IMPERSONATE) ---
  const acessarEmpresa = (empresa) => {
    // Limpa sessão anterior de admin
    localStorage.removeItem('admin_selected_org');
    localStorage.removeItem('admin_selected_name');
    localStorage.removeItem('admin_selected_modules');

    // Define nova sessão
    localStorage.setItem('admin_selected_org', empresa.id);
    localStorage.setItem('admin_selected_name', empresa.nome);
    
    const modulosParaSalvar = JSON.stringify(empresa.modulos || []);
    localStorage.setItem('admin_selected_modules', modulosParaSalvar);

    // Redireciona para o dashboard da empresa
    window.location.href = '/';
  };

  async function criarEmpresa(e) {
    e.preventDefault();
    const { error } = await supabase.from('organizacoes').insert([{
      nome: novaEmpresa.nome,
      cnpj: novaEmpresa.documento,
      ativo: true, // Campo legado (pode manter true)
      status_assinatura: 'ativo', // Novo campo de controle
      modulos: ['pdv', 'estoque', 'financeiro']
    }]);

    if (error) {
      alert("Erro: " + error.message);
    } else {
      alert("✅ Empresa criada!");
      setModalOpen(false);
      setNovaEmpresa({ nome: "", documento: "" });
      carregarEmpresas();
    }
  }

  // --- FUNÇÃO DELETAR COM SENHA MASTER (CORRIGIDA) ---
  async function deletarEmpresa(id, nome) {
    const senha = prompt(`⚠️ PERIGO: Você vai apagar a empresa "${nome}" e TODOS os dados dela.\n\nDigite a SENHA MASTER para confirmar:`);
    
    if (senha !== MASTER_PASSWORD) {
      if (senha) alert("Senha incorreta!");
      return;
    }
  
    if (!confirm(`Tem certeza absoluta? A empresa "${nome}" será destruída para sempre.`)) return;
  
    setLoading(true);
    try {
      // 1. Apaga dados vinculados (ORDEM IMPORTANTE PARA EVITAR ERRO DE FOREIGN KEY)
      
      // Convites costumam dar erro de FK, apague primeiro
      await supabase.from("convites").delete().eq("organizacao_id", id);
      
      // Dados operacionais
      await supabase.from("venda_itens").delete().eq("organizacao_id", id);
      await supabase.from("historico_estoque").delete().eq("organizacao_id", id);
      await supabase.from("lotes").delete().eq("organizacao_id", id);
      await supabase.from("clientes_contrato").delete().eq("organizacao_id", id); 
      
      await supabase.from("vendas").delete().eq("organizacao_id", id);
      await supabase.from("despesas").delete().eq("organizacao_id", id);
      await supabase.from("contratos").delete().eq("organizacao_id", id);
      await supabase.from("produtos").delete().eq("organizacao_id", id);
      await supabase.from("categorias_produtos").delete().eq("organizacao_id", id);
      await supabase.from("marcas_produtos").delete().eq("organizacao_id", id);
  
      // 2. Desvincula usuários (Remove FK de perfis)
      await supabase.from("perfis").delete().eq("organizacao_id", id);
      // OU se preferir não apagar o usuário, apenas desvincular:
      // await supabase.from("perfis").update({ organizacao_id: null }).eq("organizacao_id", id);
  
      // 3. Finalmente, apaga a empresa
      const { error } = await supabase.from("organizacoes").delete().eq("id", id);
  
      if (error) throw error;
  
      alert("Empresa deletada com sucesso.");
      carregarEmpresas();
  
    } catch (error) {
      console.error(error);
      alert("Erro ao deletar: " + error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 pb-20 transition-colors duration-300">
      <Header />
      
      <div className="pt-16 px-4 max-w-7xl mx-auto">
        
        {/* CABEÇALHO DA PÁGINA */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-2">
              <ShieldCheck className="text-purple-600" size={32} /> Gestão Global
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1">Controle de clientes, status e acessos do sistema.</p>
          </div>
          <button onClick={() => setModalOpen(true)} className="bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 shadow-lg shadow-purple-200 flex items-center gap-2 transition-all active:scale-95">
            <Plus size={20} /> Nova Empresa
          </button>
        </div>

        {/* LISTA DE EMPRESAS (GRID) */}
        {loading ? (
          <p className="text-center text-slate-400 py-10">Carregando empresas...</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {empresas.map(empresa => (
              <div key={empresa.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-xl transition-all relative overflow-hidden group flex flex-col justify-between h-full">
                
                {/* Barra Lateral Colorida (Status) */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 transition-colors ${
                  empresa.status_assinatura === 'suspenso' ? 'bg-red-500' : 
                  empresa.status_assinatura === 'atrasado' ? 'bg-orange-500' : 'bg-emerald-500'
                }`}></div>
                
                {/* TOPO DO CARD */}
                <div>
                  <div className="flex justify-between items-start mb-3 pl-3">
                    <div className="w-10 h-10 bg-slate-50 dark:bg-slate-700 rounded-lg flex items-center justify-center text-slate-400">
                      <Building2 size={20} />
                    </div>
                    
                    <button 
                      onClick={() => acessarEmpresa(empresa)}
                      className="text-[10px] font-bold px-3 py-1.5 bg-purple-50 text-purple-700 rounded-full hover:bg-purple-600 hover:text-white transition-colors uppercase flex items-center gap-1"
                    >
                      Acessar Painel ➜
                    </button>
                  </div>

                  <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-1 pl-3 leading-tight line-clamp-1" title={empresa.nome}>
                    {empresa.nome}
                  </h3>
                  
                  <p className="text-xs text-slate-400 font-mono mb-3 pl-3">
                    {empresa.cnpj || 'Documento não informado'}
                  </p>

                  <div className="pl-3 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Modulos Ativos</label>
                      <button onClick={() => { setEditandoModulos(empresa.id); setModulosTemp([...(empresa.modulos||[])]); }}
                        className="text-[10px] text-blue-600 hover:text-blue-800 font-bold uppercase">
                        Editar
                      </button>
                    </div>
                    <div className="flex gap-1 flex-wrap">
                     {empresa.modulos?.map(m => {
                       const mod = MODULOS_DISPONIVEIS.find(x => x.key === m);
                       return <span key={m} className="text-[9px] uppercase bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-200">{mod?.label || m}</span>;
                     })}
                    </div>
                  </div>
                </div>

                {/* RODAPÉ DO CARD (CONTROLES) */}
                <div className="pl-3 pt-3 border-t border-slate-100 mt-auto">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Status Assinatura</label>
                  </div>
                  
                  <div className="flex justify-between items-center gap-2">
                    {/* SELETOR DE STATUS */}
                    <select 
                      value={empresa.status_assinatura || 'ativo'}
                      onChange={(e) => mudarStatus(empresa.id, e.target.value)}
                      className={`flex-1 p-1.5 rounded-lg text-xs font-bold uppercase border cursor-pointer outline-none transition-colors ${
                        empresa.status_assinatura === 'suspenso' 
                          ? 'bg-red-50 text-red-600 border-red-200' 
                          : empresa.status_assinatura === 'atrasado' 
                            ? 'bg-orange-50 text-orange-600 border-orange-200'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                      }`}
                    >
                      <option value="ativo">✅ Ativo</option>
                      <option value="atrasado">⚠️ Atrasado</option>
                      <option value="suspenso">⛔ Suspenso</option>
                    </select>

                    {/* BOTÃO DELETAR */}
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        deletarEmpresa(empresa.id, empresa.nome);
                      }}
                      className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Deletar Empresa"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

                  {/* Upload Logo */}
                  <div className="mt-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Logo</label>
                    <div className="flex gap-2">
                      <input type="file" accept="image/*" onChange={async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        setLogosUpload({ ...logosUpload, [empresa.id]: true });
                        try {
                          await uploadLogo(empresa.id, file);
                          carregarEmpresas();
                        } catch (err) {
                          alert("Erro logo: " + err.message);
                        } finally {
                          setLogosUpload({ ...logosUpload, [empresa.id]: false });
                        }
                      }} className="text-xs flex-1" />
                      {logosUpload[empresa.id] && <span className="text-xs text-blue-600">Enviando...</span>}
                    </div>
                    {empresa.logo_url && (
                      <img src={empresa.logo_url} alt="logo" className="h-8 mt-1 object-contain rounded" />
                    )}
                  </div>

                  {/* Gerenciar Acessos (Link discreto) */}
                  <div className="mt-3 text-center">
                    <button 
                      onClick={() => navigate(`/admin/empresa/${empresa.id}`)}
                      className="text-xs text-slate-400 dark:text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 font-bold flex items-center justify-center gap-1 w-full py-1 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors"
                    >
                      <Settings size={12}/> Gerenciar Usuários
                    </button>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL EDITAR MODULOS */}
      {editandoModulos && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setEditandoModulos(null)}>
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-4">Gerenciar Modulos</h3>
            <div className="space-y-3 mb-6">
              {MODULOS_DISPONIVEIS.map((mod) => (
                <label key={mod.key} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors">
                  <input type="checkbox" checked={modulosTemp.includes(mod.key)}
                    onChange={() => {
                      setModulosTemp(prev =>
                        prev.includes(mod.key) ? prev.filter(m => m !== mod.key) : [...prev, mod.key]
                      );
                    }}
                    className="w-5 h-5 text-blue-600 border-slate-300 rounded focus:ring-blue-500" />
                  <span className="font-bold text-sm text-slate-700 dark:text-white">{mod.label}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setEditandoModulos(null)}
                className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
              <button onClick={async () => {
                try {
                  await atualizarModulosEmpresa(editandoModulos, modulosTemp);
                  setEditandoModulos(null);
                  carregarEmpresas();
                } catch (e) {
                  alert("Erro: " + e.message);
                }
              }} className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all">Salvar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOVA EMPRESA */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form onSubmit={criarEmpresa} className="bg-white dark:bg-slate-800 rounded-3xl p-8 w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-300">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-6">Nova Empresa</h2>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase ml-1">Nome Fantasia</label>
                <input required value={novaEmpresa.nome} onChange={e => setNovaEmpresa({...novaEmpresa, nome: e.target.value})} className="w-full p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl focus:border-purple-500 outline-none transition-colors dark:text-white" placeholder="Ex: Mercado Silva" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase ml-1">CNPJ / CPF</label>
                <input value={novaEmpresa.documento} onChange={e => setNovaEmpresa({...novaEmpresa, documento: e.target.value})} className="w-full p-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl focus:border-purple-500 outline-none transition-colors dark:text-white" placeholder="00.000.000/0000-00" />
              </div>
            </div>
            <div className="flex gap-3 pt-6">
              <button type="button" onClick={() => setModalOpen(false)} className="flex-1 py-3 text-slate-500 dark:text-slate-400 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
              <button type="submit" className="flex-1 bg-purple-600 text-white py-3 rounded-xl font-bold hover:bg-purple-500 shadow-lg shadow-purple-200 transition-colors">Criar Empresa</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
