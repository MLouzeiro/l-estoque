import React, { useState } from 'react';
import { Lock, Phone } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import PagamentoMensalidade from '../components/v2/PagamentoMensalidade';
import { linkWhatsApp } from '../sistemas/portal/regras';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function Bloqueio() {
  const { signOut, cobranca, empresa } = useAuth();
  const [pagar, setPagar] = useState(false);
  const porAtraso = !!cobranca?.bloqueado;
  const total = (cobranca?.abertas || []).reduce((t, m) => t + Number(m.valor || 0), 0);
  const whats = cobranca?.whatsapp_suporte;

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <Lock size={40} className="text-red-600" />
        </div>

        <h1 className="text-2xl font-bold text-slate-800 mb-2">
          {porAtraso ? 'Acesso suspenso por falta de pagamento' : 'Acesso Suspenso'}
        </h1>
        {porAtraso && cobranca?.admin ? (
          <>
            <p className="text-slate-500 mb-4">
              Seus dados estão guardados. A mensalidade está em atraso há {cobranca.atraso_dias} dias.
              Pague e o acesso volta assim que o pagamento for confirmado.
            </p>
            <p className="text-3xl font-black text-red-600 mb-5">{brl(total)} em aberto</p>
            <button onClick={() => setPagar(true)} className="w-full mb-3 bg-emerald-600 text-white py-3 rounded-lg font-bold hover:bg-emerald-500">
              Pagar com Pix
            </button>
          </>
        ) : (
          <p className="text-slate-500 mb-6">
            {porAtraso
              ? 'O acesso desta empresa está suspenso. Fale com o responsável da empresa.'
              : 'A assinatura deste sistema encontra-se pendente. Para restabelecer o acesso, por favor entre em contato com o suporte.'}
          </p>
        )}

        {whats ? (
          <a
            href={linkWhatsApp(whats, `Olá! Sou da ${empresa?.nome || 'minha empresa'} e quero regularizar a mensalidade do L-Sistema.`)}
            target="_blank"
            rel="noreferrer"
            className="mb-6 flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-bold text-slate-700 hover:bg-slate-100"
          >
            <Phone size={18} /> Falar no WhatsApp
          </a>
        ) : (
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6">
            <div className="flex items-center justify-center gap-2 text-slate-700 font-bold">
              <Phone size={20} />
              <span>Fale com o suporte do L-Sistema</span>
            </div>
          </div>
        )}

        <button
          onClick={signOut}
          className="w-full bg-slate-800 text-white py-3 rounded-lg font-bold hover:bg-slate-700 transition-colors"
        >
          Voltar para Login
        </button>
      </div>
      {pagar && <PagamentoMensalidade cobranca={cobranca} empresa={empresa} onFechar={() => setPagar(false)} />}
    </div>
  );
}
