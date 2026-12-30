// Entrada pública do sistema Lanchonete. Outros sistemas importam SÓ daqui.
// Contratos de banco (RPCs/tabelas) estão em docs/integracoes.md.
export { default as CozinhaV2 } from "./telas/CozinhaV2";
export { default as MesasV2 } from "./telas/MesasV2";
export { default as SeletorModalidade } from "./pdv/SeletorModalidade";
export { default as TipoPedidoBar } from "./pdv/TipoPedidoBar";
export { default as SenhaChamadaModal } from "./pdv/SenhaChamadaModal";
export { default as ContasAbertasDrawer, ImprimirContaModal, FecharContaModal } from "./pdv/ContasAbertasDrawer";
export { default as MesasFaixa } from "./pdv/MesasFaixa";
export { default as ContaAbertaPainel } from "./pdv/ContaAbertaPainel";
export { agruparPedidosConta, mesasComConta } from "./pdv/contaPedidos";
export { default as ConfigLanchonete } from "./pdv/ConfigLanchonete";
export { default as MontadorPizza } from "./pdv/MontadorPizza";
export { default as ClienteDelivery } from "./pdv/ClienteDelivery";
export { ehProdutoPizza } from "./pdv/pizza";
export { normalizarTaxaEntrega, totalComTaxa, validarClienteDelivery, itensParaRepetir } from "./pdv/delivery";
export { modalidadeLancaNaConta, validarComandaRef, dadosClientePedido, podePagarNaRetirada, refContaRetirada, rotuloConta } from "./pdv/modalidadesPdv";
export { normalizarFoodConfig, labelModalidade, TIPOS_LOJA } from "./foodConfig";
export { listarMesas, obterMesaPublica } from "./mesaService";
export { etiquetaModalidade, numeroPedido, formatarSenha } from "./cozinha/pedidoCozinha";
export { TIPOS_CUPOM, cupomEfetivo, lerCupomSalvo, salvarCupom, montarComprovanteVenda } from "./pdv/cupomCliente";
export { default as PainelOpcoesInline } from "./pdv/PainelOpcoesInline";
export { default as CupomClienteSeletor } from "./pdv/CupomClienteSeletor";
export { montarResumoConta, valorPorPessoa, htmlConta, imprimirConta } from "./pdv/contaImpressao";
export { BotaoImprimirPedido } from "./cozinha/CupomPedido";
export { useOuvinteImpressaoPedido } from "./cozinha/useOuvinteImpressaoPedido";
export { imprimirHtml, larguraCupomSalva, imprimirPedido } from "./cozinha/impressao";
