import React, { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { Lock, CheckCircle2, AlertCircle } from "lucide-react";

export default function AlterarSenha() {
  const [novaSenha, setNovaSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensagem, setMensagem] = useState(null); // { type: 'success' | 'error', text: '' }

  async function handleUpdatePassword(e) {
    e.preventDefault();
    setLoading(true);
    setMensagem(null);

    if (novaSenha.length < 6) {
      setMensagem({ type: 'error', text: "A senha deve ter no mínimo 6 caracteres." });
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({ password: novaSenha });

      if (error) throw error;

      setMensagem({ type: 'success', text: "Senha atualizada com sucesso!" });
      setNovaSenha(""); // Limpa o campo
    } catch (error) {
      setMensagem({ type: 'error', text: "Erro ao atualizar: " + error.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 max-w-md">
      <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <Lock size={20} className="text-purple-600" /> Alterar Senha
      </h3>

      <form onSubmit={handleUpdatePassword} className="space-y-4">
        <div>
          <label className="text-xs font-bold text-slate-400 uppercase ml-1">Nova Senha</label>
          <input 
            type="password" 
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-purple-500 font-mono"
            placeholder="Mínimo 6 caracteres"
          />
        </div>

        {mensagem && (
          <div className={`p-3 rounded-xl text-sm font-bold flex items-center gap-2 ${mensagem.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
            {mensagem.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            {mensagem.text}
          </div>
        )}

        <button 
          disabled={loading || !novaSenha}
          className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold hover:bg-black transition-all disabled:opacity-50"
        >
          {loading ? "Salvando..." : "Atualizar Senha"}
        </button>
      </form>
    </div>
  );
}
