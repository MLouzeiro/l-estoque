import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogOut } from 'lucide-react';

export default function SemEmpresa() {
  const { signOut, user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans">
      <div className="bg-white p-10 rounded-3xl shadow-2xl max-w-md text-center border border-slate-200">
        
        <div className="w-20 h-20 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-6">
           <span className="text-4xl font-bold">!</span>
        </div>
        
        <h1 className="text-2xl font-black text-slate-800 mb-2">Acesso Pendente</h1>
        
        <p className="text-slate-500 mb-8 text-sm leading-relaxed">
          Olá, <b>{user?.email}</b>. Seu usuário foi criado com sucesso, mas ainda não está vinculado a nenhuma empresa.
          <br/><br/>
          Por favor, solicite ao administrador do sistema para liberar seu acesso.
        </p>
        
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
