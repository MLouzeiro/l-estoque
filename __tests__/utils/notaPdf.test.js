import { describe, it, expect } from "vitest";
import { criarPdfNota } from "../../src/sistemas/financeiro/notaPdf";

const base = {
  numero: "123",
  serie: "1",
  competencia: "2026-12-01",
  created_at: "2026-12-15T12:00:00Z",
  status: "emitida",
  valor_servicos: 1500,
  valor_deducoes: 0,
  aliquota_iss: 5,
  valor_iss: 75,
  valor_liquido: 1425,
  descricao_servico: "Prestação de serviços de desenvolvimento de software sob demanda, incluindo manutenção evolutiva, suporte técnico mensal e consultoria especializada para adequação de sistemas.",
  payload_json: {
    emitente: { razao_social: "MLOUZEIRO SERVICOS LTDA", cnpj: "12345678000199", municipio: "Fortaleza", uf: "CE", endereco: "Rua Exemplo, 100", email: "contato@exemplo.com" },
    tomador: { nome: "CLIENTE EXEMPLO SA", documento: "98765432000111", endereco: "Av. Principal, 2000, Sala 10", uf: "CE" },
    servico: { codigo: "01.01", descricao: "Desenvolvimento de software" },
  },
};

describe("notaPdf", () => {
  it("gera DANFSe em uma unica folha A4", () => {
    const doc = criarPdfNota(base);
    expect(doc.getNumberOfPages()).toBe(1);
    expect(Math.round(doc.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(doc.internal.pageSize.getHeight())).toBe(297);
  });

  it("mantem uma folha mesmo com descricao longa e nota simulada", () => {
    const doc = criarPdfNota({
      ...base,
      simulada: true,
      descricao_servico: Array(20).fill("Descrição extensa do serviço prestado com detalhes contratuais e fiscais.").join(" "),
      payload_json: {
        ...base.payload_json,
        emitente: { ...base.payload_json.emitente, endereco: "Avenida Muito Comprida, 12345, Bloco B, Apartamento 999, Bairro Extenso" },
        tomador: { ...base.payload_json.tomador, endereco: "Rua Muito Longa, 98765, Edifício Comercial, Conjunto 1234, Centro" },
      },
    });
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
