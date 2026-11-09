import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

export default function ResetSenha() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [erro, setErro] = useState(null);

  async function handleReset(e) {
    e.preventDefault();
    setLoading(true);
    setMensagem(null);
    setErro(null);

    try {
      // Configuração para redirecionar de volta para uma página de atualização de senha
      // O link no email vai apontar para: seusite.com/atualizar-senha
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/perfil`, 
      });

      if (error) throw error;

      setMensagem('Email de recuperação enviado! Verifique sua caixa de entrada (e spam).');
    } catch (error) {
      setErro('Erro ao enviar email: ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
      <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md">
        
        <Link to="/login" className="flex items-center gap-2 text-slate-400 hover:text-purple-600 text-sm font-bold mb-6 transition-colors">
          <ArrowLeft size={16} /> Voltar para Login
        </Link>

        <h1 className="text-2xl font-black text-slate-800 mb-2">Recuperar Senha</h1>
        <p className="text-slate-500 mb-8 text-sm">
          Digite seu email para receber o link de redefinição.
        </p>

        {mensagem && (
          <div className="bg-emerald-50 text-emerald-600 p-4 rounded-xl flex items-center gap-3 mb-6 text-sm font-bold border border-emerald-100">
            <CheckCircle size={20} />
            {mensagem}
          </div>
        )}

        {erro && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 mb-6 text-sm font-bold border border-red-100">
            <AlertCircle size={20} />
            {erro}
          </div>
        )}

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-1 ml-1">Email Cadastrado</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 text-slate-400" size={18} />
              <input 
                type="email" 
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 focus:bg-white transition-all font-bold text-slate-700"
                placeholder="seu@email.com"
              />
            </div>
          </div>

          <button 
            disabled={loading}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-purple-200 transition-all active:scale-95 disabled:opacity-70 flex justify-center items-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" /> : 'Enviar Link'}
          </button>
        </form>
      </div>
    </div>
  );
}
