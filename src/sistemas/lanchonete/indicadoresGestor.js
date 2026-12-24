// Indicadores do gestor (food service). Funções puras, sem Supabase.
// Entrada: vendas (com venda_itens) e eventos de status (venda_eventos tipo "status_atualizado").
// Datas agrupadas no horário de Brasília.
import { labelModalidade } from "./foodConfig";

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const DIA = 86400000;
const TZ = "America/Sao_Paulo";

const fmtDia = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHora = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" });

/** "YYYY-MM-DD" em Brasília. */
export function diaBrasilia(data) {
  const d = data instanceof Date ? data : new Date(data);
  return Number.isNaN(d.getTime()) ? null : fmtDia.format(d);
}
function horaBrasilia(data) {
  const d = new Date(data);
  return Number.isNaN(d.getTime()) ? null : Number(fmtHora.format(d)) % 24;
}
function somarDias(iso, n) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d) + n * DIA).toISOString().slice(0, 10);
}

const cancelada = (v) => ["cancelada", "cancelado"].includes(v?.status) || v?.status_operacional === "cancelado";
const paga = (v) => !cancelada(v) && (v?.pagamento_status === "pago" || (!v?.pagamento_status && v?.status === "concluida"));
const dataVenda = (v) => v?.pagamento_confirmado_em || v?.data_venda || v?.created_at;

export function grupoForma(forma) {
  const f = String(forma || "").toLowerCase();
  if (f === "dinheiro" || f === "especie") return "dinheiro";
  if (f === "pix") return "pix";
  if (["debito", "credito", "cartao", "cartao_credito", "cartao_debito"].includes(f)) return "cartao";
  return "outros";
}
const ROTULO_FORMA = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão", outros: "Outros" };

function canal(v) {
  if (v?.origem === "online") return v?.mesa_ref || v?.modalidade === "mesa" ? "QR da mesa" : "Catálogo online";
  return "Balcão / PDV";
}

function variacao(atual, anterior) {
  if (!anterior) return null; // sem base de comparação
  return Math.round(((atual - anterior) / anterior) * 100);
}

function resumoPeriodo(lista) {
  const faturamento = r2(lista.reduce((s, v) => s + (Number(v.total) || 0), 0));
  return { faturamento, pedidos: lista.length, ticket: lista.length ? r2(faturamento / lista.length) : 0 };
}

function agrupar(lista, chave, rotulo = (k) => k) {
  const mapa = new Map();
  for (const v of lista) {
    const k = chave(v);
    const atual = mapa.get(k) || { id: k, label: rotulo(k), pedidos: 0, valor: 0 };
    atual.pedidos += 1;
    atual.valor = r2(atual.valor + (Number(v.total) || 0));
    mapa.set(k, atual);
  }
  const total = lista.reduce((s, v) => s + (Number(v.total) || 0), 0);
  return [...mapa.values()]
    .map((x) => ({ ...x, percentual: total ? Math.round((x.valor / total) * 100) : 0 }))
    .sort((a, b) => b.valor - a.valor);
}

/** Minutos entre começar o preparo e ficar pronto, por venda (usa o primeiro evento de cada status). */
export function temposCozinha(eventos = [], vendasPorId = new Map()) {
  const porVenda = new Map();
  const ordenados = [...eventos].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  for (const e of ordenados) {
    const novo = e?.dados?.status_novo;
    if (!novo) continue;
    const reg = porVenda.get(e.venda_id) || {};
    if (novo === "em_preparo" && !reg.inicio) reg.inicio = e.created_at;
    if (novo === "pronto" && !reg.pronto) reg.pronto = e.created_at;
    porVenda.set(e.venda_id, reg);
  }
  const tempos = [];
  for (const [id, reg] of porVenda) {
    if (!reg.pronto) continue;
    // Pedido que já nasce em preparo (balcão, mesa) não tem evento de início: conta da criação.
    const inicio = reg.inicio || vendasPorId.get(id)?.created_at;
    if (!inicio) continue;
    const min = (new Date(reg.pronto) - new Date(inicio)) / 60000;
    if (min >= 0 && min <= 240) tempos.push(min);
  }
  return tempos;
}

/**
 * Painel do gestor.
 * @param {Array} vendas  vendas desde o início do mês anterior ou dos últimos 14 dias (o que vier antes)
 * @param {Array} eventos eventos "status_atualizado" dos últimos 7 dias
 * @param {Date}  agora
 */
export function calcularIndicadores(vendas = [], eventos = [], agora = new Date()) {
  const hoje = diaBrasilia(agora);
  const ini7 = somarDias(hoje, -6);
  const ini14 = somarDias(hoje, -13);
  const mesmoDiaSemanaPassada = somarDias(hoje, -7);
  const inicioMes = `${hoje.slice(0, 7)}-01`;

  const comDia = vendas.map((v) => ({ v, dia: diaBrasilia(dataVenda(v)) })).filter((x) => x.dia);
  const pagas = comDia.filter((x) => paga(x.v));
  const entre = (lista, de, ate) => lista.filter((x) => x.dia >= de && x.dia <= ate).map((x) => x.v);

  const hojeL = entre(pagas, hoje, hoje);
  const semanaPassadaDia = entre(pagas, mesmoDiaSemanaPassada, mesmoDiaSemanaPassada);
  const sem7 = entre(pagas, ini7, hoje);
  const sem7Ant = entre(pagas, ini14, somarDias(ini7, -1));
  const mes = entre(pagas, inicioMes, hoje);

  const rHoje = resumoPeriodo(hojeL);
  const rSemPassDia = resumoPeriodo(semanaPassadaDia);
  const r7 = resumoPeriodo(sem7);
  const r7Ant = resumoPeriodo(sem7Ant);

  // Mais vendidos (7 dias)
  const itens = new Map();
  for (const v of sem7) {
    for (const it of v.venda_itens || []) {
      const nome = String(it.nome_produto || "Item").trim();
      const atual = itens.get(nome) || { nome, qtd: 0, valor: 0 };
      atual.qtd += Number(it.qtd ?? it.quantidade) || 0;
      atual.valor = r2(atual.valor + (Number(it.subtotal) || 0));
      itens.set(nome, atual);
    }
  }
  const maisVendidos = [...itens.values()].sort((a, b) => b.qtd - a.qtd || b.valor - a.valor).slice(0, 5);

  // Horários (7 dias): pedidos por hora
  const porHora = Array.from({ length: 24 }, (_, h) => ({ hora: h, pedidos: 0, valor: 0 }));
  for (const v of sem7) {
    const h = horaBrasilia(v.created_at || dataVenda(v));
    if (h === null) continue;
    porHora[h].pedidos += 1;
    porHora[h].valor = r2(porHora[h].valor + (Number(v.total) || 0));
  }
  const pico = porHora.reduce((m, x) => (x.pedidos > m.pedidos ? x : m), { hora: null, pedidos: 0 });

  // Cancelados (7 dias)
  const cancel7 = comDia.filter((x) => cancelada(x.v) && x.dia >= ini7 && x.dia <= hoje).map((x) => x.v);

  // Cozinha (7 dias)
  const vendasPorId = new Map(vendas.map((v) => [v.id, v]));
  const tempos = temposCozinha(eventos, vendasPorId);
  const cozinha = tempos.length
    ? {
      pedidos: tempos.length,
      mediaMin: Math.round(tempos.reduce((s, t) => s + t, 0) / tempos.length),
      acima20: Math.round((tempos.filter((t) => t > 20).length / tempos.length) * 100),
    }
    : null;

  // Pedidos em aberto agora (não pagos ou na fila da cozinha)
  const abertos = vendas.filter((v) => !cancelada(v) && !["finalizado", "entregue"].includes(v.status_operacional)
    && (v.pagamento_status !== "pago" || ["aguardando_confirmacao", "em_preparo", "pronto", "em_entrega"].includes(v.status_operacional)));

  return {
    hoje: { ...rHoje, variacao: variacao(rHoje.faturamento, rSemPassDia.faturamento), base: rSemPassDia.faturamento },
    semana: { ...r7, variacao: variacao(r7.faturamento, r7Ant.faturamento), anterior: r7Ant.faturamento },
    mes: resumoPeriodo(mes),
    canais: agrupar(sem7, canal),
    modalidades: agrupar(sem7, (v) => v.modalidade || "pdv", (k) => labelModalidade(k) || "Venda direta"),
    formas: agrupar(sem7, (v) => grupoForma(v.forma_pagamento || v.pagamento), (k) => ROTULO_FORMA[k] || k),
    maisVendidos,
    porHora,
    pico: pico.pedidos ? { hora: pico.hora, pedidos: pico.pedidos } : null,
    cancelados: { pedidos: cancel7.length, valor: r2(cancel7.reduce((s, v) => s + (Number(v.total) || 0), 0)) },
    cozinha,
    abertos: abertos.length,
  };
}

/** Desde quando buscar vendas: o que vier antes entre o início do mês e 13 dias atrás (Brasília). */
export function inicioBuscaIndicadores(agora = new Date()) {
  const hoje = diaBrasilia(agora);
  const a = `${hoje.slice(0, 7)}-01`;
  const b = somarDias(hoje, -13);
  const dia = a < b ? a : b;
  // meia-noite de Brasília (UTC-3) em ISO
  return new Date(`${dia}T03:00:00.000Z`).toISOString();
}
