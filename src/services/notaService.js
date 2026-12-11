import { supabase } from "../lib/supabaseClient";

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

async function chamarApiNfse(payload) {
  const simularNoDev = import.meta.env.DEV && payload.acao === "emitir";
  let resposta;
  try {
    resposta = await fetch("/api/nfse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

export async function emitirNota({ organizacaoId, emitente, tomador, servico, origem, origemId, competencia, contratoVinculado }) {
  const existente = origemId
    ? await buscarNotaPorOrigem(organizacaoId, origem, origemId)
    : null;
  if (existente) {
    throw new Error(
      `Já existe uma NFS-e ${existente.status} para este registro (${existente.numero || existente.id}).`
    );
  }

  // Duplicidade cruzada entre origens para o MESMO contrato/mês:
  // parcelas emitidas no Financeiro × emissão mensal em Contratos
  const contratoRef = contratoVinculado || (origem === "contrato" ? origemId : null);
  if (origem === "contrato" && contratoRef) {
    const { data: parcelas } = await supabase
      .from("notas_fiscais")
      .select("id, numero, competencia")
      .eq("organizacao_id", organizacaoId)
      .eq("origem", "financeiro")
      .eq("payload_json->>contrato_id", String(contratoRef))
      .in("status", ["emitida", "simulada", "pendente"]);
    const mes = competencia ? String(competencia).slice(0, 7) : null;
    const conflito = (parcelas || []).find((n) =>
      mes ? String(n.competencia || "").slice(0, 7) === mes : true
    );
    if (conflito) {
      throw new Error(
        `Já existe NFS-e de parcela deste contrato no mesmo mês (Nº ${
          conflito.numero || conflito.id
        }). Cancele-a antes de emitir novamente ou escolha outro mês.`
      );
    }
  }
  if (contratoVinculado) {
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

  const valorServicos = Number(servico.valor) || 0;
  const aliquotaIss = Number(servico.aliquota ?? emitente?.aliquota_iss ?? 0);
  const valorIss = Math.round(valorServicos * aliquotaIss) / 100;

  const payloadDados = {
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
      deducoes: Number(servico.deducoes) || 0,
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
        origem_id: origemId != null ? String(origemId) : null,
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
        valor_liquido: valorServicos - valorIss,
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
      origem_id: origemId != null ? String(origemId) : null,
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
      valor_deducoes: Number(servico.deducoes) || 0,
      valor_iss: valorIss,
      valor_liquido: valorServicos - (Number(servico.deducoes) || 0) - valorIss,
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

export async function cancelarNota(nota) {
  let resultado;
  try {
    resultado = await chamarApiNfse({
      acao: "cancelar",
      dados: {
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
