import { describe, it, expect } from "vitest";
import {
  situacaoMensalidade, resumoCobranca, avisoMensalidade, itensParaGerar, validarCadastroAssinatura,
  linkWhatsApp, rankingsCobranca, vencimentoNoMes, hojeBrasilia, mensagemLembrete, textoSituacao,
} from "../../src/sistemas/portal/cobranca";

const HOJE = "2026-12-15";
const m = (o) => ({ id: o.id || "m", organizacao_id: "a", competencia: "2026-12-01", valor: 100, status: "aberta", vencimento: "2026-12-10", ...o });

describe("situacaoMensalidade", () => {
  const opc = { hoje: HOJE, diasAviso: 5, diasBloqueio: 10 };
  it("paga e cancelada", () => {
    expect(situacaoMensalidade(m({ status: "paga" }), opc).id).toBe("paga");
    expect(situacaoMensalidade(m({ status: "cancelada" }), opc).id).toBe("cancelada");
  });
  it("atrasada antes do prazo de bloqueio e bloqueada depois", () => {
    expect(situacaoMensalidade(m({ vencimento: "2026-12-10" }), opc)).toEqual({ id: "atrasada", dias: 5 });
    expect(situacaoMensalidade(m({ vencimento: "2026-12-05" }), opc)).toEqual({ id: "bloqueada", dias: 10 });
  });
  it("vence hoje, vence logo e aberta", () => {
    expect(situacaoMensalidade(m({ vencimento: HOJE }), opc).id).toBe("vence_hoje");
    expect(situacaoMensalidade(m({ vencimento: "2026-12-20" }), opc)).toEqual({ id: "vence_logo", dias: 5 });
    expect(situacaoMensalidade(m({ vencimento: "2026-12-21" }), opc).id).toBe("aberta");
  });
  it("texto da situação", () => {
    expect(textoSituacao({ id: "atrasada", dias: 1 })).toBe("Atrasada · 1 dia");
    expect(textoSituacao({ id: "vence_logo", dias: 3 })).toBe("Vence em 3 dias");
  });
});

describe("datas", () => {
  it("vencimento limitado a 1..28", () => {
    expect(vencimentoNoMes("2026-02-01", 31)).toBe("2026-02-28");
    expect(vencimentoNoMes("2026-02-01", 5)).toBe("2026-02-05");
  });
  it("hoje em Brasília (UTC-3)", () => {
    expect(hojeBrasilia(new Date("2026-12-16T02:00:00Z"))).toBe("2026-12-15");
  });
});

describe("resumoCobranca", () => {
  const empresas = [
    { id: "a", nome: "A" },
    { id: "b", nome: "B" },
    { id: "c", nome: "C", trial_fim: "2026-12-18" },
    { id: "d", nome: "D", ativo: false },
  ];
  const mensalidades = [
    m({ id: "1", organizacao_id: "a", status: "paga", valor_pago: 100, pago_em: "2026-12-09" }),
    m({ id: "2", organizacao_id: "b", vencimento: "2026-12-01", valor: 150 }),
    m({ id: "3", organizacao_id: "c", competencia: "2027-01-01", vencimento: "2027-01-10" }),
  ];
  const r = resumoCobranca({ empresas, mensalidades, hoje: HOJE });
  it("previsto, recebido e falta do mês", () => {
    expect(r.previsto).toBe(250);
    expect(r.recebido).toBe(100);
    expect(r.falta).toBe(150);
  });
  it("conta teste, em dia e atraso; ignora inativa", () => {
    expect(r.emTeste).toBe(1);
    expect(r.testeAcabaSemana).toBe(1);
    expect(r.assinantes).toBe(2);
    expect(r.emDia).toBe(1);
    expect(r.atrasadas).toBe(1);
    expect(r.bloqueadas).toBe(1);
    expect(r.valorAtraso).toBe(150);
    expect(r.percentualEmDia).toBe(50);
  });
});

describe("rankingsCobranca", () => {
  it("soma o que cada empresa pagou e mede pontualidade", () => {
    const ms = [
      m({ id: "1", status: "paga", valor_pago: 100, pago_em: "2026-11-09", vencimento: "2026-11-10" }),
      m({ id: "2", status: "paga", valor_pago: 100, pago_em: "2026-12-12", vencimento: "2026-12-10" }),
      m({ id: "3", organizacao_id: "b", status: "paga", valor_pago: 50, pago_em: "2026-12-01" }),
    ];
    const r = rankingsCobranca(ms, [{ id: "a", nome: "A" }, { id: "b", nome: "B" }], { hoje: HOJE });
    expect(r.maisPagam.map((x) => [x.nome, x.valor])).toEqual([["A", 200], ["B", 50]]);
    expect(r.pontuais).toEqual([expect.objectContaining({ nome: "A", emDia: 1, total: 2 })]);
  });
});

describe("itensParaGerar", () => {
  const planos = [{ id: "p1", nome: "Food", valor_mensal: 149.9, modulos: ["pdv", "financeiro"] }];
  const precos = [{ modulo: "crm", preco_mensal: 20 }];
  const base = { planos, precos, competencia: "2027-01-01", diaVencimento: 10 };
  it("gera pelo plano + avulsos e respeita valor fixo", () => {
    const itens = itensParaGerar({
      ...base,
      empresas: [
        { id: "a", nome: "A", plano_id: "p1", modulos: ["pdv", "financeiro", "crm"] },
        { id: "b", nome: "B", plano_id: "p1", modulos: ["pdv"], valor_mensal_fixo: 99 },
      ],
    });
    expect(itens.map((i) => [i.organizacao_id, i.valor, i.vencimento])).toEqual([["a", 169.9, "2027-01-10"], ["b", 99, "2027-01-10"]]);
  });
  it("pula inativa, cancelada, em teste no vencimento, já gerada e sem valor", () => {
    const itens = itensParaGerar({
      ...base,
      empresas: [
        { id: "a", plano_id: "p1", ativo: false },
        { id: "b", plano_id: "p1", status_assinatura: "cancelada" },
        { id: "c", plano_id: "p1", trial_fim: "2027-01-10" },
        { id: "d", plano_id: "p1" },
        { id: "e", plano_id: "p1", valor_mensal_fixo: 0 },
        { id: "f", plano_id: "p1", trial_fim: "2027-01-09" },
      ],
      mensalidades: [m({ organizacao_id: "d", competencia: "2027-01-01" })],
    });
    expect(itens.map((i) => i.organizacao_id)).toEqual(["f"]);
  });
});

describe("avisoMensalidade", () => {
  const info = (o) => ({ hoje: HOJE, admin: true, dias_aviso: 5, dias_bloqueio: 10, abertas: [], ...o });
  it("nada sem mensalidade próxima ou para funcionário", () => {
    expect(avisoMensalidade(null)).toBeNull();
    expect(avisoMensalidade(info({ abertas: [m({ vencimento: "2027-01-10" })] }))).toBeNull();
    expect(avisoMensalidade(info({ admin: false, abertas: [m({ vencimento: HOJE })] }))).toBeNull();
  });
  it("aviso, hoje e atraso (não dispensável)", () => {
    expect(avisoMensalidade(info({ abertas: [m({ vencimento: "2026-12-18" })] }))).toMatchObject({ nivel: "aviso", dias: 3, dispensavel: true });
    expect(avisoMensalidade(info({ abertas: [m({ vencimento: HOJE })] }))).toMatchObject({ nivel: "hoje" });
    expect(avisoMensalidade(info({ abertas: [m({ vencimento: "2026-12-12" })] }))).toMatchObject({ nivel: "atraso", dias: 3, diasParaBloqueio: 7, dispensavel: false });
  });
  it("bloqueio vem do servidor", () => {
    expect(avisoMensalidade(info({ bloqueado: true, atraso_dias: 12 }))).toEqual({ nivel: "bloqueio", atraso: 12 });
  });
});

describe("cadastro e WhatsApp", () => {
  const ok = { nome: "Ana", email: "ana@x.com", empresa: "Loja", telefone: "(98) 98888-7777", senha: "12345678", plano: "food" };
  it("valida o formulário", () => {
    expect(validarCadastroAssinatura(ok)).toEqual({});
    const e = validarCadastroAssinatura({ ...ok, email: "x", senha: "1", documento: "123", plano: "nada" });
    expect(Object.keys(e).sort()).toEqual(["documento", "email", "plano", "senha"]);
  });
  it("logado não pede nome, e-mail nem senha", () => {
    expect(validarCadastroAssinatura({ empresa: "Loja", telefone: "98988887777", plano: "varejo" }, { logado: true })).toEqual({});
  });
  it("link do WhatsApp com DDI 55", () => {
    expect(linkWhatsApp("(98) 98888-7777", "oi")).toBe("https://wa.me/5598988887777?text=oi");
    expect(linkWhatsApp("5598988887777", "")).toBe("https://wa.me/5598988887777?text=");
    expect(linkWhatsApp("", "oi")).toBe("");
  });
  it("lembrete muda quando está atrasada", () => {
    expect(mensagemLembrete({ empresa: "Loja", mensalidade: m({}), situacao: { id: "atrasada", dias: 5 } })).toMatch(/há 5 dias/);
    expect(mensagemLembrete({ empresa: "Loja", mensalidade: m({}), situacao: { id: "vence_logo" } })).toMatch(/vence em/);
  });
});
