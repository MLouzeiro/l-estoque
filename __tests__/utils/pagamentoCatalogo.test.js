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
