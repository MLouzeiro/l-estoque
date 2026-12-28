import process from "node:process";

function erroHttp(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

function configSupabase() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ""
  ).replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
  if (!url || (!serviceKey && !anonKey)) {
    throw erroHttp(
      500,
      "Supabase server não configurado (SUPABASE_URL/VITE_SUPABASE_URL e SUPABASE_ANON_KEY/VITE_SUPABASE_ANON_KEY)."
    );
  }
  return { url, serviceKey, anonKey };
}

export async function restFetch(
  path,
  { method = "GET", body, headers = {}, token } = {}
) {
  const { url, serviceKey, anonKey } = configSupabase();
  const chave = serviceKey || anonKey;
  const sessao = serviceKey || token;
  if (!sessao) {
    throw erroHttp(401, "Sessão do usuário obrigatória.");
  }
  const resposta = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: chave,
      Authorization: `Bearer ${sessao}`,
      "Content-Type": "application/json",
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const texto = await resposta.text();
  let json = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    /* resposta não-JSON */
  }
  if (!resposta.ok) {
    throw erroHttp(
      resposta.status,
      json?.message ||
        json?.error_description ||
        `Supabase HTTP ${resposta.status}`
    );
  }
  return json;
}

export function tokenDoCabecalho(req) {
  const cabecalho =
    req?.headers?.authorization || req?.headers?.Authorization || "";
  const encontrado = String(cabecalho).match(/^Bearer\s+(.+)$/i);
  return encontrado ? encontrado[1].trim() : null;
}

export async function usuarioDoToken(token) {
  const { url, serviceKey, anonKey } = configSupabase();
  if (!token) throw erroHttp(401, "Autenticação obrigatória.");
  const resposta = await fetch(`${url}/auth/v1/user`, {
    headers: {
      apikey: anonKey || serviceKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!resposta.ok) throw erroHttp(401, "Sessão inválida ou expirada.");
  return resposta.json();
}

export async function organizacaoDoUsuario(userId, token) {
  const linhas = await restFetch(
    `perfis?id=eq.${encodeURIComponent(userId)}&select=organizacao_id,cargo&limit=1`,
    { token }
  );
  const perfil = linhas?.[0];
  if (!perfil?.organizacao_id) {
    throw erroHttp(403, "Usuário sem organização vinculada.");
  }
  return perfil;
}

export async function obterEmitente(emitenteId, token) {
  const linhas = await restFetch(
    `emitentes_fiscais?id=eq.${encodeURIComponent(
      emitenteId
    )}&select=id,organizacao_id,razao_social,cnpj,cpf,certificado_ativo,certificado_validade,certificado_titular&limit=1`,
    { token }
  );
  return linhas?.[0] || null;
}

export async function obterCertificado(emitenteId, token) {
  const linhas = await restFetch(
    `emitente_certificados?emitente_id=eq.${encodeURIComponent(
      emitenteId
    )}&select=id,organizacao_id,emitente_id,pfx_cifrado,senha_cifrada,algoritmo,titular,validade&limit=1`,
    { token }
  );
  return linhas?.[0] || null;
}

export async function salvarCertificado({
  organizacaoId,
  emitenteId,
  pfxCifrado,
  senhaCifrada,
  titular,
  validade,
  usuarioId,
  token,
}) {
  await restFetch("emitente_certificados?on_conflict=emitente_id", {
    method: "POST",
    token,
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: {
      organizacao_id: organizacaoId,
      emitente_id: emitenteId,
      pfx_cifrado: pfxCifrado,
      senha_cifrada: senhaCifrada,
      algoritmo: "aes-256-gcm",
      titular: titular || null,
      validade: validade || null,
      created_by: usuarioId || null,
    },
  });
  await restFetch(
    `emitentes_fiscais?id=eq.${encodeURIComponent(
      emitenteId
    )}&organizacao_id=eq.${encodeURIComponent(organizacaoId)}`,
    {
      method: "PATCH",
      token,
      headers: { Prefer: "return=minimal" },
      body: {
        certificado_ativo: true,
        certificado_titular: titular || null,
        certificado_validade: validade || null,
      },
    }
  );
}

export async function removerCertificado({
  organizacaoId,
  emitenteId,
  token,
}) {
  await restFetch(
    `emitente_certificados?emitente_id=eq.${encodeURIComponent(
      emitenteId
    )}&organizacao_id=eq.${encodeURIComponent(organizacaoId)}`,
    { method: "DELETE", token, headers: { Prefer: "return=minimal" } }
  );
  await restFetch(
    `emitentes_fiscais?id=eq.${encodeURIComponent(
      emitenteId
    )}&organizacao_id=eq.${encodeURIComponent(organizacaoId)}`,
    {
      method: "PATCH",
      token,
      headers: { Prefer: "return=minimal" },
      body: {
        certificado_ativo: false,
        certificado_titular: null,
        certificado_validade: null,
      },
    }
  );
}
