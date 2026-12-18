import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import Header from "../components/Header";
import { getOrganizacaoID, perfilAdministraOrganizacao } from "../utils/authHelper";
import { agruparParcelasPorCompetencia } from "../utils/notaContrato";
import { 
  ArrowLeft, Plus, Trash2, Eye, EyeOff, DollarSign, 
  CheckCircle2, AlertTriangle, X, Printer, QrCode, 
  FileText, Upload, Loader2, Save, Key, Copy, Settings, Edit,
  Building, MapPin, Phone, User, ArrowUpDown, Pencil, ReceiptText
} from "lucide-react";
import ModalEmitirNfse from "../components/fiscal/ModalEmitirNfse";
import QRCode from "react-qr-code";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// --- CLASSE AUXILIAR PIX ---
class PixPayload {
  constructor(chave, nome, cidade, txid, valor) {
    this.chave = this.formatarChave(chave);
    this.nome = this.limparTexto(nome || "Recebedor", 25);
    this.cidade = this.limparTexto(cidade || "Cidade", 15);
    this.txid = this.limparTexto(txid || "***", 25);
    this.valor = valor ? parseFloat(valor).toFixed(2) : null;
  }

  formatarChave(chave) {
    if (!chave) return "";
    const chaveLimpa = chave.trim();
    if (chaveLimpa.includes("@")) return chaveLimpa;
    if (chaveLimpa.startsWith("+")) return chaveLimpa;
    if (chaveLimpa.length >= 32 && isNaN(Number(chaveLimpa.replace(/-/g, "")))) return chaveLimpa;
    const numeros = chaveLimpa.replace(/\D/g, "");
    if (numeros.length === 14) return numeros;
    if (numeros.length === 11) {
      if (numeros.startsWith("0")) return numeros;
      if (this.validarCPF(numeros)) return numeros;
      return `+55${numeros}`;
    }
    if (numeros.length > 0 && numeros.length < 12) return `+55${numeros}`;
    return chaveLimpa;
  }

  generate() {
    const payload = [
      this.formatField("00", "01"),
      this.formatField("26", [
        this.formatField("00", "BR.GOV.BCB.PIX"),
        this.formatField("01", this.chave)
      ].join("")),
      this.formatField("52", "0000"),
      this.formatField("53", "986"),
    ];
    if (this.valor && parseFloat(this.valor) > 0) {
        payload.push(this.formatField("54", this.valor));
    }
    payload.push(this.formatField("58", "BR"));
    payload.push(this.formatField("59", this.nome));
    payload.push(this.formatField("60", this.cidade));
    payload.push(this.formatField("62", this.formatField("05", this.txid)));
    payload.push("6304"); 
    const payloadString = payload.join("");
    const crc = this.crc16(payloadString);
    return payloadString + crc;
  }

  formatField(id, value) {
    const length = value.length.toString().padStart(2, "0");
    return `${id}${length}${value}`;
  }

  limparTexto(texto, maxLen) {
    if (!texto) return "";
    let limpo = texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    limpo = limpo.replace(/[^a-zA-Z0-9 ]/g, ""); 
    return limpo.substring(0, maxLen).trim();
  }

  validarCPF(cpf) {
    let soma = 0, resto;
    if (cpf == "00000000000") return false;
    for (let i = 1; i <= 9; i++) soma = soma + parseInt(cpf.substring(i - 1, i)) * (11 - i);
    resto = (soma * 10) % 11;
    if ((resto == 10) || (resto == 11)) resto = 0;
    if (resto != parseInt(cpf.substring(9, 10))) return false;
    soma = 0;
    for (let i = 1; i <= 10; i++) soma = soma + parseInt(cpf.substring(i - 1, i)) * (12 - i);
    resto = (soma * 10) % 11;
    if ((resto == 10) || (resto == 11)) resto = 0;
    if (resto != parseInt(cpf.substring(10, 11))) return false;
    return true;
  }

  crc16(buffer) {
    let crc = 0xFFFF;
    let polynomial = 0x1021;
    for (let i = 0; i < buffer.length; i++) {
        crc ^= (buffer.charCodeAt(i) << 8);
        for (let j = 0; j < 8; j++) {
            if ((crc & 0x8000) !== 0) {
                crc = ((crc << 1) ^ polynomial) & 0xFFFF;
            } else {
                crc = (crc << 1) & 0xFFFF;
            }
        }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }
}

// --- BOLETO VIEW ---
const BoletoView = ({ empresa, cliente, item, onClose }) => {
  const [valorBoleto, setValorBoleto] = useState(item.valor);
  const [chavePixBoleto, setChavePixBoleto] = useState(empresa?.chave_pix || "");
  const [editando, setEditando] = useState(false);

  const handlePrint = () => {
    setEditando(false);
    setTimeout(() => window.print(), 100);
  };

  const codigoBarras = `23790.50400 9${item.id.toString().padStart(5, '0')}.450090 600${Math.floor(Math.random() * 1000)}.000000 1 8${Math.floor(Date.now() / 1000)}`;
  
  let pixCode = "";
  if (chavePixBoleto) {
      const pix = new PixPayload(chavePixBoleto, empresa?.nome || "Empresa", empresa?.cidade || "Cidade", item.id.toString(), valorBoleto);
      pixCode = pix.generate();
  }

  return (
    <div className="fixed inset-0 bg-black/80 z-[60] overflow-y-auto print:bg-white print:static print:overflow-visible flex items-center justify-center">
      <div className="bg-white dark:bg-slate-800 w-full max-w-3xl p-8 rounded-lg shadow-2xl relative print:shadow-none print:w-full print:max-w-none m-4">
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 print:hidden gap-4">
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            Boleto / Pix
            <button onClick={() => setEditando(!editando)} className="text-xs bg-slate-100 dark:bg-slate-700 p-1 rounded hover:bg-slate-200 text-slate-500 dark:text-slate-400"><Edit size={14}/></button>
          </h2>
          {editando && (
             <div className="flex gap-2 items-center bg-yellow-50 p-2 rounded border border-yellow-200 text-xs">
                <div><label className="block font-bold">Valor:</label><input type="number" value={valorBoleto} onChange={e => setValorBoleto(e.target.value)} className="p-1 border rounded w-20"/></div>
                <div><label className="block font-bold">Chave:</label><input type="text" value={chavePixBoleto} onChange={e => setChavePixBoleto(e.target.value)} className="p-1 border rounded w-40"/></div>
             </div>
          )}
          <div className="flex gap-2">
            <button onClick={handlePrint} className="bg-slate-800 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-bold hover:bg-slate-900"><Printer size={16} /> Imprimir</button>
            <button onClick={onClose} className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-200">Fechar</button>
          </div>
        </div>

        <div className="border border-black p-1 print:border-black text-black text-xs md:text-sm">
           <div className="flex border-b border-black h-12">
              <div className="w-16 border-r border-black flex items-center justify-center font-bold text-xl italic">001-9</div>
              <div className="w-20 border-r border-black flex items-center justify-center font-bold text-lg">BANCO</div>
              <div className="flex-1 flex items-center justify-end pr-4 font-mono font-bold text-lg tracking-widest text-right">{codigoBarras.replace(/\./g, ' ').substring(0, 50)}</div>
           </div>

           <div className="grid grid-cols-[1fr_180px]">
              <div className="border-r border-black">
                 <div className="p-1 border-b border-black text-[10px] h-10">
                    <span className="block uppercase text-xs">Beneficiário</span>
                    <span className="font-bold text-sm">{empresa?.nome} - CNPJ: {empresa?.cnpj}</span>
                 </div>
                 <div className="flex border-b border-black h-10">
                    <div className="flex-1 p-1 border-r border-black text-[10px]"><span className="block text-xs">Data</span><span className="font-bold text-sm">{new Date().toLocaleDateString('pt-BR')}</span></div>
                    <div className="flex-1 p-1 border-r border-black text-[10px]"><span className="block text-xs">Nº Doc</span><span className="font-bold text-sm">{item.id.substring(0, 6)}</span></div>
                 </div>
                 
                 <div className="p-2 border-b border-black h-48 flex justify-between items-start">
                    <div className="text-[10px]">
                        <span className="block uppercase text-xs font-bold mb-2">Instruções</span>
                        <ul className="list-disc pl-4 mt-1 text-xs leading-relaxed space-y-1"><li>Não receber após o vencimento.</li><li>Ref: <strong>{item.descricao}</strong></li></ul>
                    </div>
                    {pixCode && (
                        <div className="flex flex-col items-center border border-slate-300 p-2 rounded bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-[10px] font-bold uppercase mb-1">Pague com Pix</span>
                            <div style={{ background: 'white', padding: '5px' }}><QRCode value={pixCode} size={80} /></div>
                            <span className="text-[9px] mt-1 text-slate-500 dark:text-slate-400 font-bold">Valor a digitar</span>
                        </div>
                    )}
                 </div>
              </div>

              <div>
                  <div className="p-1 border-b border-black bg-yellow-50/50 h-10 text-[10px]"><span className="block uppercase text-xs">Vencimento</span><span className="font-bold text-sm block text-right pr-1">{new Date(item.data_execucao).toLocaleDateString('pt-BR')}</span></div>
                  <div className="p-1 border-b border-black h-10 text-[10px] bg-slate-100 dark:bg-slate-700"><span className="block uppercase text-xs">(=) Valor</span><span className="font-bold text-sm block text-right pr-1">R$ {Number(valorBoleto).toFixed(2)}</span></div>
              </div>
           </div>
           <div className="border-t border-black p-2 text-[10px] h-20"><span className="block uppercase mb-1 text-xs">Pagador</span><span className="font-bold text-sm uppercase">{cliente}</span></div>
           <div className="mt-4 pb-2 border-t border-dashed border-slate-400 pt-4">
              <div className="h-14 bg-black w-full" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 10% 10%, 90% 100%)'}}></div> 
              <p className="text-center text-xs mt-1 font-mono tracking-widest">{codigoBarras}</p>
           </div>
        </div>
      </div>
    </div>
  );
};

// --- COMPONENTE PRINCIPAL ---
export default function ContratoDetalhes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [contrato, setContrato] = useState(null);
  const [itens, setItens] = useState([]);
  const [valorPagoDraft, setValorPagoDraft] = useState({});
  const [empresa, setEmpresa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mostrarValores, setMostrarValores] = useState(true);
  
  const [mostrarDetalhes, setMostrarDetalhes] = useState(false);
  const [ordem, setOrdem] = useState('data_asc');

  // Modais
  const [modalOpen, setModalOpen] = useState(false);
  const [modalEditOpen, setModalEditOpen] = useState(false); // NOVO
  const [modalEmpresaOpen, setModalEmpresaOpen] = useState(false);
  const [empresaContratoEdit, setEmpresaContratoEdit] = useState(null);
  const [salvandoEmpresaContrato, setSalvandoEmpresaContrato] = useState(false);
  const [modalPixOpen, setModalPixOpen] = useState(false);
  const [modalConfigPixOpen, setModalConfigPixOpen] = useState(false);
  const [podeConfigurar, setPodeConfigurar] = useState(false);
  const [notaParaEmitir, setNotaParaEmitir] = useState(false);
  const [oid, setOid] = useState(null);
  
  const [boletoGerado, setBoletoGerado] = useState(null);
  const [pixSelecionado, setPixSelecionado] = useState(null);
  const [valorPixEditavel, setValorPixEditavel] = useState("");
  
  const [novaChavePix, setNovaChavePix] = useState("");
  const [itemPendentePix, setItemPendentePix] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  
  const hoje = new Date();
  const hojeFormatado = new Date(hoje.getTime() - (hoje.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
  
  const [novoItem, setNovoItem] = useState({ 
    data_competencia: hojeFormatado, 
    data_entrega: "",
    valor: "", 
    repetir: 1 
  });

  const [editItemData, setEditItemData] = useState(null); // Estado para edição

  // Efeito principal: carrega dados e configura Realtime
  useEffect(() => { 
    if (user && id) {
        carregarDados();

        const channel = supabase
            .channel('realtime-contrato-itens')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'contrato_itens', filter: `contrato_id=eq.${id}` },
                (payload) => {
                    console.log('Mudança detectada:', payload);
                    carregarDados();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    } 
  }, [id, user]);

  async function carregarDados() {
    try {
      if(!contrato) setLoading(true);
      
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      setPodeConfigurar(perfilAdministraOrganizacao(perfil));
      const oid = getOrganizacaoID(perfil);
      if (oid) {
        setOid(oid);
        const { data: emp } = await supabase.from('organizacoes').select('*').eq('id', oid).single();
        setEmpresa(emp);
        if(emp?.chave_pix) setNovaChavePix(emp.chave_pix);
      }
      const { data: c } = await supabase.from('contratos').select('*').eq('id', id).eq('organizacao_id', oid).single();
      setContrato(c);
      
      const { data: i } = await supabase.from('contrato_itens').select('*').eq('contrato_id', id);
      setItens(i || []);
    } catch (error) { console.error(error); } finally { setLoading(false); }
  }

  // --- CÁLCULO DINÂMICO DOS TOTAIS ---
  const totais = useMemo(() => {
      if (!itens.length) return { total: 0, recebido: 0, devendo: 0 };
      
      const total = itens.reduce((acc, item) => acc + Number(item.valor || 0), 0);
      const recebido = itens.reduce((acc, item) => acc + Number(item.valor_pago || 0), 0);
      
      return { total, recebido, devendo: total - recebido };
  }, [itens]);

  const competenciasNota = useMemo(() => agruparParcelasPorCompetencia(itens), [itens]);

  const getItensOrdenados = () => {
      let lista = [...itens];
      switch(ordem) {
          case 'data_asc': return lista.sort((a,b) => new Date(a.data_execucao) - new Date(b.data_execucao));
          case 'data_desc': return lista.sort((a,b) => new Date(b.data_execucao) - new Date(a.data_execucao));
          case 'valor_maior': return lista.sort((a,b) => b.valor - a.valor);
          case 'valor_menor': return lista.sort((a,b) => a.valor - b.valor);
          default: return lista;
      }
  };

  const dadosGrafico = [...itens]
    .sort((a,b) => new Date(a.data_execucao) - new Date(b.data_execucao))
    .map(i => ({
        nome: new Date(i.data_execucao).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
        valor: Number(i.valor),
        pago: Number(i.valor_pago)
    }));


  function abrirPix(item) {
    if (!empresa?.chave_pix) {
        if (!podeConfigurar) {
            alert("Chave Pix não configurada. Peça a um administrador para configurar.");
            return;
        }
        setItemPendentePix(item);
        setModalConfigPixOpen(true);
        return;
    }
    setValorPixEditavel(item.valor);
    const pix = new PixPayload(empresa.chave_pix, empresa.nome, empresa.cidade, item.id.toString(), item.valor);
    setPixSelecionado({
      originalItem: item,
      chave: empresa.chave_pix,
      codigoCopiaCola: pix.generate(),
      descricao: item.descricao
    });
    setModalPixOpen(true);
  }

  function atualizarQRCodePix(novoValor) {
    setValorPixEditavel(novoValor);
    if (!pixSelecionado) return;
    const pix = new PixPayload(
        empresa.chave_pix, empresa.nome, empresa.cidade, 
        pixSelecionado.originalItem.id.toString(), novoValor
    );
    setPixSelecionado(prev => ({ ...prev, codigoCopiaCola: pix.generate() }));
  }

  async function salvarChavePix() {
    if(!novaChavePix) return alert("Digite uma chave válida.");
    try {
        if (!podeConfigurar) return alert("Você não tem permissão para alterar a chave Pix.");
        setLoading(true);
        const { data, error } = await supabase.from('organizacoes')
            .update({ chave_pix: novaChavePix })
            .eq('id', empresa.id)
            .select('id');
        if(error) throw error;
        if (!data || data.length === 0) {
            alert("Você não tem permissão para alterar a chave Pix.");
            return;
        }
        const empAtualizada = { ...empresa, chave_pix: novaChavePix };
        setEmpresa(empAtualizada);
        setModalConfigPixOpen(false);
        alert("✅ Chave salva!");
        if (itemPendentePix) { abrirPix(itemPendentePix); setItemPendentePix(null); }
    } catch (error) { alert("Erro: " + error.message); } finally { setLoading(false); }
  }

  async function handleUploadBoleto(event, itemId) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') return alert("Apenas arquivos PDF são permitidos.");
    try {
      setUploadingId(itemId);
      const fileName = `${Date.now()}_boleto_${itemId}.pdf`;
      const { error: uploadError } = await supabase.storage.from('boletos').upload(fileName, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('boletos').getPublicUrl(fileName);
      const { error: dbError } = await supabase.from('contrato_itens').update({ link_boleto: publicUrl }).eq('id', itemId);
      if (dbError) throw dbError;
      alert("✅ Boleto anexado com sucesso!");
      carregarDados();
    } catch (error) { console.error(error); alert("Erro: " + error.message); } finally { setUploadingId(null); }
  }

  const fmtMesAno = (dataString) => {
    if (!dataString) return "-";
    const partes = dataString.split('-'); 
    const meses = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
    return `${meses[parseInt(partes[1]) - 1]}/${partes[0].slice(-2)}`;
  };
  const fmtValor = (v) => mostrarValores ? Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "R$ ****";

  async function salvarNovoItem(e) {
    e.preventDefault();
    try {
      const { data: perfil } = await supabase.from('perfis').select('*').eq('id', user.id).single();
      const oid = getOrganizacaoID(perfil);
      const [ano, mes, dia] = novoItem.data_competencia.split("-").map(Number);
      const dtBase = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
      let dtEntregaBase = null;
      if(novoItem.data_entrega) {
         const [anoE, mesE, diaE] = novoItem.data_entrega.split("-").map(Number);
         dtEntregaBase = new Date(Date.UTC(anoE, mesE - 1, diaE, 12, 0, 0));
      }
      const lista = [];
      for (let i = 0; i < novoItem.repetir; i++) {
        const dt = new Date(dtBase);
        dt.setUTCMonth(dt.getUTCMonth() + i);
        let dtEntrega = null;
        if(dtEntregaBase) {
            const dte = new Date(dtEntregaBase);
            dte.setUTCMonth(dte.getUTCMonth() + i);
            dtEntrega = dte.toISOString().split('T')[0];
        }
        lista.push({
          organizacao_id: oid, contrato_id: id, descricao: "Parcela " + (i + 1), valor: parseFloat(novoItem.valor),
          data_execucao: dt.toISOString().split('T')[0], 
          data_entrega: dtEntrega,
          situacao: "DEVEDOR", valor_pago: 0, percentual_pago: 0
        });
      }

      // --- CORREÇÃO AQUI: USA .select() PARA RETORNAR OS DADOS E ATUALIZA O ESTADO ---
      const { data, error } = await supabase.from('contrato_itens').insert(lista).select();
      if (error) throw error;
      
      if (data) {
        setItens(prev => [...prev, ...data]);
      }

      setModalOpen(false); 
      setNovoItem({ data_competencia: hojeFormatado, data_entrega: "", valor: "", repetir: 1 }); 
    } catch (e) { alert("Erro: " + e.message); }
  }

  // --- FUNÇÃO DE EDIÇÃO ---
  const handleEdit = (item) => {
      setEditItemData({ ...item });
      setModalEditOpen(true);
  };

  const salvarEdicao = async (e) => {
      e.preventDefault();
      try {
          // Atualiza estado local (Otimista)
          setItens(prev => prev.map(i => i.id === editItemData.id ? editItemData : i));
          setModalEditOpen(false);

          const { error } = await supabase
            .from('contrato_itens')
            .update({
                descricao: editItemData.descricao,
                data_execucao: editItemData.data_execucao,
                data_entrega: editItemData.data_entrega || null,
                valor: Number(editItemData.valor)
            })
            .eq('id', editItemData.id);

          if(error) throw error;
      } catch (error) {
          alert("Erro ao editar: " + error.message);
          carregarDados(); // Reverte em caso de erro
      }
  };


  async function atualizarCampo(item, campo, valor) {
     const updates = { [campo]: valor };
     if (campo === 'data_recebimento' || campo === 'data_entrega') {
       updates[campo] = valor || null;
     }
     if (campo === 'valor_pago' || campo === 'valor') {
       const vTotal = campo === 'valor' ? Number(valor) : Number(item.valor);
       const vPago = campo === 'valor_pago' ? Number(valor) : Number(item.valor_pago);
       updates.percentual_pago = vTotal > 0 ? Math.min(100, Math.round((vPago / vTotal) * 100)) : 0;
       if (vPago >= vTotal) {
           updates.situacao = "PAGO";
       } else if (vPago > 0 && vPago < vTotal) {
           updates.situacao = "PARCIAL";
       } else {
           updates.situacao = "DEVEDOR";
       }
     }

     // Atualiza estado local imediatamente (otimista)
     setItens(prev => prev.map(i => i.id === item.id ? { ...i, ...updates } : i));

     // Salva no banco e desfaz o otimismo se falhar (antes a falha era silenciosa)
     const { data, error } = await supabase
       .from('contrato_itens')
       .update(updates)
       .eq('id', item.id)
       .select('id');
     if (error || !data || data.length === 0) {
       setItens(prev => prev.map(i => i.id === item.id ? item : i));
       alert("Erro ao salvar: " + (error?.message || "parcela não encontrada ou sem permissão"));
       carregarDados();
       return false;
     }
     return true;
  }

  async function commitValorPago(item) {
     const bruto = valorPagoDraft[item.id];
     if (bruto === undefined) return;
     setValorPagoDraft(prev => {
       const novo = { ...prev };
       delete novo[item.id];
       return novo;
     });
     const texto = String(bruto).trim();
     if (texto === '') {
       alert("Informe um valor pago. O campo não pode ficar vazio.");
       carregarDados();
       return;
     }
     const numero = Number(texto.replace(',', '.'));
     if (!Number.isFinite(numero) || numero < 0) {
       alert("Valor pago inválido.");
       carregarDados();
       return;
     }
     await atualizarCampo(item, 'valor_pago', numero);
  }

  async function excluir(itemId) {
    if(!confirm("Excluir?")) return;
    setItens(itens.filter(i => i.id !== itemId));
    await supabase.from('contrato_itens').delete().eq('id', itemId);
  }

  function abrirEdicaoEmpresa() {
    if (!contrato) return;
    setEmpresaContratoEdit({
      razao_social: contrato.razao_social || "",
      cnpj: contrato.cnpj || "",
      endereco: contrato.endereco || "",
      cidade: contrato.cidade || "",
      admin_responsavel: contrato.admin_responsavel || "",
      contato: contrato.contato || "",
      financeiro_contato: contrato.financeiro_contato || "",
    });
    setModalEmpresaOpen(true);
  }

  async function salvarEmpresaContrato(e) {
    e.preventDefault();
    if (!empresaContratoEdit || !contrato?.id) return;
    setSalvandoEmpresaContrato(true);
    try {
      const dados = {
        razao_social: empresaContratoEdit.razao_social?.trim() || null,
        cnpj: empresaContratoEdit.cnpj?.trim() || null,
        endereco: empresaContratoEdit.endereco?.trim() || null,
        cidade: empresaContratoEdit.cidade?.trim() || null,
        admin_responsavel: empresaContratoEdit.admin_responsavel?.trim() || null,
        contato: empresaContratoEdit.contato?.trim() || null,
        financeiro_contato: empresaContratoEdit.financeiro_contato?.trim() || null,
      };
      const { data, error } = await supabase
        .from('contratos')
        .update(dados)
        .eq('id', contrato.id)
        .select()
        .single();
      if (error) throw error;
      setContrato(data || { ...contrato, ...dados });
      setModalEmpresaOpen(false);
      setEmpresaContratoEdit(null);
    } catch (error) {
      alert("Erro ao salvar dados da empresa: " + error.message);
    } finally {
      setSalvandoEmpresaContrato(false);
    }
  }

  if (loading && !empresa) return (<div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-purple-600"/></div>);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-300 pb-24 md:pb-20 print:bg-white print:pb-0">
      <div className="print:hidden"><Header /></div>
      
      <div className="max-w-7xl mx-auto px-4 pt-16 md:pt-20 print:pt-0 print:px-0 print:max-w-none">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 print:hidden">
          <div>
            <button onClick={() => navigate('/contratos')} className="text-slate-400 dark:text-slate-500 hover:text-purple-600 flex items-center gap-2 text-xs font-bold uppercase mb-2"><ArrowLeft size={14}/> Voltar</button>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-slate-100 truncate">{contrato?.cliente}</h1>
              <div className="px-3 py-1 rounded-full text-[10px] bg-emerald-100 text-emerald-700 font-bold uppercase">{contrato?.status}</div>
            </div>
            
            <button onClick={() => setMostrarDetalhes(!mostrarDetalhes)} className="mt-2 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-purple-600 flex items-center gap-1">
                {mostrarDetalhes ? <><EyeOff size={12}/> Ocultar Dados da Empresa</> : <><Eye size={12}/> Ver Dados Completos da Empresa</>}
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setNotaParaEmitir(true)}
              disabled={!contrato}
              className="bg-emerald-600 text-white p-2 rounded-lg text-sm font-bold flex gap-2 items-center hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ReceiptText size={16}/> Emitir NFS-e
            </button>
            <button onClick={() => setMostrarValores(!mostrarValores)} className="bg-white dark:bg-slate-800 border p-2 rounded-lg text-sm font-bold flex gap-2 items-center text-slate-600 dark:text-slate-300">
              {mostrarValores ? <EyeOff size={16}/> : <Eye size={16}/>} {mostrarValores ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </div>

        {/* --- ÁREA DE DADOS DA EMPRESA --- */}
        {mostrarDetalhes && (
            <div className="relative bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 mb-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-top-2 print:hidden">
                 <button
                    type="button"
                    onClick={abrirEdicaoEmpresa}
                    className="absolute top-4 right-4 p-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 hover:bg-purple-50 hover:text-purple-600 transition-colors"
                    title="Editar dados da empresa"
                 >
                    <Pencil size={16} />
                 </button>
                 <div>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><Building size={12}/> Razão Social</span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{contrato?.razao_social || "Não informado"}</p>
                 </div>
                 <div>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><FileText size={12}/> CNPJ</span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 font-mono">{contrato?.cnpj || "Não informado"}</p>
                 </div>
                 <div>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><MapPin size={12}/> Endereço</span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{contrato?.endereco ? `${contrato.endereco} - ${contrato.cidade}` : "Não informado"}</p>
                 </div>
                 <div>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><User size={12}/> Responsável Admin</span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{contrato?.admin_responsavel || "Não informado"}</p>
                 </div>
                 <div>
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><Phone size={12}/> Contato Geral</span>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{contrato?.contato || "Não informado"}</p>
                 </div>
                 <div>
                      <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase flex items-center gap-1 mb-1"><DollarSign size={12}/> Contato Financeiro</span>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{contrato?.financeiro_contato || "Não informado"}</p>
                 </div>
            </div>
        )}

        {/* --- TOTAIS E GRÁFICO --- */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 print:hidden">
            {/* CARDS DE TOTAIS */}
            <div className="flex flex-col gap-4">
                <div className="bg-blue-50 rounded-xl p-5 border border-blue-100 shadow-sm relative overflow-hidden flex-1">
                    <div className="absolute right-[-10px] top-[-10px] opacity-10"><DollarSign size={80} className="text-blue-500"/></div>
                    <p className="text-blue-600 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">Total Contrato</p>
                    <p className="text-3xl font-black text-blue-700 relative z-10">{fmtValor(totais.total)}</p>
                </div>
                <div className="flex gap-4">
                    <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-100 shadow-sm relative overflow-hidden flex-1">
                        <div className="absolute right-[-10px] top-[-10px] opacity-10"><CheckCircle2 size={60} className="text-emerald-500"/></div>
                        <p className="text-emerald-600 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">Recebido</p>
                        <p className="text-xl font-black text-emerald-700 relative z-10">{fmtValor(totais.recebido)}</p>
                    </div>
                    <div className="bg-red-50 rounded-xl p-5 border border-red-100 shadow-sm relative overflow-hidden flex-1">
                        <div className="absolute right-[-10px] top-[-10px] opacity-10"><AlertTriangle size={60} className="text-red-500"/></div>
                        <p className="text-red-600 text-[10px] font-black uppercase tracking-wider mb-1 relative z-10">A Receber</p>
                        <p className="text-xl font-black text-red-700 relative z-10">{fmtValor(totais.devendo)}</p>
                    </div>
                </div>
            </div>

            {/* GRÁFICO */}
            <div className="lg:col-span-2 bg-white p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm h-64 flex flex-col">
                <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase mb-2">Evolução Financeira</h3>
                <div className="flex-1 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dadosGrafico}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                            <XAxis dataKey="nome" axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                            <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} tickFormatter={(val) => `R$${val}`} />
                            <Tooltip 
                                formatter={(value) => [`R$ ${value.toFixed(2)}`, "Valor"]} 
                                contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                            />
                            <Bar dataKey="valor" fill="#e2e8f0" radius={[4, 4, 0, 0]} name="Valor Total" barSize={30} />
                            <Bar dataKey="pago" fill="#10b981" radius={[4, 4, 0, 0]} name="Valor Pago" barSize={30} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden print:shadow-none print:border-0">
          <div className="flex flex-col md:flex-row justify-between items-center p-4 md:p-6 border-b border-slate-100 dark:border-slate-700 bg-white gap-4 print:hidden">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white">Extrato de Lançamentos</h2>
            <div className="flex flex-wrap gap-2 w-full md:w-auto items-center">
                
                {/* BOTÕES DE ORDENAÇÃO */}
                <div className="flex bg-slate-100 dark:bg-slate-700 rounded-lg p-1 mr-2">
                    <button onClick={() => setOrdem('data_asc')} className={`p-1.5 rounded text-[10px] font-bold uppercase flex gap-1 ${ordem === 'data_asc' ? 'bg-white shadow text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`} title="Data Crescente">Data <ArrowUpDown size={12} className="rotate-0"/></button>
                    <button onClick={() => setOrdem('data_desc')} className={`p-1.5 rounded text-[10px] font-bold uppercase flex gap-1 ${ordem === 'data_desc' ? 'bg-white shadow text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`} title="Data Decrescente">Data <ArrowUpDown size={12} className="rotate-180"/></button>
                    <div className="w-px bg-slate-300 mx-1 my-1"></div>
                    <button onClick={() => setOrdem('valor_maior')} className={`p-1.5 rounded text-[10px] font-bold uppercase ${ordem === 'valor_maior' ? 'bg-white shadow text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`} title="Maior Valor">$+</button>
                    <button onClick={() => setOrdem('valor_menor')} className={`p-1.5 rounded text-[10px] font-bold uppercase ${ordem === 'valor_menor' ? 'bg-white shadow text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`} title="Menor Valor">$-</button>
                </div>

                {podeConfigurar && (
                <button onClick={() => setModalConfigPixOpen(true)} className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-3 py-2 rounded-lg text-xs font-bold uppercase hover:bg-slate-200 flex items-center gap-2"><Settings size={14}/><span className="hidden sm:inline">Pix</span></button>
                )}
                <button onClick={() => window.print()} className="bg-slate-800 text-white px-3 py-2 rounded-lg text-xs font-bold uppercase hover:bg-slate-900 flex items-center gap-2"><Printer size={14}/><span className="hidden sm:inline">Imprimir</span></button>
                <button onClick={() => setModalOpen(true)} className="bg-purple-600 text-white px-3 py-2 rounded-lg text-xs font-bold uppercase hover:bg-purple-700 flex items-center gap-2"><Plus size={14}/> Nova</button>
            </div>
          </div>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[900px] print:min-w-0 print:w-full">
              <thead>
                <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider print:bg-white print:text-black print:border-b-2 print:border-black">
                  <th className="p-4 text-left w-24">Mês</th>
                  <th className="p-4 text-left w-40">Vencimento</th>
                  <th className="p-4 text-right w-32 bg-slate-800 print:bg-white">Valor</th>
                  <th className="p-4 text-left w-40 print:hidden">Data Pag.</th>
                  <th className="p-4 text-right w-32 bg-slate-800 print:bg-white print:hidden">Valor Pago</th>
                  <th className="p-4 text-center w-20 print:hidden">%</th>
                  <th className="p-4 text-center w-40 bg-slate-800 print:hidden">Pagamento</th> 
                  <th className="p-4 text-center w-32">Situação</th>
                  <th className="p-4 text-center w-16 print:hidden"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 print:divide-black">
                {getItensOrdenados().map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:bg-slate-800/50 transition-colors text-sm print:hover:bg-transparent">
                      <td className="p-4 font-black text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/50 text-xs print:bg-white">{fmtMesAno(item.data_execucao)}</td>
                      <td className="p-4"><input type="date" disabled className="w-full p-1 border-0 bg-transparent text-xs text-slate-600 dark:text-slate-300" value={item.data_entrega || ""} /></td>
                      <td className="p-4 text-right font-bold text-xs">{fmtValor(item.valor)}</td>
                      <td className="p-4 print:hidden"><input type="date" className="w-full p-1 border rounded text-xs text-slate-500 dark:text-slate-400" value={item.data_recebimento || ""} onChange={e => atualizarCampo(item, 'data_recebimento', e.target.value)} /></td>
                      <td className="p-4 bg-emerald-50/30 print:hidden"><input type="number" step="0.01" min="0" className="w-20 p-1 text-xs font-bold text-emerald-700 text-right bg-transparent outline-none" value={valorPagoDraft[item.id] ?? (item.valor_pago ?? '')} onChange={e => setValorPagoDraft(prev => ({ ...prev, [item.id]: e.target.value }))} onBlur={() => commitValorPago(item)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></td>
                      <td className="p-4 text-center font-bold text-xs print:hidden">{item.percentual_pago || 0}%</td>
                      <td className="p-4 text-center print:hidden bg-slate-50 dark:bg-slate-800/50">
                        <div className="flex justify-center items-center gap-2">
                            <button onClick={() => abrirPix(item)} className="p-2 bg-emerald-100 text-emerald-600 rounded-lg hover:bg-emerald-200"><QrCode size={16}/></button>
                            <button onClick={() => setBoletoGerado(item)} className="p-2 bg-orange-100 text-orange-600 rounded-lg hover:bg-orange-200"><FileText size={16}/></button>
                            <label className="p-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 cursor-pointer">
                                {uploadingId === item.id ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}
                                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => handleUploadBoleto(e, item.id)} disabled={uploadingId === item.id} />
                            </label>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                          <span className={`inline-block w-24 py-1 rounded-full text-[9px] font-black uppercase ${item.situacao === 'PAGO' ? 'bg-emerald-500 text-white' : item.situacao === 'PARCIAL' ? 'bg-orange-400 text-white' : 'bg-red-500 text-white'}`}>{item.situacao}</span>
                      </td>
                      <td className="p-4 text-center print:hidden flex items-center justify-center gap-2">
                          <button onClick={() => handleEdit(item)} className="text-slate-300 hover:text-blue-500" title="Editar Lançamento"><Pencil size={16}/></button>
                          <button onClick={() => excluir(item.id)} className="text-slate-300 hover:text-red-500" title="Excluir Lançamento"><Trash2 size={16}/></button>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
      {/* MODAL DE EDIÇÃO */}
      {modalEmpresaOpen && empresaContratoEdit && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-8 relative">
            <button onClick={() => { setModalEmpresaOpen(false); setEmpresaContratoEdit(null); }} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500"><X size={20}/></button>
            <h2 className="text-xl font-black text-slate-800 dark:text-white mb-1 text-center">Dados da Empresa</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-6">Esses dados aparecem no contrato e na emissão da NFS-e.</p>
            <form onSubmit={salvarEmpresaContrato} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Razão Social</label>
                <input required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.razao_social} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, razao_social: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">CNPJ / CPF</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.cnpj} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, cnpj: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Responsável Admin</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.admin_responsavel} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, admin_responsavel: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Endereço</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.endereco} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, endereco: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Cidade</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.cidade} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, cidade: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Contato Geral</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.contato} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, contato: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Contato Financeiro</label>
                  <input className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={empresaContratoEdit.financeiro_contato} onChange={e => setEmpresaContratoEdit({ ...empresaContratoEdit, financeiro_contato: e.target.value })} />
                </div>
              </div>
              <button type="submit" disabled={salvandoEmpresaContrato} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold uppercase mt-2 hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2">
                {salvandoEmpresaContrato ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {salvandoEmpresaContrato ? "Salvando..." : "Salvar Dados da Empresa"}
              </button>
            </form>
          </div>
        </div>
      )}

      {modalEditOpen && editItemData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 md:p-8 relative">
                 <button onClick={() => setModalEditOpen(false)} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500"><X size={20}/></button>
                 <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 text-center">Editar Lançamento</h2>
                 <form onSubmit={salvarEdicao} className="space-y-4">
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Descrição</label>
                        <input type="text" required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={editItemData.descricao || ""} onChange={e => setEditItemData({...editItemData, descricao: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Vencimento (Data Execução)</label>
                        <input type="date" required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={editItemData.data_execucao || ""} onChange={e => setEditItemData({...editItemData, data_execucao: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Data Entrega</label>
                        <input type="date" className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={editItemData.data_entrega || ""} onChange={e => setEditItemData({...editItemData, data_entrega: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Valor</label>
                        <input type="number" step="0.01" required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={editItemData.valor} onChange={e => setEditItemData({...editItemData, valor: e.target.value})} />
                     </div>
                     <button className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold uppercase mt-2 hover:bg-blue-700">Salvar Alterações</button>
                 </form>
              </div>
        </div>
      )}

      {/* MODAL NOVA PARCELA */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 md:p-8 relative">
                 <button onClick={() => setModalOpen(false)} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500"><X size={20}/></button>
                 <h2 className="text-xl font-black text-slate-800 dark:text-white mb-6 text-center">Nova Parcela</h2>
                 <form onSubmit={salvarNovoItem} className="space-y-4">
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Mês Ref. (Vencimento)</label>
                        <input type="date" required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={novoItem.data_competencia} onChange={e => setNovoItem({...novoItem, data_competencia: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Data de Entrega</label>
                        <input type="date" className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={novoItem.data_entrega} onChange={e => setNovoItem({...novoItem, data_entrega: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Valor</label>
                        <input type="number" step="0.01" required className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={novoItem.valor} onChange={e => setNovoItem({...novoItem, valor: e.target.value})} placeholder="0,00"/>
                     </div>
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Repetições</label>
                         <select className="w-full p-3 border rounded-xl text-sm bg-slate-50 dark:bg-slate-800/50" value={novoItem.repetir} onChange={e => setNovoItem({...novoItem, repetir: Number(e.target.value)})}>
                             <option value="1">1 Mês</option>
                             <option value="3">3 Meses</option>
                             <option value="6">6 Meses</option>
                             <option value="12">12 Meses</option>
                         </select>
                     </div>
                     <button className="w-full bg-purple-600 text-white py-3 rounded-xl font-bold uppercase mt-2">Salvar</button>
                 </form>
              </div>
        </div>
      )}

      {modalPixOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4 animate-in fade-in">
            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl max-w-sm w-full text-center relative shadow-2xl">
            <button onClick={() => setModalPixOpen(false)} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500">✕</button>
            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-1">Pagar com Pix</h3>
            
            <div className="flex items-center justify-center gap-2 mb-4">
               <span className="text-sm font-bold text-slate-500 dark:text-slate-400">R$</span>
               <input 
                  type="number" 
                  step="0.01" 
                  value={valorPixEditavel} 
                  onChange={(e) => atualizarQRCodePix(e.target.value)}
                  className="w-24 border-b-2 border-emerald-500 text-2xl font-black text-center text-emerald-600 outline-none focus:bg-emerald-50 rounded"
               />
            </div>

            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border-2 border-emerald-100 inline-block mb-6 shadow-sm">
                <QRCode value={pixSelecionado?.codigoCopiaCola || ""} size={180} />
            </div>
            
            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl text-left border border-slate-100 dark:border-slate-700">
                <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold mb-1">Pix Copia e Cola</p>
                <div className="flex justify-between items-center gap-2">
                    <input readOnly value={pixSelecionado?.codigoCopiaCola} className="w-full text-[10px] text-slate-500 dark:text-slate-400 bg-transparent outline-none truncate font-mono"/>
                    <button onClick={() => { navigator.clipboard.writeText(pixSelecionado?.codigoCopiaCola); alert("Código Copiado!"); }} className="text-emerald-600 p-2 hover:bg-emerald-100 rounded-lg"><Copy size={16}/></button>
                </div>
            </div>
            
            <p className="text-[10px] text-center mt-4 text-slate-400 dark:text-slate-500">
               *Se deixar o valor zerado, o cliente digita na hora.
            </p>
            </div>
        </div>
      )}

      {modalConfigPixOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 md:p-8 relative">
                 <button onClick={() => setModalConfigPixOpen(false)} className="absolute top-4 right-4 text-slate-400 dark:text-slate-500 hover:text-red-500"><X size={20}/></button>
                 <div className="flex flex-col items-center mb-6">
                     <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4"><Key size={32} className="text-emerald-600"/></div>
                     <h2 className="text-xl font-black text-slate-800 dark:text-white text-center">Cadastrar Chave Pix</h2>
                 </div>
                 <input type="text" className="w-full p-3 border rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 mb-4" value={novaChavePix} onChange={e => setNovaChavePix(e.target.value)} placeholder="Sua Chave Pix" />
                 <button onClick={salvarChavePix} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold uppercase hover:bg-emerald-700 flex items-center justify-center gap-2"><Save size={18}/> Salvar</button>
              </div>
        </div>
      )}

      {boletoGerado && <BoletoView empresa={empresa} cliente={contrato?.cliente} item={boletoGerado} onClose={() => setBoletoGerado(null)} />}

      {notaParaEmitir && oid && contrato?.id && (
        <ModalEmitirNfse
          organizacaoId={oid}
          origem="contrato"
          origemId={String(contrato.id)}
          contratoVinculado={contrato.id}
          competencias={competenciasNota}
          tomadorInicial={{
            nome: contrato.razao_social || contrato.cliente || "",
            documento: contrato.cnpj || "",
            tipoPessoa: contrato.cnpj && contrato.cnpj.replace(/\D/g, "").length === 11 ? "fisica" : "juridica",
          }}
          servicoInicial={{ descricao: `Contrato: ${contrato.cliente || ""}`, valor: competenciasNota[0]?.valor ?? totais.total }}
          onEmitido={() => carregarDados()}
          onClose={() => setNotaParaEmitir(false)}
        />
      )}
    </div>
  );
}
