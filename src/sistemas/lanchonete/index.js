// Entrada pública do sistema Lanchonete. Outros sistemas importam SÓ daqui.
// Contratos de banco (RPCs/tabelas) estão em docs/integracoes.md.
export { default as CozinhaV2 } from "./telas/CozinhaV2";
export { default as MesasV2 } from "./telas/MesasV2";
export { default as SeletorModalidade } from "./pdv/SeletorModalidade";
export { default as TipoPedidoBar } from "./pdv/TipoPedidoBar";
export { default as SenhaChamadaModal } from "./pdv/SenhaChamadaModal";
export { default as ContasAbertasDrawer } from "./pdv/ContasAbertasDrawer";
export { default as ConfigLanchonete } from "./pdv/ConfigLanchonete";
export { modalidadeLancaNaConta, validarComandaRef, dadosClientePedido, podePagarNaRetirada, refContaRetirada, rotuloConta } from "./pdv/modalidadesPdv";
export { normalizarFoodConfig, labelModalidade } from "./foodConfig";
export { listarMesas, obterMesaPublica } from "./mesaService";
export { etiquetaModalidade, numeroPedido, formatarSenha } from "./cozinha/pedidoCozinha";
export { montarResumoConta, valorPorPessoa, htmlConta, imprimirConta } from "./pdv/contaImpressao";
export { BotaoImprimirPedido } from "./cozinha/CupomPedido";
export { useOuvinteImpressaoPedido } from "./cozinha/useOuvinteImpressaoPedido";
export { imprimirHtml, larguraCupomSalva } from "./cozinha/impressao";
