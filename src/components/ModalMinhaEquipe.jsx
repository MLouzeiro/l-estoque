// --- MODAL GERENCIAR EQUIPE (Admin define papéis e unidades) ---
function ModalMinhaEquipe({ empresaId, onClose, currentUser }) {
  const [membros, setMembros] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (empresaId) carregarDados();
  }, [empresaId]);

  async function carregarDados() {
    setLoading(true);
    try {
      // 1. Carregar Unidades ativas da empresa
      const { data: units } = await supabase
        .from("unidades")
        .select("id, nome")
        .eq("organizacao_id", empresaId)
        .eq("ativo", true)
        .order("nome");
      setUnidades(units || []);

      // 2. Carregar Perfis da Empresa
      // Lista todos os usuários vinculados a esta organização, exceto eu mesmo
      const { data: profiles } = await supabase
        .from("perfis")
        .select("*")
        .eq("organizacao_id", empresaId)
        .neq("id", currentUser.id)
        .order("nome"); // ou email

      setMembros(profiles || []);
    } catch (error) {
      console.error("Erro ao carregar equipe:", error);
    } finally {
      setLoading(false);
    }
  }

  async function atualizarMembro(id, campo, valor) {
    // Atualização otimista na UI (muda na tela antes de confirmar no banco)
    setMembros((prev) => prev.map((m) => (m.id === id ? { ...m, [campo]: valor } : m)));

    const { error } = await supabase.from("perfis").update({ [campo]: valor }).eq("id", id);

    if (error) {
      alert("Erro ao atualizar: " + error.message);
      carregarDados(); // Reverte em caso de erro
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
          <h3 className="font-bold flex items-center gap-2">
            <Users size={20} /> Minha Equipe
          </h3>
          <button onClick={onClose} className="hover:text-red-400 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto bg-slate-50 flex-1">
          <p className="text-sm text-slate-500 mb-4">
            Defina quem é administrador ou vincule usuários a unidades específicas (ex: estoquista da Unidade 1).
          </p>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-500 uppercase font-bold text-xs">
                <tr>
                  <th className="p-4">Usuário</th>
                  <th className="p-4 text-center w-32">Admin?</th>
                  <th className="p-4 w-64">Unidade Fixa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {membros.map((m) => (
                  <tr key={m.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-slate-700">{m.nome || "Sem nome"}</div>
                      <div className="text-xs text-slate-400">{m.email}</div>
                    </td>

                    <td className="p-4 text-center">
                      <button
                        onClick={() => atualizarMembro(m.id, "is_admin", !m.is_admin)}
                        title={m.is_admin ? "Remover Admin" : "Tornar Admin"}
                        className={`p-2 rounded-lg transition-all border ${
                          m.is_admin
                            ? "bg-purple-100 border-purple-200 text-purple-700 shadow-sm"
                            : "bg-slate-100 border-slate-200 text-slate-300 hover:border-purple-200 hover:text-purple-400"
                        }`}
                      >
                        {m.is_admin ? <ShieldAlert size={20} /> : <Lock size={20} />}
                      </button>
                    </td>

                    <td className="p-4">
                      <select
                        className={`w-full p-2.5 border rounded-lg text-xs font-bold outline-none transition-colors ${
                          m.is_admin
                            ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                            : "bg-white border-slate-200 text-slate-700 focus:border-blue-500"
                        }`}
                        value={m.unidade_id || ""}
                        onChange={(e) => atualizarMembro(m.id, "unidade_id", e.target.value || null)}
                        disabled={m.is_admin}
                      >
                        <option value="">-- Acesso Global --</option>
                        {unidades.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome}
                          </option>
                        ))}
                      </select>
                      {m.is_admin && <div className="text-[9px] text-purple-600 mt-1 font-bold">* Admin acessa todas</div>}
                    </td>
                  </tr>
                ))}

                {membros.length === 0 && !loading && (
                  <tr>
                    <td colSpan="3" className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                      <Users size={32} className="opacity-20" />
                      <span>Nenhum outro membro encontrado nesta organização.</span>
                    </td>
                  </tr>
                )}
                
                {loading && (
                   <tr>
                    <td colSpan="3" className="p-8 text-center text-slate-400">Carregando equipe...</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
