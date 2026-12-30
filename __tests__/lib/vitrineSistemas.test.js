import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { SISTEMAS_VITRINE, sistemaDoHash, sistemaVitrine } from "../../src/sistemas/portal/vitrineSistemas";
import { PLANOS_VENDA } from "../../src/sistemas/portal/cobranca";

describe("vitrine da página inicial", () => {
  it("cada sistema tem plano de venda válido, recursos e telas", () => {
    const slugs = PLANOS_VENDA.map((p) => p.slug);
    for (const s of SISTEMAS_VITRINE) {
      expect(slugs).toContain(s.plano);
      expect(s.recursos.length).toBeGreaterThanOrEqual(3);
      expect(s.telas.length).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(SISTEMAS_VITRINE.map((s) => s.id)).size).toBe(SISTEMAS_VITRINE.length);
  });
  it("toda imagem citada existe em public/", () => {
    for (const s of SISTEMAS_VITRINE) {
      for (const t of s.telas) {
        expect(fs.existsSync(path.join("public", t.src)), t.src).toBe(true);
        expect(t.titulo && t.texto).toBeTruthy();
      }
    }
  });
  it("link direto #sistema-<id>", () => {
    expect(sistemaDoHash("#sistema-financeiro")).toBe("financeiro");
    expect(sistemaDoHash("#sistema-xpto")).toBeNull();
    expect(sistemaDoHash("#planos")).toBeNull();
    expect(sistemaVitrine("nada").id).toBe(SISTEMAS_VITRINE[0].id);
  });
});
