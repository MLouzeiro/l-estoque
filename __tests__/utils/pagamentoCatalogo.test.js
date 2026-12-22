import { describe, it, expect } from "vitest";
import { crc16Pix, gerarPixCopiaECola, normalizarChavePix } from "../../src/utils/pix";
import {
  lembrarPedido,
  lerValorReais,
  normalizarFormasCatalogo,
  pixAguardandoConfirmacao,
  situacaoPedido,
  validarTroco,
} from "../../src/utils/pagamentoCatalogo";

describe("pix", () => {
  it("calcula CRC16-CCITT padrao", () => {
    expect(crc16Pix("123456789")).toBe("29B1");
  });

  it("gera copia e cola com valor e CRC valido", () => {
    const codigo = gerarPixCopiaECola({
      chave: "loja@exemplo.com", nome: "Lanchonete São João", cidade: "Belém", txid: "PED-ab12cd", valor: 25.5,
    });
    expect(codigo).toContain("BR.GOV.BCB.PIX");
    expect(codigo).toContain("540525.50");
    expect(codigo).toContain("Lanchonete Sao Joao");
    expect(codigo).toContain("0509PEDab12cd");
    const corpo = codigo.slice(0, -4);
    expect(codigo.slice(-4)).toBe(crc16Pix(corpo));
  });

  it("nao gera sem chave ou com valor zero", () => {
    expect(gerarPixCopiaECola({ chave: "", valor: 10 })).toBe("");
    expect(gerarPixCopiaECola({ chave: "a@b.com", valor: 0 })).toBe("");
  });

  it("normaliza CPF formatado", () => {
    expect(normalizarChavePix("123.456.789-09")).toBe("12345678909");
    expect(normalizarChavePix("+5591999990000")).toBe("+5591999990000");
  });
});

describe("pagamentoCatalogo", () => {
  it("normaliza formas aceitas", () => {
    expect(normalizarFormasCatalogo(null)).toEqual(["pix", "dinheiro", "cartao"]);
    expect(normalizarFormasCatalogo(["CARTAO", "boleto", "pix"])).toEqual(["pix", "cartao"]);
  });

  it("le valores em reais", () => {
    expect(lerValorReais("50")).toBe(50);
    expect(lerValorReais("R$ 1.234,50")).toBe(1234.5);
    expect(lerValorReais("")).toBeNull();
  });

  it("valida troco", () => {
    expect(validarTroco("", 30)).toEqual({ ok: true, valor: null, troco: 0 });
    expect(validarTroco("50", 32.5)).toEqual({ ok: true, valor: 50, troco: 17.5 });
    expect(validarTroco("20", 32.5).ok).toBe(false);
    expect(validarTroco("abc", 32.5).ok).toBe(false);
  });

  it("descreve a situacao do pedido", () => {
    const base = { status: "pendente_aprovacao", pagamento_status: "pendente" };
    expect(situacaoPedido({ ...base, status_operacional: "aguardando_confirmacao", forma_escolhida: "pix" }))
      .toMatchObject({ etapa: "recebido", aguardandoLoja: true, pagamento: "pendente" });
    expect(situacaoPedido({ ...base, status_operacional: "aguardando_confirmacao", forma_escolhida: "pix", pix_informado_em: "x" }).pagamento)
      .toBe("pix_informado");
    expect(situacaoPedido({ ...base, status_operacional: "aguardando_confirmacao", forma_escolhida: "dinheiro" }).pagamento)
      .toBe("na_entrega");
    expect(situacaoPedido({ status: "concluida", pagamento_status: "pago", status_operacional: "em_entrega", modalidade: "delivery" }))
      .toMatchObject({ etapa: "pronto", saiuParaEntrega: true, pagamento: "pago", indice: 2 });
    expect(situacaoPedido({ status: "cancelada", status_operacional: "cancelado" }).cancelado).toBe(true);
  });

  it("detecta Pix informado aguardando o caixa", () => {
    const pedido = {
      origem: "online", status: "pendente_aprovacao", pagamento_status: "pendente", forma_pagamento: "pix",
      pagamento_detalhes: { forma_escolhida: "pix", pix_informado_em: "2026-12-22T10:00:00Z" },
    };
    expect(pixAguardandoConfirmacao(pedido)).toBe(true);
    expect(pixAguardandoConfirmacao({ ...pedido, pagamento_status: "pago" })).toBe(false);
    expect(pixAguardandoConfirmacao({ ...pedido, pagamento_detalhes: { forma_escolhida: "pix" } })).toBe(false);
  });

  it("lembra os ultimos pedidos sem duplicar", () => {
    const mem = new Map();
    const arm = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    lembrarPedido(arm, "a");
    lembrarPedido(arm, "b");
    expect(lembrarPedido(arm, "a")).toEqual(["a", "b"]);
  });
});

describe("chave Pix e acompanhamento da mesa", async () => {
  const { validarChavePix, gerarPixCopiaECola: gerar } = await import("../../src/utils/pix");
  const { etapasPedido, situacaoPedido: sit } = await import("../../src/utils/pagamentoCatalogo");

  it("valida e normaliza a chave conforme o tipo", () => {
    expect(validarChavePix("cpf", "123.456.789-01")).toEqual({ ok: true, chave: "12345678901" });
    expect(validarChavePix("cnpj", "12.345.678/0001-9").ok).toBe(false);
    expect(validarChavePix("email", "Loja@Exemplo.com").chave).toBe("loja@exemplo.com");
    expect(validarChavePix("telefone", "(85) 99999-0000").chave).toBe("+5585999990000");
    expect(validarChavePix("telefone", "+55 85 99999-0000").chave).toBe("+5585999990000");
    expect(validarChavePix("aleatoria", "123e4567-e89b-12d3-a456-426614174000").ok).toBe(true);
    expect(validarChavePix("aleatoria", "abc").ok).toBe(false);
    expect(validarChavePix("", "x").ok).toBe(false);
  });

  it("Pix de celular usa +55 no código (não confunde com CPF)", () => {
    const codigo = gerar({ chave: "85999990000", tipo: "telefone", nome: "Loja", cidade: "Fortaleza", txid: "PED1", valor: 10 });
    expect(codigo).toContain("+5585999990000");
  });

  it("etapas: pagamento só aparece no Pix; mesa paga no fim", () => {
    const mesaDinheiro = { status: "pendente_pagamento", status_operacional: "em_preparo", mesa_ref: "Mesa 1", forma_escolhida: "dinheiro" };
    expect(etapasPedido(mesaDinheiro).map((e) => e.id)).toEqual(["recebido", "em_preparo", "pronto", "concluido"]);
    expect(sit(mesaDinheiro).pagamento).toBe("na_mesa");

    const pix = { status: "pendente_aprovacao", status_operacional: "aguardando_confirmacao", forma_escolhida: "pix", mesa_ref: "Mesa 2" };
    const e = etapasPedido(pix);
    expect(e.map((x) => x.id)).toEqual(["recebido", "pagamento", "em_preparo", "pronto", "concluido"]);
    expect(e.find((x) => x.atual).id).toBe("pagamento");

    const fim = etapasPedido({ status: "concluida", pagamento_status: "pago", status_operacional: "finalizado", forma_escolhida: "pix" });
    expect(fim.every((x) => x.feito)).toBe(true);
    expect(etapasPedido({ status: "cancelada", status_operacional: "cancelado" }).some((x) => x.atual)).toBe(false);
  });
});
