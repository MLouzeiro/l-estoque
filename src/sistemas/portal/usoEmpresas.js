// Painel de uso das empresas (Super Admin). Funções puras, sem Supabase.
// Entrada: lista de empresas (organizacoes) + retorno da RPC admin_uso_empresas (migration 038).

import { hojeBrasilia, situacaoTeste } from "../../core/periodoTeste";

const DIA = 86400000;

/** Fonte de atividade -> módulo contratado e rótulo. */
export const FONTES_USO = {
  vendas_pdv: { modulo: "pdv", label: "Vendas no PDV" },
  pedidos_online: { modulo: "catalogo", label: "Pedidos do catálogo" },
  mesas: { modulo: "catalogo", label: "Mesas cadastradas" },
  produtos: { modulo: "estoque", label: "Produtos cadastrados" },
  estoque: { modulo: "estoque", label: "Movimentos de estoque" },
  financeiro: { modulo: "financeiro", label: "Baixas no Financeiro" },
  despesas: { modulo: "financeiro", label: "Despesas lançadas" },
  conciliacao: { modulo: "financeiro", label: "Conciliações bancárias" },
  notas: { modulo: "financeiro", label: "Notas fiscais" },
  crm: { modulo: "crm", label: "Oportunidades no CRM" },
  crm_tarefas: { modulo: "crm", label: "Tarefas no CRM" },
  crm_clientes: { modulo: "crm", label: "Clientes no CRM" },
  contratos: { modulo: "contratos", label: "Contratos" },
  ordens_servico: { modulo: "ordens_servico", label: "Ordens de serviço" },
};

export const ROTULO_MODULO_USO = {
  pdv: "PDV",
  catalogo: "Catálogo, Mesas & Cozinha",
  estoque: "Produtos & Estoque",
  financeiro: "Financeiro",
  crm: "CRM",
  contratos: "Contratos",
  ordens_servico: "Ordens de Serviço",
};

/** Módulos que deixam rastro de uso (Dashboard e Relatórios só leem dados). */
export const MODULOS_RASTREAVEIS = [...new Set(Object.values(FONTES_USO).map((f) => f.modulo))];

export const SITUACOES_USO = {
  ativa: { label: "Ativa", cor: "green", ordem: 5 },
  nova: { label: "Em implantação", cor: "blue", ordem: 4 },
  esfriando: { label: "Esfriando", cor: "amber", ordem: 3 },
  em_risco: { label: "Em risco", cor: "red", ordem: 2 },
  parada: { label: "Parou de usar", cor: "red", ordem: 1 },
  nunca_usou: { label: "Nunca usou", cor: "red", ordem: 0 },
};

export const NIVEIS_ALERTA_USO = ["critico", "alto", "medio", "info", "oportunidade"];
export const ROTULO_NIVEL_USO = {
  critico: "Crítico",
  alto: "Alto",
  medio: "Médio",
  info: "Acompanhar",
  oportunidade: "Oportunidade",
};

/** Playbook: o que fazer em cada situação. */
export const ESTRATEGIAS = {
  parada: [
    "Ligue ou mande WhatsApp hoje perguntando o motivo, sem falar de cobrança na primeira conversa.",
    "Ofereça 30 minutos de sessão online para retomar o uso do módulo principal.",
    "Confira se houve erro, bloqueio ou troca de funcionário que usava o sistema.",
    "Se for sazonal (férias, reforma), combine uma pausa com data de volta em vez de perder o cliente.",
    "Registre o motivo da parada para corrigir no produto o que se repetir.",
  ],
  em_risco: [
    "Contato proativo esta semana: pergunte o que ficou difícil e mostre um atalho que resolva.",
    "Envie o guia da Autoajuda do módulo que a empresa mais usava.",
    "Proponha uma meta simples para a semana (ex.: lançar as vendas do dia no PDV).",
  ],
  esfriando: [
    "Mande uma mensagem curta com uma dica do módulo mais usado por ela.",
    "Mostre uma novidade recente (ex.: sinal da encomenda, conciliação bancária) que se aplique ao negócio.",
  ],
  nunca_usou: [
    "Faça a implantação assistida: cadastre junto os 10 primeiros produtos e a primeira venda.",
    "Confirme se o dono recebeu o acesso e consegue entrar (senha, e-mail certo).",
    "Defina um responsável na empresa e combine um retorno em 3 dias.",
  ],
  nova: [
    "Acompanhe a implantação: contato no dia 1, no dia 3 e no dia 7.",
    "Garanta a primeira venda ou o primeiro lançamento ainda na primeira semana.",
  ],
  queda: [
    "Compare com o mês anterior e pergunte o que mudou na rotina.",
    "Verifique se algum funcionário parou de usar e ofereça treinamento rápido para a equipe.",
  ],
  modulo_sem_uso: [
    "Ofereça um treinamento rápido do módulo ou envie o guia da Autoajuda.",
    "Se a empresa não precisa dele, proponha retirar o módulo: perder um pouco de receita é melhor que perder o cliente por achar caro.",
  ],
  um_usuario: [
    "Incentive cadastrar a equipe em Equipe & Permissões: empresas com mais usuários cancelam menos.",
  ],
  inadimplente: [
    "Cobre com cuidado e ofereça renegociar; se a empresa também parou de usar, trate primeiro o uso.",
  ],
  teste_acabando: [
    "Ligue ou chame no WhatsApp antes do fim: pergunte o que mais usou e monte o plano só com esses módulos.",
    "Se ainda não usou quase nada, ofereça uma demonstração rápida e, se fizer sentido, renove o teste por mais 7 dias.",
  ],
  teste_vencido: [
    "Contato no mesmo dia: o teste acabou e a empresa ficou só com os módulos contratados.",
    "Mostre o que ela registrou no teste (vendas, pedidos, produtos) para ela não perder o que já montou.",
  ],
  upsell: [
    "Empresa engajada: ofereça um módulo que ela ainda não tem e que combine com o negócio.",
    "Peça um depoimento ou indicação: cliente satisfeito é o melhor canal de venda.",
  ],
};

const dataMs = (v) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};
const diasDesde = (v, hoje) => {
  const t = dataMs(v);
  return t === null ? null : Math.max(0, Math.floor((hoje.getTime() - t) / DIA));
};

/** Junta empresa + dados da RPC numa análise. */
export function analisarUsoEmpresa(empresa, dados, hoje = new Date()) {
  const id = String(empresa?.id || "");
  const uso = dados?.uso || {};
  const usuarios = dados?.usuarios?.[id] || { total: 0, login30: 0, login7: 0, ultimo_login: null };
  const contratados = Array.isArray(empresa?.modulos) ? empresa.modulos : [];

  const fontes = Object.entries(FONTES_USO).map(([fonte, meta]) => {
    const d = uso[fonte]?.[id] || {};
    return {
      fonte, ...meta,
      q30: Number(d.q30) || 0,
      q60: Number(d.q60) || 0,
      total: Number(d.total) || 0,
      ultimo: d.ultimo || null,
    };
  });

  const eventos30 = fontes.reduce((s, f) => s + f.q30, 0);
  const eventos60 = fontes.reduce((s, f) => s + f.q60, 0);
  const totalHistorico = fontes.reduce((s, f) => s + f.total, 0);
  const ultimaAtividade = fontes.reduce((m, f) => {
    const t = dataMs(f.ultimo);
    return t !== null && (m === null || t > m) ? t : m;
  }, null);
  const ultimaAtividadeIso = ultimaAtividade === null ? null : new Date(ultimaAtividade).toISOString();
  const diasSemUso = diasDesde(ultimaAtividadeIso, hoje);
  const idadeDias = diasDesde(empresa?.created_at, hoje);
  const tendencia = eventos60 > 0 ? Math.round(((eventos30 - eventos60) / eventos60) * 100) : null;

  const usados30 = [...new Set(fontes.filter((f) => f.q30 > 0).map((f) => f.modulo))];
  const rastreaveis = contratados.filter((m) => MODULOS_RASTREAVEIS.includes(m));
  const semUso = rastreaveis.filter((m) => !usados30.includes(m));

  let situacao;
  if (totalHistorico === 0) situacao = idadeDias !== null && idadeDias <= 14 ? "nova" : "nunca_usou";
  else if (diasSemUso <= 7) situacao = "ativa";
  else if (diasSemUso <= 14) situacao = "esfriando";
  else if (diasSemUso <= 30) situacao = "em_risco";
  else situacao = "parada";

  // Nota de engajamento 0–100
  const recencia = diasSemUso === null ? 0 : diasSemUso <= 3 ? 40 : diasSemUso <= 7 ? 32 : diasSemUso <= 14 ? 20 : diasSemUso <= 30 ? 10 : 0;
  const frequencia = Math.min(25, Math.round((eventos30 / 60) * 25));
  const amplitude = rastreaveis.length
    ? Math.round(((rastreaveis.length - semUso.length) / rastreaveis.length) * 20)
    : (usados30.length ? 20 : 0);
  const pessoas = usuarios.total > 0 ? Math.round(Math.min(1, (Number(usuarios.login30) || 0) / usuarios.total) * 15) : 0;
  const nota = Math.min(100, recencia + frequencia + amplitude + pessoas);

  const teste = situacaoTeste(empresa, hojeBrasilia(new Date(hoje)));
  const alertas = gerarAlertasUso({
    empresa, situacao, diasSemUso, idadeDias, eventos30, eventos60, tendencia,
    semUso, usuarios, nota, contratados, teste,
  });

  return {
    id, nome: empresa?.nome || "Empresa", empresa,
    situacao, nota, diasSemUso, idadeDias,
    ultimaAtividade: ultimaAtividadeIso,
    ultimoLogin: usuarios.ultimo_login || null,
    eventos30, eventos60, tendencia, totalHistorico,
    usuarios: { total: Number(usuarios.total) || 0, ativos30: Number(usuarios.login30) || 0, ativos7: Number(usuarios.login7) || 0 },
    contratados, usados30, semUso, fontes, alertas, teste,
  };
}

function alerta(id, nivel, titulo, detalhe, chaveEstrategia) {
  return { id, nivel, titulo, detalhe, estrategias: ESTRATEGIAS[chaveEstrategia] || [] };
}

export function gerarAlertasUso(a) {
  const lista = [];
  const rotulo = (m) => ROTULO_MODULO_USO[m] || m;
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

  if (a.situacao === "parada") {
    lista.push(alerta("parada", "critico", "Parou de usar o sistema", `Nenhuma atividade há ${plural(a.diasSemUso, "dia", "dias")}.`, "parada"));
  } else if (a.situacao === "nunca_usou") {
    lista.push(alerta("nunca_usou", "critico", "Nunca usou o sistema", `Cadastrada há ${plural(a.idadeDias ?? 0, "dia", "dias")} e sem nenhum registro.`, "nunca_usou"));
  } else if (a.situacao === "em_risco") {
    lista.push(alerta("em_risco", "alto", "Uso parado há mais de 2 semanas", `Última atividade há ${plural(a.diasSemUso, "dia", "dias")}.`, "em_risco"));
  } else if (a.situacao === "esfriando") {
    lista.push(alerta("esfriando", "medio", "Uso esfriando", `Última atividade há ${plural(a.diasSemUso, "dia", "dias")}.`, "esfriando"));
  } else if (a.situacao === "nova") {
    lista.push(alerta("nova", "info", "Em implantação", "Empresa nova, ainda sem registros. Acompanhe os primeiros dias.", "nova"));
  }

  if (a.tendencia !== null && a.tendencia <= -50 && a.eventos60 >= 10 && !["parada", "nunca_usou"].includes(a.situacao)) {
    lista.push(alerta("queda", "alto", `Uso caiu ${Math.abs(a.tendencia)}%`, `${a.eventos30} registros nos últimos 30 dias contra ${a.eventos60} nos 30 anteriores.`, "queda"));
  }

  if (a.semUso.length && !["parada", "nunca_usou", "nova"].includes(a.situacao)) {
    lista.push(alerta("modulo_sem_uso", "medio", "Módulo contratado sem uso", `Sem registros em 30 dias: ${a.semUso.map(rotulo).join(", ")}.`, "modulo_sem_uso"));
  }

  if (a.teste?.status === "ativo" && a.teste.diasRestantes <= 2) {
    lista.push(alerta("teste_acabando", "alto", a.teste.diasRestantes === 1 ? "Teste acaba hoje" : `Teste acaba em ${a.teste.diasRestantes} dias`, "Hora de converter: depois do teste a empresa fica só com os módulos contratados.", "teste_acabando"));
  } else if (a.teste?.status === "vencido" && a.teste.diasVencido <= 7) {
    lista.push(alerta("teste_vencido", "alto", "Teste terminou", `O teste acabou há ${plural(a.teste.diasVencido, "dia", "dias")}.`, "teste_vencido"));
  }

  const st = a.empresa?.status_assinatura;
  if (["atrasado", "suspenso"].includes(st)) {
    lista.push(alerta("inadimplente", "alto", st === "suspenso" ? "Assinatura suspensa" : "Assinatura atrasada", "Risco de cancelamento: trate o pagamento junto com o uso.", "inadimplente"));
  }

  if (a.usuarios.total <= 1 && ["ativa", "esfriando"].includes(a.situacao)) {
    lista.push(alerta("um_usuario", "info", "Só 1 usuário", "A empresa depende de uma pessoa só para usar o sistema.", "um_usuario"));
  }

  if (a.situacao === "ativa" && a.nota >= 75) {
    lista.push(alerta("upsell", "oportunidade", "Cliente engajado", "Boa hora para oferecer módulos novos ou pedir indicação.", "upsell"));
  }

  return lista.sort((x, y) => NIVEIS_ALERTA_USO.indexOf(x.nivel) - NIVEIS_ALERTA_USO.indexOf(y.nivel));
}

/** Analisa todas as empresas e monta o resumo do painel. */
export function painelUso(empresas, dados, hoje = new Date()) {
  const lista = (empresas || []).map((e) => analisarUsoEmpresa(e, dados, hoje));
  // pior situação primeiro; empate pela menor nota
  lista.sort((a, b) => SITUACOES_USO[a.situacao].ordem - SITUACOES_USO[b.situacao].ordem || a.nota - b.nota);

  const porSituacao = Object.fromEntries(Object.keys(SITUACOES_USO).map((s) => [s, 0]));
  for (const e of lista) porSituacao[e.situacao] += 1;

  const modulos = MODULOS_RASTREAVEIS.map((m) => ({
    modulo: m,
    contratam: lista.filter((e) => e.contratados.includes(m)).length,
    usam: lista.filter((e) => e.usados30.includes(m)).length,
    eventos30: lista.reduce((s, e) => s + e.fontes.filter((f) => f.modulo === m).reduce((t, f) => t + f.q30, 0), 0),
  })).sort((a, b) => b.usam - a.usam || b.eventos30 - a.eventos30);

  const alertas = lista
    .flatMap((e) => e.alertas.map((al) => ({ ...al, empresaId: e.id, empresaNome: e.nome, empresa: e.empresa })))
    .sort((x, y) => NIVEIS_ALERTA_USO.indexOf(x.nivel) - NIVEIS_ALERTA_USO.indexOf(y.nivel));

  const comUso = lista.filter((e) => e.totalHistorico > 0);
  return {
    empresas: lista,
    porSituacao,
    modulos,
    alertas,
    notaMedia: comUso.length ? Math.round(comUso.reduce((s, e) => s + e.nota, 0) / comUso.length) : 0,
    ausentes: Array.isArray(dados?.ausentes) ? dados.ausentes : [],
    geradoEm: dados?.gerado_em || null,
  };
}

/** Texto curto: "hoje", "ontem", "há 5 dias", "nunca". */
export function textoDias(dias) {
  if (dias === null || dias === undefined) return "nunca";
  if (dias === 0) return "hoje";
  if (dias === 1) return "ontem";
  return `há ${dias} dias`;
}
