import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { Loader2, Mail, Lock, LogIn, AlertCircle } from "lucide-react";
import MarcaDesenvolvedor from "../components/marca/MarcaDesenvolvedor";

export default function Login() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        console.error("Erro Supabase login:", error.message, error);
        throw error;
      }
      console.log("Login OK, user:", data.user?.id);
      navigate("/");
    } catch (err) {
      console.error("Erro login:", err);
      if (err.message?.includes("Invalid login credentials")) {
        setError("Email ou senha incorretos. Verifique suas credenciais no Supabase Dashboard.");
      } else if (err.message?.includes("Email not confirmed")) {
        setError("Email não confirmado. Confirme seu email antes de fazer login.");
      } else {
        setError(err.message || "Erro ao fazer login.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    // Fundo da página (Claro: Cinza / Escuro: Preto Azulado)
    <div className="min-h-screen flex items-center justify-center bg-[#f0f4f8] dark:bg-slate-950 relative overflow-hidden transition-colors duration-500">
      
      {/* Background Decorativo (Visível apenas no dark mode para dar um brilho) */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-blue-500/20 animate-gradient-xy opacity-50 dark:opacity-20"></div>

      {/* Container Principal (Branco -> Cinza Escuro) */}
      <div className="relative w-full max-w-4xl bg-white/80 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 m-4 border border-white/50 dark:border-slate-800 animate-in fade-in zoom-in duration-500">
        
        {/* LADO ESQUERDO (Imagem/Marca) */}
        <div className="relative bg-slate-900 hidden md:flex flex-col items-center justify-center p-12 text-white overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 to-blue-900 opacity-90"></div>
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center mix-blend-overlay opacity-40"></div>
          
          <div className="relative z-10 text-center space-y-6">
            <div className="w-20 h-20 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto border border-white/20 shadow-lg mb-4">
               <span className="text-4xl font-black tracking-tighter text-white">L</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white">L-SISTEMA</h2>
            <p className="text-blue-100 text-sm max-w-[250px] leading-relaxed opacity-80">
              Gestão inteligente e integrada.
            </p>
          </div>
        </div>

        {/* LADO DIREITO (Formulário) */}
        <div className="p-8 md:p-12 flex flex-col justify-center">
          <div className="mb-8 text-center md:text-left">
            <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">Bem-vindo</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Insira suas credenciais.</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl flex items-start gap-3 text-red-600 dark:text-red-400 text-sm font-medium">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">E-mail</label>
              <div className="relative group">
                <Mail className="absolute left-4 top-3.5 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 transition-colors" size={20} />
                <input
                  type="email"
                  required
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-700 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-700 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase ml-1">Senha</label>
              <div className="relative group">
                <Lock className="absolute left-4 top-3.5 text-slate-400 dark:text-slate-500 group-focus-within:text-indigo-500 transition-colors" size={20} />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:bg-white dark:focus:bg-slate-700 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-700 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-slate-900 dark:bg-indigo-600 hover:bg-black dark:hover:bg-indigo-700 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-slate-900/20 dark:shadow-indigo-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-4"
            >
              {loading ? <Loader2 size={20} className="animate-spin" /> : <><LogIn size={20} /> ACESSAR</>}
            </button>
          </form>

          <div className="mt-8 text-center">
             <div className="text-xs text-slate-400 dark:text-slate-600 font-medium">
               <MarcaDesenvolvedor tamanho={15} prefixo="Desenvolvido por" />
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
