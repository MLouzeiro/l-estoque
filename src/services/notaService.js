import { supabase } from "../lib/supabaseClient";
import { calcularValoresNota, normalizarCompetencia } from "../utils/notaContrato";

// ---------------------------------------------------------------------------
// EMITENTE FISCAL
// ---------------------------------------------------------------------------

export async function obterEmitente(organizacaoId) {
  const { data, error } = await supabase
    .from("emitentes_fiscais")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .eq("ativo", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listarEmitentes(organizacaoId) {
  const { data, error } = await supabase
    .from("emitentes_fiscais")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function salvarEmitente(organizacaoId, dados) {
  if (dados.id) {
    const { id, ...resto } = dados;
    const { data, error } = await supabase
      .from("emitentes_fiscais")
      .update(resto)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from("emitentes_fiscais")
    .insert({ ...dados, organizacao_id: organizacaoId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// NOTAS FISCAIS
// ---------------------------------------------------------------------------

export async function listarNotas(organizacaoId, filtros = {}) {
  let query = supabase
    .from("notas_fiscais")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .order("created_at", { ascending: false });

  if (filtros.status) query = query.eq("status", filtros.status);
  if (filtros.origem) query = query.eq("origem", filtros.origem);
  if (filtros.busca) {
    query = query.or(
      `tomador_nome.ilike.%${filtros.busca}%,tomador_documento.ilike.%${filtros.busca}%,numero.ilike.%${filtros.busca}%,chave_acesso.ilike.%${filtros.busca}%`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function buscarNotaPorOrigem(organizacaoId, origem, origemId) {
  const { data, error } = await supabase
    .from("notas_fiscais")
    .select("*")
    .eq("organizacao_id", organizacaoId)
    .eq("origem", origem)
    .eq("origem_id", origemId)
    .in("status", ["emitida", "simulada", "pendente"])
    .maybeSingle();
  if (error) throw error;
  return data;
}

function contratoIdDaNota(nota) {
  const payload =
    typeof nota?.payload_json === "string"
      ? (() => {
          try {
            return JSON.parse(nota.payload_json);
          } catch {
            return null;
          }
        })()
      : nota?.payload_json;
  return payload?.contrato_id != null ? String(payload.contrato_id) : null;
}

export async function buscarNotasContratoMes(organizacaoId, contratoId, competencia) {
  const mes = normalizarCompetencia(competencia);
  if (!organizacaoId || !contratoId || !mes) {
    return { notasMes: [], notaContratoInteiro: null };
  }
  const idStr = String(contratoId);
  const [resContrato, resFinanceiro] = await Promise.all([
    supabase
      .from("notas_fiscais")
      .select("*")
      .eq("organizacao_id", organizacaoId)
      .eq("origem", "contrato")
      .or(`origem_id.eq.${idStr},origem_id.eq.${idStr}:${mes},origem_id.like.${idStr}:${mes}:%`)
      .in("status", ["emitida", "simulada", "pendente"])
      .order("created_at", { ascending: true }),
    supabase
      .from("notas_fiscais")
      .select("*")
      .eq("organizacao_id", organizacaoId)
      .eq("origem", "financeiro")
      .eq("payload_json->>contrato_id", idStr)
      .in("status", ["emitida", "simulada", "pendente"])
      .order("created_at", { ascending: true }),
  ]);
  if (resContrato.error) throw resContrato.error;
  if (resFinanceiro.error) throw resFinanceiro.error;

  const notaContratoInteiro =
    (resContrato.data || []).find((n) => n.origem_id === idStr) || null;
  const notasContratoMes = (resContrato.data || []).filter(
    (n) => n.origem_id !== idStr
  );
  const notasFinMes = (resFinanceiro.data || []).filter(
    (n) => contratoIdDaNota(n) === idStr && normalizarCompetencia(n.competencia) === mes
  );

  return {
    notasMes: [...notasContratoMes, ...notasFinMes],
    notaContratoInteiro,
  };
}

async function simularEmissao(dados) {
  const numero = String(Math.floor(Math.random() * 900000) + 100000);
  const codigoVerificacao = Math.random().toString(36).slice(2, 10).toUpperCase();
  const agora = new Date().toISOString();
  return {
    ok: true,
    simulada: true,
    status: "simulada",
    numero,
    serie: dados.serie || "1",
    codigo_verificacao: codigoVerificacao,
    chave_acesso: null,
    data_autorizacao: agora,
    xml: null,
    erro: null,
  };
}

async function usuarioAtualId() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.user?.id || null;
  } catch {
    return null;
  }
}

async function cabecalhoAutorizacao() {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function chamarApiNfse(payload) {
  const simularNoDev = import.meta.env.DEV && payload.acao === "emitir";
  const autorizacao = await cabecalhoAutorizacao();
  let resposta;
  try {
    resposta = await fetch("/api/nfse", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...autorizacao },
      body: JSON.stringify(payload),
    });
  } catch (erro) {
    // Dev local (vite) não tem /api/nfse — cai para simulação client-side
    if (simularNoDev) return await simularEmissao(payload.dados);
    throw erro;
  }
  if (!resposta.ok) {
    const texto = await resposta.text().catch(() => "");
    // 404 = rota serverless ausente (dev) → simula.
    // Erros reais da API (4xx/5xx com corpo) propagam — nunca viram "sucesso".
    if (simularNoDev && resposta.status === 404) {
      return await simularEmissao(payload.dados);
    }
    throw new Error(texto || `HTTP ${resposta.status}`);
  }
  try {
    return await resposta.json();
  } catch {
    if (simularNoDev) return await simularEmissao(payload.dados);
    throw new Error("Resposta inválida da API NFS-e");
  }
}

export async function emitirNota({
  organizacaoId,
  emitente,
  tomador,
  servico,
  origem,
  origemId,
  competencia,
  contratoVinculado,
  permitirAdicional = false,
}) {
  let origemIdFinal = origemId != null ? String(origemId) : null;
  const existente = origemIdFinal
    ? await buscarNotaPorOrigem(organizacaoId, origem, origemIdFinal)
    : null;
  if (existente) {
    if (!permitirAdicional) {
      throw new Error(
        `Já existe uma NFS-e ${existente.status} para este registro (${existente.numero || existente.id}).`
      );
    }
    origemIdFinal = `${origemIdFinal}:extra-${Date.now()}`;
  }

  // Duplicidade cruzada entre origens para o MESMO contrato/mês:
  // parcelas emitidas no Financeiro × emissão mensal em Contratos
  const contratoRef = contratoVinculado || (origem === "contrato" ? origemIdFinal : null);
  if (!permitirAdicional && origem === "contrato" && contratoRef) {
    const { data: parcelas } = await supabase
      .from("notas_fiscais")
      .select("id, numero, competencia, payload_json")
      .eq("organizacao_id", organizacaoId)
      .eq("origem", "financeiro")
      .eq("payload_json->>contrato_id", String(contratoRef))
      .in("status", ["emitida", "simulada", "pendente"]);
    const mes = competencia ? String(competencia).slice(0, 7) : null;
    const conflito = (parcelas || []).find(
      (n) =>
        contratoIdDaNota(n) === String(contratoRef) &&
        (mes ? String(n.competencia || "").slice(0, 7) === mes : true)
    );
    if (conflito) {
      throw new Error(
        `Já existe NFS-e de parcela deste contrato no mesmo mês (Nº ${
          conflito.numero || conflito.id
        }). Cancele-a antes de emitir novamente ou escolha outro mês.`
      );
    }
  }
  if (origem !== "contrato" && contratoVinculado) {
    const { data: total } = await supabase
      .from("notas_fiscais")
      .select("id, numero")
      .eq("organizacao_id", organizacaoId)
      .eq("origem", "contrato")
      .eq("origem_id", String(contratoVinculado))
      .in("status", ["emitida", "simulada", "pendente"])
      .maybeSingle();
    if (total) {
      throw new Error(
        `Já existe NFS-e do total deste contrato (Nº ${total.numero || total.id}), emitida pela tela de Contratos. Cancele-a antes de emitir parcelas.`
      );
    }
  }

  const createdBy = await usuarioAtualId();

  const {
    valorServicos,
    aliquotaIss,
    valorDeducoes,
    valorIss,
    valorLiquido,
  } = calcularValoresNota({
    valorServicos: servico.valor,
    aliquotaIss: servico.aliquota ?? emitente?.aliquota_iss ?? 0,
    valorDeducoes: servico.deducoes ?? 0,
  });

  const payloadDados = {
    emitente_id: emitente.id || null,
    serie: "1",
    competencia: competencia || new Date().toISOString().split("T")[0],
    emitente: {
      tipo_pessoa: emitente.tipo_pessoa,
      cpf: emitente.cpf || null,
      cnpj: emitente.cnpj || null,
      razao_social: emitente.razao_social,
      inscricao_municipal: emitente.inscricao_municipal || null,
      municipio_codigo: emitente.municipio_codigo || null,
      uf: emitente.uf || null,
      codigo_servico: emitente.codigo_servico || null,
      aliquota_iss: aliquotaIss,
      regime_tributario: emitente.regime_tributario || null,
    },
    tomador: {
      tipo_pessoa: tomador.tipoPessoa || "juridica",
      nome: tomador.nome,
      documento: tomador.documento,
      email: tomador.email || null,
      endereco: tomador.endereco || null,
      municipio_codigo: tomador.municipioCodigo || null,
      uf: tomador.uf || null,
      cep: tomador.cep || null,
    },
    servico: {
      descricao: servico.descricao,
      codigo: servico.codigo || emitente?.codigo_servico || null,
      aliquota: aliquotaIss,
      valor: valorServicos,
      deducoes: valorDeducoes,
    },
  };

  const payloadNota = contratoVinculado
    ? { ...payloadDados, contrato_id: String(contratoVinculado) }
    : payloadDados;

  let resultado;
  try {
    resultado = await chamarApiNfse({ acao: "emitir", dados: payloadDados });
  } catch (erro) {
    await supabase
      .from("notas_fiscais")
      .insert({
        organizacao_id: organizacaoId,
        emitente_id: emitente.id || null,
        origem,
        origem_id: origemIdFinal,
        status: "erro",
        created_by: createdBy,
        tipo_tomador: tomador.tipoPessoa === "fisica" ? "fisica" : "juridica",
        tomador_nome: tomador.nome,
        tomador_documento: tomador.documento,
        tomador_email: tomador.email || null,
        descricao_servico: servico.descricao,
        codigo_servico: servico.codigo || emitente?.codigo_servico || null,
        aliquota_iss: aliquotaIss,
        valor_servicos: valorServicos,
        valor_iss: valorIss,
        valor_liquido: valorLiquido,
        competencia: payloadDados.competencia,
        payload_json: payloadNota,
        erro: erro.message,
        simulada: false,
      })
      .select()
      .single();
    throw erro;
  }

  const status = resultado.simulada ? "simulada" : "emitida";
  const { data: nota, error } = await supabase
    .from("notas_fiscais")
    .insert({
      organizacao_id: organizacaoId,
      emitente_id: emitente.id || null,
      origem,
      origem_id: origemIdFinal,
      status,
      created_by: createdBy,
      numero: resultado.numero || null,
      serie: resultado.serie || "1",
      identificador_dps: resultado.identificador_dps || null,
      codigo_verificacao: resultado.codigo_verificacao || null,
      chave_acesso: resultado.chave_acesso || null,
      tipo_tomador: tomador.tipoPessoa === "fisica" ? "fisica" : "juridica",
      tomador_nome: tomador.nome,
      tomador_documento: tomador.documento,
      tomador_email: tomador.email || null,
      tomador_endereco: tomador.endereco || null,
      tomador_municipio_codigo: tomador.municipioCodigo || null,
      tomador_uf: tomador.uf || null,
      tomador_cep: tomador.cep || null,
      descricao_servico: servico.descricao,
      codigo_servico: servico.codigo || emitente?.codigo_servico || null,
      aliquota_iss: aliquotaIss,
      valor_servicos: valorServicos,
      valor_deducoes: valorDeducoes,
      valor_iss: valorIss,
      valor_liquido: valorLiquido,
      competencia: payloadDados.competencia,
      data_autorizacao: resultado.data_autorizacao || null,
      xml_url: resultado.xml_url || null,
      pdf_url: resultado.pdf_url || null,
      payload_json: payloadNota,
      resposta_json: resultado,
      simulada: !!resultado.simulada,
    })
    .select()
    .single();
  if (error) throw error;
  return nota;
}

export async function atualizarNota(nota, { tomador = {}, servico = {}, competencia } = {}) {
  if (!nota?.id) throw new Error("Nota inválida.");
  if (!nota.simulada && nota.status === "emitida") {
    throw new Error(
      "Notas fiscais reais já autorizadas não podem ser editadas. Cancele e emita uma nova nota."
    );
  }
  const {
    valorServicos,
    aliquotaIss,
    valorDeducoes,
    valorIss,
    valorLiquido,
  } = calcularValoresNota({
    valorServicos: servico.valor ?? nota.valor_servicos,
    aliquotaIss: servico.aliquota ?? nota.aliquota_iss ?? 0,
    valorDeducoes: servico.deducoes ?? nota.valor_deducoes ?? 0,
  });

  const payloadAtual =
    typeof nota.payload_json === "string"
      ? (() => {
          try {
            return JSON.parse(nota.payload_json);
          } catch {
            return {};
          }
        })()
      : nota.payload_json || {};

  const tipoTomador =
    (tomador.tipoPessoa ?? nota.tipo_tomador) === "fisica" ? "fisica" : "juridica";
  const tomadorNome = tomador.nome ?? nota.tomador_nome ?? "";
  const tomadorDoc = tomador.documento ?? nota.tomador_documento ?? "";
  const tomadorEmail =
    tomador.email !== undefined ? tomador.email || null : nota.tomador_email || null;
  const descricao = servico.descricao ?? nota.descricao_servico ?? "";
  const codigoServico = servico.codigo ?? nota.codigo_servico ?? null;
  const compFinal = competencia !== undefined ? competencia || null : nota.competencia || null;

  const payloadAtualizado = {
    ...payloadAtual,
    competencia: compFinal,
    tomador: {
      ...(payloadAtual.tomador || {}),
      tipo_pessoa: tipoTomador,
      nome: tomadorNome,
      documento: tomadorDoc,
      email: tomadorEmail,
    },
    servico: {
      ...(payloadAtual.servico || {}),
      descricao,
      codigo: codigoServico,
      aliquota: aliquotaIss,
      valor: valorServicos,
      deducoes: valorDeducoes,
    },
  };

  const { data, error } = await supabase
    .from("notas_fiscais")
    .update({
      tipo_tomador: tipoTomador,
      tomador_nome: tomadorNome,
      tomador_documento: tomadorDoc,
      tomador_email: tomadorEmail,
      descricao_servico: descricao,
      codigo_servico: codigoServico,
      aliquota_iss: aliquotaIss,
      valor_servicos: valorServicos,
      valor_deducoes: valorDeducoes,
      valor_iss: valorIss,
      valor_liquido: valorLiquido,
      competencia: compFinal,
      payload_json: payloadAtualizado,
    })
    .eq("id", nota.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function cancelarNota(nota) {
  let resultado;
  try {
    resultado = await chamarApiNfse({
      acao: "cancelar",
      dados: {
        emitente_id: nota.emitente_id || null,
        chave_acesso: nota.chave_acesso,
        numero: nota.numero,
        // Autor do evento: CNPJ/CPF do emitente guardado no payload da emissão
        cnpj: nota.payload_json?.emitente?.cnpj || null,
        cpf: nota.payload_json?.emitente?.cpf || null,
      },
    });
  } catch (erro) {
    // Nota real: falha da API de cancelamento NÃO pode virar "cancelada" local
    if (!nota.simulada) throw erro;
    resultado = { ok: true, simulada: true };
  }
  const { data, error } = await supabase
    .from("notas_fiscais")
    .update({
      status: "cancelada",
      resposta_json: { ...(nota.resposta_json || {}), cancelamento: resultado },
    })
    .eq("id", nota.id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function salvarCertificadoEmitente({ emitenteId, pfxBase64, senha }) {
  if (!emitenteId) throw new Error("Salve o emitente antes de enviar o certificado.");
  return chamarApiNfse({
    acao: "certificado_salvar",
    dados: { emitente_id: emitenteId, pfx_base64: pfxBase64, senha },
  });
}

export async function removerCertificadoEmitente(emitenteId) {
  if (!emitenteId) throw new Error("Emitente inválido.");
  return chamarApiNfse({
    acao: "certificado_remover",
    dados: { emitente_id: emitenteId },
  });
}

export async function consultarStatusNfse() {
  try {
    return await chamarApiNfse({ acao: "status", dados: {} });
  } catch (erro) {
    return { ok: false, erro: erro.message };
  }
}
