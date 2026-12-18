import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { 
  Building2, Users, ArrowLeft, UserPlus, 
  Trash2, CheckCircle2, AlertTriangle, Edit2, Lock,
  QrCode, Wallet, Phone
} from "lucide-react";
import Header from "../components/Header";
import { permissoesParaMapa } from "../utils/permissoes";
import { desvincularUsuarioEmpresa } from "../services/usuarioEmpresaService";

export default function DetalhesEmpresa() {
  const { id } = useParams(); 
  const navigate = useNavigate();
  
  const [empresa, setEmpresa] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [convitesPendentes, setConvitesPendentes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalUsuarioOpen, setModalUsuarioOpen] = useState(false);
  const [modalEmpresaOpen, setModalEmpresaOpen] = useState(false);

  // ADICIONADO: Campo 'telefone' no estado de edição
  const [empresaEdit, setEmpresaEdit] = useState({ nome: "", chave_pix: "", telefone: "", modulos: {} });
  const [novoUsuario, setNovoUsuario] = useState({ email: "", nome: "", cargo: "vendedor" });
  const [passoInstrucao, setPassoInstrucao] = useState(false);

  useEffect(() => {
    carregarDados();
  }, [id]);

  async function carregarDados() {
    setLoading(true);
    const { data: emp, error } = await supabase.from('organizacoes').select('*').eq('id', id).single();
    
    if (error) {
        alert("Erro ao carregar empresa");
        navigate('/admin');
        return;
    }

    const modulosObj = { pdv: false, financeiro: false, estoque: false, contratos: false };
    if (emp?.modulos) {
      emp.modulos.forEach(m => modulosObj[m] = true);
    }
    
    setEmpresa(emp);
    
    // Carrega dados para edição (Telefone vem do localStorage se não tiver no banco)
    const zapSalvo = localStorage.getItem(`whatsapp_loja_${id}`);
    
    setEmpresaEdit({ 
        nome: emp.nome, 
        chave_pix: emp.chave_pix || "", 
        // Se sua tabela tiver a coluna 'telefone', use emp.telefone. 
        // Como não tem, usamos o localStorage como fallback provisório.
        telefone: emp.telefone || zapSalvo || "", 
        modulos: modulosObj 
    });

    const { data: usrs } = await supabase.from('perfis').select('*').eq('organizacao_id', id);
    setUsuarios(usrs || []);
    
    const { data: convites } = await supabase.from('convites').select('*').eq('organizacao_id', id);
    setConvitesPendentes(convites || []);
    
    setLoading(false);
  }

  // --- LÓGICA DE PERMISSÃO ---
  async function togglePermissaoUsuario(usuarioId, permissoesAtuais, modulo) {
    const novasPermissoes = permissoesParaMapa(permissoesAtuais);
    if (novasPermissoes[modulo]) delete novasPermissoes[modulo];
    else novasPermissoes[modulo] = true;

    setUsuarios(prev => prev.map(u => 
        u.id === usuarioId ? { ...u, permissoes: novasPermissoes } : u
    ));

    const { error } = await supabase
        .from('perfis')
        .update({ permissoes: novasPermissoes })
        .eq('id', usuarioId);

    if (error) {
        alert("Erro ao salvar permissão: " + error.message);
        carregarDados();
    }
  }

  async function resetarSenha(email) {
      if (!email) return alert("Este usuário não tem um e-mail cadastrado.");
      const urlAtual = window.location.origin; 
      if (confirm(`Enviar e-mail de redefinição para ${email}?`)) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${urlAtual}/reset-senha`, 
        });
        if (error) alert("Erro: " + error.message);
        else alert(`✅ Email enviado para ${email}!`);
      }
    }

  async function salvarEmpresa(e) {
    e.preventDefault();
    const modulosArray = Object.keys(empresaEdit.modulos).filter(key => empresaEdit.modulos[key]);
    
    // Objeto de atualização
    const updateData = { 
        nome: empresaEdit.nome, 
        chave_pix: empresaEdit.chave_pix, 
        modulos: modulosArray 
    };

    // TENTA SALVAR TELEFONE SE A COLUNA EXISTIR (Descomente se criar a coluna no banco)
    // updateData.telefone = empresaEdit.telefone;

    // Salva no banco
    const { data: atualizadas, error } = await supabase.from('organizacoes')
        .update(updateData)
        .eq('id', id)
        .select('id');

    if (error) {
        alert("Erro: " + error.message);
        return;
    }
    if (!atualizadas?.length) {
        alert("Empresa não encontrada ou sem permissão para alterar.");
        return;
    }
      // Salva WhatsApp no localStorage como fallback (já que não tem coluna no banco ainda)
      if (empresaEdit.telefone) {
          localStorage.setItem(`whatsapp_loja_${id}`, empresaEdit.telefone);
      }
      
      alert("✅ Empresa atualizada!");
      setModalEmpresaOpen(false);
      carregarDados();
  }

  const toggleModulo = (mod) => {
    setEmpresaEdit(prev => ({ ...prev, modulos: { ...prev.modulos, [mod]: !prev.modulos[mod] } }));
  };

  async function iniciarCadastro(e) {
    e.preventDefault();
    if (!novoUsuario.email) return alert("Preencha o email!");
    try {
      const { error } = await supabase.from('convites').upsert([{ email: novoUsuario.email, nome: novoUsuario.nome, organizacao_id: id, cargo: novoUsuario.cargo }]);
      if (error) throw error;
      setPassoInstrucao(true);
    } catch (error) { alert("Erro: " + error.message); }
  }

  async function removerUsuario(userId) {
     if(confirm("Remover acesso deste usuário?")) {
        try {
          await desvincularUsuarioEmpresa(userId, id);
          carregarDados();
        } catch (error) {
          alert("Erro ao remover usuário: " + error.message);
        }
     }
  }
  
  async function cancelarConvite(email) {
     await supabase.from('convites').delete().eq('email', email);
     carregarDados();
  }
  
  async function alterarCargo(userId, cargo) {
     await supabase.from('perfis').update({ cargo }).eq('id', userId);
     carregarDados();
  }

  if (loading) return <div className="p-10 text-center flex justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div></div>;

  return (
    <div className="min-h-screen bg-slate-100">
      <Header />
      <div className="pt-16 px-4 pb-12 max-w-6xl mx-auto">
        
        <div className="mb-8">
          <button onClick={() => navigate('/admin')} className="text-slate-400 hover:text-slate-600 flex items-center gap-1 text-sm font-bold uppercase mb-4 transition-colors">
            <ArrowLeft size={16} /> Voltar
          </button>
          
          <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-slate-50 rounded-xl flex items-center justify-center text-purple-600">
                <Building2 size={32} />
              </div>
              <div>
                <h1 className="text-3xl font-black text-slate-800 flex items-center gap-2">{empresa?.nome}</h1>
                <div className="flex flex-col gap-1 mt-1">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Wallet size={16} className="text-emerald-500" />
                        <span>Pix: <b>{empresa.chave_pix || "Não cadastrada"}</b></span>
                    </div>
                    {(empresa.telefone || localStorage.getItem(`whatsapp_loja_${id}`)) && (
                        <div className="flex items-center gap-2 text-sm text-slate-500">
                            <Phone size={16} className="text-green-500" />
                            <span>WhatsApp: <b>{empresa.telefone || localStorage.getItem(`whatsapp_loja_${id}`)}</b></span>
                        </div>
                    )}
                </div>
                <div className="flex gap-2 mt-2 flex-wrap">
                  {empresa.modulos?.map(m => (
                    <span key={m} className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-500 rounded border border-slate-200 uppercase">{m}</span>
                  ))}
                </div>
              </div>
            </div>
            <button onClick={() => setModalEmpresaOpen(true)} className="bg-slate-50 text-slate-500 p-3 rounded-xl hover:bg-purple-50 hover:text-purple-600 border border-slate-200 transition-colors"><Edit2 size={20} /></button>
          </div>
        </div>

        <div className="grid gap-6">
           {/* TABELA DE USUÁRIOS */}
           <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
              <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
                <Users size={20} className="text-emerald-500" /> Gestão de Acessos
              </h2>
              <button onClick={() => { setModalUsuarioOpen(true); setPassoInstrucao(false); }} className="bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase hover:bg-black flex items-center gap-2 transition-colors">
                <UserPlus size={16} /> Novo Usuário
              </button>
            </div>
            
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-400 text-xs uppercase font-bold">
                    <tr>
                        <th className="p-4">Usuário</th>
                        <th className="p-4">Cargo</th>
                        <th className="p-4 text-center w-24">Dash</th>
                        <th className="p-4 text-center w-24">Finan</th>
                        <th className="p-4 text-center w-24">Estoque</th>
                        <th className="p-4 text-center w-24">Contratos</th>
                        <th className="p-4 text-center w-24">Relat</th>
                        <th className="p-4 text-center w-24">PDV</th>
                        <th className="p-4 text-right">Ações</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {usuarios.length === 0 ? (
                    <tr><td colSpan="9" className="p-10 text-center text-slate-400 italic">Nenhum usuário ativo.</td></tr>
                    ) : (
                    usuarios.map(user => (
                        <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4">
                            <div className="font-bold text-slate-700">{user.nome || "Sem nome"}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{user.email}</div>
                        </td>
                        <td className="p-4">
                            <select value={user.cargo || 'vendedor'} onChange={(e) => alterarCargo(user.id, e.target.value)} className="bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold uppercase py-1 px-2 rounded cursor-pointer outline-none focus:ring-2 focus:ring-purple-200">
                            <option value="admin">Admin</option>
                            <option value="gerente">Gerente</option>
                            <option value="vendedor">Vendedor</option>
                            </select>
                        </td>
                        {['dashboard', 'financeiro', 'estoque', 'contratos', 'relatorios', 'pdv'].map(mod => {
                            const permsSeguras = permissoesParaMapa(user.permissoes);
                            return (
                                <td key={mod} className="p-4 text-center">
                                    <input 
                                        type="checkbox" 
                                        checked={permsSeguras[mod] === true}
                                        onChange={() => togglePermissaoUsuario(user.id, permsSeguras, mod)}
                                        className="w-5 h-5 accent-purple-600 cursor-pointer rounded border-slate-300 focus:ring-purple-200"
                                        title={`Liberar acesso ao ${mod}`}
                                    />
                                </td>
                            );
                        })}
                        <td className="p-4 text-right whitespace-nowrap">
                            <button onClick={() => resetarSenha(user.email)} className="text-slate-300 hover:text-yellow-500 p-2 mr-1 transition-colors" title="Resetar Senha"><Lock size={18} /></button>
                            <button onClick={() => removerUsuario(user.id)} className="text-slate-300 hover:text-red-500 p-2 transition-colors" title="Remover Usuário"><Trash2 size={18} /></button>
                        </td>
                        </tr>
                    ))
                    )}
                </tbody>
                </table>
            </div>
          </div>
        </div>

        {/* MODAL EDITAR EMPRESA COM CHAVE PIX E WHATSAPP */}
        {modalEmpresaOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
            <form onSubmit={salvarEmpresa} className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl animate-in zoom-in duration-200 relative">
              <button type="button" onClick={() => setModalEmpresaOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600">✕</button>
              <h2 className="text-2xl font-black text-slate-800 mb-6">Editar Empresa</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase ml-1">Nome</label>
                  <input required value={empresaEdit.nome} onChange={e => setEmpresaEdit({...empresaEdit, nome: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:border-purple-500" />
                </div>
                
                {/* CAMPO CHAVE PIX */}
                <div>
                   <label className="text-xs font-bold text-slate-400 uppercase ml-1 flex items-center gap-1">
                      <QrCode size={14} /> Chave PIX (Para Recebimento)
                   </label>
                   <input 
                      value={empresaEdit.chave_pix} 
                      onChange={e => setEmpresaEdit({...empresaEdit, chave_pix: e.target.value})} 
                      placeholder="CPF, CNPJ, Email ou Aleatória"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:border-purple-500" 
                   />
                   <p className="text-[10px] text-slate-400 mt-1 ml-1">Essa chave será mostrada nas cobranças.</p>
                </div>

                {/* CAMPO WHATSAPP */}
                <div>
                   <label className="text-xs font-bold text-slate-400 uppercase ml-1 flex items-center gap-1">
                      <Phone size={14} /> WhatsApp / Telefone
                   </label>
                   <input 
                      value={empresaEdit.telefone} 
                      onChange={e => setEmpresaEdit({...empresaEdit, telefone: e.target.value})} 
                      placeholder="5511999999999"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:border-purple-500" 
                   />
                   <p className="text-[10px] text-slate-400 mt-1 ml-1">Para o botão de contato do Catálogo.</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase ml-1 block mb-2">Módulos</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['pdv', 'estoque', 'financeiro', 'contratos'].map(mod => (
                      <button key={mod} type="button" onClick={() => toggleModulo(mod)} className={`p-3 rounded-xl border text-left text-xs font-bold uppercase transition-all ${empresaEdit.modulos[mod] ? 'bg-purple-50 border-purple-500 text-purple-700' : 'bg-white border-slate-200 text-slate-400'}`}>
                        {empresaEdit.modulos[mod] ? '✅ ' : '⬜ '} {mod}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <button type="submit" className="w-full bg-purple-600 text-white py-3 rounded-xl font-bold mt-6 hover:bg-purple-700 shadow-lg shadow-purple-200 transition-colors">Salvar Alterações</button>
            </form>
          </div>
        )}

        {/* MODAL USUÁRIO */}
        {modalUsuarioOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
               <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl animate-in zoom-in duration-200 relative">
                <button onClick={() => setModalUsuarioOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600">✕</button>

                {!passoInstrucao ? (
                  <form onSubmit={iniciarCadastro} className="space-y-4">
                    <div className="text-center mb-6">
                      <h2 className="text-2xl font-black text-slate-800">Novo Acesso</h2>
                      <p className="text-sm text-slate-500">O usuário receberá um convite por e-mail.</p>
                    </div>
                    <div><label className="text-xs font-bold text-slate-400 uppercase">Nome</label><input required value={novoUsuario.nome} onChange={e => setNovoUsuario({...novoUsuario, nome: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 transition-colors" /></div>
                    <div><label className="text-xs font-bold text-slate-400 uppercase">Email</label><input required type="email" value={novoUsuario.email} onChange={e => setNovoUsuario({...novoUsuario, email: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 transition-colors" /></div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase">Cargo</label>
                      <select value={novoUsuario.cargo} onChange={e => setNovoUsuario({...novoUsuario, cargo: e.target.value})} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 transition-colors cursor-pointer">
                        <option value="vendedor">Vendedor</option>
                        <option value="gerente">Gerente</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold mt-4 hover:bg-slate-900 shadow-lg transition-all">Enviar Convite</button>
                  </form>
                ) : (
                  <div className="text-center">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce"><CheckCircle2 size={32} /></div>
                    <h2 className="text-xl font-black text-slate-800">Convite Criado!</h2>
                    <div className="bg-slate-50 p-4 rounded-xl text-left text-sm border border-slate-200 my-4 text-slate-600">
                      <p className="mb-2"><b>Próximo Passo (Admin):</b></p>
                      <ol className="list-decimal pl-4 space-y-1">
                        <li>Vá no Supabase {'>'} Authentication {'>'} Invite User.</li>
                        <li>Digite: <span className="font-bold text-purple-600 select-all">{novoUsuario.email}</span></li>
                      </ol>
                    </div>
                    <button onClick={() => { setModalUsuarioOpen(false); setPassoInstrucao(false); carregarDados(); }} className="w-full bg-emerald-500 text-white py-3 rounded-xl font-bold hover:bg-emerald-600 shadow-lg transition-all">OK, Entendi</button>
                  </div>
                )}
              </div>
            </div>
        )}
      </div>
    </div>
  );
}
