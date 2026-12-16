import { describe, expect, it, vi } from "vitest";
import { Buffer } from "node:buffer";
import forge from "node-forge";
import {
  criptografar,
  descriptografar,
  materialDoPfx,
  certificadoVencido,
} from "../../server/nfse/certificado.js";
import {
  modoReal,
  montarDpsXml,
  validarCertificadoDoEmitente,
} from "../../api/nfse.js";

const chave = Buffer.alloc(32, 7);

function gerarPfx(senha) {
  const keys = forge.pki.rsa.generateKeyPair(1024);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 86400000);
  cert.validity.notAfter = new Date(Date.now() + 365 * 86400000);
  const attrs = [
    { name: "commonName", value: "EMPRESA TESTE LTDA:12345678000199" },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], senha, {
    algorithm: "3des",
  });
  const der = forge.asn1.toDer(p12).getBytes();
  return Buffer.from(der, "binary").toString("base64");
}

describe("nfseCertificado", () => {
  it("criptografa e descriptografa com AES-256-GCM", () => {
    const pacote = criptografar("segredo:123", chave);
    expect(pacote.startsWith("v1:")).toBe(true);
    expect(pacote).not.toContain("segredo");
    expect(descriptografar(pacote, chave)).toBe("segredo:123");
  });

  it("falha ao descriptografar com chave errada ou pacote inválido", () => {
    const pacote = criptografar("segredo", chave);
    expect(() => descriptografar(pacote, Buffer.alloc(32, 8))).toThrow();
    expect(() => descriptografar("lixo", chave)).toThrow(/inválido/);
  });

  it("lê PFX válido e extrai titular, documento e validade", () => {
    const pfxBase64 = gerarPfx("senha123");
    const material = materialDoPfx(pfxBase64, "senha123");
    expect(material.titular).toContain("EMPRESA TESTE LTDA");
    expect(material.documento).toBe("12345678000199");
    expect(material.validade).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(material.privateKeyPem).toContain("PRIVATE KEY");
    expect(material.certPem).toContain("CERTIFICATE");
  });

  it("rejeita PFX com senha errada ou vazio", () => {
    const pfxBase64 = gerarPfx("senha123");
    expect(() => materialDoPfx(pfxBase64, "errada")).toThrow(
      /não foi possível abrir o pfx/i
    );
    expect(() => materialDoPfx("", "senha123")).toThrow(/vazio/i);
  });

  it("detecta certificado vencido", () => {
    expect(certificadoVencido("2000-01-01")).toBe(true);
    expect(certificadoVencido("2999-12-31")).toBe(false);
    expect(certificadoVencido(null)).toBe(false);
  });

  it("ativa o modo real sem exigir certificado global no ambiente", () => {
    vi.stubEnv("NFSE_MODO", "real");
    vi.stubEnv("NFSE_CERT_PFX_BASE64", "");
    vi.stubEnv("NFSE_CERT_PASSWORD", "");
    try {
      expect(modoReal()).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("valida vínculo e validade do certificado A1 com o emitente", () => {
    const material = materialDoPfx(gerarPfx("senha123"), "senha123");
    expect(() =>
      validarCertificadoDoEmitente({ cnpj: "12345678000199" }, material)
    ).not.toThrow();
    expect(() =>
      validarCertificadoDoEmitente({ cpf: "12345678901" }, material)
    ).toThrow(/não corresponde/i);
    expect(() =>
      validarCertificadoDoEmitente(
        { cnpj: "12345678000199" },
        { ...material, validade: "2000-01-01" }
      )
    ).toThrow(/vencido/i);
  });

  it("monta DPS de pessoa física com CPF e Id tpInsc=1", () => {
    const { xml, id } = montarDpsXml({
      nDPS: 123,
      serie: "1",
      competencia: "2026-12-01",
      emitente: {
        tipo_pessoa: "PF",
        cpf: "12345678901",
        razao_social: "Profissional Autônomo",
        municipio_codigo: "3550308",
        codigo_servico: "010101",
        aliquota_iss: 5,
        regime_tributario: "isento",
      },
      tomador: { nome: "Cliente Teste", documento: "98765432100" },
      servico: {
        descricao: "Serviço prestado",
        valor: 100,
        aliquota: 5,
      },
    });
    expect(id.startsWith("DPS35503081")).toBe(true);
    expect(id).toContain("00012345678901");
    expect(xml).toContain("<CPF>12345678901</CPF>");
    expect(xml).not.toContain("<CNPJ>12345678901</CNPJ>");
  });
});
