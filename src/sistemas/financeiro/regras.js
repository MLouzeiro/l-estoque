// Regras e serviços do Financeiro sem tela (cálculos, resumo, notas, IR, saúde).
export * from "./financeiroCalculos";
export * from "./financeiroIndicadores";
export * from "./financeiroResumo";
export * from "./financeiroService";
export * from "./notaService";
export * from "./notaContrato";
export * from "./notaPdf";
export * from "./saudeInteligencia";
// rotuloMes existe em irCalculos e saudeInteligencia: vale o da saudeInteligencia (usado em Contratos).
export { rotuloMes } from "./saudeInteligencia";
export * from "./irCalculos";
export * from "./saudeCalculos";
export * from "./analistaFinanceiro";
export * from "./conciliacaoBancaria";
export * from "./nfceService";
export { lerNfceXml, htmlDanfeNfce, imprimirDanfeNfce, baixarXmlNfce } from "./nfceDanfe";
