export const PERMISSOES_PADRAO = [
  "dashboard",
  "financeiro",
  "estoque",
  "contratos",
  "relatorios",
  "pdv",
  "ordens_servico",
  "crm",
  "catalogo",
  "mesas",
  "pedidos",
  "cozinha",
  "notas",
  "saude",
];

export const PERMISSOES_SUPER_ADMIN = [
  ...PERMISSOES_PADRAO,
  "admin",
  "equipe",
];

export function permissoesParaMapa(raw) {
  const mapa = {};

  if (Array.isArray(raw)) {
    raw.forEach((modulo) => {
      if (typeof modulo === "string" && modulo.trim()) {
        mapa[modulo] = true;
      }
    });
    return mapa;
  }

  if (!raw || typeof raw !== "object") {
    return mapa;
  }

  Object.entries(raw).forEach(([chave, valor]) => {
    if (/^\d+$/.test(chave) && typeof valor === "string" && valor.trim()) {
      mapa[valor] = true;
    } else if (typeof valor === "boolean") {
      mapa[chave] = valor;
    }
  });

  return mapa;
}

export function permissoesParaArray(raw) {
  return Object.entries(permissoesParaMapa(raw))
    .filter(([chave, valor]) => valor === true && chave !== "editar" && chave !== "excluir")
    .map(([chave]) => chave);
}
