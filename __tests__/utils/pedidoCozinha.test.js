import { describe, it, expect } from "vitest";
import { numeroPedido, identificacaoPedido } from "../../src/sistemas/lanchonete/cozinha/pedidoCozinha";

describe("numeroPedido", () => {
  it("usa os 8 primeiros caracteres do id, igual em PDV, cupom, cozinha e /pedidos", () => {
    expect(numeroPedido("4eee3133-aaaa-bbbb-cccc-1234567d8d48")).toBe("#4EEE3133");
  });

  it("não quebra com id vazio", () => {
    expect(numeroPedido(null)).toBe("#");
  });

  it("identificacaoPedido usa o mesmo número quando não há senha, mesa ou comanda", () => {
    expect(identificacaoPedido({ id: "4eee3133-aaaa", modalidade: "pdv" })).toBe("#4EEE3133");
  });
});
