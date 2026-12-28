// API NFC-e (cupom fiscal eletrônico, modelo 65) — Vercel Serverless (Node).
// Usa o certificado A1 do emitente (mesmo cadastro da NFS-e) e a Sefaz da UF
// (Maranhão → SVRS). Ambiente por emitente: homologação (teste) ou produção.
// Segredos (PFX, senha, CSC) ficam cifrados e só são abertos aqui.

import {
  lerChaveMestre,
  criptografar,
  descriptografar,
  materialDoPfx,
  certificadoVencido,
} from "../server/nfse/certificado.js";
import {
  restFetch,
  tokenDoCabecalho,
  usuarioDoToken,
  organizacaoDoUsuario,
  obterCertificado,
} from "../server/nfse/supabaseAdmin.js";
import {
  CODIGO_UF,
  erroNfce,
  soDigitos,
  urlsDaUf,
  pendenciasEmitente,
  montarNfceXml,
  montarQrCode,
  infNfeSupl,
  inserirSupl,
  envelopeAutorizacao,
  envelopeStatus,
  envelopeConsulta,
  envelopeEvento,
  montarEventoCancelamento,
  lerRetornoAutorizacao,
  lerRetornoEvento,
  lerRetornoSimples,
  montarNfeProc,
  dataHoraBrasilia,
} from "../server/nfce/nfceXml.js";
import { assinar, postarSoap } from "../server/nfce/sefaz.js";

const CAMPOS_EMITENTE =
  "id,organizacao_id,tipo_pessoa,cnpj,cpf,razao_social,nome_fantasia,inscricao_estadual,endereco,numero," +
  "complemento,bairro,municipio,municipio_codigo,uf,cep,telefone,regime_tributario,ativo,nfce_ativa," +
  "nfce_ambiente,nfce_serie,nfce_numero_inicial,nfce_csc_id,nfce_csc_cifrado,nfce_qr_versao," +
  "nfce_ncm_padrao,nfce_cfop_padrao,nfce_csosn_padrao";

const enc = encodeURIComponent;

// ---------------------------------------------------------------------------
// Contexto (usuário, emitente, certificado)
// ---------------------------------------------------------------------------

async function sessao(req) {
  const token = tokenDoCabecalho(req);
  if (!token) throw erroNfce("Autenticação obrigatória.", 401);
  const usuario = await usuarioDoToken(token);
  const perfil = await organizacaoDoUsuario(usuario.id, token);
  return { token, usuario, perfil };
}

async function rpc(nome, args, token) {
  return restFetch(`rpc/${nome}`, { method: "POST", body: args, token });
}

async function exigirAdmin(perfil, token) {
  let admin = false;
  try {
    admin = await rpc("app_is_org_admin", { p_organizacao_id: perfil.organizacao_id }, token);
  } catch {
    admin = ["dono", "admin", "gestor", "super_admin"].includes(perfil.cargo);
  }
  if (admin !== true) throw erroNfce("Somente o administrador pode fazer isso.", 403);
}

async function carregarEmitente(emitenteId, perfil, token) {
  const filtro = emitenteId
    ? `id=eq.${enc(emitenteId)}`
    : `organizacao_id=eq.${enc(perfil.organizacao_id)}&nfce_ativa=eq.true&ativo=eq.true&order=created_at.asc`;
  const linhas = await restFetch(`emitentes_fiscais?${filtro}&select=${CAMPOS_EMITENTE}&limit=1`, { token });
  const emitente = linhas?.[0];
  if (!emitente) {
    throw erroNfce(
      emitenteId
        ? "Emitente fiscal não encontrado."
        : "Nenhum emitente com NFC-e ativada. Configure em Notas → NFC-e.",
      404
    );
  }
  if (emitente.organizacao_id !== perfil.organizacao_id) {
    throw erroNfce("Emitente não pertence à sua organização.", 403);
  }
  return emitente;
}

async function carregarCertificado(emitente, token) {
  const registro = await obterCertificado(emitente.id, token);
  if (!registro || registro.organizacao_id !== emitente.organizacao_id) {
    throw erroNfce("Envie o certificado A1 (.pfx) do emitente antes de emitir NFC-e (Notas → emitente fiscal).");
  }
  const chave = lerChaveMestre();
  const material = materialDoPfx(
    descriptografar(registro.pfx_cifrado, chave),
    descriptografar(registro.senha_cifrada, chave)
  );
  if (certificadoVencido(material.validade)) {
    throw erroNfce(`Certificado A1 vencido em ${material.validade}.`);
  }
  const doc = soDigitos(material.documento);
  if (doc && doc !== soDigitos(emitente.cnpj)) {
    throw erroNfce("O certificado A1 não é do CNPJ do emitente.");
  }
  return material;
}

function cscDoEmitente(emitente) {
  if (!emitente.nfce_csc_cifrado) return null;
  return descriptografar(emitente.nfce_csc_cifrado, lerChaveMestre());
}

function tpAmbDe(ambiente) {
  return ambiente === "producao" ? 1 : 2;
}

function respTecDoAmbiente() {
  return {
    cnpj: process.env.NFCE_RESP_TEC_CNPJ,
    contato: process.env.NFCE_RESP_TEC_CONTATO,
    email: process.env.NFCE_RESP_TEC_EMAIL,
    fone: process.env.NFCE_RESP_TEC_FONE,
  };
}

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

function statusConfiguracao() {
  const dicas = [];
  if (!process.env.NFSE_CERT_MASTER_KEY) dicas.push("NFSE_CERT_MASTER_KEY ausente: não dá para abrir o certificado nem o CSC.");
  if (!process.env.NFCE_RESP_TEC_CNPJ) dicas.push("NFCE_RESP_TEC_* ausente: grupo do responsável técnico não será enviado (algumas UFs exigem).");
  return { ok: true, ufs: ["MA"], dicas };
}

async function salvarConfig(dados, req) {
  const { token, perfil } = await sessao(req);
  await exigirAdmin(perfil, token);
  const emitente = await carregarEmitente(dados?.emitente_id, perfil, token);
  const corpo = {};
  if (dados?.csc_id !== undefined) {
    const id = soDigitos(dados.csc_id);
    if (id && !(Number(id) > 0 && id.length <= 6)) throw erroNfce("ID do CSC inválido (número de até 6 dígitos).");
    corpo.nfce_csc_id = id || null;
  }
  if (dados?.csc !== undefined && String(dados.csc).trim()) {
    const csc = String(dados.csc).trim();
    if (csc.length < 16 || csc.length > 36) throw erroNfce("CSC inválido: deve ter entre 16 e 36 caracteres.");
    corpo.nfce_csc_cifrado = criptografar(csc);
  }
  if (dados?.remover_csc) {
    corpo.nfce_csc_cifrado = null;
    corpo.nfce_csc_id = null;
  }
  if (!Object.keys(corpo).length) return { ok: true };
  await restFetch(`emitentes_fiscais?id=eq.${enc(emitente.id)}&organizacao_id=eq.${enc(perfil.organizacao_id)}`, {
    method: "PATCH",
    token,
    headers: { Prefer: "return=minimal" },
    body: corpo,
  });
  return { ok: true, csc_configurado: !!(corpo.nfce_csc_cifrado ?? emitente.nfce_csc_cifrado) && !dados?.remover_csc };
}

async function testarConexao(dados, req) {
  const { token, perfil } = await sessao(req);
  const emitente = await carregarEmitente(dados?.emitente_id, perfil, token);
  const falta = pendenciasEmitente(emitente);
  const material = await carregarCertificado(emitente, token);
  const urls = urlsDaUf(emitente.uf, emitente.nfce_ambiente);
  const resposta = await postarSoap(
    urls.status,
    envelopeStatus({ tpAmb: tpAmbDe(emitente.nfce_ambiente), cUF: CODIGO_UF[String(emitente.uf).toUpperCase()] }),
    material
  );
  const ret = lerRetornoSimples(resposta.xml);
  return {
    ok: ret.cStat === "107",
    cstat: ret.cStat,
    motivo: ret.xMotivo || `HTTP ${resposta.status}`,
    ambiente: emitente.nfce_ambiente,
    certificado: { titular: material.titular, validade: material.validade },
    pendencias: falta,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idsDaVenda(dados) {
  const lista = Array.isArray(dados?.venda_ids) && dados.venda_ids.length ? dados.venda_ids : [dados?.venda_id];
  const ids = [...new Set(lista.filter(Boolean).map(String))];
  if (!ids.length) throw erroNfce("venda_id obrigatório.");
  if (ids.length > 50 || ids.some((id) => !UUID.test(id))) throw erroNfce("Venda inválida.");
  return ids.sort();
}

/** Junta um ou mais pedidos (conta de mesa/comanda) numa venda só para a NFC-e. */
export function juntarVendas(vendas) {
  const soma = (campo) => Math.round(vendas.reduce((a, v) => a + Number(v[campo] || 0), 0) * 100) / 100;
  const formas = [...new Set(vendas.map((v) => v.forma_pagamento).filter(Boolean))];
  return {
    ...vendas[0],
    total: soma("total"),
    desconto: soma("desconto"),
    taxa_servico: soma("taxa_servico"),
    forma_pagamento: formas.length === 1 ? formas[0] : formas.length ? "outros" : vendas[0].forma_pagamento,
    pagamento_detalhes: vendas.length === 1 ? vendas[0].pagamento_detalhes : {},
    venda_itens: vendas.flatMap((v) => v.venda_itens || []),
  };
}

async function carregarVenda(ids, perfil, token) {
  const linhas = await restFetch(
    `vendas?id=in.(${ids.map(enc).join(",")})&organizacao_id=eq.${enc(perfil.organizacao_id)}` +
      `&select=id,total,subtotal,desconto,taxa_servico,forma_pagamento,pagamento_detalhes,modalidade,status,cliente,` +
      `venda_itens(nome_produto,qtd,quantidade,preco_unitario,subtotal,opcoes,produto_id,` +
      `produtos(codigo,sigla,ncm,cest,cfop,csosn,origem))`,
    { token }
  );
  if (!linhas?.length || linhas.length !== ids.length) throw erroNfce("Venda não encontrada.", 404);
  return juntarVendas(linhas);
}

async function registrar(id, status, dados, token) {
  await rpc("nfce_registrar", { p_id: id, p_status: status, p_dados: dados }, token);
}

function resposta(reserva, emitente, extra) {
  return {
    id: reserva.id,
    numero: reserva.numero,
    serie: reserva.serie,
    ambiente: reserva.ambiente,
    emitente_id: emitente.id,
    ...extra,
  };
}

async function emitir(dados, req) {
  const { token, perfil } = await sessao(req);
  const ids = idsDaVenda(dados);
  const emitente = await carregarEmitente(dados.emitente_id, perfil, token);
  if (!emitente.nfce_ativa) throw erroNfce("NFC-e não está ativada para este emitente.");
  const falta = pendenciasEmitente(emitente);
  if (falta.length) throw erroNfce(`Complete o emitente fiscal: ${falta.join(", ")}.`);
  const material = await carregarCertificado(emitente, token);
  const csc = cscDoEmitente(emitente);
  const versaoQr = Number(emitente.nfce_qr_versao) === 3 ? 3 : 2;
  if (versaoQr === 2 && (!csc || !emitente.nfce_csc_id)) {
    throw erroNfce("Cadastre o ID do CSC e o CSC (gerados no portal da Sefaz) na configuração da NFC-e.");
  }
  const venda = await carregarVenda(ids, perfil, token);
  const itens = (venda.venda_itens || []).map((it) => ({ ...it, produto: it.produtos || {} }));
  const cpf = soDigitos(dados.cpf);

  const reserva = await rpc(
    "nfce_reservar",
    { p_venda_ids: ids, p_emitente_id: emitente.id, p_cpf: cpf || null },
    token
  );
  const tpAmb = tpAmbDe(reserva.ambiente);
  const urls = urlsDaUf(emitente.uf, reserva.ambiente);

  let montado;
  try {
    montado = montarNfceXml({
      emitente,
      venda,
      itens,
      numero: reserva.numero,
      serie: reserva.serie,
      tpAmb,
      cNF: reserva.cnf,
      cpfConsumidor: reserva.cpf_consumidor || cpf,
      nomeConsumidor: venda.cliente,
      respTec: respTecDoAmbiente(),
      infCpl: dados.observacao,
    });
  } catch (erro) {
    await registrar(reserva.id, "erro", { motivo: erro.message }, token);
    throw erro;
  }

  const qrcode = montarQrCode({
    chave: montado.chave,
    tpAmb,
    urlQr: urls.qrcode,
    versao: versaoQr,
    cscId: emitente.nfce_csc_id,
    csc,
  });
  const nfe = assinar(
    inserirSupl(montado.xml, infNfeSupl(qrcode, urls.urlChave)),
    { alvo: "infNFe", pai: "NFe" },
    material
  );

  let ret;
  try {
    const r = await postarSoap(urls.autorizacao, envelopeAutorizacao(nfe, String(Date.now()).slice(-15)), material);
    ret = lerRetornoAutorizacao(r.xml);
    if (!ret.cStatLote) throw erroNfce(`Resposta inesperada da Sefaz (HTTP ${r.status}).`, 502);
  } catch (erro) {
    await registrar(
      reserva.id,
      "erro",
      { chave: montado.chave, motivo: `Sem retorno da Sefaz: ${erro.message}. Toque em "Tentar de novo".` },
      token
    );
    throw erro;
  }

  // Duplicidade: a nota pode ter sido autorizada numa tentativa anterior.
  if (!ret.autorizada && ret.duplicidade) {
    try {
      const c = await postarSoap(urls.consulta, envelopeConsulta({ tpAmb, chave: montado.chave }), material);
      const cons = lerRetornoSimples(c.xml);
      if (["100", "150"].includes(cons.cStat) && cons.protNFe) {
        ret = { ...ret, autorizada: true, protNFe: cons.protNFe, protocolo: cons.protocolo, cStat: cons.cStat, xMotivo: cons.xMotivo };
      }
    } catch {
      /* segue como rejeitada */
    }
  }

  const base = {
    chave: montado.chave,
    valor_total: montado.total,
    qrcode_url: qrcode,
    url_chave: urls.urlChave,
    cstat: ret.cStat || ret.cStatLote,
  };

  if (ret.autorizada) {
    const xml = montarNfeProc(nfe, ret.protNFe);
    await registrar(reserva.id, "autorizada", { ...base, protocolo: ret.protocolo, motivo: ret.xMotivo, xml }, token);
    return resposta(reserva, emitente, {
      ok: true,
      status: "autorizada",
      ...base,
      protocolo: ret.protocolo,
      motivo: ret.xMotivo,
      xml,
    });
  }

  const motivo = `${ret.cStat || ret.cStatLote} - ${ret.xMotivo || ret.xMotivoLote || "Rejeitada"}`;
  await registrar(reserva.id, "rejeitada", { ...base, motivo }, token);
  return resposta(reserva, emitente, { ok: false, status: "rejeitada", ...base, motivo, erro: `Sefaz recusou: ${motivo}` });
}

async function carregarEmissao(id, perfil, token) {
  const linhas = await restFetch(
    `nfce_emissoes?id=eq.${enc(id)}&organizacao_id=eq.${enc(perfil.organizacao_id)}&select=*&limit=1`,
    { token }
  );
  const emissao = linhas?.[0];
  if (!emissao) throw erroNfce("NFC-e não encontrada.", 404);
  return emissao;
}

async function cancelar(dados, req) {
  const { token, perfil } = await sessao(req);
  await exigirAdmin(perfil, token);
  if (!dados?.id) throw erroNfce("id da NFC-e obrigatório.");
  const emissao = await carregarEmissao(dados.id, perfil, token);
  if (emissao.status !== "autorizada") throw erroNfce("Só NFC-e autorizada pode ser cancelada.");
  const emitente = await carregarEmitente(emissao.emitente_id, perfil, token);
  const material = await carregarCertificado(emitente, token);
  const tpAmb = tpAmbDe(emissao.ambiente);
  const urls = urlsDaUf(emitente.uf, emissao.ambiente);

  const evento = assinar(
    montarEventoCancelamento({
      chave: emissao.chave,
      cnpj: emitente.cnpj,
      tpAmb,
      protocolo: emissao.protocolo,
      justificativa: dados.justificativa,
      dhEvento: dataHoraBrasilia(),
    }),
    { alvo: "infEvento", pai: "evento" },
    material
  );
  const r = await postarSoap(urls.evento, envelopeEvento(evento, String(Date.now()).slice(-15)), material);
  const ret = lerRetornoEvento(r.xml);
  if (!ret.ok) {
    return { ok: false, cstat: ret.cStat, motivo: ret.xMotivo, erro: `Sefaz recusou o cancelamento: ${ret.cStat} - ${ret.xMotivo}` };
  }
  await registrar(
    emissao.id,
    "cancelada",
    { protocolo: ret.protocolo, justificativa: dados.justificativa, cstat: ret.cStat, motivo: ret.xMotivo },
    token
  );
  return { ok: true, status: "cancelada", protocolo: ret.protocolo, motivo: ret.xMotivo };
}

async function consultar(dados, req) {
  const { token, perfil } = await sessao(req);
  const emissao = await carregarEmissao(dados?.id, perfil, token);
  if (!emissao.chave) return { ok: false, status: emissao.status, motivo: "Ainda sem chave: emita de novo." };
  const emitente = await carregarEmitente(emissao.emitente_id, perfil, token);
  const material = await carregarCertificado(emitente, token);
  const urls = urlsDaUf(emitente.uf, emissao.ambiente);
  const c = await postarSoap(urls.consulta, envelopeConsulta({ tpAmb: tpAmbDe(emissao.ambiente), chave: emissao.chave }), material);
  const ret = lerRetornoSimples(c.xml);
  return { ok: true, cstat: ret.cStat, motivo: ret.xMotivo, protocolo: ret.protocolo, status: emissao.status };
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

const ACOES = {
  config_salvar: salvarConfig,
  testar: testarConexao,
  emitir,
  cancelar,
  consultar,
};

async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, erro: "Método não permitido" });
    return;
  }
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } catch {
    res.status(400).json({ ok: false, erro: "JSON inválido" });
    return;
  }
  const { acao, dados } = body || {};
  try {
    if (acao === "status") {
      res.status(200).json(statusConfiguracao());
      return;
    }
    const fn = ACOES[acao];
    if (!fn) {
      res.status(400).json({ ok: false, erro: `Ação desconhecida: ${acao}` });
      return;
    }
    res.status(200).json(await fn(dados || {}, req));
  } catch (erro) {
    const status = erro.status && erro.status >= 400 && erro.status < 600 ? erro.status : 500;
    res.status(status).json({ ok: false, erro: status === 500 ? "Erro interno ao processar a NFC-e." : erro.message });
    if (status === 500) console.error("[nfce]", erro?.message);
  }
}

export default handler;
