import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import { useEmpresa } from '../contexts/EmpresaContext';
import Header from '../components/Header';
import { 
  Users, Trash2, Search, UserPlus, DollarSign, Package, FileText, Eye,
  Crown, AlertCircle, Building2, Plus, X
} from 'lucide-react';
import { listarUsuariosDaEmpresa, vincularUsuarioEmpresa, desvincularUsuarioEmpresa, buscarPerfilPorEmail, definirOrganizacaoPerfil, criarConvite, removerConvite } from '../services/usuarioEmpresaService';
import { permissoesParaMapa } from '../utils/permissoes';

export default function GerenciarEquipe() {
  const { user } = useAuth();
  const { empresaAtiva, listaEmpresas } = useEmpresa();
  const [perfil, setPerfil] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [empresaSelecionada, setEmpresaSelecionada] = useState(null);

  const isSuperAdmin = perfil?.cargo === 'super_admin';

  const [novoUsuario, setNovoUsuario] = useState({
    email: '',
    nome: '',
    senha: '',
    is_admin: false,
    uuid: '',
  });

  useEffect(() => {
    if (user) carregarPerfil();
  }, [user]);

  useEffect(() => {
    if (isSuperAdmin) {
      if (listaEmpresas.length > 0 && !empresaSelecionada) {
        setEmpresaSelecionada(listaEmpresas[0].id);
      }
    } else if (empresaAtiva) {
      setEmpresaSelecionada(empresaAtiva.id);
    }
  }, [isSuperAdmin, listaEmpresas, empresaAtiva]);

  useEffect(() => {
    if (empresaSelecionada) carregarEquipe();
    else setLoading(false);
  }, [empresaSelecionada]);

  async function carregarPerfil() {
    const { data } = await supabase.from('perfis').select('*').eq('id', user.id).single();
    setPerfil(data);
  }

  async function carregarEquipe() {
    try {
      setLoading(true);
      const data = await listarUsuariosDaEmpresa(empresaSelecionada);
      setUsuarios(data);
    } catch (error) {
      console.error("Erro ao carregar equipe:", error);
    } finally {
      setLoading(false);
    }
  }

  const empresaNome = listaEmpresas.find(e => e.id === empresaSelecionada)?.nome || 'Carregando...';

  const togglePermissao = async (usuarioId, permissaoKey, valorAtual) => {
    try {
      const usuario = usuarios.find(u => u.id === usuarioId);
      const novasPermissoes = permissoesParaMapa(usuario?.permissoes);

      if (novasPermissoes[permissaoKey]) {
        delete novasPermissoes[permissaoKey];
      } else {
        novasPermissoes[permissaoKey] = true;
      }

      const { data: atualizadas, error } = await supabase
        .from('perfis')
        .update({ permissoes: novasPermissoes })
        .eq('id', usuarioId)
        .select('id');

      if (error) throw error;
      if (!atualizadas?.length) throw new Error('Sem permissão para alterar permissões.');

      setUsuarios(prev => prev.map(u =>
        u.id === usuarioId ? { ...u, permissoes: novasPermissoes } : u
      ));
    } catch (error) {
      console.error("Erro ao atualizar permissão:", error);
      alert("Erro ao atualizar permissão: " + error.message);
    }
  };

  const toggleAdmin = async (usuarioId, novoValor) => {
    try {
      const { data: atualizados, error } = await supabase
        .from('perfis')
        .update({ is_admin: novoValor, cargo: novoValor ? 'admin' : 'vendedor' })
        .eq('id', usuarioId)
        .select('id');

      if (error) throw error;
      if (!atualizados?.length) throw new Error('Sem permissão para alterar o cargo.');

      setUsuarios(prev => prev.map(u =>
        u.id === usuarioId ? { ...u, is_admin: novoValor, cargo: novoValor ? 'admin' : 'vendedor' } : u
      ));
    } catch (error) {
      console.error("Erro ao alterar cargo:", error);
      alert("Erro ao alterar cargo: " + error.message);
    }
  };

  const handleCriarUsuario = async (e) => {
    e.preventDefault();
    if (!empresaSelecionada) return alert("Selecione uma empresa primeiro.");

    let convitePendente = null;
    try {
      const existente = await buscarPerfilPorEmail(novoUsuario.email);

      if (existente) {
        const empresaNome = listaEmpresas.find(e => e.id === empresaSelecionada)?.nome || 'empresa selecionada';
        if (existente.organizacao_id !== empresaSelecionada) {
          if (existente.organizacao_id && !isSuperAdmin) {
            alert("Este e-mail já pertence a outra empresa.");
            return;
          }
          if (existente.organizacao_id && !window.confirm(`Este usuário já pertence a outra empresa. Deseja movê-lo para ${empresaNome}?`)) {
            return;
          }
          await definirOrganizacaoPerfil(existente.id, empresaSelecionada);
        }
        await vincularUsuarioEmpresa(existente.id, empresaSelecionada);
        alert(`Usuário ${existente.nome || existente.email} vinculado à ${empresaNome}!`);
        fecharModal();
        carregarEquipe();
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const refresh = session?.refresh_token;

      // Se super admin forneceu UUID manual, cria perfil direto
      if (novoUsuario.uuid && isSuperAdmin) {
        const { error: perfilError } = await supabase.from('perfis').insert({
          id: novoUsuario.uuid,
          nome: novoUsuario.nome || novoUsuario.email,
          email: novoUsuario.email,
          cargo: novoUsuario.is_admin ? 'admin' : 'vendedor',
          is_admin: novoUsuario.is_admin,
          organizacao_id: empresaSelecionada,
          permissoes: { editar: true, excluir: false },
        });
        if (perfilError) throw perfilError;
        await vincularUsuarioEmpresa(novoUsuario.uuid, empresaSelecionada);
        alert(`Usuário ${novoUsuario.nome || novoUsuario.email} vinculado à ${empresaNome}!`);
        fecharModal();
        carregarEquipe();
        return;
      }

      const emailNormalizado = novoUsuario.email.trim().toLowerCase();
      const cargoConvite = novoUsuario.is_admin ? 'admin' : 'vendedor';
      await criarConvite({
        email: emailNormalizado,
        nome: novoUsuario.nome || emailNormalizado,
        organizacaoId: empresaSelecionada,
        cargo: cargoConvite,
      });
      convitePendente = emailNormalizado;

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: emailNormalizado,
        password: novoUsuario.senha,
        options: { data: { nome: novoUsuario.nome } }
      });

      if (token && refresh) await supabase.auth.setSession({ access_token: token, refresh_token: refresh });

      if (authData?.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
        await removerConvite(emailNormalizado).catch(() => {});
        convitePendente = null;
        return alert("Este e-mail já existe no Auth. Só o super admin pode vincular manualmente pelo UUID.");
      }

      if (authError) {
        await removerConvite(emailNormalizado).catch(() => {});
        convitePendente = null;
        if (token) await supabase.auth.setSession({ access_token: token, refresh_token: refresh });
        if (authError.message?.includes("already registered")) {
          if (isSuperAdmin) {
            return alert(`O email ${novoUsuario.email} ja existe no Auth mas nao tem perfil.\n\nPara vincular, cole o UUID do usuario (pegue no Supabase Dashboard > Authentication > Users) no campo "UUID Manual" e clique em Adicionar novamente.\n\nOu execute no SQL Editor:\nINSERT INTO perfis (id, nome, email, cargo, organizacao_id, permissoes)\nVALUES ('COLE_O_UUID_AQUI', '${novoUsuario.nome || novoUsuario.email}', '${novoUsuario.email}', '${novoUsuario.is_admin ? 'admin' : 'vendedor'}', '${empresaSelecionada}', '{}');\nINSERT INTO usuario_empresas (usuario_id, organizacao_id)\nVALUES ('COLE_O_UUID_AQUI', '${empresaSelecionada}');`);
          }
          return alert(`O email ${novoUsuario.email} ja existe no Auth mas nao tem perfil. So o super admin pode vincular manualmente fornecendo o UUID.`);
        }
        throw authError;
      }
      convitePendente = null;

      if (authData?.user) {
        await vincularUsuarioEmpresa(authData.user.id, empresaSelecionada);
        alert(`Usuário ${novoUsuario.nome || novoUsuario.email} criado e vinculado à ${empresaNome}!`);
        fecharModal();
        carregarEquipe();
        window.location.reload();
      }
    } catch (error) {
      if (convitePendente) await removerConvite(convitePendente).catch(() => {});
      console.error("Erro:", error);
      alert("Erro: " + error.message);
      window.location.reload();
    }
  };

  function fecharModal() {
    setModalOpen(false);
    setNovoUsuario({ email: '', nome: '', senha: '', is_admin: false, uuid: '' });
  }

  const handleRemoverUsuario = async (usuario) => {
    if (!confirm(`Remover ${usuario.nome || usuario.email} da ${empresaNome}?`)) return;

    try {
      await desvincularUsuarioEmpresa(usuario.id, empresaSelecionada);
      setUsuarios(usuarios.filter(u => u.id !== usuario.id));
    } catch (error) {
      console.error("Erro ao remover usuário:", error);
      alert("Erro ao remover usuário: " + error.message);
    }
  };

  const permissoesDisponiveis = [
    { key: 'vendas', label: 'Vendas (PDV)', icon: Package },
    { key: 'estoque', label: 'Estoque', icon: Package },
    { key: 'financeiro', label: 'Financeiro', icon: DollarSign },
    { key: 'ordens_servico', label: 'Ordens de Servico', icon: FileText },
    { key: 'ver_precos', label: 'Ver Precos/Custos', icon: Eye, cor: 'text-blue-600' },
  ];

  const usuariosFiltrados = usuarios.filter(u =>
    u.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      <Header />
      <div className="h-12 md:h-14"></div>

      <main className="max-w-6xl mx-auto p-4 md:p-6 fade-in">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Users className="text-blue-600" /> Gerenciar Equipe
            </h1>
            <p className="text-slate-500 dark:text-slate-400 font-medium">
              {isSuperAdmin ? 'Super Admin — vincule usuarios a qualquer empresa.' : 'Gerencie os acessos da sua equipe.'}
            </p>
          </div>

          <div className="flex gap-3 items-center">
            {isSuperAdmin && (
              <div className="relative">
                <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                 <select value={empresaSelecionada || ''} onChange={(e) => setEmpresaSelecionada(e.target.value)}
                   className="pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-400 appearance-none cursor-pointer">
                  {listaEmpresas.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.nome}</option>
                  ))}
                </select>
              </div>
            )}
            {empresaSelecionada && (
              <button onClick={() => setModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-200 transition-all shrink-0">
                <UserPlus size={20} /> Adicionar Membro
              </button>
            )}
          </div>
        </div>

        {empresaSelecionada ? (
          <>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 mb-6 relative">
              <Search className="absolute left-7 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input type="text" placeholder="Buscar por nome ou email..." value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border-none rounded-xl focus:ring-2 focus:ring-blue-100 outline-none text-slate-700 dark:text-slate-200 font-medium transition-all" />
            </div>

            <div className="grid gap-4">
              {loading ? (
                <div className="text-center py-10 text-slate-400">Carregando equipe...</div>
              ) : usuariosFiltrados.length === 0 ? (
                <div className="text-center py-10 text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600">
                  Nenhum usuario encontrado para <strong>{empresaNome}</strong>.
                </div>
              ) : (
                usuariosFiltrados.map(usuario => (
                  <div key={usuario.id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between group hover:border-blue-300 dark:hover:border-blue-600 transition-colors">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-black uppercase shrink-0 ${usuario.is_admin ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                        {usuario.is_admin ? <Crown size={24} /> : (usuario.nome?.[0] || "U")}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-800 dark:text-white text-lg truncate">{usuario.nome || "Sem Nome"}</h3>
                        <p className="text-sm text-slate-400 dark:text-slate-500 truncate">{usuario.email}</p>
                        <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-bold uppercase rounded ${usuario.is_admin ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
                          {usuario.is_admin ? "Admin" : "Vendedor"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 md:gap-6 justify-end flex-1">
                      <div className="flex flex-col items-center gap-2 cursor-pointer" onClick={() => toggleAdmin(usuario.id, !usuario.is_admin)} title={usuario.is_admin ? "Rebaixar para vendedor" : "Promover para admin"}>
                        <div className={`w-12 h-7 rounded-full p-1 transition-colors duration-300 ${usuario.is_admin ? 'bg-amber-500' : 'bg-slate-200'}`}>
                          <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 ${usuario.is_admin ? 'translate-x-5' : 'translate-x-0'}`}></div>
                        </div>
                        <span className={`text-xs font-bold flex items-center gap-1 ${usuario.is_admin ? 'text-amber-600' : 'text-slate-400'}`}>
                          <Crown size={12} /> Admin
                        </span>
                      </div>

                      {permissoesDisponiveis.map(perm => {
                        const ativo = permissoesParaMapa(usuario.permissoes)[perm.key] === true;
                        return (
                          <div key={perm.key} className="flex flex-col items-center gap-2 cursor-pointer" onClick={() => togglePermissao(usuario.id, perm.key)}>
                            <div className={`w-12 h-7 rounded-full p-1 transition-colors duration-300 ${ativo ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                              <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 ${ativo ? 'translate-x-5' : 'translate-x-0'}`}></div>
                            </div>
                            <span className={`text-xs font-bold flex items-center gap-1 ${ativo ? (perm.cor || 'text-slate-700') : 'text-slate-400'}`}>
                              <perm.icon size={12} /> {perm.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>

                    <div className="border-l border-slate-200 dark:border-slate-700 pl-6 hidden md:block">
                      <button onClick={() => handleRemoverUsuario(usuario)} className="p-2 text-slate-300 hover:text-red-500 transition-colors" title="Remover da empresa">
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
            <Building2 size={48} className="mx-auto mb-4 text-slate-300 dark:text-slate-600" />
            <p className="text-slate-400 dark:text-slate-500 font-bold">Nenhuma empresa disponivel.</p>
            <p className="text-slate-400 dark:text-slate-500 text-sm">Selecione ou crie uma empresa para gerenciar a equipe.</p>
          </div>
        )}
      </main>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center mb-6 border-b border-slate-200 dark:border-slate-700 pb-4">
              <h2 className="text-xl font-black text-slate-800 dark:text-white">
                Adicionar Membro — {empresaNome}
              </h2>
              <button onClick={() => setModalOpen(false)}><X size={20} className="text-slate-400 hover:text-slate-600" /></button>
            </div>

            <form onSubmit={handleCriarUsuario} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Email do Usuario</label>
                <input required type="email" className="w-full p-3 bg-slate-50 dark:bg-slate-700 rounded-xl border-none dark:text-white" placeholder="email@exemplo.com"
                  value={novoUsuario.email} onChange={e => setNovoUsuario({...novoUsuario, email: e.target.value})} />
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Se o email ja existir no sistema, o usuario sera vinculado a esta empresa.</p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase mb-3">Novo usuario? (preencha abaixo)</p>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Nome Completo</label>
                  <input type="text" className="w-full p-3 bg-slate-50 dark:bg-slate-700 rounded-xl border-none dark:text-white" placeholder="Nome do usuario"
                    value={novoUsuario.nome} onChange={e => setNovoUsuario({...novoUsuario, nome: e.target.value})} />
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Senha Provisoria</label>
                  <input type="password" className="w-full p-3 bg-slate-50 dark:bg-slate-700 rounded-xl border-none dark:text-white" placeholder="********"
                    value={novoUsuario.senha} onChange={e => setNovoUsuario({...novoUsuario, senha: e.target.value})} />
                </div>
              </div>

              {isSuperAdmin && (
                <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                  <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase mb-2">Ja existe no Auth? (Super Admin)</p>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">UUID Manual</label>
                    <input type="text" className="w-full p-3 bg-slate-50 dark:bg-slate-700 rounded-xl border-none font-mono text-xs dark:text-white" placeholder="Cole o UUID do Supabase Auth > Users"
                      value={novoUsuario.uuid} onChange={e => setNovoUsuario({...novoUsuario, uuid: e.target.value})} />
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Preencha so se o email ja existe no Auth mas nao tem perfil. O UUID esta em Supabase Dashboard &gt; Authentication &gt; Users.</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-xl">
                <div className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${novoUsuario.is_admin ? 'bg-amber-500' : 'bg-slate-200 dark:bg-slate-600'}`}
                  onClick={() => setNovoUsuario({...novoUsuario, is_admin: !novoUsuario.is_admin})}>
                  <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform ${novoUsuario.is_admin ? 'translate-x-5' : 'translate-x-0'}`}></div>
                </div>
                <div>
                  <span className="font-bold text-sm text-slate-700 dark:text-slate-200 flex items-center gap-1"><Crown size={14} /> Administrador</span>
                  <span className="text-xs text-slate-400 dark:text-slate-500">Pode gerenciar usuarios, criar produtos e acessar tudo da empresa.</span>
                </div>
              </div>

              <button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 mt-4 flex items-center justify-center gap-2">
                <Plus size={18} /> Adicionar a {empresaNome}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
