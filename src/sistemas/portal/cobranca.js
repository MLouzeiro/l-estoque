// Cobrança dos assinantes (046): regras puras do painel do Super Admin, do aviso na tela
// do cliente e da página de planos. Sem acesso ao banco.
import { calcularMensalidade } from "./precificacao";

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const DIA = 86400000;

/** Planos vendidos na página de contratação (preços vêm do banco; aqui o texto e a ordem). */
export const PLANOS_VENDA = [
  { slug: "estoque", nome: "Estoque", publico: "Para quem só precisa controlar produtos", valor: 49.9,
    itens: ["Entradas e saídas com histórico", "Inventário e validade", "Fornecedores e lista de compra"] },
  { slug: "financeiro", nome: "Financeiro", publico: "Contas, caixa e saúde da empresa", valor: 59.9,
    itens: ["Contas a pagar e receber", "Conciliação bancária", "Importar débitos e IR"] },
  { slug: "varejo", nome: "Varejo", publico: "Caixa (PDV) + Estoque", valor: 89.9,
    itens: ["Frente de caixa com troco e Pix", "Abertura e fechamento de caixa", "Tudo do plano Estoque"] },
  { slug: "food", nome: "Food", publico: "Lanchonete, pizzaria, confeitaria + Financeiro", valor: 149.9, destaque: true,
    itens: ["Caixa, cozinha, mesas e delivery", "Catálogo online e QR da mesa", "Financeiro incluso"] },
  { slug: "completo", nome: "Completo", publico: "Todos os módulos", valor: 229.9,
    itens: ["Food + Varejo + Financeiro", "CRM, contratos e ordens de serviço", "Notas fiscais"] },
];

/** Data ISO (AAAA-MM-DD) → Date à meia-noite UTC, sem fuso. */
function data(iso) {
  if (!iso) return null;
  const [a, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!a || !m || !d) return null;
  return new Date(Date.UTC(a, m - 1, d));
}
const iso = (dt) => dt.toISOString().slice(0, 10);

export function diasEntre(deISO, ateISO) {
  const a = data(deISO);
  const b = data(ateISO);
  if (!a || !b) return 0;
  return Math.round((b - a) / DIA);
}

/** Hoje em Brasília (AAAA-MM-DD). */
export function hojeBrasilia(agora = new Date()) {
  return new Date(agora.getTime() - 3 * 3600000).toISOString().slice(0, 10);
}

/** Primeiro dia do mês da data. */
export function competenciaDe(isoData) {
  return `${String(isoData).slice(0, 7)}-01`;
}

/** Vencimento no mês da competência, no dia escolhido (1 a 28). */
export function vencimentoNoMes(competencia, dia = 10) {
  const d = Math.min(28, Math.max(1, Math.floor(Number(dia) || 10)));
  return `${String(competencia).slice(0, 7)}-${String(d).padStart(2, "0")}`;
}

export function rotuloCompetencia(competencia) {
  const d = data(competencia);
  if (!d) return "";
  return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * Situação da mensalidade para cor e filtro.
 * paga | cancelada | atrasada | bloqueada | vence_hoje | vence_logo | aberta
 */
export function situacaoMensalidade(m, { hoje, diasAviso = 5, diasBloqueio = 10 } = {}) {
  if (!m) return { id: "aberta", dias: 0 };
  if (m.status === "paga") return { id: "paga", dias: 0 };
  if (m.status === "cancelada") return { id: "cancelada", dias: 0 };
  const falta = diasEntre(hoje, m.vencimento);
  if (falta < 0) {
    const atraso = -falta;
    return { id: atraso >= diasBloqueio ? "bloqueada" : "atrasada", dias: atraso };
  }
  if (falta === 0) return { id: "vence_hoje", dias: 0 };
  if (falta <= diasAviso) return { id: "vence_logo", dias: falta };
  return { id: "aberta", dias: falta };
}

export function textoSituacao(s, m = null) {
  switch (s.id) {
    case "paga": return m?.pago_em ? `Paga ${formatarData(m.pago_em)}${m.forma ? ` · ${rotuloForma(m.forma)}` : ""}` : "Paga";
    case "cancelada": return "Cancelada";
    case "bloqueada": return `Bloqueada · ${s.dias} dias`;
    case "atrasada": return `Atrasada · ${s.dias} ${s.dias === 1 ? "dia" : "dias"}`;
    case "vence_hoje": return "Vence hoje";
    case "vence_logo": return `Vence em ${s.dias} ${s.dias === 1 ? "dia" : "dias"}`;
    default: return `Vence ${m?.vencimento ? formatarData(m.vencimento) : ""}`.trim();
  }
}

export const FORMAS_PAGAMENTO = [
  { id: "pix", label: "Pix" },
  { id: "dinheiro", label: "Dinheiro" },
  { id: "transferencia", label: "Transferência" },
  { id: "cartao", label: "Cartão" },
  { id: "boleto", label: "Boleto" },
  { id: "outro", label: "Outro" },
];
export const rotuloForma = (f) => FORMAS_PAGAMENTO.find((x) => x.id === f)?.label || f || "";

export function formatarData(isoData) {
  const d = data(isoData);
  return d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }) : "";
}

/** Empresa em teste grátis agora (trial_fim inclusive). */
export function emTeste(empresa, hoje) {
  return !!empresa?.trial_fim && diasEntre(hoje, empresa.trial_fim) >= 0;
}

/** Números do topo do painel de cobrança. */
export function resumoCobranca({ empresas = [], mensalidades = [], hoje, diasAviso = 5, diasBloqueio = 10, competencia } = {}) {
  const comp = competencia || competenciaDe(hoje);
  const doMes = mensalidades.filter((m) => m.competencia === comp && m.status !== "cancelada");
  const previsto = r2(doMes.reduce((s, m) => s + Number(m.valor || 0), 0));
  const recebido = r2(doMes.filter((m) => m.status === "paga").reduce((s, m) => s + Number(m.valor_pago ?? m.valor ?? 0), 0));
  const ativas = empresas.filter((e) => e.ativo !== false);
  const emTesteLista = ativas.filter((e) => emTeste(e, hoje));
  const teste7 = emTesteLista.filter((e) => diasEntre(hoje, e.trial_fim) <= 7).length;

  // situação de cada empresa pela pior mensalidade em aberto
  const porEmpresa = new Map();
  for (const m of mensalidades) {
    if (m.status !== "aberta") continue;
    const s = situacaoMensalidade(m, { hoje, diasAviso, diasBloqueio });
    const atual = porEmpresa.get(m.organizacao_id);
    const peso = { bloqueada: 4, atrasada: 3, vence_hoje: 2, vence_logo: 1, aberta: 0 }[s.id] ?? 0;
    if (!atual || peso > atual.peso) porEmpresa.set(m.organizacao_id, { ...s, peso, valor: Number(m.valor || 0) });
  }
  const pagantes = new Set(mensalidades.filter((m) => m.status === "paga").map((m) => m.organizacao_id));
  const assinantes = ativas.filter((e) => !emTeste(e, hoje) && (pagantes.has(e.id) || porEmpresa.has(e.id)));
  let emDia = 0, venceLogo = 0, atrasadas = 0, bloqueadas = 0, valorAtraso = 0;
  for (const e of assinantes) {
    const s = porEmpresa.get(e.id);
    if (!s || s.id === "aberta") emDia++;
    else if (s.id === "vence_logo" || s.id === "vence_hoje") { emDia++; venceLogo++; }
    else { atrasadas++; valorAtraso += s.valor; if (s.id === "bloqueada") bloqueadas++; }
  }
  return {
    competencia: comp,
    previsto,
    recebido,
    falta: r2(previsto - recebido),
    assinantes: assinantes.length,
    emTeste: emTesteLista.length,
    testeAcabaSemana: teste7,
    emDia,
    venceLogo,
    atrasadas,
    bloqueadas,
    valorAtraso: r2(valorAtraso),
    percentualEmDia: assinantes.length ? Math.round((emDia / assinantes.length) * 100) : 0,
  };
}

/** Rankings: quem mais pagou (12 meses) e quem é mais pontual. */
export function rankingsCobranca(mensalidades = [], empresas = [], { hoje, limite = 5 } = {}) {
  const nome = new Map(empresas.map((e) => [e.id, e.nome]));
  const desde = iso(new Date(data(hoje) - 365 * DIA));
  const total = new Map();
  const pont = new Map();
  for (const m of mensalidades) {
    if (m.status !== "paga") continue;
    if (m.pago_em && m.pago_em >= desde) total.set(m.organizacao_id, r2((total.get(m.organizacao_id) || 0) + Number(m.valor_pago ?? m.valor ?? 0)));
    const p = pont.get(m.organizacao_id) || { emDia: 0, total: 0 };
    p.total++;
    if (m.pago_em && m.pago_em <= m.vencimento) p.emDia++;
    pont.set(m.organizacao_id, p);
  }
  const maisPagam = [...total.entries()].map(([id, valor]) => ({ id, nome: nome.get(id) || "Empresa", valor }))
    .sort((a, b) => b.valor - a.valor).slice(0, limite);
  const pontuais = [...pont.entries()].filter(([, p]) => p.total >= 2)
    .map(([id, p]) => ({ id, nome: nome.get(id) || "Empresa", ...p, taxa: p.emDia / p.total }))
    .sort((a, b) => b.taxa - a.taxa || b.total - a.total).slice(0, limite);
  return { maisPagam, pontuais };
}

/**
 * Itens para "Gerar mensalidades do mês": empresas ativas fora do teste, sem mensalidade
 * nesse mês e com valor > 0 (pacote + avulsos, ou valor fixo negociado).
 */
export function itensParaGerar({ empresas = [], planos = [], precos = [], mensalidades = [], competencia, diaVencimento = 10 } = {}) {
  const venc = vencimentoNoMes(competencia, diaVencimento);
  const ja = new Set(mensalidades.filter((m) => m.competencia === competencia).map((m) => m.organizacao_id));
  const planoDe = new Map(planos.map((p) => [p.id, p]));
  const itens = [];
  for (const e of empresas) {
    if (e.ativo === false || ja.has(e.id)) continue;
    if (String(e.status_assinatura || "").startsWith("cancel")) continue;
    if (e.trial_fim && diasEntre(venc, e.trial_fim) >= 0) continue; // ainda em teste no vencimento
    const plano = planoDe.get(e.plano_id) || null;
    const { total } = calcularMensalidade({ plano, modulos: e.modulos || [], precos, valorFixo: e.valor_mensal_fixo });
    if (!(total > 0)) continue;
    itens.push({ organizacao_id: e.id, nome: e.nome, valor: r2(total), vencimento: venc, descricao: `Mensalidade ${rotuloCompetencia(competencia)}${plano ? ` · ${plano.nome}` : ""}` });
  }
  return itens;
}

/**
 * Aviso no topo das telas do cliente, a partir de minha_cobranca().
 * Retorna null quando não há nada a mostrar.
 */
export function avisoMensalidade(info) {
  if (!info || !Array.isArray(info.abertas)) return null;
  if (info.bloqueado) return { nivel: "bloqueio", atraso: info.atraso_dias };
  if (!info.admin) return null;
  const hoje = info.hoje;
  const ordenadas = [...info.abertas].sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)));
  const m = ordenadas[0];
  if (!m) return null;
  const s = situacaoMensalidade(m, { hoje, diasAviso: info.dias_aviso ?? 5, diasBloqueio: info.dias_bloqueio ?? 10 });
  const total = r2(ordenadas.filter((x) => diasEntre(hoje, x.vencimento) <= (info.dias_aviso ?? 5)).reduce((t, x) => t + Number(x.valor || 0), 0));
  if (s.id === "atrasada") {
    const resta = Math.max(0, (info.dias_bloqueio ?? 10) - s.dias);
    return { nivel: "atraso", mensalidade: m, total, dias: s.dias, diasParaBloqueio: resta, dispensavel: false };
  }
  if (s.id === "vence_hoje") return { nivel: "hoje", mensalidade: m, total, dias: 0, dispensavel: true };
  if (s.id === "vence_logo") return { nivel: "aviso", mensalidade: m, total, dias: s.dias, dispensavel: true };
  return null;
}

/** Mensagem de WhatsApp de lembrete para o cliente. */
export function mensagemLembrete({ empresa, mensalidade, situacao }) {
  const valor = Number(mensalidade?.valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const venc = formatarData(mensalidade?.vencimento);
  const base = `Olá! Aqui é do L-Sistema. A mensalidade da ${empresa || "sua empresa"} (${valor})`;
  if (situacao?.id === "atrasada" || situacao?.id === "bloqueada") {
    return `${base} venceu em ${venc} e está em aberto há ${situacao.dias} dias. Pode pagar pelo Pix que aparece no sistema, ou me avise se já pagou.`;
  }
  return `${base} vence em ${venc}. O Pix para pagamento aparece no sistema, em Minha assinatura. Obrigado!`;
}

/** Link wa.me com DDI 55 quando faltar. */
export function linkWhatsApp(telefone, texto) {
  let n = String(telefone || "").replace(/\D/g, "");
  if (!n) return "";
  if (n.length <= 11) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto || "")}`;
}

/** Valida o formulário de cadastro sozinho (antes de criar a conta). */
export function validarCadastroAssinatura(f = {}, { logado = false } = {}) {
  const erros = {};
  if (!logado && String(f.nome || "").trim().length < 2) erros.nome = "Informe seu nome.";
  if (!logado && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.email || "").trim())) erros.email = "E-mail inválido.";
  if (String(f.empresa || "").trim().length < 2) erros.empresa = "Informe o nome da empresa.";
  const doc = String(f.documento || "").replace(/\D/g, "");
  if (doc && doc.length !== 11 && doc.length !== 14) erros.documento = "CPF (11) ou CNPJ (14 números).";
  const tel = String(f.telefone || "").replace(/\D/g, "");
  if (tel.length < 10) erros.telefone = "WhatsApp com DDD.";
  if (!logado && String(f.senha || "").length < 8) erros.senha = "A senha precisa de pelo menos 8 caracteres.";
  if (!PLANOS_VENDA.some((p) => p.slug === f.plano)) erros.plano = "Escolha um plano.";
  return erros;
}
