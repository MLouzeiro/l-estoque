// Limpa a URL antes de enviar a visita para o Vercel Web Analytics.
// Tira ids e tokens (pedido, assinatura de OS, mesa, reset de senha) e mantém só os parâmetros utm_.

const ROTAS_COM_SEGREDO = [
  [/^\/pedido\/[^/]+/i, "/pedido/[id]"],
  [/^\/assinar-os\/[^/]+/i, "/assinar-os/[token]"],
];

export function limparUrlAnalytics(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  let caminho = u.pathname;
  for (const [re, troca] of ROTAS_COM_SEGREDO) caminho = caminho.replace(re, troca);
  const utm = new URLSearchParams();
  for (const [k, v] of u.searchParams) if (/^utm_[a-z]+$/i.test(k)) utm.append(k, v.slice(0, 100));
  const qs = utm.toString();
  return `${u.origin}${caminho}${qs ? `?${qs}` : ""}`;
}

/** beforeSend do <Analytics />: devolve o evento com a URL limpa (ou descarta se a URL for inválida). */
export function antesDeEnviarAnalytics(evento) {
  const url = limparUrlAnalytics(evento?.url);
  return url ? { ...evento, url } : null;
}
