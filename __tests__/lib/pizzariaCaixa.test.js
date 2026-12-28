import { describe, it, expect } from "vitest";
import {
  alternarSabor,
  ehProdutoPizza,
  fracaoSabor,
  gradienteFatias,
  gruposPizza,
  montarItemPizza,
  opcoesQtdSabores,
} from "../../src/sistemas/lanchonete/pdv/pizza";
import {
  itensParaRepetir,
  normalizarTaxaEntrega,
  totalComTaxa,
  validarClienteDelivery,
} from "../../src/sistemas/lanchonete/pdv/delivery";
import { normalizarFoodConfig } from "../../src/sistemas/lanchonete/foodConfig";

const pizza = {
  id: "11111111-1111-4111-8111-111111111111",
  nome: "Pizza",
  preco: 0,
  cardapio_config: {
    grupos: [
      { id: "tam", nome: "Tamanho", tipo: "unico", min: 1, max: 1, regra_preco: "maior", ativo: true,
        opcoes: [{ id: "m", nome: "Média", preco: 40, ativo: true }, { id: "g", nome: "Grande", preco: 50, ativo: true }] },
      { id: "sab", nome: "Sabores", tipo: "multiplo", min: 1, max: 3, regra_preco: "maior", ativo: true,
        opcoes: [
          { id: "cal", nome: "Calabresa", preco: 0, ativo: true },
          { id: "qua", nome: "Quatro queijos", preco: 8, ativo: true },
          { id: "fra", nome: "Frango", preco: 4, ativo: true },
        ] },
      { id: "bor", nome: "Borda", tipo: "unico", min: 0, max: 1, regra_preco: "somar", ativo: true,
        opcoes: [{ id: "cat", nome: "Catupiry", preco: 10, ativo: true }] },
      { id: "adi", nome: "Adicionais", tipo: "multiplo", min: 0, max: 2, regra_preco: "somar", ativo: true,
        opcoes: [{ id: "bac", nome: "Bacon", preco: 5, ativo: true }] },
    ],
  },
};

describe("montador de pizza", () => {
  it("separa tamanho, sabores, borda e outros grupos", () => {
    const g = gruposPizza(pizza);
    expect(g.tamanho.id).toBe("tam");
    expect(g.sabores.id).toBe("sab");
    expect(g.borda.id).toBe("bor");
    expect(g.outros.map((x) => x.id)).toEqual(["adi"]);
    expect(ehProdutoPizza(pizza)).toBe(true);
    expect(ehProdutoPizza({ id: "x", nome: "Refri", preco: 8 })).toBe(false);
  });

  it("limita a quantidade de sabores ao máximo do grupo (até 4)", () => {
    expect(opcoesQtdSabores(gruposPizza(pizza).sabores)).toEqual([1, 2, 3]);
    expect(opcoesQtdSabores({ min: 1, max: 8 })).toEqual([1, 2, 3, 4]);
    expect(fracaoSabor(1)).toBe("");
    expect(fracaoSabor(2)).toBe("1/2");
  });

  it("alterna sabores e troca o último quando já está cheio", () => {
    expect(alternarSabor([], "cal", 1)).toEqual(["cal"]);
    expect(alternarSabor(["cal"], "qua", 1)).toEqual(["qua"]);
    expect(alternarSabor(["cal"], "qua", 2)).toEqual(["cal", "qua"]);
    expect(alternarSabor(["cal", "qua"], "fra", 2)).toEqual(["cal", "fra"]);
    expect(alternarSabor(["cal", "qua"], "cal", 2)).toEqual(["qua"]);
  });

  it("desenha as fatias escolhidas", () => {
    expect(gradienteFatias(2, ["cal"])).toBe("conic-gradient(#f59e0b 0deg 180deg, #e2e8f0 180deg 360deg)");
  });

  it("exige tamanho e a quantidade exata de sabores", () => {
    expect(montarItemPizza(pizza, { qtdSabores: 1, sabores: ["cal"] }).ok).toBe(false);
    const r = montarItemPizza(pizza, { tamanhoId: "g", qtdSabores: 2, sabores: ["cal"] });
    expect(r).toEqual({ ok: false, mensagem: "Escolha 2 sabores." });
  });

  it("gera o item com preço (sabor mais caro + borda + adicional) e chave estável", () => {
    const r = montarItemPizza(pizza, {
      tamanhoId: "g", qtdSabores: 2, sabores: ["cal", "qua"], bordaId: "cat", outros: { adi: ["bac"] },
    }, " bem assada ");
    expect(r.ok).toBe(true);
    expect(r.payload.preco).toBe(50 + 8 + 10 + 5);
    expect(r.payload.observacao).toBe("bem assada");
    expect(r.payload.opcoes.map((o) => o.grupo_id)).toEqual(["tam", "sab", "bor", "adi"]);
    expect(r.payload.resumo).toContain("Sabores: Calabresa, Quatro queijos");
    const outra = montarItemPizza(pizza, {
      tamanhoId: "g", qtdSabores: 2, sabores: ["qua", "cal"], bordaId: "cat", outros: { adi: ["bac"] },
    }, "bem assada");
    expect(outra.payload.chave).toBe(r.payload.chave);
  });
});

describe("delivery pelo caixa", () => {
  it("normaliza a taxa de entrega e soma no total", () => {
    expect(normalizarTaxaEntrega("5,5")).toBe(5.5);
    expect(normalizarTaxaEntrega(-3)).toBe(0);
    expect(normalizarTaxaEntrega("abc")).toBe(0);
    expect(normalizarTaxaEntrega(5000)).toBe(999);
    expect(totalComTaxa(45.1, "4.9")).toBe(50);
  });

  it("exige nome, telefone com DDD e endereço", () => {
    expect(validarClienteDelivery({ telefone: "98988887777", endereco: "Rua A, 10" }).ok).toBe(false);
    expect(validarClienteDelivery({ nome: "Ana", telefone: "8888", endereco: "Rua A, 10" }).mensagem).toMatch(/telefone/);
    expect(validarClienteDelivery({ nome: "Ana", telefone: "(98) 98888-7777", endereco: "Rua" }).mensagem).toMatch(/endereço/);
    const ok = validarClienteDelivery({ nome: "  Ana  Maria ", telefone: "(98) 98888-7777", endereco: "Rua A, 10 - Centro" });
    expect(ok).toEqual({ ok: true, dados: { nome: "Ana Maria", telefone: "(98) 98888-7777", endereco: "Rua A, 10 - Centro" } });
  });

  it("repete o último pedido com o cadastro atual e ignora o que saiu do cardápio", () => {
    const refri = { id: "22222222-2222-4222-8222-222222222222", nome: "Refri 2L", preco: 12 };
    const { itens, ignorados } = itensParaRepetir([
      { produto_id: pizza.id, nome_produto: "Pizza", qtd: 1, opcoes: [
        { grupo_id: "tam", opcoes: [{ id: "m" }] },
        { grupo_id: "sab", opcoes: [{ id: "fra" }] },
      ] },
      { produto_id: refri.id, nome_produto: "Refri 2L", qtd: 2 },
      { produto_id: "33333333-3333-4333-8333-333333333333", nome_produto: "Lasanha", qtd: 1 },
      { produto_id: pizza.id, nome_produto: "Pizza", qtd: 1, opcoes: [{ grupo_id: "sab", opcoes: [{ id: "sumiu" }] }] },
    ], [pizza, refri]);
    expect(itens).toHaveLength(2);
    expect(itens[0].payload.preco).toBe(44);
    expect(itens[1]).toMatchObject({ qtd: 2, payload: null });
    expect(ignorados).toEqual(["Lasanha (fora do cardápio)", "Pizza (opção mudou)"]);
  });
});

describe("food_config: tipo de loja e taxa", () => {
  it("aceita pizzaria e taxa válida; ignora valores inválidos", () => {
    expect(normalizarFoodConfig(null)).toMatchObject({ tipo_loja: "geral", taxa_entrega: 0 });
    expect(normalizarFoodConfig({ tipo_loja: "pizzaria", taxa_entrega: 6.5 })).toMatchObject({ tipo_loja: "pizzaria", taxa_entrega: 6.5 });
    expect(normalizarFoodConfig({ tipo_loja: "hacker", taxa_entrega: -1 })).toMatchObject({ tipo_loja: "geral", taxa_entrega: 0 });
  });
});
