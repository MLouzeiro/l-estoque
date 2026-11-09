import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import Header from "../components/Header";
import QRCode from "react-qr-code";
import {
  Package, Search, Plus, Trash2, Edit, X, Grid, List, Layers,
  CheckCircle, AlertTriangle, Image as ImageIcon, Link as LinkIcon, 
  Copy, ExternalLink, RefreshCw, DollarSign, Calendar, Settings, 
  ArrowRightLeft, ArrowUpRight, ArrowDownLeft, Store, ArrowRight,
  BarChart2, PieChart, ShoppingCart, Send, Bell, Check, Clock, 
  XCircle, Printer, Volume2, Banknote, CreditCard, Wallet, FileText, History, Save, Key, Maximize2, Power, Home, ReceiptText
} from "lucide-react";
import ModalEmitirNfse from "../components/fiscal/ModalEmitirNfse";

// --- CLASSE AUXILIAR PIX ---
class PixPayload {
  constructor(chave, nome, cidade, txid, valor) {
    this.chave = this.formatarChave(chave);
    this.nome = nome ? nome.substring(0, 25).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "Recebedor";
    this.cidade = cidade ? cidade.substring(0, 15).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "Cidade";
    this.txid = txid || "***";
    this.valor = valor ? parseFloat(valor).toFixed(2) : null;
  }
  formatarChave(chave) {
    if (!chave) return "";
    const c = chave.trim();
    if (c.includes("@")) return c;
    if (c.length > 30 && isNaN(Number(c.replace(/-/g, "")))) return c;
    const n = c.replace(/\D/g, "");
    if (n.length === 14) return n;
    if (n.length === 11) return c.includes(".") || c.includes("-") ? n : `+55${n}`;
    if (n.length >= 10 && n.length < 12) return `+55${n}`;
    return c;
  }
  generate() {
    if(!this.chave || !this.valor) return "";
    const p = [
      this.f("00", "01"), this.f("26", [this.f("00", "BR.GOV.BCB.PIX"), this.f("01", this.chave)].join("")),
      this.f("52", "0000"), this.f("53", "986"), this.f("54", this.valor), this.f("58", "BR"),
      this.f("59", this.nome), this.f("60", this.cidade), this.f("62", this.f("05", this.txid)), "6304"
    ];
    const S = p.join(""); return S + this.crc16(S);
  }
  f(id, v) { return `${id}${v.length.toString().padStart(2, "0")}${v}`; }
  crc16(b) {
    let c = 0xFFFF, p = 0x1021;
    for (let i = 0; i < b.length; i++) {
        c ^= (b.charCodeAt(i) << 8);
        for (let j = 0; j < 8; j++) c = (c & 0x8000) !== 0 ? ((c << 1) ^ p) & 0xFFFF : (c << 1) & 0xFFFF;
    }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
}

// Som de notificação
const playNotificationSound = () => {
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    audio.play().catch(() => {});
};

export default function Sistema() {
  const { user } = useAuth();
  const searchInputRef = useRef(null);

  // --- NAVEGAÇÃO ---
  const [tela, setTela] = useState('dashboard');

  // --- DADOS ---
  const [produtos, setProdutos] = useState([]);
  const [empresa, setEmpresa] = useState(null);
  const [pedidosOnline, setPedidosOnline] = useState([]);
  const [ultimasVendas, setUltimasVendas] = useState([]);
  const [kpis, setKpis] = useState({ hoje: 0, mes: 0, pedidosPendentes: 0, estoqueBaixo: 0 });
  const [loading, setLoading] = useState(true);

  // --- ESTADOS PDV ---
  const [busca, setBusca] = useState("");
  const [qtdInput, setQtdInput] = useState(1);
  const [carrinho, setCarrinho] = useState([]);
  const [metodoPagamento, setMetodoPagamento] = useState("dinheiro");
  const [parcelas, setParcelas] = useState(1); 
  const [pixCode, setPixCode] = useState("");
  const [pixAmpliado, setPixAmpliado] = useState(false);

  // --- MODAIS E CONFIG ---
  const [modalConfigOpen, setModalConfigOpen] = useState(false);
  const [chavePixEditavel, setChavePixEditavel] = useState("");
  const [whatsappEditavel, setWhatsappEditavel] = useState("");
  const [catalogoAtivoEditavel, setCatalogoAtivoEditavel] = useState(true);
  const [modalProdutoOpen, setModalProdutoOpen] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [notaParaEmitir, setNotaParaEmitir] = useState(null);

  useEffect(() => { if (user) carregarDados(); }, [user]);

    // --- POLLING SEGURO ---
  useEffect(() => {
    if (!empresa || !empresa.id) {
        return;
    }

    const buscarPedidos = async () => {
        try {
            // CORREÇÃO: Busca venda E seus itens
            const { data: pOnline, error } = await supabase
                .from('vendas')
                .select(`
                    *,
                    venda_itens (
                        id,
                        nome_produto,
                        qtd,
                        preco_unitario,
                        subtotal
                    )
                `)
                .eq('organizacao_id', empresa.id)
                .eq('origem', 'online')
                .eq('status', 'pendente_aprovacao')
                .order('created_at', {ascending:false});

            if (error) {
                console.error("Erro ao buscar pedidos:", error);
                return;
            }

            if (pOnline) {
                setPedidosOnline(prev => {
                    if (pOnline.length > prev.length) {
                        playNotificationSound();
                        console.log("🔔 Novos pedidos encontrados!");
                    }
                    return pOnline;
                });
                
                setKpis(prev => ({ ...prev, pedidosPendentes: pOnline.length }));
            }
        } catch (err) {
            console.error("Erro fatal no polling:", err);
        }
    };

    buscarPedidos();
    const intervalo = setInterval(buscarPedidos, 5000);
    return () => clearInterval(intervalo);
  }, [empresa]); 

  // --- CARREGAMENTO DE DADOS ---
  async function carregarDados() {
    try {
      // setLoading(true); // Evita piscar a tela no refresh automatico
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      const oid = getOrganizacaoID(perfil);
      
      const { data: emp } = await supabase.from('organizacoes').select('*').eq('id', oid).single();
      setEmpresa(emp);
      if(emp) { 
          setChavePixEditavel(emp.chave_pix || ""); 
          // CORREÇÃO: Usa campo 'telefone' já que whatsapp não existe
          setWhatsappEditavel(emp.telefone || ""); 
          setCatalogoAtivoEditavel(emp.catalogo_ativo !== false); 
      }

      // Produtos
      const { data: prods } = await supabase.from('produtos').select('*').eq('organizacao_id', oid).order('nome');
      setProdutos(prods || []);

      // Pedidos Pendentes
      const { data: pOnline } = await supabase.from('vendas')
        .select(`
            *,
            venda_itens (
                id,
                nome_produto,
                qtd,
                preco_unitario,
                subtotal
            )
        `)
        .eq('organizacao_id', oid)
        .eq('origem', 'online')
        .eq('status', 'pendente_aprovacao')
        .order('created_at', {ascending:false});
      setPedidosOnline(pOnline || []);

      // Últimas Vendas
      const { data: ultimas } = await supabase.from('vendas').select('*').eq('organizacao_id', oid).order('created_at', {ascending:false}).limit(10);
      setUltimasVendas(ultimas || []);

      // KPIs
      const hoje = new Date().toISOString().split('T')[0];
      const { data: vendasHoje } = await supabase.from('vendas').select('total').eq('organizacao_id', oid).gte('created_at', hoje);
      const totalHoje = vendasHoje?.reduce((acc, v) => acc + Number(v.total), 0) || 0;
      
      setKpis({
          hoje: totalHoje,
          mes: 0, 
          pedidosPendentes: pOnline?.length || 0,
          estoqueBaixo: prods?.filter(p => p.estoque < 5).length || 0
      });

    } catch (e) { console.error("Erro ao carregar:", e); } finally { setLoading(false); }
  }

  // --- AÇÕES PDV ---
  const produtosFiltrados = produtos.filter(p => p.nome.toLowerCase().includes(busca.toLowerCase()) || (p.codigo && p.codigo.toString().includes(busca)));
  const totalCarrinho = carrinho.reduce((acc, item) => acc + (item.preco * item.qtd), 0);

  const adicionarAoCarrinho = (produto) => {
    if(produto.estoque <= 0) return alert("Produto sem estoque!");
    const itemExistente = carrinho.find(item => item.id === produto.id);
    const qtd = Number(qtdInput);
    if (produto.estoque < (itemExistente ? itemExistente.qtd + qtd : qtd)) { alert("Estoque insuficiente!"); return; }
    if (itemExistente) setCarrinho(carrinho.map(item => item.id === produto.id ? { ...item, qtd: item.qtd + qtd } : item));
    else setCarrinho([...carrinho, { ...produto, qtd: qtd }]);
    setBusca(""); setQtdInput(1); searchInputRef.current?.focus();
  };

  const removerDoCarrinho = (id) => setCarrinho(carrinho.filter(item => item.id !== id));

  useEffect(() => {
    if (metodoPagamento === 'pix' && totalCarrinho > 0 && empresa?.chave_pix) {
       const pix = new PixPayload(empresa.chave_pix, empresa.nome, empresa.cidade || 'Cidade', `PDV${Date.now().toString().slice(-4)}`, totalCarrinho.toFixed(2));
       setPixCode(pix.generate());
    } else setPixCode("");
  }, [metodoPagamento, totalCarrinho, empresa]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F2') { e.preventDefault(); searchInputRef.current?.focus(); }
      if (e.key === 'F5') { e.preventDefault(); finalizarVenda('concluida'); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [carrinho]);

  async function finalizarVenda(statusVenda = 'concluida') {
    if (carrinho.length === 0) return alert("Carrinho vazio!");
    if (!confirm("Finalizar VENDA?")) return;
    try {
      setLoading(true);
      const { data: venda, error } = await supabase.from('vendas').insert({
          organizacao_id: empresa.id, cliente: "Consumidor Final", total: totalCarrinho, 
          forma_pagamento: metodoPagamento, parcelas: metodoPagamento === 'credito' ? parcelas : 1, 
          data_venda: new Date(), status: statusVenda, origem: 'pdv'
        }).select().single();
      if (error) throw error;

      const itens = carrinho.map(i => ({ venda_id: venda.id, produto_id: i.id, qtd: i.qtd, preco_unitario: i.preco, organizacao_id: empresa.id }));
      await supabase.from('venda_itens').insert(itens);

      for (const item of carrinho) {
        const prod = produtos.find(p => p.id === item.id);
        if (prod) await supabase.from('produtos').update({ estoque: prod.estoque - item.qtd }).eq('id', item.id);
      }

      setCarrinho([]); setPixCode(""); carregarDados(); alert("Venda Realizada!");
    } catch (e) { alert("Erro: " + e.message); } finally { setLoading(false); }
  }

  async function aceitarPedidoOnline(pedido) {
      if(!confirm("Aceitar pedido e baixar estoque?")) return;
      try {
          const { data: itens } = await supabase.from('venda_itens').select('produto_id, qtd').eq('venda_id', pedido.id);
          for (const item of itens) {
              const { data: prod } = await supabase.from('produtos').select('estoque').eq('id', item.produto_id).single();
              if(prod) {
                  await supabase.from('produtos').update({ estoque: prod.estoque - item.qtd }).eq('id', item.produto_id);
              }
          }
          await supabase.from('vendas').update({ status: 'concluida' }).eq('id', pedido.id);
          
          carregarDados(); // Atualiza a tela
          alert("Pedido Aceito com Sucesso!");
      } catch(e) { alert("Erro ao aceitar: " + e.message); }
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 font-sans text-slate-600 dark:text-slate-100 transition-colors duration-300">
      <Header />
      
      {/* MENU DE NAVEGAÇÃO */}
      <div className="pt-16 px-4 pb-4 bg-white dark:bg-slate-800 border-b flex justify-center gap-4 shadow-sm overflow-x-auto">
          <button onClick={()=>setTela('dashboard')} className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all whitespace-nowrap ${tela==='dashboard' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:bg-slate-200'}`}><BarChart2 size={18}/> Dashboard</button>
          <button onClick={()=>setTela('pdv')} className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all whitespace-nowrap ${tela==='pdv' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:bg-slate-200'}`}><ShoppingCart size={18}/> PDV / Caixa</button>
          <button onClick={()=>setTela('pedidos')} className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all whitespace-nowrap ${tela==='pedidos' ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:bg-slate-200'}`}>
              <Bell size={18}/> Pedidos {pedidosOnline.length > 0 && <span className="bg-red-500 text-white text-[10px] px-1.5 rounded-full animate-pulse">{pedidosOnline.length}</span>}
          </button>
          <button onClick={()=>setTela('gestao')} className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all whitespace-nowrap ${tela==='gestao' ? 'bg-slate-800 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:bg-slate-200'}`}><Layers size={18}/> Estoque</button>
          <button onClick={()=>setModalConfigOpen(true)} className="p-2 bg-slate-100 dark:bg-slate-700 rounded-full hover:bg-slate-200 text-slate-500 dark:text-slate-400 dark:text-slate-500"><Settings size={20}/></button>
      </div>

      {/* --- TELA 1: DASHBOARD --- */}
      {tela === 'dashboard' && (
          <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in">
              <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-4">Visão Geral</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Faturamento Hoje</p><h3 className="text-2xl font-black text-emerald-600">R$ {kpis.hoje.toFixed(2)}</h3></div>
                      <div className="bg-emerald-100 p-3 rounded-full text-emerald-600"><DollarSign size={24}/></div>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Pedidos Pendentes</p><h3 className="text-2xl font-black text-blue-600">{kpis.pedidosPendentes}</h3></div>
                      <div className="bg-blue-100 p-3 rounded-full text-blue-600"><Bell size={24}/></div>
                  </div>
                   <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Estoque Baixo</p><h3 className="text-2xl font-black text-red-500">{kpis.estoqueBaixo}</h3></div>
                      <div className="bg-red-100 p-3 rounded-full text-red-600"><AlertTriangle size={24}/></div>
                  </div>
                   <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                      <div><p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase">Total Produtos</p><h3 className="text-2xl font-black text-slate-700 dark:text-slate-200">{produtos.length}</h3></div>
                      <div className="bg-slate-100 dark:bg-slate-700 p-3 rounded-full text-slate-600 dark:text-slate-300"><Package size={24}/></div>
                  </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                      <h3 className="font-bold text-lg text-slate-700 dark:text-slate-200">Últimas Vendas</h3>
                      <button onClick={carregarDados} className="text-blue-600 text-sm font-bold hover:underline">Atualizar</button>
                  </div>
                  <table className="w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase font-bold">
                          <tr><th className="p-4">ID</th><th className="p-4">Cliente</th><th className="p-4">Origem</th><th className="p-4">Valor</th><th className="p-4">Status</th><th className="p-4">Ações</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                          {ultimasVendas.map(v => (
                              <tr key={v.id} className="hover:bg-slate-50 dark:bg-slate-800/50">
                                  <td className="p-4 text-xs font-mono text-slate-400 dark:text-slate-500">#{v.id.toString().slice(-4)}</td>
                                  <td className="p-4 font-bold text-slate-700 dark:text-slate-200">{v.cliente || "Consumidor"}</td>
                                  <td className="p-4"><span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${v.origem==='online'?'bg-blue-100 text-blue-700':'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>{v.origem}</span></td>
                                  <td className="p-4 font-bold text-emerald-600">R$ {Number(v.total).toFixed(2)}</td>
                                  <td className="p-4 text-xs">{v.status === 'concluida' ? <span className="text-emerald-600 flex items-center gap-1"><CheckCircle size={12}/> Concluída</span> : <span className="text-orange-500">Pendente</span>}</td>
                                  <td className="p-4">
                                      {v.status === 'concluida' && (
                                          <button onClick={() => setNotaParaEmitir(v)} title="Emitir NFS-e" className="text-emerald-500 hover:bg-emerald-50 p-1.5 rounded">
                                              <ReceiptText size={16}/>
                                          </button>
                                      )}
                                  </td>
                              </tr>
                          ))}
                          {ultimasVendas.length === 0 && <tr><td colSpan="6" className="p-8 text-center text-slate-400 dark:text-slate-500">Nenhuma venda registrada ainda.</td></tr>}
                      </tbody>
                  </table>
              </div>
          </div>
      )}

      {/* --- TELA 2: PDV (FRENTE DE CAIXA) --- */}
      {tela === 'pdv' && (
         <div className="flex flex-col lg:flex-row p-4 gap-4 h-auto lg:h-[calc(100vh-140px)] animate-in slide-in-from-right-4">
             <div className="flex-1 flex flex-col gap-4">
                 <div className="bg-slate-900 p-4 rounded-xl flex gap-4 items-center shadow-lg">
                     <div className="w-24">
                        <label className="text-slate-400 dark:text-slate-500 text-xs font-bold ml-1">QTD</label>
                        <input type="number" min="1" className="w-full bg-slate-800 border border-slate-700 text-white text-center text-xl font-bold p-2 rounded-lg" value={qtdInput} onChange={e => setQtdInput(e.target.value)} />
                     </div>
                     <div className="flex-1 relative">
                        <label className="text-slate-400 dark:text-slate-500 text-xs font-bold ml-1">BUSCAR (F2)</label>
                        <input ref={searchInputRef} className="w-full bg-slate-800 border border-slate-700 text-white text-lg p-2 pl-4 rounded-lg focus:border-emerald-500 outline-none" placeholder="Nome ou Código..." value={busca} onChange={e => setBusca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && produtosFiltrados.length === 1) adicionarAoCarrinho(produtosFiltrados[0]); }} />
                        <Search className="absolute right-3 top-8 text-emerald-500" size={24}/>
                     </div>
                 </div>
                 <div className="flex-1 lg:overflow-y-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 content-start">
                     {produtosFiltrados.map(prod => (
                         <div key={prod.id} onClick={() => adicionarAoCarrinho(prod)} className={`bg-white dark:bg-slate-800 rounded-xl p-3 shadow-sm hover:shadow-xl cursor-pointer border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition-all h-[160px] flex flex-col justify-between ${prod.estoque <= 0 ? 'opacity-50 grayscale' : ''}`}>
                             <div className="flex justify-center h-16 items-center">{prod.img_url ? <img src={prod.img_url} className="h-full object-contain"/> : <Package size={32} className="text-slate-200"/>}</div>
                             <div>
                                 <h3 className="font-bold text-slate-800 dark:text-white text-xs line-clamp-2">{prod.nome}</h3>
                                 <div className="flex justify-between items-end mt-1">
                                     <span className={`text-[10px] px-1 rounded ${prod.estoque>0?'bg-slate-100 dark:bg-slate-700':'bg-red-100 text-red-600 font-bold'}`}>Est: {prod.estoque}</span>
                                     <span className="text-emerald-600 font-black text-sm">R$ {Number(prod.preco).toFixed(2)}</span>
                                 </div>
                             </div>
                         </div>
                     ))}
                 </div>
             </div>

             <div className="w-full lg:w-[400px] bg-white dark:bg-slate-800 rounded-xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-700">
                 <div className="p-4 border-b bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center"><h2 className="font-bold text-slate-700 dark:text-slate-200 flex gap-2"><ShoppingCart className="text-emerald-600"/> Carrinho</h2>{carrinho.length>0 && <button onClick={()=>setCarrinho([])} className="text-xs text-red-500 font-bold uppercase">Limpar</button>}</div>
                 <div className="flex-1 overflow-y-auto p-2 space-y-2 bg-slate-50 dark:bg-slate-800/50/50 min-h-[200px]">
                     {carrinho.map(item => (
                         <div key={item.id} className="bg-white dark:bg-slate-800 p-2 rounded shadow-sm border flex justify-between items-center">
                             <div><p className="font-bold text-sm text-slate-700 dark:text-slate-200 line-clamp-1">{item.nome}</p><p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{item.qtd}x R$ {Number(item.preco).toFixed(2)}</p></div>
                             <div className="flex items-center gap-2"><span className="font-black text-slate-800 dark:text-white">R$ {(item.qtd*item.preco).toFixed(2)}</span><button onClick={()=>removerDoCarrinho(item.id)} className="text-slate-300 hover:text-red-500"><Trash2 size={16}/></button></div>
                         </div>
                     ))}
                 </div>
                 <div className="bg-slate-900 p-4 text-white">
                     <div className="flex justify-between items-end mb-4"><span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Total</span><span className="text-3xl font-black text-emerald-400">R$ {totalCarrinho.toFixed(2)}</span></div>
                     {metodoPagamento === 'pix' && pixCode && (
                         <div className="bg-white dark:bg-slate-800 p-2 rounded mb-2 flex justify-center cursor-pointer" onClick={()=>setPixAmpliado(true)}><QRCode value={pixCode} size={100} /></div>
                     )}
                     <div className="grid grid-cols-2 gap-2 mb-2">
                         {['dinheiro','pix','credito','debito'].map(m => (
                             <button key={m} onClick={()=>setMetodoPagamento(m)} className={`py-2 rounded border text-xs font-bold uppercase ${metodoPagamento===m ? 'bg-emerald-600 border-emerald-500' : 'bg-slate-800 border-slate-700 text-slate-400 dark:text-slate-500'}`}>{m}</button>
                         ))}
                     </div>
                     <button onClick={()=>finalizarVenda('concluida')} disabled={loading||carrinho.length===0} className="w-full bg-emerald-600 hover:bg-emerald-500 py-3 rounded-lg font-black uppercase shadow-lg text-lg disabled:opacity-50">Finalizar (F5)</button>
                 </div>
             </div>
         </div>
      )}

      {/* --- TELA 3: PEDIDOS ONLINE --- */}
      {tela === 'pedidos' && (
          <div className="p-8 max-w-5xl mx-auto animate-in fade-in">
              <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2"><Store className="text-blue-600"/> Pedidos Online (Catálogo)</h2>
              {pedidosOnline.length === 0 ? <div className="text-center py-20 text-slate-400 dark:text-slate-500 border-2 border-dashed rounded-xl">Nenhum pedido pendente no momento.</div> : (
                  <div className="grid gap-4">
                      {pedidosOnline.map(pedido => (
                          <div key={pedido.id} className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md border-l-4 border-blue-500 animate-in slide-in-from-bottom-2">
                              <div className="flex justify-between items-start mb-4">
                                  <div>
                                      <span className="font-bold text-lg text-slate-800 dark:text-white">Pedido #{pedido.id.toString().slice(-4)}</span>
                                      <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500 flex items-center gap-1"><Clock size={14}/> {new Date(pedido.created_at).toLocaleString()}</p>
                                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200 mt-1">{pedido.cliente} - {pedido.telefone_contato}</p>
                                      {pedido.observacoes && <p className="text-xs text-orange-600 font-bold mt-1 bg-orange-50 p-1 rounded inline-block">Obs: {pedido.observacoes}</p>}
                                  </div>
                                  <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold uppercase">Aguardando Aprovação</span>
                              </div>
                              
                              {/* LISTA DE ITENS DO PEDIDO (NOVO) */}
                              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 mb-4">
                                  {pedido.venda_itens && pedido.venda_itens.length > 0 ? (
                                      <ul className="space-y-1">
                                          {pedido.venda_itens.map(item => (
                                              <li key={item.id} className="flex justify-between text-sm">
                                                  <span className="text-slate-700 dark:text-slate-200 font-medium">{item.qtd}x {item.nome_produto}</span>
                                                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500 font-bold">R$ {Number(item.subtotal).toFixed(2)}</span>
                                              </li>
                                          ))}
                                      </ul>
                                  ) : (
                                      <p className="text-xs text-slate-400 dark:text-slate-500 italic">Detalhes dos itens não carregados.</p>
                                  )}
                              </div>

                              <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-700">
                                  <span className="font-black text-2xl text-slate-800 dark:text-white">R$ {Number(pedido.total).toFixed(2)}</span>
                                  <div className="flex gap-2">
                                      {/* Link do WhatsApp usando o telefone do cliente */}
                                      {pedido.telefone_contato && (
                                          <a href={`https://wa.me/55${pedido.telefone_contato.replace(/\D/g,'')}?text=Olá, vi seu pedido #${pedido.id.slice(0,4)}. Tudo certo!`} target="_blank" className="bg-green-100 text-green-700 px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm"><Send size={16}/> WhatsApp</a>
                                      )}
                                      <button onClick={()=>aceitarPedidoOnline(pedido)} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 shadow-lg flex items-center gap-2"><CheckCircle size={18}/> Aceitar & Baixar</button>
                                  </div>
                              </div>
                          </div>
                      ))}
                  </div>
              )}
          </div>
      )}

      {/* --- TELA 4: GESTÃO / ESTOQUE --- */}
      {tela === 'gestao' && (
          <div className="p-8 max-w-6xl mx-auto animate-in fade-in">
              <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-black text-slate-800 dark:text-white">Estoque</h2>
                  <button onClick={()=>{setProdutoEditando(null); setModalProdutoOpen(true)}} className="bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2 items-center"><Plus size={18}/> Novo Produto</button>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <table className="w-full text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/50 border-b"><tr><th className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Produto</th><th className="p-4 text-right text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Preço</th><th className="p-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Estoque</th><th className="p-4 text-center">Ações</th></tr></thead>
                      <tbody>
                          {produtos.map(p => (
                              <tr key={p.id} className="border-b hover:bg-slate-50 dark:bg-slate-800/50">
                                  <td className="p-4 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                      {p.img_url && <img src={p.img_url} className="w-8 h-8 rounded object-cover"/>}
                                      {p.nome}
                                  </td>
                                  <td className="p-4 text-right text-slate-600 dark:text-slate-300">R$ {Number(p.preco).toFixed(2)}</td>
                                  <td className="p-4 text-center"><span className={`px-2 py-1 rounded text-xs font-bold ${p.estoque>0?'bg-emerald-100 text-emerald-700':'bg-red-100 text-red-700'}`}>{p.estoque} un</span></td>
                                  <td className="p-4 text-center"><button onClick={()=>{setProdutoEditando(p); setModalProdutoOpen(true)}} className="text-slate-400 dark:text-slate-500 hover:text-blue-600"><Edit size={16}/></button></td>
                              </tr>
                          ))}
                      </tbody>
                  </table>
              </div>
          </div>
      )}

      {/* --- MODAL DE CONFIGURAÇÕES --- */}
      {modalConfigOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="bg-white dark:bg-slate-800 p-6 rounded-xl w-full max-w-sm shadow-2xl animate-in zoom-in-95">
                  <div className="flex justify-between mb-4"><h3 className="font-bold text-lg">Configurações</h3><button onClick={()=>setModalConfigOpen(false)}><X size={20}/></button></div>
                  <div className="space-y-4">
                      
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded border border-slate-200 dark:border-slate-700 flex justify-between items-center">
                          <div>
                              <span className="block text-sm font-bold text-slate-700 dark:text-slate-200">Catálogo Online</span>
                              <span className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{catalogoAtivoEditavel ? "Sua loja está aberta" : "Sua loja está fechada"}</span>
                          </div>
                          <button onClick={()=>setCatalogoAtivoEditavel(!catalogoAtivoEditavel)} className={`w-12 h-6 rounded-full p-1 transition-colors ${catalogoAtivoEditavel ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                              <div className={`w-4 h-4 bg-white dark:bg-slate-800 rounded-full shadow transition-transform ${catalogoAtivoEditavel ? 'translate-x-6' : ''}`}></div>
                          </button>
                      </div>

                      <div><label className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">Chave Pix</label><input className="w-full border p-2 rounded" value={chavePixEditavel} onChange={e=>setChavePixEditavel(e.target.value)} placeholder="CPF/Email..."/></div>
                      
                      {/* CORRIGIDO: Agora salva no campo 'telefone' */}
                      <div><label className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase">WhatsApp / Telefone</label><input className="w-full border p-2 rounded" value={whatsappEditavel} onChange={e=>setWhatsappEditavel(e.target.value)} placeholder="55859..."/></div>
                      
                      {empresa?.id && (
                          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded border text-center">
                              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-2">Link do Catálogo</p>
                              <div className="bg-white dark:bg-slate-800 p-2 inline-block rounded border mb-2"><QRCode value={`${window.location.origin}/catalogo/${empresa.id}`} size={100}/></div>
                              <a href={`/catalogo/${empresa.id}`} target="_blank" className="block text-xs text-blue-600 font-bold underline">Abrir Link</a>
                          </div>
                      )}
                      <button onClick={async()=>{
                          // CORRIGIDO: Atualiza campo 'telefone'
                          await supabase.from('organizacoes').update({
                              chave_pix:chavePixEditavel, 
                              telefone:whatsappEditavel, 
                              catalogo_ativo: catalogoAtivoEditavel
                          }).eq('id',empresa.id);
                          setModalConfigOpen(false); alert("Configurações Salvas!");
                      }} className="w-full bg-slate-900 text-white py-3 rounded font-bold hover:bg-slate-800 transition-all">Salvar</button>
                  </div>
              </div>
          </div>
      )}

      {/* --- MODAL PIX --- */}
      {pixAmpliado && pixCode && (
          <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 backdrop-blur-sm" onClick={()=>setPixAmpliado(false)}>
              <h2 className="text-white text-3xl font-bold mb-8">R$ {totalCarrinho.toFixed(2)}</h2>
              <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-2xl animate-in zoom-in"><QRCode value={pixCode} size={300} /></div>
              <p className="text-slate-400 dark:text-slate-500 mt-8 animate-pulse">Toque para fechar</p>
          </div>
      )}
      
      {/* --- MODAL NOVO/EDITAR PRODUTO (CORRIGIDO) --- */}
      {modalProdutoOpen && (
         <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
             <div className="bg-white dark:bg-slate-800 p-6 rounded-xl w-full max-w-md shadow-2xl animate-in zoom-in-95">
                 <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-white">{produtoEditando?"Editar":"Novo"} Produto</h3>
                 <form onSubmit={async(e)=>{
                     e.preventDefault();
                     const formData = new FormData(e.target);
                     
                     // Tratamento de Dados
                     const precoRaw = formData.get('preco');
                     const preco = parseFloat(precoRaw.replace(',', '.')); // Aceita virgula
                     const estoque = parseInt(formData.get('estoque') || 0);
                     const imgUrl = formData.get('img_url');

                     if (isNaN(preco)) return alert("Preço inválido");

                     const dados = {
                         nome: formData.get('nome'), 
                         preco: preco, 
                         organizacao_id: empresa.id,
                         // Lógica: Se é NOVO, insere estoque. Se é EDIÇÃO, não mexe no estoque (só via movimentação)
                         ...(produtoEditando ? {} : { estoque: estoque }), 
                         img_url: imgUrl || null // Envia null se vazio para não dar erro
                     };

                     let error = null;

                     try {
                        if(produtoEditando) {
                            const res = await supabase.from('produtos').update(dados).eq('id', produtoEditando.id);
                            error = res.error;
                        } else {
                            const res = await supabase.from('produtos').insert(dados);
                            error = res.error;
                        }

                        if(error) {
                            console.error("Erro Supabase:", error);
                            alert("Erro ao salvar: " + error.message);
                        } else {
                            setModalProdutoOpen(false); 
                            carregarDados();
                            alert("Produto salvo com sucesso!");
                        }
                     } catch (err) {
                         alert("Erro inesperado: " + err.message);
                     }
                 }} className="space-y-4">
                     
                     <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Nome do Produto</label>
                        <input name="nome" defaultValue={produtoEditando?.nome} className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none" required/>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Preço (R$)</label>
                            <input name="preco" type="number" step="0.01" defaultValue={produtoEditando?.preco} className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none" required/>
                        </div>
                        {!produtoEditando && (
                            <div>
                                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">Estoque Inicial</label>
                                <input name="estoque" type="number" className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none"/>
                            </div>
                        )}
                     </div>

                     <div>
                        <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 dark:text-slate-500 uppercase mb-1">URL da Imagem (Opcional)</label>
                        <input name="img_url" defaultValue={produtoEditando?.img_url} placeholder="https://..." className="w-full border border-slate-300 p-2 rounded focus:border-emerald-500 outline-none"/>
                     </div>

                     <button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-bold transition-all shadow-lg mt-2">Salvar Produto</button>
                 </form>
                 <button onClick={()=>setModalProdutoOpen(false)} className="w-full mt-3 text-slate-500 dark:text-slate-400 dark:text-slate-500 text-sm hover:text-slate-800 dark:text-white font-bold">Cancelar</button>
             </div>
         </div>
      )}

      {notaParaEmitir && empresa?.id && (
        <ModalEmitirNfse
          organizacaoId={empresa.id}
          origem="pdv"
          origemId={String(notaParaEmitir.id)}
          tomadorInicial={{ nome: notaParaEmitir.cliente || "Consumidor Final", documento: "", tipoPessoa: "juridica" }}
          servicoInicial={{ descricao: `Venda PDV #${notaParaEmitir.id.toString().slice(-4)}`, valor: notaParaEmitir.total }}
          onEmitido={() => carregarDados()}
          onClose={() => setNotaParaEmitir(null)}
        />
      )}
    </div>
  );
}
