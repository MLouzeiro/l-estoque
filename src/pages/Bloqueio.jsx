import React from 'react';
import { Lock, Phone } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Bloqueio() {
  const { signOut } = useAuth();

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock size={40} className="text-red-600" />
        </div>
        
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Acesso Suspenso</h1>
        <p className="text-slate-500 mb-6">
          A assinatura deste sistema encontra-se pendente. Para restabelecer o acesso, por favor entre em contato com o suporte.
        </p>

        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
          <div className="flex items-center justify-center gap-2 text-slate-700 font-bold">
            <Phone size={20} />
            <span>(98) 99999-9999</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Lacerda TI - Suporte</p>
        </div>

        <button 
          onClick={signOut}
          className="w-full bg-slate-800 text-white py-3 rounded-lg font-bold hover:bg-slate-700 transition-colors"
        >
          Voltar para Login
        </button>
      </div>
    </div>
  );
}
