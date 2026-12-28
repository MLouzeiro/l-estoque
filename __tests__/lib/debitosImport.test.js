import { describe, it, expect } from "vitest";
import {
  detectarOrigem, extrairDebitos, marcarJaLancados, despesaDoDebito, linhasDosItensPdf, valorDeTexto,
} from "../../src/sistemas/financeiro/debitosImport";

const ECAC = `MINISTÉRIO DA FAZENDA - RECEITA FEDERAL
Relatório de Situação Fiscal
CPF: 123.456.789-09
Emitido em 28/12/2026
Débitos (SIEF)
1082-01 IRPF 12/2025 30/04/2026 1.234,56 1.234,56 DEVEDOR
Inscrições em Dívida Ativa (PGFN)
Inscrição 80 1 25 000123-45 15/03/2025 R$ 8.900,10
Total 10.134,66`;

const SERASA = `Serasa - Minhas dívidas
Banco ABC S.A.
Cartão de crédito Vencida em 10/05/2026 R$ 320,50
Loja XYZ Crediário 05/02/2026 R$ 89,90`;

describe("importar débitos", () => {
  it("detecta a origem do relatório", () => {
    expect(detectarOrigem(ECAC)).toBe("receita");
    expect(detectarOrigem(SERASA)).toBe("serasa");
    expect(detectarOrigem("Registrato - SCR Banco Central")).toBe("registrato");
    expect(detectarOrigem("DETRAN-MA RENAVAM 123 IPVA 2026")).toBe("detran");
    expect(detectarOrigem("qualquer coisa")).toBe("outro");
  });

  it("lê os débitos do e-CAC sem total e sem CPF na descrição", () => {
    const d = extrairDebitos(ECAC);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ origem: "receita", valor: 1234.56, vencimento: "2026-04-30", categoria: "impostos" });
    expect(d[0].descricao).toContain("IRPF");
    expect(d[1]).toMatchObject({ valor: 8900.1, vencimento: "2025-03-15" });
    expect(d.map((x) => x.descricao).join(" ")).not.toContain("123.456.789-09");
  });

  it("usa a linha anterior como contexto quando a linha só tem valor", () => {
    const d = extrairDebitos(SERASA);
    expect(d).toHaveLength(2);
    expect(d[0]).toMatchObject({ valor: 320.5, vencimento: "2026-05-10", categoria: "dividas" });
    expect(d[0].descricao).toMatch(/Cartão de crédito/);
  });

  it("classifica multa e IPVA", () => {
    const d = extrairDebitos("DETRAN\nMulta AIT A123 15/06/2026 R$ 195,23\nIPVA 2026 cota única 31/03/2026 R$ 1.100,00");
    expect(d.map((x) => x.categoria)).toEqual(["multas", "impostos"]);
  });

  it("não repete o mesmo débito e marca o que já foi lançado", () => {
    const d = extrairDebitos(`${SERASA}\n${SERASA}`);
    expect(d).toHaveLength(2);
    const m = marcarJaLancados(d, [{ tipo: "saida", descricao: d[0].descricao, valor: 320.5 }]);
    expect(m.map((x) => x.jaLancado)).toEqual([true, false]);
  });

  it("monta a conta a pagar e valida valor", () => {
    const [d] = extrairDebitos(SERASA);
    expect(despesaDoDebito({ ...d, vencimento: null }, "2026-12-28")).toMatchObject({ tipo: "saida", pago: false, data_vencimento: "2026-12-28", forma_pagamento: "boleto" });
    expect(() => despesaDoDebito({ ...d, valor: 0 }, "2026-12-28")).toThrow(/Valor/);
  });

  it("converte valores e junta itens do PDF em linhas", () => {
    expect(valorDeTexto("R$ 1.234,56")).toBe(1234.56);
    const linhas = linhasDosItensPdf([
      { str: "R$ 10,00", transform: [1, 0, 0, 1, 300, 700] },
      { str: "Taxa", transform: [1, 0, 0, 1, 50, 701] },
      { str: "Rodapé", transform: [1, 0, 0, 1, 50, 100] },
    ]);
    expect(linhas).toEqual(["Taxa  R$ 10,00", "Rodapé"]);
  });
});
