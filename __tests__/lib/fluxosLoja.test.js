import { describe, it, expect } from "vitest";
import { NEGOCIOS, PAPEIS, obterNegocio, obterCanal, moverPasso } from "../../src/data/fluxosLoja";

describe("fluxo da loja", () => {
  it("tem pizzaria, lanchonete e confeitaria com passos válidos", () => {
    expect(NEGOCIOS.map((n) => n.id)).toEqual(["pizzaria", "lanchonete", "confeitaria"]);
    for (const n of NEGOCIOS) {
      expect(n.canais.length).toBeGreaterThan(0);
      for (const c of n.canais) {
        expect(c.passos.length).toBeGreaterThan(1);
        for (const [quem, onde, texto] of c.passos) {
          expect(PAPEIS[quem]).toBeTruthy();
          expect(onde).toBeTruthy();
          expect(texto.length).toBeGreaterThan(10);
        }
      }
    }
  });

  it("volta para o primeiro negócio e canal quando o id não existe", () => {
    expect(obterNegocio("x").id).toBe("pizzaria");
    expect(obterCanal(obterNegocio("confeitaria"), "x").id).toBe("vitrine");
    expect(obterCanal(obterNegocio("pizzaria"), "delivery").nome).toBe("Delivery");
  });

  it("move o passo dentro dos limites", () => {
    expect(moverPasso(0, -1, 5)).toBe(0);
    expect(moverPasso(4, 1, 5)).toBe(4);
    expect(moverPasso(2, 1, 5)).toBe(3);
    expect(moverPasso(3, 0, 5)).toBe(0);
  });
});
