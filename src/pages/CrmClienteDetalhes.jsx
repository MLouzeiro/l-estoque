import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useEmpresa } from "../contexts/EmpresaContext";
import { getCliente, atualizarCliente } from "../services/crmClienteService";
import { listarContatos, criarContato, deletarContato } from "../services/crmContatoService";
import { listarOportunidades, criarOportunidade, ETAPAS } from "../services/crmOportunidadeService";
import { listarTarefas, criarTarefa } from "../services/crmTarefaService";
import { ArrowLeft, Phone, Mail, MapPin, Building2, Plus, History, TrendingUp, CheckSquare, Edit3, Trash2 } from "lucide-react";

export default function CrmClienteDetalhes() {
  const { id } = useParams();
  const { empresaAtiva } = useEmpresa();
  const navigate = useNavigate();
  const [cliente, setCliente] = useState(null);
  const [contatos, setContatos] = useState([]);
  const [oportunidades, setOportunidades] = useState([]);
  const [tarefas, setTarefas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [aba, setAba] = useState("dados");
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({});
  const [modalContato, setModalContato] = useState(false);
  const [modalOportunidade, setModalOportunidade] = useState(false);
  const [contatoForm, setContatoForm] = useState({ tipo: "ligacao", descricao: "", resultado: "", proximo_passo: "", data_proximo_contato: "" });
  const [oporForm, setOporForm] = useState({ titulo: "", descricao: "", valor: 0, etapa: "prospeccao", probabilidade: 10, responsavel: "" });

  useEffect(() => {
    if (id && empresaAtiva?.id) carregar();
  }, [id, empresaAtiva?.id]);

  async function carregar() {
    setLoading(true);
    try {
      const [c, ct, op, tf] = await Promise.all([
        getCliente(id),
        listarContatos(id),
        listarOportunidades(empresaAtiva.id, {}),
        listarTarefas(empresaAtiva.id, {}),
      ]);
      setCliente(c);
      setContatos(ct);
      setOportunidades(op.filter((o) => o.cliente_id === id));
      setTarefas(tf.filter((t) => t.cliente_id === id));
      setForm(c);
    } catch (e) {
      console.error(e);
      alert("Erro ao carregar cliente");
      navigate("/crm/clientes");
    } finally {
      setLoading(false);
    }
  }

  async function handleSalvar(e) {
    e.preventDefault();
    try {
      await atualizarCliente(id, form);
      setEditando(false);
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  async function handleCriarContato(e) {
    e.preventDefault();
    try {
      await criarContato(empresaAtiva.id, { ...contatoForm, cliente_id: id });
      setModalContato(false);
      setContatoForm({ tipo: "ligacao", descricao: "", resultado: "", proximo_passo: "", data_proximo_contato: "" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  async function handleCriarOportunidade(e) {
    e.preventDefault();
    try {
      await criarOportunidade(empresaAtiva.id, { ...oporForm, cliente_id: id });
      setModalOportunidade(false);
      setOporForm({ titulo: "", descricao: "", valor: 0, etapa: "prospeccao", probabilidade: 10, responsavel: "" });
      await carregar();
    } catch (e) {
      alert("Erro: " + e.message);
    }
  }

  const inputClass = "w-full p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:border-blue-500 outline-none transition-colors dark:text-white";

  if (loading) return <div className="text-center py-20 text-slate-400 font-bold">Carregando...</div>;
  if (!cliente) return null;

  return (
    <div className="max-w-4xl mx-auto">
      <button onClick={() => navigate("/crm/clientes")}
        className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 mb-4 transition-colors">
        <ArrowLeft size={18} /> Voltar
      </button>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white">{cliente.razao_social}</h1>
            {cliente.nome_fantasia && <p className="text-slate-400">{cliente.nome_fantasia}</p>}
          </div>
          <div className="flex gap-2">
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
              cliente.status === "ativo" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
              cliente.status === "prospect" ? "bg-blue-100 text-blue-700 border-blue-200" :
              "bg-slate-100 text-slate-500 border-slate-200"
            }`}>{cliente.status}</span>
            <button onClick={() => setEditando(!editando)}
              className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-xl transition-colors">
              <Edit3 size={18} />
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 text-sm">
          {cliente.cnpj_cpf && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Building2 size={16} className="text-slate-400" />{cliente.cnpj_cpf}</div>}
          {cliente.telefone && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Phone size={16} className="text-slate-400" />{cliente.telefone}</div>}
          {cliente.email && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><Mail size={16} className="text-slate-400" />{cliente.email}</div>}
          {cliente.cidade && <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><MapPin size={16} className="text-slate-400" />{cliente.cidade}{cliente.estado ? `/${cliente.estado}` : ""}</div>}
        </div>
      </div>

      <div className="flex gap-2 mb-6 border-b border-slate-200 dark:border-slate-700 pb-2">
        {[
          { key: "dados", label: "Dados", icon: Building2 },
          { key: "contatos", label: "Contatos", icon: History },
          { key: "oportunidades", label: "Oportunidades", icon: TrendingUp },
          { key: "tarefas", label: "Tarefas", icon: CheckSquare },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setAba(key)}
            className={`flex items-center gap-2 px-4 py-3 rounded-t-xl font-bold text-sm transition-colors ${
              aba === key ? "bg-blue-600 text-white" : "text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
            }`}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {aba === "dados" && (
        editando ? (
          <form onSubmit={handleSalvar} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Razao Social</label>
                <input value={form.razao_social} onChange={(e) => setForm({ ...form, razao_social: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nome Fantasia</label>
                <input value={form.nome_fantasia} onChange={(e) => setForm({ ...form, nome_fantasia: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">CNPJ/CPF</label>
                <input value={form.cnpj_cpf} onChange={(e) => setForm({ ...form, cnpj_cpf: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Telefone</label>
                <input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Email</label>
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Cidade</label>
                <input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Estado</label>
                <input value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Segmento</label>
                <select value={form.segmento} onChange={(e) => setForm({ ...form, segmento: e.target.value })} className={inputClass}>
                  <option value="laboratorio_clinico">Laboratorio Clinico</option>
                  <option value="hospital">Hospital</option>
                  <option value="clinica">Clinica</option>
                  <option value="outro">Outro</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Observacoes</label>
              <textarea value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} rows={3} className={inputClass} />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setEditando(false)}
                className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancelar</button>
              <button type="submit"
                className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all">Salvar</button>
            </div>
          </form>
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
            {cliente.observacoes && (
              <div className="mb-4">
                <h3 className="text-xs font-bold text-slate-500 uppercase mb-1">Observacoes</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{cliente.observacoes}</p>
              </div>
            )}
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div><span className="text-xs font-bold text-slate-400 uppercase block">Segmento</span>{cliente.segmento?.replace(/_/g, " ") || "-"}</div>
              <div><span className="text-xs font-bold text-slate-400 uppercase block">Endereco</span>{cliente.endereco || "-"}</div>
              <div><span className="text-xs font-bold text-slate-400 uppercase block">CEP</span>{cliente.cep || "-"}</div>
              <div><span className="text-xs font-bold text-slate-400 uppercase block">Site</span>{cliente.site || "-"}</div>
            </div>
          </div>
        )
      )}

      {aba === "contatos" && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-800 dark:text-white">Historico de Contatos</h3>
            <button onClick={() => setModalContato(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-blue-700 transition-all flex items-center gap-2">
              <Plus size={16} /> Novo Contato
            </button>
          </div>
          {contatos.length === 0 ? (
            <p className="text-center text-slate-400 py-8">Nenhum contato registrado</p>
          ) : (
            <div className="space-y-3">
              {contatos.map((ct) => (
                <div key={ct.id} className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                  <div className="flex justify-between items-start mb-2">
                    <span className={`text-xs font-bold px-2 py-1 rounded ${
                      ct.tipo === "ligacao" ? "bg-blue-100 text-blue-700" :
                      ct.tipo === "visita" ? "bg-green-100 text-green-700" :
                      ct.tipo === "email" ? "bg-purple-100 text-purple-700" :
                      "bg-slate-100 text-slate-700"
                    }`}>{ct.tipo}</span>
                    <span className="text-xs text-slate-400">{new Date(ct.data_contato).toLocaleString("pt-BR")}</span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{ct.descricao}</p>
                  {ct.resultado && <p className="text-xs text-slate-500 mt-1">Resultado: {ct.resultado}</p>}
                  {ct.proximo_passo && (
                    <p className="text-xs text-blue-600 mt-1">
                      Proximo: {ct.proximo_passo}
                      {ct.data_proximo_contato ? ` (${new Date(ct.data_proximo_contato+"T00:00:00").toLocaleDateString("pt-BR")})` : ""}
                    </p>
                  )}
                  <button onClick={() => deletarContato(ct.id).then(carregar)}
                    className="mt-2 text-xs text-red-400 hover:text-red-600">Excluir</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {aba === "oportunidades" && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-800 dark:text-white">Oportunidades</h3>
            <button onClick={() => setModalOportunidade(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-blue-700 transition-all flex items-center gap-2">
              <Plus size={16} /> Nova Oportunidade
            </button>
          </div>
          {oportunidades.length === 0 ? (
            <p className="text-center text-slate-400 py-8">Nenhuma oportunidade</p>
          ) : (
            <div className="space-y-3">
              {oportunidades.map((op) => {
                const etapa = ETAPAS.find((e) => e.key === op.etapa);
                return (
                  <div key={op.id} className="p-4 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">{op.titulo}</p>
                        <p className="text-xs text-slate-400">{op.descricao}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-blue-600">R$ {Number(op.valor).toFixed(2)}</p>
                        <span className={`text-xs font-bold px-2 py-1 rounded ${etapa?.color || ""}`}>{etapa?.label || op.etapa}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {aba === "tarefas" && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-800 dark:text-white">Tarefas</h3>
            <button onClick={() => navigate("/crm/tarefas")}
              className="text-blue-600 font-bold text-sm hover:text-blue-700">Gerenciar Tarefas</button>
          </div>
          {tarefas.length === 0 ? (
            <p className="text-center text-slate-400 py-8">Nenhuma tarefa</p>
          ) : (
            <div className="space-y-2">
              {tarefas.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                  <div>
                    <p className="font-bold text-sm text-slate-800 dark:text-white">{t.titulo}</p>
                    {t.data_vencimento && (
                      <p className="text-xs text-slate-400">Vence: {new Date(t.data_vencimento+"T00:00:00").toLocaleDateString("pt-BR")}</p>
                    )}
                  </div>
                  <span className={`text-xs font-bold px-2 py-1 rounded ${
                    t.status === "pendente" ? "bg-yellow-100 text-yellow-700" :
                    t.status === "concluida" ? "bg-emerald-100 text-emerald-700" :
                    "bg-blue-100 text-blue-700"
                  }`}>{t.status.replace("_", " ")}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {modalContato && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalContato(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Novo Contato</h3>
            <form onSubmit={handleCriarContato} className="space-y-4">
              <select value={contatoForm.tipo} onChange={(e) => setContatoForm({ ...contatoForm, tipo: e.target.value })} className={inputClass}>
                <option value="ligacao">Ligacao</option>
                <option value="visita">Visita</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="reuniao">Reuniao</option>
                <option value="outro">Outro</option>
              </select>
              <textarea value={contatoForm.descricao} onChange={(e) => setContatoForm({ ...contatoForm, descricao: e.target.value })}
                placeholder="Descricao do contato" rows={3} className={inputClass} />
              <input value={contatoForm.resultado} onChange={(e) => setContatoForm({ ...contatoForm, resultado: e.target.value })}
                placeholder="Resultado" className={inputClass} />
              <input value={contatoForm.proximo_passo} onChange={(e) => setContatoForm({ ...contatoForm, proximo_passo: e.target.value })}
                placeholder="Proximo passo" className={inputClass} />
              <input type="date" value={contatoForm.data_proximo_contato} onChange={(e) => setContatoForm({ ...contatoForm, data_proximo_contato: e.target.value })}
                className={inputClass} />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalContato(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 rounded-xl">Cancelar</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalOportunidade && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setModalOportunidade(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-slate-800 dark:text-white mb-4">Nova Oportunidade</h3>
            <form onSubmit={handleCriarOportunidade} className="space-y-4">
              <input value={oporForm.titulo} onChange={(e) => setOporForm({ ...oporForm, titulo: e.target.value })}
                placeholder="Titulo" className={inputClass} required />
              <textarea value={oporForm.descricao} onChange={(e) => setOporForm({ ...oporForm, descricao: e.target.value })}
                placeholder="Descricao" rows={2} className={inputClass} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Valor</label>
                  <input type="number" value={oporForm.valor} onChange={(e) => setOporForm({ ...oporForm, valor: Number(e.target.value) })} className={inputClass} step="0.01" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Probabilidade (%)</label>
                  <input type="number" value={oporForm.probabilidade} onChange={(e) => setOporForm({ ...oporForm, probabilidade: Number(e.target.value) })} className={inputClass} min="0" max="100" />
                </div>
              </div>
              <select value={oporForm.etapa} onChange={(e) => setOporForm({ ...oporForm, etapa: e.target.value })} className={inputClass}>
                <option value="prospeccao">Prospeccao</option>
                <option value="proposta">Proposta</option>
                <option value="negociacao">Negociacao</option>
                <option value="fechado_ganho">Fechado Ganho</option>
                <option value="fechado_perdido">Fechado Perdido</option>
              </select>
              <input value={oporForm.responsavel} onChange={(e) => setOporForm({ ...oporForm, responsavel: e.target.value })}
                placeholder="Responsavel" className={inputClass} />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalOportunidade(false)}
                  className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-100 rounded-xl">Cancelar</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
