// Lógica das ferramentas do MCP do L-Sistema. Recebe um cliente Supabase já logado
// com o usuário (a RLS do banco decide o que ele vê). Sem segredos aqui.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ABERTOS = ["aguardando_confirmacao", "em_preparo", "pronto", "em_entrega"];
const STATUS_EMPRESA = ["ativo", "atrasado", "suspenso"];
const STATUS_SOLICITACAO = ["nova", "em_contato", "convertida", "descartada"];
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

function exigirUuid(v, nome) {
  if (!UUID_RE.test(String(v || ""))) throw new Error(`${nome} inválido.`);
  return String(v);
}

function checar({ data, error }, padrao) {
  if (error) throw new Error(`${padrao} (${error.message})`);
  return data;
}

export function inicioDoPeriodo(periodo, agora = new Date()) {
  const d = new Date(agora);
  if (periodo === "7d") d.setDate(d.getDate() - 6);
  else if (periodo === "30d") d.setDate(d.getDate() - 29);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function resumirVendas(vendas) {
  const validas = (vendas || []).filter((v) => !["cancelada", "cancelado"].includes(v.status) && v.status_operacional !== "cancelado");
  const porModalidade = {};
  for (const v of validas) {
    const k = v.modalidade || "pdv";
    porModalidade[k] ??= { quantidade: 0, total: 0 };
    porModalidade[k].quantidade += 1;
    porModalidade[k].total = r2(porModalidade[k].total + Number(v.total || 0));
  }
  const total = r2(validas.reduce((s, v) => s + Number(v.total || 0), 0));
  return {
    quantidade: validas.length,
    total,
    ticket_medio: validas.length ? r2(total / validas.length) : 0,
    canceladas: (vendas || []).length - validas.length,
    por_modalidade: porModalidade,
  };
}

export function filtrarEstoqueBaixo(produtos, limite = 50) {
  return (produtos || [])
    .map((p) => ({ id: p.id, nome: p.nome, estoque: Number(p.estoque) || 0, minimo: Number(p.estoque_minimo) || 5 }))
    .filter((p) => p.estoque <= p.minimo)
    .sort((a, b) => a.estoque - b.estoque)
    .slice(0, limite);
}

export function criarFerramentas(supabase, { clienteAvulso } = {}) {
  let ctx = null;

  async function contexto() {
    if (ctx) return ctx;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Não está logado. Confira L_SISTEMA_EMAIL e L_SISTEMA_SENHA.");
    const perfil = checar(
      await supabase.from("perfis").select("id, nome, email, cargo, organizacao_id").eq("id", user.id).maybeSingle(),
      "Não foi possível ler o perfil",
    );
    ctx = { perfil, superAdmin: perfil?.cargo === "super_admin" };
    return ctx;
  }

  async function org(organizacao_id) {
    const c = await contexto();
    const id = organizacao_id || c.perfil?.organizacao_id;
    return exigirUuid(id, "Empresa");
  }

  async function exigirSuperAdmin() {
    const c = await contexto();
    if (!c.superAdmin) throw new Error("Só o Super Admin pode usar esta ferramenta.");
  }

  return {
    async quem_sou_eu() {
      const c = await contexto();
      let empresa = null;
      if (c.perfil?.organizacao_id) {
        const { data } = await supabase.from("organizacoes").select("id, nome, modulos, status_assinatura").eq("id", c.perfil.organizacao_id).maybeSingle();
        empresa = data;
      }
      return { nome: c.perfil?.nome, email: c.perfil?.email, cargo: c.perfil?.cargo, super_admin: c.superAdmin, empresa };
    },

    async criar_empresa({ nome, documento, modulos } = {}) {
      await exigirSuperAdmin();
      const n = String(nome || "").trim();
      if (n.length < 2) throw new Error("Informe o nome da empresa.");
      const validos = ["dashboard", "estoque", "pdv", "financeiro", "crm", "contratos", "ordens_servico", "catalogo", "relatorios"];
      const lista = [...new Set((modulos?.length ? modulos : ["dashboard", "pdv", "estoque", "financeiro"]).filter((m) => validos.includes(m)))];
      const { data: iguais } = await supabase.from("organizacoes").select("id, nome").ilike("nome", n.slice(0, 160));
      if (iguais?.length) throw new Error(`Já existe empresa com esse nome: ${iguais[0].nome} (${iguais[0].id}).`);
      const payload = { nome: n.slice(0, 160), cnpj: String(documento || "").trim() || null, ativo: true, status_assinatura: "ativo", modulos: lista };
      const e = checar(await supabase.from("organizacoes").insert([payload]).select("id, nome, modulos, status_assinatura, created_at").single(), "Não foi possível criar a empresa");
      return { ...e, proximo_passo: "Crie o usuário do dono em Super Admin → lápis da empresa → Usuários." };
    },

    // Mesma regra de src/core/periodoTeste.js: trial_fim é o último dia liberado (inclusive), em Brasília.
    async liberar_teste({ organizacao_id, dias = 7 } = {}) {
      await exigirSuperAdmin();
      if (!organizacao_id) throw new Error("Informe a empresa (organizacao_id).");
      const n = Math.max(1, Math.min(90, Math.round(Number(dias) || 7)));
      const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      const fim = new Date(Date.parse(hoje + "T00:00:00Z") + (n - 1) * 86400000).toISOString().slice(0, 10);
      const { data, error } = await supabase.from("organizacoes").update({ trial_inicio: hoje, trial_fim: fim }).eq("id", organizacao_id).select("id, nome, trial_inicio, trial_fim");
      if (error) throw new Error("Não foi possível liberar o teste.");
      if (!data?.length) throw new Error("Empresa não encontrada ou sem permissão para alterar.");
      return { ...data[0], dias: n, observacao: "Todos os módulos ficam liberados até trial_fim (inclusive)." };
    },

    // Mesmo fluxo do "Criar usuário" do Super Admin (convite + cadastro + vínculo), mas com senha
    // aleatória que ninguém vê: a pessoa define a própria senha em "Esqueci minha senha".
    // O banco recusa cargo "dono" no cadastro (falha "Database error saving new user"): o dono entra como admin.
    async criar_usuario_empresa({ organizacao_id, nome, email, cargo = "admin" } = {}) {
      await exigirSuperAdmin();
      const em = String(email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new Error("E-mail inválido.");
      if (!["admin", "gestor", "vendedor"].includes(cargo)) throw new Error("Cargo inválido.");
      if (!clienteAvulso) throw new Error("Cadastro de usuário indisponível neste servidor.");
      const emp = checar(await supabase.from("organizacoes").select("id, nome").eq("id", organizacao_id).maybeSingle(), "Não foi possível ler a empresa");
      if (!emp) throw new Error("Empresa não encontrada.");
      const nm = String(nome || "").trim().slice(0, 120) || em;
      checar(await supabase.from("convites").upsert([{ email: em, nome: nm, organizacao_id: emp.id, cargo }]), "Não foi possível salvar o convite");
      const { randomBytes } = await import("node:crypto");
      const { data, error } = await clienteAvulso().auth.signUp({ email: em, password: randomBytes(24).toString("base64url"), options: { data: { nome: nm } } });
      if (error) {
        await supabase.from("convites").delete().eq("email", em);
        throw new Error("Não foi possível criar o usuário: " + error.message);
      }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { empresa: emp.nome, email: em, situacao: "e-mail já tem conta; o convite ficou salvo" };
      }
      if (data?.user) {
        const v = await supabase.from("usuario_empresas").insert({ usuario_id: data.user.id, organizacao_id: emp.id });
        if (v.error && v.error.code !== "23505") throw new Error("Usuário criado, mas não foi possível vincular à empresa.");
      }
      const { data: perfil } = await supabase.from("perfis").select("nome, email, cargo, organizacao_id").eq("id", data?.user?.id).maybeSingle();
      return { empresa: emp.nome, usuario_id: data?.user?.id, perfil, proximo_passo: "No primeiro acesso, em /login, tocar em \"Esqueci minha senha\" e criar a própria senha pelo e-mail." };
    },

    async uso_empresas({ busca } = {}) {
      await exigirSuperAdmin();
      const { data, error } = await supabase.rpc("admin_uso_empresas");
      if (error) {
        if (["PGRST202", "42883"].includes(String(error.code || ""))) throw new Error("Painel de uso indisponível: rode a migration 038.");
        throw new Error("Não foi possível carregar o uso das empresas.");
      }
      let q = supabase.from("organizacoes").select("id, nome, status_assinatura, ativo, modulos, trial_fim, created_at").order("nome").limit(500);
      if (busca) q = q.ilike("nome", `%${String(busca).slice(0, 60)}%`);
      const empresas = checar(await q, "Não foi possível listar as empresas");
      const uso = data?.uso || {};
      const agora = Date.now();
      const dias = (iso) => (iso ? Math.floor((agora - new Date(iso).getTime()) / 86400000) : null);
      const linhas = empresas.map((e) => {
        const fontes = {};
        let ultimo = null, q30 = 0, q60 = 0;
        for (const [fonte, porOrg] of Object.entries(uso)) {
          const x = porOrg?.[e.id];
          if (!x) continue;
          fontes[fonte] = { q30: x.q30, total: x.total, ultimo: x.ultimo };
          q30 += Number(x.q30) || 0; q60 += Number(x.q60) || 0;
          if (x.ultimo && (!ultimo || x.ultimo > ultimo)) ultimo = x.ultimo;
        }
        const u = data?.usuarios?.[e.id] || {};
        const diasSemUso = dias(ultimo);
        const situacao = ultimo == null ? "nunca_usou" : diasSemUso <= 7 ? "ativa" : diasSemUso <= 14 ? "esfriando" : diasSemUso <= 30 ? "em_risco" : "parada";
        return {
          id: e.id, nome: e.nome, status: e.status_assinatura || "ativo", bloqueada: e.ativo === false, teste_ate: e.trial_fim || null,
          situacao, ultima_atividade: ultimo, dias_sem_uso: diasSemUso, atividades_30d: q30, atividades_30d_anteriores: q60,
          usuarios: u.total || 0, logins_30d: u.login30 || 0, ultimo_login: u.ultimo_login || null, por_fonte: fontes,
        };
      });
      return { gerado_em: data?.gerado_em, fontes_ausentes: data?.ausentes || [], empresas: linhas };
    },

    async listar_empresas({ busca } = {}) {
      let q = supabase.from("organizacoes").select("*").order("created_at", { ascending: false }).limit(200);
      if (busca) q = q.ilike("nome", `%${String(busca).slice(0, 60)}%`);
      const lista = checar(await q, "Não foi possível listar as empresas");
      return lista.map((e) => ({
        id: e.id, nome: e.nome, cnpj: e.cnpj, status: e.status_assinatura || "ativo", ativo: e.ativo !== false,
        modulos: e.modulos || [], plano_id: e.plano_id, valor_mensal_fixo: e.valor_mensal_fixo ?? null, desde: e.created_at,
      }));
    },

    async atualizar_empresa({ organizacao_id, status, ativo }) {
      await exigirSuperAdmin();
      const id = exigirUuid(organizacao_id, "Empresa");
      const payload = {};
      if (status !== undefined) {
        if (!STATUS_EMPRESA.includes(status)) throw new Error(`Status deve ser: ${STATUS_EMPRESA.join(", ")}.`);
        payload.status_assinatura = status;
      }
      if (ativo !== undefined) payload.ativo = !!ativo;
      if (!Object.keys(payload).length) throw new Error("Informe status ou ativo.");
      const data = checar(await supabase.from("organizacoes").update(payload).eq("id", id).select("id, nome, status_assinatura, ativo"), "Não foi possível atualizar");
      if (!data?.length) throw new Error("Empresa não encontrada.");
      return data[0];
    },

    async listar_solicitacoes({ status } = {}) {
      await exigirSuperAdmin();
      let q = supabase.from("solicitacoes_adesao").select("*").order("created_at", { ascending: false }).limit(100);
      if (status) {
        if (!STATUS_SOLICITACAO.includes(status)) throw new Error(`Status deve ser: ${STATUS_SOLICITACAO.join(", ")}.`);
        q = q.eq("status", status);
      }
      return checar(await q, "Não foi possível listar as solicitações");
    },

    async atualizar_solicitacao({ id, status, observacao }) {
      await exigirSuperAdmin();
      const payload = { updated_at: new Date().toISOString() };
      if (status !== undefined) {
        if (!STATUS_SOLICITACAO.includes(status)) throw new Error(`Status deve ser: ${STATUS_SOLICITACAO.join(", ")}.`);
        payload.status = status;
      }
      if (observacao !== undefined) payload.observacao_interna = String(observacao).slice(0, 2000);
      const data = checar(await supabase.from("solicitacoes_adesao").update(payload).eq("id", exigirUuid(id, "Solicitação")).select("id, status"), "Não foi possível atualizar");
      if (!data?.length) throw new Error("Solicitação não encontrada.");
      return data[0];
    },

    async resumo_vendas({ periodo = "hoje", organizacao_id } = {}) {
      const id = await org(organizacao_id);
      const desde = inicioDoPeriodo(periodo);
      const vendas = checar(
        await supabase.from("vendas").select("total, status, status_operacional, modalidade, created_at").eq("organizacao_id", id).gte("created_at", desde).limit(5000),
        "Não foi possível ler as vendas",
      );
      return { periodo, desde, ...resumirVendas(vendas) };
    },

    async pedidos_abertos({ organizacao_id } = {}) {
      const id = await org(organizacao_id);
      const data = checar(
        await supabase.from("vendas")
          .select("id, modalidade, status_operacional, total, mesa_ref, comanda_ref, senha_chamada, cliente, pagamento_status, created_at")
          .eq("organizacao_id", id).in("status_operacional", ABERTOS).order("created_at").limit(100),
        "Não foi possível ler os pedidos",
      );
      return data.map((p) => ({ ...p, numero: `#${String(p.id).slice(0, 8).toUpperCase()}`, total: r2(p.total) }));
    },

    async contas_abertas({ organizacao_id } = {}) {
      const id = await org(organizacao_id);
      return checar(await supabase.rpc("listar_contas_abertas", { p_organizacao_id: id }), "Não foi possível ler as contas abertas");
    },

    async estoque_baixo({ organizacao_id } = {}) {
      const id = await org(organizacao_id);
      const produtos = checar(
        await supabase.from("produtos").select("id, nome, estoque, estoque_minimo").eq("organizacao_id", id).limit(5000),
        "Não foi possível ler os produtos",
      );
      return filtrarEstoqueBaixo(produtos);
    },

    async buscar_produtos({ termo, organizacao_id }) {
      const id = await org(organizacao_id);
      const t = String(termo || "").trim().slice(0, 60);
      if (t.length < 2) throw new Error("Informe ao menos 2 letras.");
      return checar(
        await supabase.from("produtos").select("id, nome, preco, estoque, estoque_minimo").eq("organizacao_id", id).ilike("nome", `%${t}%`).limit(20),
        "Não foi possível buscar produtos",
      );
    },
  };
}
