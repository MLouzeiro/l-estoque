// Tour de boas-vindas mostrado no primeiro acesso de cada usuario.
// Os passos aparecem conforme os modulos liberados para a empresa e o cargo.

export const VERSAO_TOUR = 2;

export const PASSOS_TOUR = [
  {
    id: 'boas-vindas',
    titulo: 'Bem-vindo ao L-Sistema',
    texto: 'Em 1 minuto mostramos onde fica cada coisa. Você pode pular e rever este tour quando quiser em Autoajuda.',
  },
  {
    id: 'dashboard',
    rota: '/',
    titulo: 'Dashboard',
    texto: 'O resumo do dia: vendas, estoque baixo, contas a pagar e receber e recomendações automáticas.',
  },
  {
    id: 'produtos',
    rota: '/produtos',
    mod: 'estoque',
    titulo: 'Produtos & Estoque',
    texto: 'Cadastre produtos com foto, preço, estoque mínimo e opções de cardápio (tamanhos, sabores, adicionais). O alerta vermelho no menu mostra o que está acabando.',
  },
  {
    id: 'pdv',
    rota: '/pdv',
    mod: 'pdv',
    titulo: 'PDV (F2)',
    texto: 'Venda no balcão: abra o caixa, busque o produto, escolha Balcão, Viagem, Mesa, Comanda ou Delivery e receba em dinheiro, Pix, débito ou crédito.',
  },
  {
    id: 'pedidos',
    rota: '/pedidos',
    mod: 'catalogo',
    titulo: 'Catálogo & Pedidos: a tela do caixa',
    texto: 'Seu cardápio online e todos os pedidos num só painel. O cliente escolhe Pix, Dinheiro (com troco) ou Cartão; quando ele avisa que pagou o Pix, toca um alerta aqui e você clica em "Confirmar Pix recebido".',
  },
  {
    id: 'mesas',
    rota: '/mesas',
    mod: 'catalogo',
    titulo: 'Mesas & QR',
    texto: 'Crie as mesas e imprima o QR Code de cada uma. O cliente pede pelo celular e a mesa fica Ocupada sozinha, ao vivo.',
  },
  {
    id: 'cozinha',
    rota: '/cozinha',
    mod: 'catalogo',
    titulo: 'Cozinha',
    texto: 'Abra numa TV ou tablet: os pedidos chegam com senha, mesa e observações. Toque para avançar o preparo ou imprima o cupom térmico.',
  },
  {
    id: 'financeiro',
    rota: '/financeiro',
    mod: 'financeiro',
    titulo: 'Financeiro',
    texto: 'Contas a pagar e receber, fluxo de caixa, conciliação por extrato e Saúde Financeira com metas e alertas.',
  },
  {
    id: 'equipe',
    rota: '/equipe',
    adminOnly: true,
    titulo: 'Equipe & Permissões',
    texto: 'Convide quem trabalha com você e escolha o que cada pessoa pode ver e fazer.',
  },
  {
    id: 'ajuda',
    rota: '/ajuda',
    titulo: 'Dúvidas? Léo e Autoajuda',
    texto: 'Clique no Léo, no canto da tela, ou abra a Autoajuda: cada tela tem prints e passo a passo. Bom trabalho!',
  },
];

export function passosTour({ podeModulo = () => true, isOrgAdmin = false } = {}) {
  return PASSOS_TOUR.filter((p) => (!p.mod || podeModulo(p.mod)) && (!p.adminOnly || isOrgAdmin));
}

export function chaveTour(userId) {
  return `lsistema_tour_v${VERSAO_TOUR}_${userId || 'anon'}`;
}

export function tourJaVisto(armazenamento, userId) {
  try { return armazenamento.getItem(chaveTour(userId)) === '1'; } catch { return true; }
}

export function marcarTourVisto(armazenamento, userId) {
  try { armazenamento.setItem(chaveTour(userId), '1'); } catch { /* modo privado */ }
}

export const EVENTO_ABRIR_TOUR = 'lsistema:abrir-tour';
