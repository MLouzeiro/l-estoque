import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import Header from "../components/Header";
import { Package, Clock, CheckCircle, Truck, Ban, Bell, ExternalLink, Phone } from "lucide-react";

export default function GerenciarPedidos() {
  const { user } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtroStatus, setFiltroStatus] = useState('todos');

  useEffect(() => {
    if (user) {
      carregarPedidos();
      
      // Realtime: escuta novos pedidos
      const subscription = supabase
        .channel('pedidos_channel')
        .on('postgres_changes', 
          { event: 'INSERT', schema: 'public', table: 'pedidos' }, 
          (payload) => {
            // Notificação de novo pedido
            new Notification('Novo Pedido!', {
              body: `${payload.new.cliente_nome} - R$ ${payload.new.total}`,
              icon: '/logo.png'
            });
            carregarPedidos();
          }
        )
        .on('postgres_changes', 
          { event: 'UPDATE', schema: 'public', table: 'pedidos' }, 
          () => carregarPedidos()
        )
        .subscribe();

      // Solicita permissão para notificações
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      return () => subscription.unsubscribe();
    }
  }, [user]);

  async function carregarPedidos() {
    try {
      setLoading(true);
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      const oid = getOrganizacaoID(perfil);

      const { data } = await supabase
        .from('pedidos')
        .select(`
          *, 
          pedido_itens (
            id, qtd, preco_unitario,
            produtos (nome, img_url)
          )
        `)
        .eq('organizacao_id', oid)
        .order('created_at', { ascending: false });

      setPedidos(data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  async function atualizarStatus(pedidoId, novoStatus) {
    try {
      await supabase.from('pedidos').update({ status: novoStatus }).eq('id', pedidoId);
      carregarPedidos();
      
      // Aqui você pode integrar com WhatsApp API para notificar o cliente
      // Exemplo: enviarMensagemWhatsApp(pedido.cliente_telefone, mensagem);
    } catch (error) {
      alert("Erro ao atualizar status");
    }
  }

  const pedidosFiltrados = filtroStatus === 'todos' 
    ? pedidos 
    : pedidos.filter(p => p.status === filtroStatus);

  const cores = {
    aguardando_pagamento: 'bg-yellow-100 border-yellow-500 text-yellow-700',
    pago: 'bg-blue-100 border-blue-500 text-blue-700',
    preparando: 'bg-purple-100 border-purple-500 text-purple-700',
    pronto: 'bg-emerald-100 border-emerald-500 text-emerald-700',
    entregue: 'bg-slate-100 border-slate-500 text-slate-700',
    cancelado: 'bg-red-100 border-red-500 text-red-700'
  };

  const icones = {
    aguardando_pagamento: Clock,
    pago: CheckCircle,
    preparando: Package,
    pronto: Bell,
    entregue: Truck,
    cancelado: Ban
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <Header />
      
      <div className="pt-16 p-6 max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
            <Package className="text-emerald-600" /> Pedidos Online
          </h1>
          
          <a 
            href={`/catalogo/${user?.id}`}
            target="_blank"
            className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-emerald-700"
          >
            <ExternalLink size={18} /> Ver Catálogo
          </a>
        </div>

        {/* Filtros */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {['todos', 'aguardando_pagamento', 'pago', 'preparando', 'pronto', 'entregue'].map(status => (
            <button
              key={status}
              onClick={() => setFiltroStatus(status)}
              className={`px-4 py-2 rounded-lg font-bold text-sm whitespace-nowrap ${
                filtroStatus === status 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {status.replace('_', ' ').toUpperCase()}
            </button>
          ))}
        </div>

        {/* Lista de Pedidos */}
        <div className="grid gap-4">
          {pedidosFiltrados.map(pedido => {
            const Icone = icones[pedido.status];
            
            return (
              <div key={pedido.id} className={`bg-white rounded-lg shadow-sm border-l-4 p-4 ${cores[pedido.status]}`}>
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Icone size={20} />
                      <span className="font-bold text-lg">#{pedido.id.slice(0, 8)}</span>
                      <span className="text-xs bg-white px-2 py-1 rounded-full">
                        {new Date(pedido.created_at).toLocaleString()}
                      </span>
                    </div>
                    
                    <div className="text-sm space-y-1">
                      <p className="font-bold">{pedido.cliente_nome}</p>
                      <p className="flex items-center gap-1">
                        <Phone size={14} /> {pedido.cliente_telefone}
                      </p>
                      {pedido.cliente_endereco && (
                        <p className="text-slate-600">📍 {pedido.cliente_endereco}</p>
                      )}
                      {pedido.observacoes && (
                        <p className="text-slate-600 italic">"{pedido.observacoes}"</p>
                      )}
                    </div>

                    <div className="mt-3 space-y-1">
                      {pedido.pedido_itens?.map(item => (
                        <p key={item.id} className="text-xs text-slate-700">
                          {item.qtd}x {item.produtos?.nome} - R$ {Number(item.preco_unitario).toFixed(2)}
                        </p>
                      ))}
                    </div>

                    <p className="text-xl font-black text-emerald-600 mt-2">
                      TOTAL: R$ {Number(pedido.total).toFixed(2)}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    {pedido.status === 'aguardando_pagamento' && (
                      <button
                        onClick={() => atualizarStatus(pedido.id, 'pago')}
                        className="bg-blue-600 text-white px-4 py-2 rounded font-bold text-sm hover:bg-blue-700"
                      >
                        Confirmar Pagamento
                      </button>
                    )}
                    {pedido.status === 'pago' && (
                      <button
                        onClick={() => atualizarStatus(pedido.id, 'preparando')}
                        className="bg-purple-600 text-white px-4 py-2 rounded font-bold text-sm hover:bg-purple-700"
                      >
                        Iniciar Preparo
                      </button>
                    )}
                    {pedido.status === 'preparando' && (
                      <button
                        onClick={() => atualizarStatus(pedido.id, 'pronto')}
                        className="bg-emerald-600 text-white px-4 py-2 rounded font-bold text-sm hover:bg-emerald-700"
                      >
                        Marcar como Pronto
                      </button>
                    )}
                    {pedido.status === 'pronto' && (
                      <button
                        onClick={() => atualizarStatus(pedido.id, 'entregue')}
                        className="bg-slate-600 text-white px-4 py-2 rounded font-bold text-sm hover:bg-slate-700"
                      >
                        Finalizar Entrega
                      </button>
                    )}
                    
                    {pedido.status !== 'entregue' && pedido.status !== 'cancelado' && (
                      <button
                        onClick={() => atualizarStatus(pedido.id, 'cancelado')}
                        className="bg-red-100 text-red-600 px-4 py-2 rounded font-bold text-sm hover:bg-red-200"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          
          {pedidosFiltrados.length === 0 && (
            <div className="text-center py-20 text-slate-400">
              Nenhum pedido encontrado
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
