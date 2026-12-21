import { describe, it, expect, vi } from "vitest";
import { tratarTeclaDialogo } from "../../src/components/v2/ui.jsx";

function fakeDoc(dialogos) {
  return { querySelectorAll: () => dialogos };
}

describe("Modal v2 - tecla Esc", () => {
  it("chama onClose ao pressionar Escape no diálogo aberto", () => {
    const painel = {};
    const onClose = vi.fn();
    const ev = { key: "Escape", stopPropagation: vi.fn() };
    expect(tratarTeclaDialogo(ev, painel, onClose, fakeDoc([painel]))).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(ev.stopPropagation).toHaveBeenCalled();
  });

  it("ignora outras teclas", () => {
    const painel = {};
    const onClose = vi.fn();
    tratarTeclaDialogo({ key: "Enter" }, painel, onClose, fakeDoc([painel]));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("com dois diálogos, só o mais recente fecha", () => {
    const antigo = {};
    const novo = {};
    const fecharAntigo = vi.fn();
    const fecharNovo = vi.fn();
    const doc = fakeDoc([antigo, novo]);
    tratarTeclaDialogo({ key: "Escape" }, antigo, fecharAntigo, doc);
    tratarTeclaDialogo({ key: "Escape" }, novo, fecharNovo, doc);
    expect(fecharAntigo).not.toHaveBeenCalled();
    expect(fecharNovo).toHaveBeenCalledTimes(1);
  });
});
