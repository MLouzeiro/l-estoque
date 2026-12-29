import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LogOut } from 'lucide-react';
import { criarMinhaEmpresa, lerAssinaturaPendente, limparAssinaturaPendente } from '../sistemas/portal/regras';

export default function SemEmpresa() {
  const { signOut, user } = useAuth();
  const [pendente] = useState(() => lerAssinaturaPendente());
  const [estado, setEstado] = useState(pendente ? 'criando' : 'parado');
  const [erro, setErro] = useState('');
  const tentou = useRef(false);

  // Quem se cadastrou pela página de planos e confirmou o e-mail: cria a empresa no 1º acesso.
  useEffect(() => {
    if (!pendente || tentou.current) return;
    tentou.current = true;
    criarMinhaEmpresa(pendente)
      .then(() => { limparAssinaturaPendente(); window.location.href = '/'; })
      .catch((e) => { setErro(e.message); setEstado('erro'); });
  }, [pendente]);

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
      <div className="bg-white p-10 rounded-3xl shadow-2xl max-w-md text-center border border-slate-200">

        <div className="w-20 h-20 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-6">
           <span className="text-4xl font-bold">!</span>
        </div>

        {estado === 'criando' ? (
          <>
            <h1 className="text-2xl font-black text-slate-800 mb-2">Criando sua empresa…</h1>
            <p className="text-slate-500 mb-8 text-sm">Plano {pendente?.plano} · {pendente?.empresa}. Só um instante.</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-black text-slate-800 mb-2">Acesso Pendente</h1>
            <p className="text-slate-500 mb-6 text-sm leading-relaxed">
              Olá, <b>{user?.email}</b>. Seu usuário foi criado, mas ainda não está vinculado a nenhuma empresa.
              <br/><br/>
              Se você é funcionário, peça ao administrador da sua empresa para liberar o acesso.
            </p>
            {erro && <p role="alert" className="mb-4 text-sm font-bold text-red-600">{erro}</p>}
            <Link to="/quero-assinar" className="mb-3 block w-full rounded-xl bg-violet-600 py-3 font-bold text-white hover:bg-violet-500">
              Sou dono: escolher um plano e testar grátis
            </Link>
          </>
        )}

        <button
           onClick={signOut}
           className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold hover:bg-slate-900 flex items-center justify-center gap-2 transition-all hover:shadow-lg"
        >
           <LogOut size={18}/> Sair e Tentar Novamente
        </button>

        <p className="mt-6 text-xs text-slate-300">ID: {user?.id}</p>
      </div>
    </div>
  );
}
