import { describe, it, expect } from "vitest";
import { montarResumoConta, valorPorPessoa, htmlConta } from "../../src/sistemas/lanchonete/pdv/contaImpressao";

const vendas = [
  { id: "a", total: 30, desconto: 0, taxa_servico: 0, venda_itens: [
    { nome_produto: "X-Burger", qtd: 2, preco_unitario: 10, subtotal: 20 },
    { nome_produto: "Refri", qtd: 1, preco_unitario: 10, subtotal: 10 },
  ] },
  { id: "b", total: 13, desconto: 2, taxa_servico: 5, venda_itens: [
    { nome_produto: "X-Burger", qtd: 1, preco_unitario: 10, subtotal: 10 },
  ] },
];

describe("conta da mesa/comanda", () => {
  it("junta itens iguais de pedidos diferentes e soma os totais", () => {
    const r = montarResumoConta(vendas);
    expect(r.itens).toHaveLength(2);
    expect(r.itens[0]).toMatchObject({ nome: "X-Burger", quantidade: 3, unitario: 10, subtotal: 30 });
    expect(r.subtotal).toBe(40);
    expect(r.desconto).toBe(2);
    expect(r.taxa_servico).toBe(5);
    expect(r.total).toBe(43);
  });

  it("lida com lista vazia ou inválida", () => {
    expect(montarResumoConta(null)).toMatchObject({ itens: [], total: 0 });
  });

  it("divide por pessoas arredondando para cima", () => {
    expect(valorPorPessoa(100, 3)).toBe(33.34);
    expect(valorPorPessoa(100, 1)).toBeNull();
  });

  it("monta a conferência sem pagamento e avisa que não é fiscal", () => {
    const conta = { tipo: "mesa", ref: "5", pedidos: 2, total: 43 };
    const html = htmlConta(conta, montarResumoConta(vendas), { empresa: "Lanche <Bom>", pessoas: 2 });
    expect(html).toContain("CONFERÊNCIA DE CONTA");
    expect(html).toContain("Mesa 5");
    expect(html).toContain("Lanche &lt;Bom&gt;");
    expect(html).toContain("Dividido por 2");
    expect(html).toContain("NÃO É DOCUMENTO FISCAL");
  });

  it("monta o comprovante com forma, recebido e troco", () => {
    const conta = { tipo: "comanda", ref: "12", pedidos: 1, total: 43 };
    const html = htmlConta(conta, montarResumoConta(vendas), { pagamento: { forma: "dinheiro", recebido: 50, troco: 7 } });
    expect(html).toContain("COMPROVANTE DE PAGAMENTO");
    expect(html).toContain("Dinheiro");
    expect(html).toContain("Troco");
    expect(html).not.toContain("Dividido");
  });
});
