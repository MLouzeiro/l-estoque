// Telas que o dono/gerente libera por usuário (Equipe & Permissões) e as funções prontas.
import { permissoesParaMapa } from './permissoes.js';

/** `modulo` = módulo contratado que a empresa precisa ter (null = disponível a toda empresa). */
export const TELAS = [
  { key: "dashboard", label: "Dashboard", modulo: null, rota: "/" },
  { key: "pdv", label: "Caixa", modulo: "pdv", rota: "/caixa" },
  { key: "mesas", label: "Mesas", modulo: "catalogo", rota: "/mesas" },
  { key: "cozinha", label: "Cozinha", modulo: "catalogo", rota: "/cozinha" },
  { key: "pedidos", label: "Pedidos", modulo: "catalogo", rota: "/pedidos" },
  { key: "estoque", label: "Produtos e Estoque", modulo: "estoque", rota: "/produtos" },
  { key: "estoque_saida", label: "Lançar saídas do estoque", modulo: "estoque", rota: null },
  { key: "ordens_servico", label: "Ordens de Serviço", modulo: "ordens_servico", rota: "/ordens-servico" },
  { key: "crm", label: "CRM", modulo: "crm", rota: "/crm/clientes" },
  { key: "contratos", label: "Contratos", modulo: "contratos", rota: "/contratos" },
  { key: "financeiro", label: "Financeiro", modulo: "financeiro", rota: "/financeiro" },
  { key: "notas", label: "Notas Fiscais", modulo: null, rota: "/notas-fiscais" },
  { key: "saude", label: "Saúde Financeira", modulo: null, rota: "/saude" },
  { key: "relatorios", label: "Relatórios", modulo: "relatorios", rota: "/relatorios" },
  { key: "ver_precos", label: "Ver preços/custos", modulo: null, rota: null },
];

export const FUNCOES = [
  { id: "garcom", label: "Garçom", telas: ["mesas", "pedidos"] },
  { id: "cozinha", label: "Cozinha", telas: ["cozinha"] },
  { id: "caixa", label: "Caixa", telas: ["pdv", "pedidos", "mesas"] },
  { id: "estoquista", label: "Estoquista", telas: ["estoque"] },
  { id: "financeiro", label: "Financeiro", telas: ["financeiro", "notas", "relatorios"] },
  { id: "gerente", label: "Gerente (tudo)", telas: [] },
];

/** Telas só do dono/gerente: nunca liberadas por permissão. */
export const TELAS_DO_GESTOR = ["equipe", "pagamentos"];

const ATENDIMENTO = ["mesas", "pedidos", "cozinha"];

/** Módulo da empresa exigido por uma tela (ou o próprio id, quando já é um módulo). */
export function moduloDaTela(id, temModulo) {
  // O Caixa é uma tela própria: vale para quem contratou o PDV ou o atendimento (lanchonete, pizzaria).
  if (id === "caixa") return temModulo && temModulo("pdv") ? "pdv" : "catalogo";
  if (TELAS_DO_GESTOR.includes(id)) return null;
  const tela = TELAS.find((t) => t.key === id);
  return tela ? tela.modulo : id;
}

/** Nomes antigos: "vendas" liberava o PDV; "catalogo" liberava mesas, cozinha e pedidos. */
export function expandirPermissoes(lista = []) {
  const s = new Set(lista);
  if (s.has("vendas")) s.add("pdv");
  if (s.has("catalogo")) ATENDIMENTO.forEach((k) => s.add(k));
  return [...s];
}

/** Já foi definido o que o usuário pode? (sem definição, o sistema mantém o acesso total, como antes). */
export function temPermissoesDefinidas(raw) {
  return Object.keys(permissoesParaMapa(raw)).some((k) => k !== "editar" && k !== "excluir");
}

/** O usuário (não gestor) tem a tela? "catalogo" vale para qualquer tela de atendimento. */
export function permiteTela(permissoes = [], id) {
  if (TELAS_DO_GESTOR.includes(id)) return false;
  if (id === "catalogo") return ["catalogo", ...ATENDIMENTO].some((k) => permissoes.includes(k));
  return permissoes.includes(id === "caixa" ? "pdv" : id);
}

/** Primeira tela liberada, para o usuário cair nela ao entrar. */
export function telaInicial(podeAcessar) {
  const tela = TELAS.find((t) => t.rota && podeAcessar(t.key === "pdv" ? "caixa" : t.key));
  return tela ? tela.rota : null;
}

/** Mapa gravado em perfis.permissoes: todas as telas explícitas (true/false). */
export function mapaDaFuncao(funcaoId, atual) {
  const funcao = FUNCOES.find((f) => f.id === funcaoId);
  const antigo = permissoesParaMapa(atual);
  const mapa = {};
  TELAS.forEach((t) => { mapa[t.key] = funcaoId === "gerente" || Boolean(funcao?.telas.includes(t.key)); });
  if (typeof antigo.editar === "boolean") mapa.editar = antigo.editar;
  if (typeof antigo.excluir === "boolean") mapa.excluir = antigo.excluir;
  return mapa;
}

/** Telas marcadas hoje (já com os nomes antigos convertidos). */
export function telasMarcadas(raw) {
  const ativas = Object.entries(permissoesParaMapa(raw)).filter(([, v]) => v === true).map(([k]) => k);
  return expandirPermissoes(ativas).filter((k) => TELAS.some((t) => t.key === k));
}

/** "gerente" | id da função | "personalizado" | "total" (nada definido). */
export function funcaoDoUsuario(usuario) {
  if (usuario?.is_admin || ["dono", "admin", "gestor"].includes(usuario?.cargo)) return "gerente";
  if (!temPermissoesDefinidas(usuario?.permissoes)) return "total";
  const marcadas = telasMarcadas(usuario.permissoes).filter((k) => k !== "ver_precos").sort().join(",");
  const igual = FUNCOES.find((f) => f.id !== "gerente" && [...f.telas].sort().join(",") === marcadas);
  return igual ? igual.id : "personalizado";
}
