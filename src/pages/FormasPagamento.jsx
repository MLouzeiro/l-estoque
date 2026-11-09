import { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { Link } from "react-router-dom";

export default function FormasPagamento() {
  const { session } = useAuth();
  const [formas, setFormas] = useState([]);
  const [novaForma, setNovaForma] = useState("");
  const [loading, setLoading] = useState(false);
  const [editando, setEditando] = useState(null);

  useEffect(() => {
    if (session) fetchFormas();
  }, [session]);

  const fetchFormas = async () => {
    const { data, error } = await supabase
      .from("formas_pagamento")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });
    if (error) console.error(error);
    else setFormas(data || []);
  };

  const adicionarForma = async () => {
    setLoading(true);
    const { error } = await supabase
      .from("formas_pagamento")
      .insert({ nome: novaForma.trim(), user_id: session.user.id });
    setNovaForma("");
    fetchFormas();
    setLoading(false);
  };

  const toggleAtivo = async (id, ativo) => {
    const { error } = await supabase
      .from("formas_pagamento")
      .update({ ativo: !ativo })
      .eq("id", id);
    fetchFormas();
  };

  const excluirForma = async (id) => {
    const { error } = await supabase.from("formas_pagamento").delete().eq("id", id);
    fetchFormas();
  };

  if (!session) return <div>Carregando...</div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-50 p-6">
      <div className="max-w-4xl mx-auto">
        <Link to="/pdv" className="inline-flex items-center mb-8 text-indigo-600 hover:text-indigo-800 font-medium">
          ← Voltar ao PDV
        </Link>
        <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent mb-12">
          Formas de Pagamento
        </h1>

        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl p-10 mb-12">
          <h2 className="text-2xl font-semibold mb-6 text-gray-800">Nova Forma</h2>
          <div className="flex gap-4 max-w-md">
            <input
              type="text"
              placeholder="Ex: Pix, Cartão Débito"
              value={novaForma}
              onChange={(e) => setNovaForma(e.target.value)}
              className="flex-1 px-6 py-4 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-purple-200 focus:border-purple-400 transition-all bg-white/50"
              onKeyDown={(e) => e.key === "Enter" && adicionarForma()}
            />
            <button
              onClick={adicionarForma}
              disabled={!novaForma.trim() || loading}
              className="px-10 py-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-2xl shadow-2xl hover:shadow-3xl hover:from-purple-700 transition-all disabled:opacity-50"
            >
              {loading ? "Adicionando..." : "Adicionar"}
            </button>
          </div>
        </div>

        <div className="grid gap-6">
          {formas.map((forma) => (
            <div key={forma.id} className="bg-white/70 backdrop-blur-xl rounded-2xl p-8 shadow-xl hover:shadow-2xl transition-all border border-white/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-4 h-4 rounded-full ${forma.ativo ? "bg-green-500" : "bg-gray-400"}`} />
                  <h3 className="text-xl font-bold text-gray-800">{forma.nome}</h3>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggleAtivo(forma.id, forma.ativo)}
                    className={`px-6 py-2 rounded-xl font-semibold transition-all ${
                      forma.ativo
                        ? "bg-red-100 text-red-700 hover:bg-red-200"
                        : "bg-green-100 text-green-700 hover:bg-green-200"
                    }`}
                  >
                    {forma.ativo ? "Desativar" : "Ativar"}
                  </button>
                  <button
                    onClick={() => excluirForma(forma.id)}
                    className="px-6 py-2 bg-red-500/90 text-white font-semibold rounded-xl hover:bg-red-600 transition-all shadow-md"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {formas.length === 0 && (
          <div className="text-center py-20 text-gray-500">
            Nenhuma forma cadastrada. Adicione a primeira acima!
          </div>
        )}
      </div>
    </div>
  );
}
