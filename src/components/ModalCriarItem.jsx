import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { X, Lock, Globe, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getOrganizacaoID } from '../utils/authHelper';



// --- MODAL CRIAR CATEGORIA/MARCA (ATUALIZADO COM LISTA E EXCLUSÃO) ---
function ModalCriarItem({ tipo, onClose, onSaved, empresaId }) {
    const [nome, setNome] = useState('');
    const [visibilidade, setVisibilidade] = useState('privado');
    const [loading, setLoading] = useState(false);
    const [itensExistentes, setItensExistentes] = useState([]);

    // Carrega a lista ao abrir o modal
    useEffect(() => {
        carregarItens();
    }, [tipo]);

    async function carregarItens() {
        // Busca todos os itens que o usuário tem permissão de ver
        const { data } = await supabase.from(tipo).select('*').order('nome');
        setItensExistentes(data || []);
    }

    const handleSave = async () => {
        if (!nome.trim()) return alert('Digite um nome!');
        setLoading(true);

        try {
            const orgIdParaSalvar = visibilidade === 'privado' ? empresaId : null;
            const { error } = await supabase.from(tipo).insert({ nome: nome, organizacao_id: orgIdParaSalvar });
            if (error) throw error;
            
            setNome(''); // Limpa o campo para permitir cadastrar outro
            await carregarItens(); // Atualiza a lista na hora
            if (onSaved) onSaved(); // Atualiza o select lá atrás
        } catch (error) {
            console.error(error);
            alert('Erro ao salvar: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id, isGeral) => {
        if (isGeral) return alert("Itens 'Geral' são do sistema e não podem ser apagados.");
        if (!confirm("Tem certeza que deseja apagar este item?")) return;

        try {
            const { error } = await supabase.from(tipo).delete().eq('id', id);
            if (error) throw error;
            await carregarItens();
            if (onSaved) onSaved();
        } catch (error) {
            alert("Não foi possível apagar (talvez esteja em uso ou seja de outra empresa).");
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
                
                {/* Cabeçalho */}
                <div className="bg-slate-900 p-4 flex justify-between items-center text-white shrink-0">
                    <h3 className="font-bold capitalize">Gerenciar {tipo === 'categorias' ? 'Categorias' : 'Marcas'}</h3>
                    <button onClick={onClose}><X size={20} /></button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {/* Formulário de Criação */}
                    <div className="space-y-4 mb-6 border-b border-slate-100 pb-6">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Novo Nome</label>
                            <input 
                                autoFocus
                                type="text" 
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 font-bold text-slate-700"
                                placeholder={`Ex: ${tipo === 'categorias' ? 'Eletrônicos' : 'Samsung'}`}
                                value={nome}
                                onChange={e => setNome(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Visibilidade</label>
                            <div className="grid grid-cols-2 gap-3">
                                <button onClick={() => setVisibilidade('privado')} className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${visibilidade === 'privado' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-100 bg-white text-slate-400'}`}>
                                    <Lock size={20} className="mb-1" />
                                    <span className="text-xs font-bold">Privado</span>
                                    <span className="text-[9px] opacity-70">Só minha empresa</span>
                                </button>
                                <button onClick={() => setVisibilidade('geral')} className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${visibilidade === 'geral' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-100 bg-white text-slate-400'}`}>
                                    <Globe size={20} className="mb-1" />
                                    <span className="text-xs font-bold">Geral</span>
                                    <span className="text-[9px] opacity-70">Todas as empresas</span>
                                </button>
                            </div>
                        </div>
                        <button onClick={handleSave} disabled={loading} className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-black transition-colors flex items-center justify-center gap-2">
                            {loading ? 'Salvando...' : <><CheckCircle2 size={18}/> Salvar</>}
                        </button>
                    </div>

                    {/* Lista de Itens Existentes */}
                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                            <List size={14}/> Itens Cadastrados
                        </h4>
                        <div className="space-y-2">
                            {itensExistentes.map(item => {
                                const isGeral = !item.organizacao_id;
                                return (
                                    <div key={item.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-100 group">
                                        <div className="flex items-center gap-2">
                                            {isGeral ? <Globe size={14} className="text-emerald-500" title="Geral (Todos veem)"/> : <Lock size={14} className="text-indigo-500" title="Privado (Só você vê)"/>}
                                            <span className="text-sm font-bold text-slate-700">{item.nome}</span>
                                        </div>
                                        
                                        {!isGeral && (
                                            <button 
                                                onClick={() => handleDelete(item.id, isGeral)}
                                                className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                                                title="Apagar"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                            {itensExistentes.length === 0 && <p className="text-center text-xs text-slate-400 py-4">Nenhum item encontrado.</p>}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}


export function ModalCriarItem({ tipo, onClose, onSaved }) {
    // tipo pode ser 'categorias' ou 'marcas'
    const { user } = useAuth();
    const [nome, setNome] = useState('');
    const [visibilidade, setVisibilidade] = useState('privado'); // 'privado' ou 'geral'
    const [loading, setLoading] = useState(false);

    const handleSave = async () => {
        if (!nome.trim()) return alert('Digite um nome!');
        setLoading(true);

        try {
            // 1. Busca o ID da Organização do usuário logado
            const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
            const oid = getOrganizacaoID(perfil);

            // 2. Define se vai salvar com ID da Org (Privado) ou NULL (Geral)
            const orgIdParaSalvar = visibilidade === 'privado' ? oid : null;

            // 3. Salva no banco
            const { error } = await supabase
                .from(tipo) // 'categorias' ou 'marcas'
                .insert({
                    nome: nome,
                    organizacao_id: orgIdParaSalvar
                });

            if (error) throw error;

            if (onSaved) onSaved(); // Atualiza a lista pai
            onClose(); // Fecha modal
        } catch (error) {
            console.error(error);
            alert('Erro ao salvar: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                
                {/* Header */}
                <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
                    <h3 className="font-bold capitalize">Nova {tipo === 'categorias' ? 'Categoria' : 'Marca'}</h3>
                    <button onClick={onClose}><X size={20} /></button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6">
                    
                    {/* Input Nome */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome</label>
                        <input 
                            autoFocus
                            type="text" 
                            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 font-bold text-slate-700"
                            placeholder={`Ex: ${tipo === 'categorias' ? 'Eletrônicos' : 'Samsung'}`}
                            value={nome}
                            onChange={e => setNome(e.target.value)}
                        />
                    </div>

                    {/* Seletor de Visibilidade */}
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Visibilidade</label>
                        <div className="grid grid-cols-2 gap-3">
                            <button 
                                onClick={() => setVisibilidade('privado')}
                                className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${visibilidade === 'privado' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-100 bg-white text-slate-400 hover:border-slate-200'}`}
                            >
                                <Lock size={20} className="mb-1" />
                                <span className="text-xs font-bold">Privado</span>
                                <span className="text-[9px] opacity-70">Só minha empresa vê</span>
                            </button>

                            <button 
                                onClick={() => setVisibilidade('geral')}
                                className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all ${visibilidade === 'geral' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-100 bg-white text-slate-400 hover:border-slate-200'}`}
                            >
                                <Globe size={20} className="mb-1" />
                                <span className="text-xs font-bold">Geral</span>
                                <span className="text-[9px] opacity-70">Todas empresas veem</span>
                            </button>
                        </div>
                    </div>

                    {/* Botão Salvar */}
                    <button 
                        onClick={handleSave}
                        disabled={loading}
                        className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-black transition-colors flex items-center justify-center gap-2"
                    >
                        {loading ? 'Salvando...' : <><CheckCircle size={18}/> Salvar Registro</>}
                    </button>
                </div>
            </div>
        </div>
    );
}
