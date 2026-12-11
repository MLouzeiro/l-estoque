import React, { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { getOrganizacaoID } from "../utils/authHelper";
import Header from "../components/Header";
import { 
  Plus, Trash2, ArrowUpCircle, ArrowDownCircle, CheckCircle2, XCircle, 
  Search, BarChart3, TrendingUp, Wallet, ArrowUpRight, ArrowDownRight, DollarSign, Tag,
  PieChart, Settings, X as XIcon, Eye, FileText, Calendar, User,
  CreditCard, QrCode, Banknote, FileSpreadsheet, Camera, Loader2, Filter, Store,
  MapPin, Hash, Fingerprint, CalendarDays, ShoppingBag, ScanLine, Link as LinkIcon, ExternalLink, RefreshCw, Server, Activity, Briefcase, ClipboardList, ReceiptText
} from "lucide-react";
import { 
  Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ComposedChart, BarChart as RechartsBarChart
} from 'recharts';
import Tesseract from 'tesseract.js';
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from "html5-qrcode";
import ModalEmitirNfse from "../components/fiscal/ModalEmitirNfse";

// --- COMPONENTE AUXILIAR PARA FORMA DE PAGAMENTO ---
const BadgePagamento = ({ metodo }) => {
  if (!metodo) return null;

  const m = metodo.toLowerCase();
  let icon = <Banknote size={10} />;
  let label = metodo;
  let colorClass = "text-slate-500 bg-slate-100 border-slate-200";

  if (m.includes('pix')) {
    icon = <QrCode size={10} />;
    label = "Pix";
    colorClass = "text-emerald-600 bg-emerald-50 border-emerald-100";
  } else if (m.includes('cart') || m.includes('credito') || m.includes('debito')) {
    icon = <CreditCard size={10} />;
    label = m.includes('credito') ? "Crédito" : "Débito";
    colorClass = "text-blue-600 bg-blue-50 border-blue-100";
  } else if (m.includes('boleto')) {
    icon = <FileSpreadsheet size={10} />;
    label = "Boleto";
    colorClass = "text-orange-600 bg-orange-50 border-orange-100";
  } else if (m.includes('dinheiro') || m.includes('especie')) {
    icon = <Banknote size={10} />;
    label = "Dinheiro";
    colorClass = "text-green-600 bg-green-50 border-green-100";
  }

  return (
    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${colorClass} dark:bg-opacity-10 dark:border-opacity-20`}>
      {icon} {label}
    </div>
  );
};

// --- GRÁFICO DE DONUT ---
function CategoriaDonut({ data, getCategoriaLabel }) {
  if (!data || data.itens.length === 0)
    return <div className="h-64 flex items-center justify-center text-slate-300 text-xs font-bold bg-slate-50 dark:bg-slate-800 rounded-xl">
      Sem despesas neste mês
    </div>;

  const total = data.itens.reduce((acc, i) => acc + i.valor, 0) || 1;
  const r = 18;
  const c = 2 * Math.PI * r;

  const cores = ["#10b981", "#3b82f6", "#f97316", "#f43f5e", "#6366f1", "#22c55e", "#eab308"];
  let offsetAcumulado = 0;

  return (
    <div className="flex items-center gap-6 h-64 justify-center">
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 40 40" className="transform -rotate-90 w-full h-full">
          <circle cx="20" cy="20" r={r} fill="transparent" stroke="#e5e7eb" strokeWidth="6" className="dark:stroke-slate-700" />
          {data.itens.map((item, idx) => {
            const fração = item.valor / total;
            const dash = fração * c;
            const color = cores[idx % cores.length];
            const circle = (
              <circle
                key={item.slug}
                cx="20"
                cy="20"
                r={r}
                fill="transparent"
                stroke={color}
                strokeWidth="6"
                strokeDasharray={`${dash} ${c}`}
                strokeDashoffset={-offsetAcumulado}
              />
            );
            offsetAcumulado += dash;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs font-bold text-slate-400 uppercase">Gasto Mês</span>
          <span className="text-base font-black text-slate-700 dark:text-white">
            R$ {data.totalGeral.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2 text-xs max-h-64 overflow-auto pr-2 w-full max-w-[200px]">
        {data.itens.map((item, idx) => {
          const color = cores[idx % cores.length];
          return (
            <div
              key={item.slug}
              className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                item.acimaMeta ? "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800" : "border-slate-100 bg-slate-50 dark:bg-slate-800 dark:border-slate-700"
              }`}
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                <div className="truncate">
                  <p className="font-bold text-slate-700 dark:text-slate-300 truncate">
                    {getCategoriaLabel(item.slug)}{" "}
                    {item.acimaMeta && <span className="text-[9px] text-red-500 font-black ml-1">ALERTA</span>}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {item.percentReal.toFixed(1)}% do mês
                    {item.meta > 0 && ` • meta ${item.meta}%`}
                  </p>
                </div>
              </div>
              <span className="font-bold text-slate-800 dark:text-white flex-shrink-0">
                R$ {item.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- GRÁFICO DE EXAMES (API) ---
function GraficoExames({ data }) {
  if (!data || data.length === 0) return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
      <h3 className="font-bold text-slate-700 dark:text-white text-sm flex items-center gap-2 mb-4">
        <Activity size={16} className="text-purple-500"/> Top Exames (Via API)
      </h3>
      <div className="h-64 flex items-center justify-center text-slate-300 text-xs font-bold">
        Nenhum exame registrado ainda
      </div>
    </div>
  );
  
  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
        <h3 className="font-bold text-slate-700 dark:text-white text-sm flex items-center gap-2 mb-4">
            <Activity size={16} className="text-purple-500"/> Top Exames (Via API)
        </h3>
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart layout="vertical" data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} opacity={0.2} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 10}} />
                    <Tooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                        cursor={{fill: 'transparent'}}
                    />
                    <Bar dataKey="qtd" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={20} name="Qtd" />
                </RechartsBarChart>
            </ResponsiveContainer>
        </div>
    </div>
  );
}

// --- MODAL DE SCANNER QR CODE ---
const QRScannerModal = ({ onClose, onScanSuccess }) => {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { 
        fps: 10, 
        qrbox: { width: 250, height: 250 },
        formatsToSupport: [ Html5QrcodeSupportedFormats.QR_CODE ],
        videoConstraints: {
            facingMode: "environment"
        }
      },
      false
    );

    scanner.render(
      (decodedText) => {
        scanner.clear();
        onScanSuccess(decodedText);
      },
      (error) => { /* ignore */ }
    );

    return () => {
      try { scanner.clear(); } catch(e) { console.error(e); }
    };
  }, [onScanSuccess]);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl overflow-hidden relative shadow-2xl">
        <button onClick={onClose} className="absolute top-4 right-4 z-10 text-white bg-black/50 p-2 rounded-full hover:bg-red-600 transition-colors"><XIcon size={20}/></button>
        <div className="p-4 bg-slate-900 text-white text-center">
           <h3 className="font-bold flex items-center justify-center gap-2"><QrCode size={20}/> Escanear Nota (NFC-e/SAT)</h3>
           <p className="text-xs opacity-70 mt-1">Aponte para o QR Code do cupom fiscal</p>
        </div>
        <div className="p-4 bg-black">
           <div id="reader" className="w-full h-auto rounded-lg overflow-hidden border-2 border-slate-700"></div>
        </div>
        <div className="p-4 text-center text-xs text-slate-500 font-bold bg-white dark:bg-slate-900">
           Aguarde a leitura do código...
        </div>
      </div>
    </div>
  );
};

export default function Financeiro() {
  const { user } = useAuth();
  const [lancamentos, setLancamentos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const dataHoje = new Date();
  const primeiroDiaMes = new Date(dataHoje.getFullYear(), dataHoje.getMonth(), 1).toISOString().split('T')[0];
  const ultimoDiaMes = new Date(dataHoje.getFullYear(), dataHoje.getMonth() + 1, 0).toISOString().split('T')[0];

  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroRapido, setFiltroRapido] = useState("todos");
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [criterioData, setCriterioData] = useState("vencimento"); 
  const [dataInicio, setDataInicio] = useState(primeiroDiaMes);
  const [dataFim, setDataFim] = useState(ultimoDiaMes);
  
  const [modalAberto, setModalAberto] = useState(false);
  const [novo, setNovo] = useState({
    descricao: "", valor: "", tipo: "saida", categoria: "geral", vencimento: new Date().toISOString().split("T")[0], forma_pagamento: "pix", cnpj: "", pago: false, data_pagamento: "",
    nome_loja: "", numero_atendimento: "", cpf_cliente: "", rg_cliente: "", nascimento_cliente: "",
    itens_nota: [], url_nota: "", chave_acesso: ""
  });

  const [modalPagamento, setModalPagamento] = useState(false);
  const [lancamentoSelecionado, setLancamentoSelecionado] = useState(null);
  const [valorPagamento, setValorPagamento] = useState("");

  const [modalLab, setModalLab] = useState(false);
  const [labSelecionado, setLabSelecionado] = useState(null);

  const [modalContrato, setModalContrato] = useState(false);
  const [contratoSelecionado, setContratoSelecionado] = useState(null);

  const [categoriasDb, setCategoriasDb] = useState([]); 
  const [modalCategorias, setModalCategorias] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");
  const [novaCategoriaSlug, setNovaCategoriaSlug] = useState("");
  const [editingMetas, setEditingMetas] = useState({}); 

  const fileInputRef = useRef(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState("Processando...");
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [notaParaEmitir, setNotaParaEmitir] = useState(null);
  const [oid, setOid] = useState(null);

  function abrirNfse(lanc) {
    // Nome e documento devem vir da MESMA fonte (senão sai nome de um, CNPJ de outro)
    let nome, documento;
    if (lanc.contrato_info) {
      nome = lanc.contrato_info.razao_social || lanc.contrato_info.cliente || lanc.descricao;
      documento = lanc.contrato_info.cnpj || "";
    } else if (lanc.lab_paciente) {
      nome = lanc.lab_paciente;
      documento = ""; // CPF do paciente não está disponível — usuário preenche no modal
    } else {
      nome = lanc.dados_extras?.nome_loja || lanc.descricao;
      documento = lanc.cnpj || "";
    }
    setNotaParaEmitir({
      origem: "financeiro",
      origemId: String(lanc.id),
      tomador: { nome, documento, tipoPessoa: documento && documento.replace(/\D/g, "").length === 11 ? "fisica" : "juridica" },
      servico: { descricao: lanc.descricao, valor: lanc.valor },
      competencia: lanc.data_vencimento || lanc.data_execucao || null,
      contratoVinculado: lanc.contrato_info?.id || null,
    });
  }

  const categoriasBase = [
    { id: 'geral', label: 'Geral' },
    { id: 'aluguel', label: 'Aluguel/Condomínio' },
    { id: 'fornecedor', label: 'Fornecedores' },
    { id: 'salario', label: 'Salários/Pessoal' },
    { id: 'imposto', label: 'Impostos' },
    { id: 'servico', label: 'Serviços' },
    { id: 'marketing', label: 'Marketing' },
    { id: 'transporte', label: 'Transporte' },
  ];

  const categorias = useMemo(() => {
    const baseSlugs = new Set(categoriasBase.map(c => c.id));
    const extras = categoriasDb
      .filter(c => !baseSlugs.has(c.slug))
      .map(c => ({ id: c.slug, label: c.nome }));
    return [...categoriasBase, ...extras];
  }, [categoriasDb]);

  const getCategoriaLabel = (slug) => categorias.find(c => c.id === slug)?.label || slug || 'Geral';

  useEffect(() => {
    if (!user) return;
    let channelDespesas, channelContratos, channelLab;

    const loadAndSubscribe = async () => {
      await carregarDados(); 

      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oid = getOrganizacaoID(perfil);
      
      if (!oid) return;

      channelDespesas = supabase.channel('financeiro-despesas').on('postgres_changes', { event: '*', schema: 'public', table: 'despesas', filter: `organizacao_id=eq.${oid}` }, () => carregarDados()).subscribe();
      channelContratos = supabase.channel('financeiro-contratos').on('postgres_changes', { event: '*', schema: 'public', table: 'contrato_itens', filter: `organizacao_id=eq.${oid}` }, () => carregarDados()).subscribe();
      channelLab = supabase.channel('financeiro-lab').on('postgres_changes', { event: '*', schema: 'public', table: 'integracao_lab', filter: `organizacao_id=eq.${oid}` }, () => carregarDados()).subscribe();
    };

    loadAndSubscribe();
    return () => {
      if(channelDespesas) supabase.removeChannel(channelDespesas);
      if(channelContratos) supabase.removeChannel(channelContratos);
      if(channelLab) supabase.removeChannel(channelLab);
    };
  }, [user]);

  async function carregarDados() {
    try {
      if(lancamentos.length === 0) setLoading(true);
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oid = getOrganizacaoID(perfil);
      if (!oid) return;
      setOid(oid);

      const { data: catData } = await supabase.from("financeiro_categorias").select("*").eq("organizacao_id", oid);
      setCategoriasDb(catData || []);
      setEditingMetas((catData || []).reduce((acc, c) => { acc[c.slug] = c.meta_percentual ?? ""; return acc; }, {}));

      const { data: dadosManuais } = await supabase.from("despesas").select("*").eq("organizacao_id", oid);
      const { data: dadosContratos } = await supabase.from("contrato_itens").select("*, contratos(*)").eq("organizacao_id", oid);
      const { data: labLogs } = await supabase.from("integracao_lab").select("financeiro_id, lab_atendimento_id, payload_json").eq("organizacao_id", oid);

      const labMap = new Map((labLogs || []).map(l => [l.financeiro_id, l]));
      const listaUnificada = [];

      (dadosManuais || []).forEach(item => {
        const valorTotal = Number(item.valor || 0);
        let valorPago = Number(item.valor_pago || 0);
        if (item.pago === true && valorPago === 0) valorPago = valorTotal;
        
        const labInfo = labMap.get(item.id);
        const payload = labInfo?.payload_json || null;
        const extras = item.dados_extras || {}; 
        
        listaUnificada.push({
          id: item.id,
          origem: labInfo ? 'lab' : 'manual',
          descricao: item.descricao,
          valor: valorTotal,
          valor_pago: valorPago,
          tipo: item.tipo, 
          categoria: item.categoria || 'geral',
          data_vencimento: item.data_vencimento ? String(item.data_vencimento).substring(0, 10) : "",
          data_pagamento: item.data_pagamento ? String(item.data_pagamento).substring(0, 10) : null,
          pago: item.pago,
          percentual_pago: valorTotal > 0 ? (valorPago / valorTotal * 100) : 0,
          tabela_origem: 'despesas',
          lab_atendimento_id: labInfo?.lab_atendimento_id || null,
          lab_paciente: payload?.paciente || null,
          lab_itens: Array.isArray(payload?.itens) ? payload.itens : [],
          forma_pagamento: item.forma_pagamento,
          cnpj: item.cnpj || null,
          dados_extras: extras,
          url_nota: extras.url_nota, 
          chave_acesso: extras.chave_acesso,
          payload_json: payload 
        });
      });

      (dadosContratos || []).forEach(item => {
        const valorTotal = Number(item.valor || 0);
        let valorPago = Number(item.valor_pago || 0);
        const estaPago = item.situacao === 'PAGO' || (valorPago >= valorTotal && valorTotal > 0);
        
        listaUnificada.push({
          id: item.id,
          origem: 'contrato',
          descricao: `Contrato: ${item.descricao || 'Parcela'}`,
          valor: valorTotal,
          valor_pago: valorPago,
          tipo: 'entrada',
          categoria: 'vendas',
          data_vencimento: item.data_vencimento ? String(item.data_vencimento).substring(0, 10) : "",
          data_pagamento: item.data_pagamento ? String(item.data_pagamento).substring(0, 10) : null,
          pago: estaPago,
          percentual_pago: valorTotal > 0 ? (valorPago / valorTotal * 100) : 0,
          tabela_origem: 'contrato_itens',
          contrato_info: item.contratos,
          parcela_info: item,
        });
      });

      listaUnificada.sort((a, b) => new Date(b.data_vencimento) - new Date(a.data_vencimento));
      setLancamentos(listaUnificada);
    } catch (error) { console.error("Erro ao carregar:", error); } finally { setLoading(false); }
  }

  // --- STATS E GRÁFICOS ---
  const { stats, dadosGrafico, categoriaResumo, dadosExames } = useMemo(() => {
    const hoje = new Date();
    const chaveMesAtual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    let receitaMes = 0, despesaMes = 0, saldoTotal = 0, aReceber = 0, aPagar = 0, totalGeralMes = 0;
    
    // Novas métricas
    let totalApiLab = 0; 
    let totalContratos = 0;
    const contagemExames = {};

    const mapaGrafico = {}, totPorCat = {};

    lancamentos.forEach(item => {
      const valorTotal = Number(item.valor);
      const valorPago = Number(item.valor_pago);
      const dataRef = (item.pago && item.data_pagamento) ? item.data_pagamento : (item.data_vencimento || "");
      const mesItem = dataRef.substring(0, 7); 
      const ehMesAtual = mesItem === chaveMesAtual;

      // API Lab
      if (item.origem === 'lab') {
         if(item.pago) totalApiLab += valorPago;
         if(item.lab_itens && item.lab_itens.length > 0) {
             item.lab_itens.forEach(ex => {
                 const nomeExame = ex.exame || "Exame Diverso";
                 contagemExames[nomeExame] = (contagemExames[nomeExame] || 0) + 1;
             });
         }
      }

      // Contratos
      if (item.origem === 'contrato') {
          if (item.pago) totalContratos += valorPago;
      }

      if (item.tipo === 'entrada') {
        saldoTotal += valorPago;
        if (ehMesAtual) receitaMes += valorPago;
        if (valorPago < valorTotal) aReceber += (valorTotal - valorPago);
      } else {
        saldoTotal -= valorPago;
        if (ehMesAtual) {
            despesaMes += valorPago;
            const cat = item.categoria || "geral";
            totPorCat[cat] = (totPorCat[cat] || 0) + valorPago;
            totalGeralMes += valorPago;
        }
        if (valorPago < valorTotal) aPagar += (valorTotal - valorPago);
      }

      const key = mesItem || 'S/D'; 
      if (!mapaGrafico[key]) mapaGrafico[key] = { mes: key, entrada: 0, saida: 0 };
      if (item.tipo === 'entrada') mapaGrafico[key].entrada += valorPago;
      else mapaGrafico[key].saida += valorPago;
    });

    const arrayGrafico = Object.values(mapaGrafico).filter(d => d.mes !== 'S/D').sort((a, b) => a.mes.localeCompare(b.mes)).slice(-6).map(d => {
        const [ano, mes] = d.mes.split('-');
        return { name: `${new Date(Number(ano), Number(mes) - 1, 2).toLocaleString('pt-BR', { month: 'short' })}/${ano.substring(2)}`, Receitas: d.entrada, Despesas: d.saida };
    });

    const itensCat = Object.entries(totPorCat).map(([slug, valor]) => {
        const meta = Number(editingMetas[slug] || 0);
        const percentReal = totalGeralMes > 0 ? (valor / totalGeralMes) * 100 : 0;
        return { slug, valor, percentReal, meta, acimaMeta: meta > 0 && percentReal > meta + 0.01 };
    });

    const arrayExames = Object.entries(contagemExames)
        .map(([name, qtd]) => ({ name, qtd }))
        .sort((a, b) => b.qtd - a.qtd)
        .slice(0, 5);

    return { 
        stats: { saldo: saldoTotal, receitas: receitaMes, despesas: despesaMes, pendenteReceber: aReceber, pendentePagar: aPagar, receitaApi: totalApiLab, receitaContratos: totalContratos }, 
        dadosGrafico: arrayGrafico, 
        categoriaResumo: { totalGeral: totalGeralMes, itens: itensCat },
        dadosExames: arrayExames 
    };
  }, [lancamentos, editingMetas]);

  const handleQrSuccess = async (decodedText) => {
    setShowQrScanner(false);
    setOcrLoading(true);
    setOcrStatus("Conectando à SEFAZ...");
    setModalAberto(true);

    let urlNota = decodedText;
    if (!urlNota.startsWith('http')) {
        urlNota = (urlNota.includes('http')) ? urlNota.substring(urlNota.indexOf('http')) : 'http://' + urlNota;
    }

    let valorEncontrado = "";
    let chaveEncontrada = "";
    let cnpjEncontrado = "";
    let nomeLojaEncontrado = "";
    let itensEncontrados = [];
    let descricao = "Compra via QR Code";

    try {
        const regexChave = /\b[0-9]{44}\b/;
        const matchChave = decodedText.match(regexChave);
        if (matchChave) {
            chaveEncontrada = matchChave[0];
            const numeroNota = chaveEncontrada.substring(25, 34); 
            const cnpjRaw = chaveEncontrada.substring(6, 20);
            cnpjEncontrado = cnpjRaw.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
            descricao = `NFC-e ${parseInt(numeroNota)}`; 
        }
        if (decodedText.includes('|')) {
            const partes = decodedText.split('|');
            for (let i = 0; i < partes.length; i++) {
                if (/^\d+\.\d{2}$/.test(partes[i]) && i > 3) {
                   const val = parseFloat(partes[i]);
                   if (val > 0 && val < 50000) { valorEncontrado = partes[i]; break; }
                }
            }
        }
    } catch (e) { console.error("Erro parser estático", e); }

    setOcrLoading(false);
    setNovo(prev => ({
        ...prev,
        descricao: nomeLojaEncontrado ? `${nomeLojaEncontrado}` : descricao,
        valor: valorEncontrado || prev.valor, 
        url_nota: urlNota,
        chave_acesso: chaveEncontrada,
        cnpj: cnpjEncontrado || prev.cnpj,
        nome_loja: nomeLojaEncontrado || prev.nome_loja,
        itens_nota: itensEncontrados.length > 0 ? itensEncontrados : prev.itens_nota,
        tipo: 'saida',
        pago: true, 
        vencimento: new Date().toISOString().split('T')[0],
        data_pagamento: new Date().toISOString().split('T')[0]
    }));
  };

// --- Redução de tamanho da imagem para OCR (evita crash em celular) ---
const compressImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = (e) => {
    const img = new Image();
    img.src = e.target.result;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const targetWidth = 1000;
      const scale = targetWidth / img.width;

      canvas.width = targetWidth;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
      resolve(dataUrl);
    };
    img.onerror = reject;
  };
  reader.onerror = reject;
});


  // const handleScanReceipt = async (e) => {
  //   const file = e.target.files[0];
  //   if (!file) return;

  //   setOcrLoading(true);
  //   setOcrStatus("Lendo imagem...");
  //   setModalAberto(true);
    
  //   try {
  //     const { data: { text } } = await Tesseract.recognize(file, 'por');
  //     const linhas = text.split('\n').map(l => l.trim()).filter(l => l.length > 2);
      
  //     const regexMoeda = /(\d{1,3}(?:\.\d{3})*,\d{2})/; 
  //     let valorEncontrado = "";
  //     let maiorValor = 0;
      
  //     const linhasTotal = linhas.filter(l => /TOTAL|PAGAR|VLR|DEBITO|CREDITO/i.test(l));
  //     linhasTotal.forEach(l => {
  //         const match = l.match(regexMoeda);
  //         if (match) {
  //            const v = parseFloat(match[1].replace('.', '').replace(',', '.'));
  //            if (v > maiorValor && v < 50000) { maiorValor = v; valorEncontrado = match[1].replace('.', '').replace(',', '.'); }
  //         }
  //     });

  //     const cnpjMatch = text.match(/\d{2}[\.,]?\d{3}[\.,]?\d{3}[\.,\/]?\d{4}[-\.,]?\d{2}/);
  //     const cnpjEncontrado = cnpjMatch ? cnpjMatch[0].replace(/[^\d]/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5") : "";

  //     setNovo(prev => ({
  //       ...prev,
  //       descricao: "Leitura OCR (Foto)",
  //       valor: valorEncontrado || prev.valor,
  //       cnpj: cnpjEncontrado,
  //       tipo: 'saida',
  //       pago: true,
  //     }));

  //   } catch (err) { console.error(err); } finally { setOcrLoading(false); if(fileInputRef.current) fileInputRef.current.value = ""; }
  // };

const handleScanReceipt = async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  setOcrLoading(true);
  setOcrStatus("Lendo cupom fiscal com IA...");
  setModalAberto(true);

  try {
    // comprime a imagem para ficar leve
    const img = await compressImage(file);

    const { data: { text } } = await Tesseract.recognize(img, "por");

    const linhas = text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 2);

    let loja = "";
    let cnpj = "";
    let totalEncontrado = 0;
    let maiorValor = 0;
    let itens = [];
    let dataEncontrada = "";

    const regexMoedaFinal = /([\d\.]+,\d{2})\s*$/;
    const ignoreTerms = /TOTAL|VALOR|PAGAR|TROCO|DINHEIRO|CARTAO|CREDITO|DEBITO|VISA|MASTER|ELO|CNPJ|CPF|NOTA|FISCAL|IMPOSTO|TRIBUTO/i;

    // razão social / loja nas primeiras linhas
    for (let i = 0; i < Math.min(6, linhas.length); i++) {
      const l = linhas[i];
      if (!ignoreTerms.test(l) && !regexMoedaFinal.test(l) && l.length > 4) {
        loja = l.substring(0, 40).toUpperCase();
        break;
      }
    }

    // CNPJ
    const cnpjMatch = text.match(/\d{2}[\.\s]?\d{3}[\.\s]?\d{3}[\/\s]?\d{4}[-\s]?\d{2}/);
    if (cnpjMatch) {
      const digits = cnpjMatch[0].replace(/[^\d]/g, "");
      cnpj = digits.replace(
        /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
        "$1.$2.$3/$4-$5"
      );
    }

    // data (dd/mm/aaaa)
    const matchData = text.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (matchData) {
      dataEncontrada = `${matchData[3]}-${matchData[2]}-${matchData[1]}`;
    }

    // percorre linhas para achar itens + total
    linhas.forEach((linha) => {
      const mVal = linha.match(regexMoedaFinal);
      if (!mVal) return;

      const valor = parseFloat(
        mVal[1].replace(/\./g, "").replace(",", ".")
      );
      if (!isFinite(valor) || valor <= 0) return;

      if (valor > maiorValor) maiorValor = valor;

      if (ignoreTerms.test(linha)) {
        // linhas que indicam TOTAL
        if (/TOTAL|PAGAR|VLR\s*LIQ|RECEBIDO/i.test(linha)) {
          totalEncontrado = valor;
        }
        return;
      }

      // tenta pegar quantidade inicial: "2x PRODUTO", "2 UN PRODUTO"
      let qtd = 1;
      const qtdMatch = linha.match(/^(\d+)\s*(x|X|UN|Un)\s+/);
      if (qtdMatch) {
        qtd = parseInt(qtdMatch[1], 10) || 1;
      }

      let desc = linha.replace(regexMoedaFinal, "").trim();
      desc = desc.replace(/^(\d+)\s*(x|X|UN|Un)\s+/,"");
      desc = desc.replace(/^\d+\s+/, "");

      if (desc.length < 3) return;

      itens.push({
        descricao: desc,
        qtd,
        valor,
      });
    });

    const somaItens = itens.reduce((acc, it) => acc + it.valor * it.qtd, 0);
    const baseTotal = totalEncontrado || maiorValor || somaItens;
    const valorDefinitivo =
      Math.abs(somaItens - baseTotal) < 5 ? somaItens : baseTotal;

    setNovo((prev) => ({
      ...prev,
      descricao: loja ? `Compra ${loja}` : prev.descricao || "Compra (OCR)",
      nome_loja: loja || prev.nome_loja,
      cnpj,
      valor: valorDefinitivo ? valorDefinitivo.toFixed(2) : prev.valor,
      itens_nota: itens,
      tipo: "saida",
      pago: true,
      vencimento: dataEncontrada || prev.vencimento,
      data_pagamento: dataEncontrada || prev.data_pagamento,
    }));
  } catch (err) {
    console.error(err);
    alert("Erro ao processar a imagem da nota. Tente uma foto mais nítida.");
  } finally {
    setOcrLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }
};




  async function criarCategoria(e) {
    e.preventDefault();
    if (!novaCategoriaNome.trim()) return;
    try {
      const slug = novaCategoriaSlug.trim() || novaCategoriaNome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oid = getOrganizacaoID(perfil);
      if (!oid) return;
      const { data, error } = await supabase.from("financeiro_categorias").insert({ organizacao_id: oid, slug, nome: novaCategoriaNome, meta_percentual: 0 }).select().single();
      if (error) throw error;
      setCategoriasDb(prev => [...prev, data]);
      setEditingMetas(prev => ({ ...prev, [slug]: 0 }));
      setNovaCategoriaNome(""); setNovaCategoriaSlug("");
    } catch (err) { alert("Erro ao criar categoria: " + err.message); }
  }

  async function salvarMetasCategorias(e) {
    e.preventDefault();
    try {
      const updates = categoriasDb.map(c => ({ ...c, meta_percentual: Number(editingMetas[c.slug] || 0) }));
      const { error } = await supabase.from("financeiro_categorias").upsert(updates, { onConflict: "id" });
      if (error) throw error;
      alert("Metas atualizadas!");
    } catch (err) { alert("Erro ao salvar metas: " + err.message); }
  }

  const abrirModalPagamento = (lancamento) => {
    setLancamentoSelecionado(lancamento);
    const valorRestante = lancamento.valor - lancamento.valor_pago;
    setValorPagamento(valorRestante > 0 ? valorRestante.toFixed(2) : "0");
    setModalPagamento(true);
  };
  
  const abrirDetalhesLab = (lanc) => { setLabSelecionado(lanc); setModalLab(true); };
  const abrirDetalhesContrato = (lanc) => { setContratoSelecionado(lanc); setModalContrato(true); };

  const registrarPagamento = async (e) => {
    e.preventDefault();
    try {
      const valorAdicional = parseFloat(valorPagamento);
      if (valorAdicional <= 0) return alert("Valor deve ser maior que zero");
      const novoValorPago = (lancamentoSelecionado.valor_pago || 0) + valorAdicional;
      const estaPago = novoValorPago >= lancamentoSelecionado.valor;
      const hojeStr = new Date().toISOString().substring(0, 10);
      
      const novoLancamento = { ...lancamentoSelecionado, valor_pago: novoValorPago, pago: estaPago, data_pagamento: estaPago ? hojeStr : lancamentoSelecionado.data_pagamento, percentual_pago: (novoValorPago / lancamentoSelecionado.valor) * 100 };
      setLancamentos(prev => prev.map(l => l.id === lancamentoSelecionado.id && l.origem === lancamentoSelecionado.origem ? novoLancamento : l));
      setModalPagamento(false); setLancamentoSelecionado(null); setValorPagamento("");

      if (lancamentoSelecionado.tabela_origem === 'despesas') {
        await supabase.from('despesas').update({ valor_pago: novoValorPago, pago: estaPago, data_pagamento: hojeStr }).eq('id', lancamentoSelecionado.id);
      } else {
        await supabase.from('contrato_itens').update({ valor_pago: novoValorPago, situacao: estaPago ? 'PAGO' : 'PENDENTE', data_pagamento: estaPago ? hojeStr : null }).eq('id', lancamentoSelecionado.id);
      }
    } catch (error) { alert("Erro ao registrar pagamento: " + error.message); carregarDados(); }
  };

  async function salvar(e) {
    e.preventDefault();
    try {
      const { data: perfil } = await supabase.from("perfis").select("*").eq("id", user.id).single();
      const oid = getOrganizacaoID(perfil);

      const valor = parseFloat(novo.valor);
      const valorPago = novo.pago ? valor : 0;
      const dtPagamento = novo.pago ? novo.data_pagamento || novo.vencimento : null;

      const dadosExtras = {
        nome_loja: novo.nome_loja,
        numero_atendimento: novo.numero_atendimento,
        cpf_cliente: novo.cpf_cliente,
        rg_cliente: novo.rg_cliente,
        nascimento_cliente: novo.nascimento_cliente,
        itens_nota: novo.itens_nota || [],
        url_nota: novo.url_nota, 
        chave_acesso: novo.chave_acesso 
      };

      const payload = {
        descricao: novo.descricao, 
        valor: valor, 
        valor_pago: valorPago, 
        tipo: novo.tipo, 
        categoria: novo.categoria,
        data_vencimento: novo.vencimento, 
        pago: novo.pago,
        data_pagamento: dtPagamento,
        organizacao_id: oid,
        cnpj: novo.cnpj || null,
        forma_pagamento: novo.forma_pagamento,
        dados_extras: dadosExtras 
      };
      
      if (!novo.cnpj) delete payload.cnpj;

      const { data, error } = await supabase.from("despesas").insert(payload).select();
      if (error) throw error;
      if(data && data.length > 0) carregarDados();
      setModalAberto(false);
      setNovo({ 
        descricao: "", valor: "", tipo: "saida", categoria: "geral", vencimento: new Date().toISOString().split("T")[0], forma_pagamento: "pix", cnpj: "", pago: false, data_pagamento: "",
        nome_loja: "", numero_atendimento: "", cpf_cliente: "", rg_cliente: "", nascimento_cliente: "", itens_nota: [], url_nota: "", chave_acesso: ""
      }); 
    } catch (error) { alert("Erro: " + error.message); }
  }

  async function excluir(lancamento) {
    if (!confirm("Excluir este lançamento?")) return;
    try {
      if (lancamento.tabela_origem === 'contrato_itens') return alert("Vá ao módulo de Contratos para excluir esta parcela.");
      setLancamentos(prev => prev.filter(l => l.id !== lancamento.id));
      await supabase.from("despesas").delete().eq("id", lancamento.id);
    } catch (error) { alert("Erro: " + error.message); carregarDados(); }
  }

  const lancamentosFiltrados = lancamentos.filter(l => {
    const matchTexto = l.descricao.toLowerCase().includes(filtroTexto.toLowerCase()) || (l.cnpj && l.cnpj.includes(filtroTexto));
    
    let matchData = true;
    if (dataInicio && dataFim) {
        let dataAlvo = null;
        if (criterioData === 'vencimento') dataAlvo = l.data_vencimento;
        else if (criterioData === 'pagamento') dataAlvo = l.data_pagamento;
        if (!dataAlvo) matchData = false;
        else {
            const dataItem = String(dataAlvo).substring(0, 10);
            matchData = dataItem >= dataInicio && dataItem <= dataFim;
        }
    }

    let matchRapido = true;
    if (filtroRapido === 'receber') matchRapido = l.tipo === 'entrada' && !l.pago;
    if (filtroRapido === 'pagar') matchRapido = l.tipo === 'saida' && !l.pago;
    let matchCategoria = filtroCategoria === 'todas' || l.categoria === filtroCategoria;
    return matchTexto && matchData && matchRapido && matchCategoria;
  });

  const fmtMoeda = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (loading) return <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-emerald-600"/></div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 transition-colors duration-300">
      <Header />
      {showQrScanner && <QRScannerModal onClose={() => setShowQrScanner(false)} onScanSuccess={handleQrSuccess} />}

      {notaParaEmitir && oid && (
        <ModalEmitirNfse
          organizacaoId={oid}
          origem={notaParaEmitir.origem}
          origemId={notaParaEmitir.origemId}
          tomadorInicial={notaParaEmitir.tomador}
          servicoInicial={notaParaEmitir.servico}
          competenciaInicial={notaParaEmitir.competencia}
          contratoVinculado={notaParaEmitir.contratoVinculado}
          onEmitido={() => carregarDados()}
          onClose={() => setNotaParaEmitir(null)}
        />
      )}

      <div className="max-w-7xl mx-auto px-4 pt-16">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
                <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="text-emerald-600"/> Gestão Financeira
                </h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500"/> Atualização em tempo real
                </p>
            </div>
            <div className="flex gap-2 w-full md:w-auto flex-wrap">
                <div className="relative flex-1 md:flex-none">
                  <input type="file" accept="image/*" capture="environment" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" ref={fileInputRef} onChange={handleScanReceipt}/>
                  <button className="w-full md:w-auto bg-slate-800 text-white px-3 md:px-4 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2 hover:bg-black shadow-lg">
                    <Camera size={16}/> <span className="hidden md:inline">OCR (Foto)</span>
                  </button>
                </div>
                <button onClick={() => setShowQrScanner(true)} className="flex-1 md:flex-none bg-blue-600 text-white px-3 md:px-4 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-200">
                    <QrCode size={16}/> <span className="hidden md:inline">Ler QR Code</span> <span className="md:hidden">QR</span>
                </button>
                <button onClick={() => setModalAberto(true)} className="flex-1 md:flex-none bg-emerald-600 text-white px-3 md:px-4 py-2 rounded-lg font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-700 shadow-lg shadow-emerald-200">
                    <Plus size={16}/> <span className="hidden md:inline">Novo Lançamento</span><span className="md:hidden">Novo</span>
                </button>
            </div>
        </div>

        {/* DASHBOARD */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
            <div className="lg:col-span-1 grid grid-cols-1 gap-4">
                {/* Saldo */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 relative overflow-hidden">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Saldo em Caixa</span>
                    <div className={`text-3xl font-black mt-1 ${stats.saldo >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {fmtMoeda(stats.saldo)}
                    </div>
                </div>
                
                {/* API LAB CARD */}
                <div className="bg-purple-50 dark:bg-purple-900/10 p-5 rounded-2xl shadow-sm border border-purple-100 dark:border-purple-800 relative">
                    <span className="text-xs font-bold text-purple-600 uppercase tracking-wider flex items-center gap-1">
                      <Server size={12}/> Receita Laboratório (API)
                    </span>
                    <div className="text-2xl font-black mt-1 text-purple-700 dark:text-purple-400">
                      {fmtMoeda(stats.receitaApi)}
                    </div>
                </div>

                {/* CONTRATOS CARD */}
                <div className="bg-blue-50 dark:bg-blue-900/10 p-5 rounded-2xl shadow-sm border border-blue-100 dark:border-blue-800 relative">
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wider flex items-center gap-1">
                      <Briefcase size={12}/> Receita Contratos
                    </span>
                    <div className="text-2xl font-black mt-1 text-blue-700 dark:text-blue-400">
                      {fmtMoeda(stats.receitaContratos)}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                      <div className="bg-orange-50 dark:bg-orange-900/10 p-4 rounded-2xl shadow-sm border border-orange-100 dark:border-orange-800 relative">
                        <span className="text-[10px] font-bold text-orange-600 uppercase block mb-1">A Pagar</span>
                        <div className="text-lg font-black text-orange-700 dark:text-orange-500">{fmtMoeda(stats.pendentePagar)}</div>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-2xl shadow-sm border border-blue-100 dark:border-blue-800 relative">
                        <span className="text-[10px] font-bold text-blue-600 uppercase block mb-1">A Receber</span>
                        <div className="text-lg font-black text-blue-700 dark:text-blue-500">{fmtMoeda(stats.pendenteReceber)}</div>
                      </div>
                </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
                 {/* Gráfico Categorias */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-slate-700 dark:text-white text-sm flex items-center gap-2">
                      <PieChart size={16}/> Despesas por Categoria
                    </h3>
                    <button onClick={() => setModalCategorias(true)} className="text-xs font-bold text-slate-500 hover:text-emerald-600 flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-50 transition-colors">
                      <Settings size={14}/> Configurar
                    </button>
                  </div>
                  <CategoriaDonut data={categoriaResumo} getCategoriaLabel={getCategoriaLabel} />
                </div>
            </div>

             {/* Gráfico de Exames */}
            <div className="lg:col-span-1">
                <GraficoExames data={dadosExames} />
            </div>
        </div>

        {/* LISTA DE LANÇAMENTOS (TABELA) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-slate-50 dark:bg-slate-800 p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col md:flex-row justify-between gap-4 items-center">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg w-full md:w-auto">
                    <button onClick={() => setFiltroRapido('todos')} className={`flex-1 px-4 py-2 rounded-md text-xs font-bold transition-all ${filtroRapido === 'todos' ? 'bg-white dark:bg-slate-700 shadow text-slate-800 dark:text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}>Todos</button>
                    <button onClick={() => setFiltroRapido('receber')} className={`flex-1 px-4 py-2 rounded-md text-xs font-bold transition-all ${filtroRapido === 'receber' ? 'bg-white dark:bg-slate-700 shadow text-blue-600 dark:text-blue-400' : 'text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'}`}>A Receber</button>
                    <button onClick={() => setFiltroRapido('pagar')} className={`flex-1 px-4 py-2 rounded-md text-xs font-bold transition-all ${filtroRapido === 'pagar' ? 'bg-white dark:bg-slate-700 shadow text-orange-600 dark:text-orange-400' : 'text-slate-400 hover:text-orange-600 dark:hover:text-orange-400'}`}>A Pagar</button>
                </div>
                <div className="relative w-full md:w-auto">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={16}/>
                    <input type="text" value={filtroTexto} onChange={e => setFiltroTexto(e.target.value)} placeholder="Buscar lançamento..." className="pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-emerald-500"/>
                </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/50 px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                    <CalendarDays size={14} /> Período:
                </div>
                <div className="flex items-center gap-2">
                    <input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)}
                        className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none" />
                    <span className="text-slate-300">—</span>
                    <input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)}
                        className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none" />
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 ml-2">
                    <span>Critério:</span>
                    <select value={criterioData} onChange={e => setCriterioData(e.target.value)}
                        className="px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none">
                        <option value="vencimento">Vencimento</option>
                        <option value="pagamento">Pagamento</option>
                    </select>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 ml-2">
                    <Tag size={14} />
                    <select value={filtroCategoria} onChange={e => setFiltroCategoria(e.target.value)}
                        className="px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs outline-none">
                        <option value="todas">Todas as categorias</option>
                        {categorias.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.label}</option>
                        ))}
                    </select>
                </div>
                <button onClick={() => { setDataInicio(primeiroDiaMes); setDataFim(ultimoDiaMes); setFiltroRapido('todos'); setFiltroCategoria('todas'); setFiltroTexto(''); }}
                    className="text-xs font-bold text-purple-600 hover:text-purple-800 hover:bg-purple-50 px-3 py-1.5 rounded-lg transition-colors ml-auto">
                    Limpar Filtros
                </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Descrição / Paciente</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Data</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Valor</th>
                  <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase">Status</th>
                  <th className="p-4 text-right text-xs font-bold text-slate-500 uppercase">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lancamentosFiltrados.map((lanc) => (
                  <tr key={`${lanc.origem}-${lanc.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    
                    <td className="p-4 font-bold text-slate-800 dark:text-slate-200 text-sm max-w-[250px] md:max-w-none whitespace-normal">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-2 text-base">
                          {lanc.origem === 'lab' && <span className="bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded text-[10px] uppercase font-black">API</span>}
                          {lanc.origem === 'contrato' && <span className="bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded text-[10px] uppercase font-black">CONTRATO</span>}
                          
                          {/* AJUSTE: Se for LAB, mostra formatado (Paciente em destaque) */}
                          {lanc.origem === 'lab' ? (
                             <div className="flex flex-col leading-tight">
                                <span className="font-black text-slate-800 dark:text-white">{lanc.lab_paciente || 'Paciente N/A'}</span>
                                <span className="text-[11px] text-slate-500 font-normal mt-0.5">
                                   Atend: <span className="font-mono">{lanc.lab_atendimento_id}</span> • {lanc.payload_json?.nome_loja || 'Matriz'}
                                </span>
                             </div>
                          ) : (
                             lanc.descricao
                          )}
                          
                          {lanc.url_nota && <a href={lanc.url_nota} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-700"><LinkIcon size={12}/></a>}
                        </span>

                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal flex flex-wrap items-center gap-1 mt-1">
                            <Tag size={10}/> {getCategoriaLabel(lanc.categoria)}
                            {lanc.cnpj && <span className="text-[9px] bg-slate-100 px-1 rounded">CNPJ: {lanc.cnpj}</span>}
                            {lanc.chave_acesso && <span className="text-[9px] bg-slate-100 text-slate-500 px-1 rounded flex items-center gap-0.5"><ScanLine size={8}/> NFC-e</span>}
                        </span>
                      </div>
                    </td>

                    <td className="p-4 text-slate-500 text-xs">
                        <div className="flex flex-col">
                            <span>{new Date(lanc.data_vencimento).toLocaleDateString('pt-BR')}</span>
                            {lanc.pago && lanc.data_pagamento && <span className="text-[10px] text-emerald-600">Pago em: {new Date(lanc.data_pagamento).toLocaleDateString('pt-BR')}</span>}
                        </div>
                    </td>
                    
                    <td className="p-4">
                        <div className={`font-black text-sm ${lanc.tipo === 'entrada' ? 'text-emerald-600' : 'text-slate-700 dark:text-slate-300'}`}>
                            {lanc.tipo === 'saida' ? '- ' : '+ '}
                            {fmtMoeda(lanc.valor)}
                        </div>
                        {lanc.valor_pago > 0 && lanc.valor_pago !== lanc.valor && (
                             <span className="text-[10px] text-slate-400 block">Pago: {fmtMoeda(lanc.valor_pago)}</span>
                        )}
                    </td>

                    <td className="p-4">
                        <div className="flex flex-col gap-1">
                          <BadgePagamento metodo={lanc.forma_pagamento} />
                          {lanc.pago ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={10}/> PAGO
                              </span>
                          ) : (
                              <span onClick={() => abrirModalPagamento(lanc)} className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full cursor-pointer hover:bg-orange-100">
                                <XCircle size={10}/> PENDENTE
                              </span>
                          )}
                        </div>
                    </td>

                    <td className="p-4 text-right">
                       <div className="flex items-center justify-end gap-2">
                           {lanc.tipo === 'entrada' && (
                               <button onClick={() => abrirNfse(lanc)} title="Emitir NFS-e" className="text-emerald-500 hover:bg-emerald-50 p-1.5 rounded">
                                 <ReceiptText size={16}/>
                               </button>
                           )}
                           {lanc.origem === 'lab' && (
                               <button onClick={() => abrirDetalhesLab(lanc)} className="text-purple-500 hover:bg-purple-50 p-1.5 rounded">
                                 <Eye size={16}/>
                               </button>
                           )}
                           {lanc.origem === 'contrato' && (
                               <button onClick={() => abrirDetalhesContrato(lanc)} className="text-blue-500 hover:bg-blue-50 p-1.5 rounded">
                                 <Eye size={16}/>
                               </button>
                           )}
                           <button onClick={() => excluir(lanc)} className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-1.5 rounded transition-colors">
                             <Trash2 size={16}/>
                           </button>
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {modalAberto && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-gradient-to-r from-emerald-600 to-emerald-700 p-6 flex items-center justify-between">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Plus size={20}/> Novo Lançamento
              </h2>
              <button onClick={() => setModalAberto(false)} className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors">
                <XIcon size={20}/>
              </button>
            </div>
            
            {ocrLoading && (
              <div className="p-6 flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <Loader2 className="w-12 h-12 animate-spin text-emerald-600"/>
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400">{ocrStatus}</p>
              </div>
            )}

            <form onSubmit={salvar} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Tipo</label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setNovo(prev => ({...prev, tipo: 'entrada'}))} className={`flex-1 py-2 px-4 rounded-lg font-bold text-sm transition-all ${novo.tipo === 'entrada' ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                      <ArrowUpCircle size={16} className="inline mr-1"/> Entrada
                    </button>
                    <button type="button" onClick={() => setNovo(prev => ({...prev, tipo: 'saida'}))} className={`flex-1 py-2 px-4 rounded-lg font-bold text-sm transition-all ${novo.tipo === 'saida' ? 'bg-red-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                      <ArrowDownCircle size={16} className="inline mr-1"/> Saída
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Categoria</label>
                  <select value={novo.categoria} onChange={e => setNovo(prev => ({...prev, categoria: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    {categorias.map(cat => <option key={cat.id} value={cat.id}>{cat.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Descrição</label>
                <input type="text" value={novo.descricao} onChange={e => setNovo(prev => ({...prev, descricao: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" required/>
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Razão Social / Loja</label>
                    <input type="text" value={novo.nome_loja} onChange={e => setNovo(prev => ({...prev, nome_loja: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Cliente (Nome)</label>
                    <input type="text" value={novo.cpf_cliente} onChange={e => setNovo(prev => ({...prev, cpf_cliente: e.target.value}))} placeholder="Nome do Cliente" className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Valor (R$)</label>
                  <input type="number" step="0.01" value={novo.valor} onChange={e => setNovo(prev => ({...prev, valor: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" required/>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Vencimento</label>
                  <input type="date" value={novo.vencimento} onChange={e => setNovo(prev => ({...prev, vencimento: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" required/>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Forma Pagamento</label>
                  <select value={novo.forma_pagamento} onChange={e => setNovo(prev => ({...prev, forma_pagamento: e.target.value}))} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="pix">Pix</option>
                    <option value="dinheiro">Dinheiro</option>
                    <option value="credito">Cartão de Crédito</option>
                    <option value="debito">Cartão de Débito</option>
                    <option value="boleto">Boleto</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">CNPJ (Opcional)</label>
                  <input type="text" value={novo.cnpj} onChange={e => setNovo(prev => ({...prev, cnpj: e.target.value}))} placeholder="00.000.000/0000-00" className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"/>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                <input type="checkbox" checked={novo.pago} onChange={e => setNovo(prev => ({...prev, pago: e.target.checked}))} className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"/>
                <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Marcar como pago agora</label>
              </div>

              {novo.itens_nota && novo.itens_nota.length > 0 && (
                <div className="border border-purple-200 dark:border-purple-900 rounded-lg p-4 bg-purple-50 dark:bg-purple-900/10">
                  <h4 className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase mb-2 flex items-center gap-1">
                    <FileText size={12}/> Itens Detectados (OCR/QR)
                  </h4>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {novo.itens_nota.map((item, i) => (
                      <div key={i} className="text-xs text-slate-600 dark:text-slate-400 flex justify-between border-b border-purple-100 dark:border-purple-800 last:border-0 py-1">
                        <span>• {item.descricao || item.exame}</span>
                        <span className="font-mono">{Number(item.valor || item.preco).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setModalAberto(false)} className="flex-1 px-6 py-3 bg-slate-100 text-slate-600 rounded-lg font-bold hover:bg-slate-200 transition-colors">
                  Cancelar
                </button>

                {/* Itens da Nota (apenas visual, não altera layout principal) */}


                {/* {novo.itens_nota && novo.itens_nota.length > 0 && (
                  <div className="mt-3 border border-slate-200 rounded-lg bg-slate-50 py-2 px-3">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[11px] font-bold text-slate-500 uppercase">
                        Itens da Nota
                      </span>
                      <span className="text-[11px] font-bold text-slate-700">
                        {novo.itens_nota.length} item(s)
                      </span>
                    </div>

                    <div className="max-h-32 overflow-auto pr-1">
                      {novo.itens_nota.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center text-[11px] py-0.5 border-b border-dashed border-slate-200 last:border-0"
                        >
                          <div className="flex-1 pr-2">
                            <span className="font-semibold text-slate-700">
                              {item.qtd || 1}x{" "}
                            </span>
                            <span className="text-slate-600">
                              {item.descricao}
                            </span>
                          </div>
                          <span className="font-semibold text-slate-700">
                            R{"$ "}
                            {Number(item.valor || 0).toLocaleString("pt-BR", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )} */}


                {/* RESUMO ITENS DA NOTA (aparece só quando escaneou) */}
                {novo.itens_nota?.length > 0 && (
                  <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-bold text-emerald-800 flex items-center gap-1">
                        📋 Itens da Nota ({novo.itens_nota.length})
                      </span>
                      <span className="text-sm font-bold text-emerald-700">
                        {fmtMoeda(novo.itens_nota.reduce((total, item) => total + (item.valor * (item.qtd || 1)), 0))}
                      </span>
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {novo.itens_nota.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-xs py-1 px-2 bg-white rounded shadow-sm">
                          <div>
                            <div className="font-semibold text-slate-800">
                              {item.qtd || 1}x {item.descricao}
                            </div>
                            <div className="text-slate-500">R$ {Number(item.valor).toLocaleString('pt-BR', {minimumFractionDigits: 2})} c/u</div>
                          </div>
                          <div className="font-bold text-emerald-600">
                            {fmtMoeda((item.valor || 0) * (item.qtd || 1))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}


                <button type="submit" className="w-full bg-emerald-600 text-white font-bold py-3 rounded-lg shadow-lg">
                  Salvar Lançamento
                </button>


                {/* <button type="submit" className="flex-1 px-6 py-3 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 shadow-lg transition-colors">
                  Salvar Lançamento
                </button> */}
              </div>
            </form>
          </div>
        </div>
      )}

      {modalPagamento && lancamentoSelecionado && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 p-6 rounded-t-2xl">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <DollarSign size={20}/> Registrar Pagamento
              </h2>
            </div>
            <form onSubmit={registrarPagamento} className="p-6 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Lançamento</p>
                <p className="font-bold text-slate-800 dark:text-white">{lancamentoSelecionado.descricao}</p>
                <div className="flex justify-between mt-2 text-sm">
                  <span className="text-slate-500">Valor Total:</span>
                  <span className="font-bold text-slate-800 dark:text-white">{fmtMoeda(lancamentoSelecionado.valor)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Já Pago:</span>
                  <span className="font-bold text-emerald-600">{fmtMoeda(lancamentoSelecionado.valor_pago)}</span>
                </div>
                <div className="flex justify-between text-sm border-t border-slate-200 dark:border-slate-700 mt-2 pt-2">
                  <span className="text-slate-500">Restante:</span>
                  <span className="font-bold text-orange-600">{fmtMoeda(lancamentoSelecionado.valor - lancamentoSelecionado.valor_pago)}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Valor a Pagar (R$)</label>
                <input type="number" step="0.01" value={valorPagamento} onChange={e => setValorPagamento(e.target.value)} className="w-full px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500" required/>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setModalPagamento(false)} className="flex-1 px-6 py-3 bg-slate-100 text-slate-600 rounded-lg font-bold hover:bg-slate-200 transition-colors">
                  Cancelar
                </button>
                <button type="submit" className="flex-1 px-6 py-3 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 shadow-lg transition-colors">
                  Confirmar Pagamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalLab && labSelecionado && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
            <button onClick={() => setModalLab(false)} className="absolute top-4 right-4 z-10 text-white bg-black/20 hover:bg-red-500 p-2 rounded-full transition-colors"><XIcon size={20}/></button>
            
            <div className="sticky top-0 bg-gradient-to-r from-purple-600 to-purple-800 p-6 flex items-center justify-between">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Server size={20}/> Detalhes Integração Laboratório
              </h2>
            </div>

            <div className="p-6 space-y-6">
              {/* --- DADOS DO CLIENTE E ATENDIMENTO --- */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Card Paciente */}
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700">
                      <h4 className="text-xs font-bold text-slate-400 uppercase mb-2 flex items-center gap-2"><User size={14}/> Dados do Paciente</h4>
                      <p className="text-lg font-bold text-slate-800 dark:text-white mb-2">{labSelecionado.lab_paciente}</p>
                      
                      <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <p><span className="font-semibold">CPF:</span> {labSelecionado.payload_json?.cpf_cliente || 'Não informado'}</p>
                          <p><span className="font-semibold">RG:</span> {labSelecionado.payload_json?.rg_cliente || 'Não informado'}</p>
                          <p><span className="font-semibold">Nascimento:</span> {labSelecionado.payload_json?.nascimento_cliente ? new Date(labSelecionado.payload_json.nascimento_cliente).toLocaleDateString('pt-BR') : 'Não informado'}</p>
                      </div>
                  </div>

                  {/* Card Atendimento */}
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700">
                      <h4 className="text-xs font-bold text-slate-400 uppercase mb-2 flex items-center gap-2"><ClipboardList size={14}/> Dados do Atendimento</h4>
                      <p className="text-lg font-bold text-purple-600 mb-2">{labSelecionado.lab_atendimento_id}</p>
                      
                      <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <p><span className="font-semibold">Loja/Unidade:</span> {labSelecionado.payload_json?.nome_loja || 'Matriz'}</p>
                          <p><span className="font-semibold">Data:</span> {new Date(labSelecionado.data_vencimento).toLocaleDateString('pt-BR')}</p>
                          <p><span className="font-semibold">Convênio:</span> Particular (Via API)</p>
                      </div>
                  </div>
              </div>

              {/* LISTA DE EXAMES */}
              {labSelecionado.lab_itens && labSelecionado.lab_itens.length > 0 && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-0 overflow-hidden">
                  <div className="bg-slate-100 dark:bg-slate-800 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
                      <h4 className="text-sm font-bold text-slate-700 dark:text-white flex items-center gap-2">
                        <FileText size={16}/> Exames Realizados ({labSelecionado.lab_itens.length})
                      </h4>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {labSelecionado.lab_itens.map((item, i) => (
                      <div key={i} className="flex justify-between items-center p-3 border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors last:border-0">
                        <span className="font-medium text-sm text-slate-700 dark:text-slate-300">{item.exame}</span>
                        <span className="font-bold text-sm text-emerald-600">{Number(item.preco).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</span>
                      </div>
                    ))}
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800 px-4 py-3 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                      <span className="text-xs font-bold text-slate-500 uppercase">Total dos Exames</span>
                      <span className="font-black text-lg text-slate-800 dark:text-white">{fmtMoeda(labSelecionado.valor)}</span>
                  </div>
                </div>
              )}

              {/* DEBUG JSON (EXPANSÍVEL) */}
              <details className="group">
                  <summary className="cursor-pointer text-xs font-bold text-slate-400 hover:text-purple-500 flex items-center gap-1 select-none">
                      <Hash size={12}/> Ver Payload JSON Completo
                  </summary>
                  <div className="mt-2 border border-slate-200 dark:border-slate-700 rounded-lg p-3 bg-slate-50 dark:bg-slate-900 overflow-hidden">
                    <pre className="text-[10px] text-slate-600 dark:text-slate-400 overflow-auto max-h-48 font-mono">
                        {JSON.stringify(labSelecionado.payload_json, null, 2)}
                    </pre>
                  </div>
              </details>

              <button onClick={() => setModalLab(false)} className="w-full px-6 py-3 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-white rounded-lg font-bold hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors">
                Fechar Detalhes
              </button>
            </div>
          </div>
        </div>
      )}

      {modalContrato && contratoSelecionado && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg p-6 relative">
            <button onClick={() => { setModalContrato(false); setContratoSelecionado(null); }} className="absolute top-4 right-4 text-slate-400 hover:text-red-500 transition-colors"><XIcon size={20} /></button>
            
            <div className="flex items-center gap-3 mb-6 border-b border-slate-100 dark:border-slate-800 pb-4">
               <div className="bg-blue-100 text-blue-600 p-3 rounded-xl"><Briefcase size={24}/></div>
               <div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-white">Detalhes do Contrato</h3>
                  <p className="text-sm text-slate-500">Informações da parcela e cliente</p>
               </div>
            </div>
            
            <div className="space-y-4">
               <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Cliente / Contratante</p>
                  <p className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                     <User size={18} className="text-blue-500"/>
                     {contratoSelecionado.contrato_info?.cliente || "Cliente Não Identificado"}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 pl-6">
                     CPF/CNPJ: {contratoSelecionado.contrato_info?.cpf_cnpj || "N/A"}
                  </p>
               </div>
               
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">Vencimento</p>
                      <p className="font-bold text-slate-700 dark:text-slate-200">
                         {new Date(contratoSelecionado.data_vencimento).toLocaleDateString('pt-BR')}
                      </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">Valor</p>
                      <p className="font-bold text-emerald-600">
                         {fmtMoeda(contratoSelecionado.valor)}
                      </p>
                  </div>
               </div>

               <div className="text-center pt-2">
                   <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${contratoSelecionado.pago ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700"}`}>
                      {contratoSelecionado.pago ? <><CheckCircle2 size={12}/> Parcela Paga</> : <><XCircle size={12}/> Pagamento Pendente</>}
                   </span>
               </div>
            </div>
          </div>
        </div>
      )}

      {modalCategorias && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-gradient-to-r from-indigo-600 to-indigo-700 p-6 flex items-center justify-between">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Settings size={20}/> Gerenciar Categorias
              </h2>
              <button onClick={() => setModalCategorias(false)} className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors">
                <XIcon size={20}/>
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <form onSubmit={criarCategoria} className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 bg-slate-50 dark:bg-slate-800">
                <h3 className="font-bold text-slate-700 dark:text-white mb-4">Nova Categoria</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" value={novaCategoriaNome} onChange={e => setNovaCategoriaNome(e.target.value)} placeholder="Nome da categoria" className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
                  <input type="text" value={novaCategoriaSlug} onChange={e => setNovaCategoriaSlug(e.target.value)} placeholder="Slug (opcional)" className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
                </div>
                <button type="submit" className="mt-3 w-full px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 transition-colors">
                  Criar Categoria
                </button>
              </form>

              <form onSubmit={salvarMetasCategorias} className="space-y-3">
                <h3 className="font-bold text-slate-700 dark:text-white">Metas de Despesas (%)</h3>
                {categorias.map(cat => (
                  <div key={cat.id} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <span className="flex-1 font-medium text-slate-700 dark:text-slate-300">{cat.label}</span>
                    <input type="number" step="0.1" value={editingMetas[cat.id] ?? ""} onChange={e => setEditingMetas(prev => ({...prev, [cat.id]: e.target.value}))} placeholder="0" className="w-20 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
                    <span className="text-slate-500 text-sm">%</span>
                  </div>
                ))}
                <button type="submit" className="w-full px-6 py-3 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 shadow-lg transition-colors">
                  Salvar Metas
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
