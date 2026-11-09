// src/lib/paymentService.js
// Serviço de pagamento atualizado para usar Edge Function segura
// A API key agora fica protegida no servidor, nunca no frontend

import { supabase } from './supabaseClient';

/**
 * Obtém a URL da Edge Function do Asaas
 */
function getAsaasFunctionUrl() {
  const supabaseUrl = supabase.supabaseUrl || process.env.VITE_SUPABASE_URL;
  return `${supabaseUrl}/functions/v1/asaas-cobranca`;
}

/**
 * Obtém o token de autenticação atual
 */
async function getAuthToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token;
}

/**
 * Chama a Edge Function do Asaas
 */
async function callAsaasFunction(acao, dados) {
  const token = await getAuthToken();
  
  if (!token) {
    throw new Error('Usuário não autenticado');
  }

  const response = await fetch(getAsaasFunctionUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(dados),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.mensagem || data.error || 'Erro na comunicação com Asaas');
  }

  return data;
}

/**
 * Cria um cliente no Asaas
 * @param {Object} cliente - Dados do cliente
 * @param {string} organizacao_id - ID da organização
 * @returns {Object} Dados do cliente criado no Asaas
 */
export async function criarClienteAsaas(cliente, organizacao_id) {
  const resultado = await callAsaasFunction('criar_cliente', {
    cliente,
    organizacao_id,
  });
  
  return resultado.dados;
}

/**
 * Gera uma cobrança (boleto ou PIX) no Asaas
 * @param {Object} cliente - Dados do cliente (com asaas_customer_id)
 * @param {number} valor - Valor da cobrança
 * @param {string} dataVencimento - Data de vencimento (YYYY-MM-DD)
 * @param {string} descricao - Descrição da cobrança
 * @param {string} tipo - Tipo: 'PIX' ou 'BOLETO'
 * @param {string} organizacao_id - ID da organização
 * @returns {Object} Dados da cobrança
 */
export async function gerarCobrancaAsaas(cliente, valor, dataVencimento, descricao, tipo = 'PIX', organizacao_id) {
  const resultado = await callAsaasFunction('criar_cobranca', {
    cliente,
    valor,
    dataVencimento,
    descricao,
    tipo_pagamento: tipo,
    organizacao_id,
  });
  
  return resultado.dados;
}

/**
 * Consulta o status de uma cobrança no Asaas
 * @param {string} paymentId - ID do pagamento no Asaas
 * @param {string} organizacao_id - ID da organização
 * @returns {Object} Status da cobrança
 */
export async function consultarCobrancaAsaas(paymentId, organizacao_id) {
  const resultado = await callAsaasFunction('consultar_cobranca', {
    cliente: { payment_id: paymentId },
    organizacao_id,
  });
  
  return resultado.dados;
}

/**
 * Gera QR Code PIX para uma cobrança existente
 * @param {string} paymentId - ID do pagamento no Asaas
 * @param {string} organizacao_id - ID da organização
 * @returns {Object} Dados do PIX (QR Code e código copia e cola)
 */
export async function gerarPixAsaas(paymentId, organizacao_id) {
  const resultado = await callAsaasFunction('gerar_pix', {
    cliente: { payment_id: paymentId },
    organizacao_id,
  });
  
  return resultado.dados;
}

/**
 * Lista cobranças de um cliente no Asaas
 * @param {string} asaasCustomerId - ID do cliente no Asaas
 * @param {string} organizacao_id - ID da organização
 * @returns {Object} Lista de cobranças
 */
export async function listarCobrancasAsaas(asaasCustomerId, organizacao_id) {
  const resultado = await callAsaasFunction('listar_cobrancas', {
    cliente: { asaas_customer_id: asaasCustomerId },
    organizacao_id,
  });
  
  return resultado.dados;
}

/**
 * Gera cobrança PIX direta (sem criar cliente antes)
 * Útil para pagamentos avulsos
 */
export async function gerarPixDireto({ nome, cpf_cnpj, valor, dataVencimento, descricao, organizacao_id }) {
  // Primeiro criar o cliente
  const cliente = await criarClienteAsaas({ nome, cpf_cnpj }, organizacao_id);
  
  // Depois gerar o PIX
  return await gerarCobrancaAsaas(
    { ...cliente, asaas_customer_id: cliente.id },
    valor,
    dataVencimento,
    descricao,
    'PIX',
    organizacao_id
  );
}

/**
 * Gera boleto direto (sem criar cliente antes)
 * Útil para pagamentos avulsos
 */
export async function gerarBoletoDireto({ nome, cpf_cnpj, valor, dataVencimento, descricao, organizacao_id }) {
  // Primeiro criar o cliente
  const cliente = await criarClienteAsaas({ nome, cpf_cnpj }, organizacao_id);
  
  // Depois gerar o boleto
  return await gerarCobrancaAsaas(
    { ...cliente, asaas_customer_id: cliente.id },
    valor,
    dataVencimento,
    descricao,
    'BOLETO',
    organizacao_id
  );
}

// Exportações antigas para compatibilidade
export const gerarCobranca = gerarCobrancaAsaas;
export const criarCliente = criarClienteAsaas;
