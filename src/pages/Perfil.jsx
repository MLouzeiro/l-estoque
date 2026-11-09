import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import { User, Lock, Save, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

export default function Perfil() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ tipo: '', texto: '' });

  const [nome, setNome] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');

  useEffect(() => {
    if (user) carregarPerfil();
  }, [user]);

  async function carregarPerfil() {
    const { data } = await supabase.from('perfis').select('nome').eq('id', user.id).single();
    if (data) setNome(data.nome || '');
  }

  async function handleSalvar(e) {
    e.preventDefault();
    setLoading(true);
    setMsg({ tipo: '', texto: '' });

    try {
      // 1. Atualizar Nome na tabela 'perfis'
      const { error: errPerfil } = await supabase
        .from('perfis')
        .update({ nome })
        .eq('id', user.id);

      if (errPerfil) throw errPerfil;

      // 2. Atualizar Senha (se preenchido)
      if (novaSenha) {
        if (novaSenha.length < 6) throw new Error("A senha deve ter pelo menos 6 caracteres.");
        if (novaSenha !== confirmarSenha) throw new Error("As senhas não coincidem.");

        const { error: errAuth } = await supabase.auth.updateUser({ password: novaSenha });
        if (errAuth) throw errAuth;
      }

      setMsg({ tipo: 'sucesso', texto: 'Perfil atualizado com sucesso!' });
      setNovaSenha('');
      setConfirmarSenha('');
      
    } catch (error) {
      setMsg({ tipo: 'erro', texto: error.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      <Header />

      <div className="max-w-2xl mx-auto px-4 pt-16">
        <h1 className="text-3xl font-black text-slate-800 mb-2">Meu Perfil</h1>
        <p className="text-slate-500 mb-8">Gerencie seus dados e credenciais.</p>

        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
          
          {msg.texto && (
            <div className={`p-4 rounded-xl mb-6 flex items-center gap-3 font-bold text-sm ${
              msg.tipo === 'sucesso' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
            }`}>
              {msg.tipo === 'sucesso' ? <CheckCircle size={20}/> : <AlertCircle size={20}/>}
              {msg.texto}
            </div>
          )}

          <form onSubmit={handleSalvar} className="space-y-6">
            
            {/* Email (Apenas Leitura) */}
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Email</label>
              <input 
                disabled 
                value={user?.email} 
                className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-500 cursor-not-allowed"
              />
            </div>

            {/* Nome */}
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Nome Completo</label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input 
                  type="text" 
                  value={nome}
                  onChange={e => setNome(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 focus:bg-white transition-all font-bold text-slate-700"
                />
              </div>
            </div>

            <hr className="border-slate-100 my-6" />

            {/* Alterar Senha */}
            <div>
              <h3 className="font-black text-slate-800 mb-4 flex items-center gap-2">
                <Lock size={18} className="text-purple-600"/> Alterar Senha
              </h3>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Nova Senha</label>
                  <input 
                    type="password" 
                    value={novaSenha}
                    onChange={e => setNovaSenha(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 focus:bg-white transition-all font-bold text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Confirmar Senha</label>
                  <input 
                    type="password" 
                    value={confirmarSenha}
                    onChange={e => setConfirmarSenha(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 focus:bg-white transition-all font-bold text-slate-700"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-2 ml-1">
                * Deixe os campos de senha em branco se não quiser alterá-la.
              </p>
            </div>

            <button 
              disabled={loading}
              className="w-full bg-slate-900 hover:bg-purple-600 text-white font-bold py-4 rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-70 flex justify-center items-center gap-2 mt-4"
            >
              {loading ? <Loader2 className="animate-spin" /> : <><Save size={18}/> Salvar Alterações</>}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}
