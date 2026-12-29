import { describe, it, expect, beforeEach } from "vitest";
import { cupomEfetivo, lerCupomSalvo, salvarCupom, montarComprovanteVenda } from "../../src/sistemas/lanchonete/pdv/cupomCliente";
import { htmlConta } from "../../src/sistemas/lanchonete/pdv/contaImpressao";

describe("cupomEfetivo", () => {
  it("sem escolha: NFC-e quando o emissor está ativo, senão sem cupom", () => {
    expect(cupomEfetivo(null, { nfceAtivo: true })).toBe("nfce");
    expect(cupomEfetivo(null, { nfceAtivo: false })).toBe("nenhum");
  });
  it("NFC-e escolhida sem emissor vira comprovante", () => {
    expect(cupomEfetivo("nfce", { nfceAtivo: false })).toBe("comprovante");
  });
  it("respeita escolhas válidas e ignora lixo", () => {
    expect(cupomEfetivo("comprovante", { nfceAtivo: true })).toBe("comprovante");
    expect(cupomEfetivo("nenhum", { nfceAtivo: true })).toBe("nenhum");
    expect(cupomEfetivo("xpto", { nfceAtivo: false })).toBe("nenhum");
  });
});

describe("salvar/ler cupom por empresa", () => {
  beforeEach(() => {
    const mem = new Map();
    globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  });
  it("guarda por empresa e ignora valor inválido", () => {
    salvarCupom("org-a", "comprovante");
    salvarCupom("org-b", "xpto");
    expect(lerCupomSalvo("org-a")).toBe("comprovante");
    expect(lerCupomSalvo("org-b")).toBeNull();
  });
});

describe("montarComprovanteVenda", () => {
  const carrinho = [
    { nome: "Combo X-Burguer", qtd: 1, preco: 36.9, resumo: "Batata M · Coca lata · + Bacon", observacao: "sem cebola" },
    { nome: "Milkshake", qtd: 2, preco: 15.9 },
  ];

  it("soma itens, calcula troco e leva as opções", () => {
    const c = montarComprovanteVenda({ carrinho, totais: { desconto: 0, total: 68.7 }, forma: "dinheiro", recebido: 100, titulo: "Balcão · João · senha 042" });
    expect(c.resumo.subtotal).toBe(68.7);
    expect(c.resumo.itens[0].opcoes).toBe("Batata M · Coca lata · + Bacon · sem cebola");
    expect(c.resumo.itens[1].subtotal).toBe(31.8);
    expect(c.pagamento).toEqual({ forma: "dinheiro", recebido: 100, troco: 31.3 });
    expect(c.conta.rotulo).toBe("Balcão · João · senha 042");
  });

  it("Pix não tem troco nem recebido", () => {
    const c = montarComprovanteVenda({ carrinho, totais: { total: 68.7 }, forma: "pix", recebido: 100 });
    expect(c.pagamento).toEqual({ forma: "pix", recebido: null, troco: 0 });
  });

  it("sem total informado usa subtotal − desconto + taxa", () => {
    const c = montarComprovanteVenda({ carrinho, totais: { desconto: 8.7, taxa_servico: 5 }, forma: "debito" });
    expect(c.resumo.total).toBe(65);
  });

  it("vira comprovante não fiscal com o título da venda", () => {
    const c = montarComprovanteVenda({ carrinho, totais: { total: 68.7 }, forma: "pix", titulo: "Venda 1234" });
    const html = htmlConta(c.conta, c.resumo, { pagamento: c.pagamento, empresa: "Loja <QA>" });
    expect(html).toContain("COMPROVANTE DE PAGAMENTO");
    expect(html).toContain("Venda 1234");
    expect(html).toContain("NÃO É DOCUMENTO FISCAL");
    expect(html).toContain("Loja &lt;QA&gt;");
  });
});
