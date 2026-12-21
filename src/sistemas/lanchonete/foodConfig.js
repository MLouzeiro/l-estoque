// Configuração de atendimento (lanchonete/restaurante) por empresa.
// Espelha organizacoes.food_config (migration 026). Todas as chaves são
// opcionais no banco; aqui sempre devolvemos o objeto completo com padrões.

export const MODALIDADES_FOOD = Object.freeze([
  { id: "pdv", label: "Venda direta", pagaNaHora: true, vaiParaCozinha: false },
  { id: "consumo_local", label: "Balcão (comer aqui)", pagaNaHora: true, vaiParaCozinha: true },
  { id: "retirada", label: "Para viagem", pagaNaHora: true, vaiParaCozinha: true },
  { id: "mesa", label: "Mesa", pagaNaHora: false, vaiParaCozinha: true },
  { id: "comanda", label: "Comanda", pagaNaHora: false, vaiParaCozinha: true },
  { id: "delivery", label: "Delivery", pagaNaHora: true, vaiParaCozinha: true },
]);

const IDS_MODALIDADES = MODALIDADES_FOOD.map((m) => m.id);

export const FOOD_CONFIG_PADRAO = Object.freeze({
  modalidades: Object.freeze([...IDS_MODALIDADES]),
  cozinha_tela: true,
  cozinha_painel: true,
  cozinha_impressao: false,
  impressao_automatica: false,
  senha_chamada: true,
});

const CHAVES_BOOLEANAS = [
  "cozinha_tela",
  "cozinha_painel",
  "cozinha_impressao",
  "impressao_automatica",
  "senha_chamada",
];

function lerObjeto(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const obj = JSON.parse(raw);
      return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

export function normalizarFoodConfig(raw) {
  const cfg = lerObjeto(raw);
  const saida = {
    ...FOOD_CONFIG_PADRAO,
    modalidades: [...FOOD_CONFIG_PADRAO.modalidades],
  };

  if (Array.isArray(cfg.modalidades)) {
    const validas = IDS_MODALIDADES.filter((id) => cfg.modalidades.includes(id));
    // "Venda direta" sempre fica disponível para o PDV não ficar sem opção.
    saida.modalidades = validas.length ? validas : ["pdv"];
  }

  for (const chave of CHAVES_BOOLEANAS) {
    if (typeof cfg[chave] === "boolean") saida[chave] = cfg[chave];
  }
  return saida;
}

export function labelModalidade(id) {
  const modalidade = MODALIDADES_FOOD.find((m) => m.id === id);
  return modalidade ? modalidade.label : id ? String(id) : "";
}
