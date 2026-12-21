// src/services/assinaturaService.js
// Serviço de assinaturas e planos

import { supabase } from '../lib/supabaseClient';

/**
 * Lista todos os planos disponíveis
 */
export async function listarPlanos() {
  try {
    const { data, error } = await supabase
      .from('planos')
      .select('*')
      .eq('ativo', true)
      .order('ordem', { ascending: true });

    if (error) {
      // Se a tabela não existe, retornar array vazio
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        console.warn('Tabela planos não existe');
        return [];
      }
      throw error;
    }
    return data || [];
  } catch (error) {
    console.warn('Erro ao buscar planos:', error.message);
    return [];
  }
}

/**
 * Obtém a assinatura atual da organização
 */
export async function obterAssinatura(organizacao_id) {
  try {
    const { data, error } = await supabase
      .from('assinaturas')
      .select(`
        *,
        plano:planos(*)
      `)
      .eq('organizacao_id', organizacao_id)
      .single();

    if (error) {
      // Se a tabela não existe ou não há registro, retornar null
      if (error.code === '42P01' || error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }
    return data;
  } catch (error) {
    console.warn('Erro ao buscar assinatura:', error.message);
    return null;
  }
}

/**
 * Cria ou atualiza assinatura (trial ou pagamento)
 */
export async function criarAssinatura(organizacao_id, plano_id, dadosAdicionais = {}) {
  try {
    // Verificar se já existe assinatura
    const { data: existente } = await supabase
      .from('assinaturas')
      .select('id')
      .eq('organizacao_id', organizacao_id)
      .maybeSingle();

    if (existente) {
      // Atualizar assinatura existente
      const { data, error } = await supabase
        .from('assinaturas')
        .update({
          plano_id,
          status: 'ativa',
          data_inicio: new Date().toISOString().split('T')[0],
          ...dadosAdicionais,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existente.id)
        .select()
        .single();

      if (error) throw error;

      // Atualizar módulos na organização
      await atualizarModulosOrganizacao(organizacao_id, plano_id);

      return data;
    } else {
      // Criar nova assinatura
      const { data, error } = await supabase
        .from('assinaturas')
        .insert({
          organizacao_id,
          plano_id,
          status: 'ativa',
          data_inicio: new Date().toISOString().split('T')[0],
          ...dadosAdicionais,
        })
        .select()
        .single();

      if (error) throw error;

      // Atualizar módulos na organização
      await atualizarModulosOrganizacao(organizacao_id, plano_id);

      return data;
    }
  } catch (error) {
    console.warn('Erro ao criar assinatura (tabelas podem não existir):', error.message);
    throw error;
  }
}

/**
 * Atualiza os módulos ativos na organização baseado no plano
 */
async function atualizarModulosOrganizacao(organizacao_id, plano_id) {
  try {
    // Buscar dados do plano
    const { data: plano } = await supabase
      .from('planos')
      .select('modulos, limite_usuarios, limite_produtos')
      .eq('id', plano_id)
      .single();

    if (!plano) {
      console.warn('Plano não encontrado, usando módulos padrão');
      // Atualizar com módulos básicos
      await supabase
        .from('organizacoes')
        .update({
          plano_id,
          modulos: ['dashboard', 'estoque'],
          limite_usuarios: 1,
          limite_produtos: 50,
          updated_at: new Date().toISOString(),
        })
        .eq('id', organizacao_id);
      return;
    }

    // Atualizar organização
    const { error } = await supabase
      .from('organizacoes')
      .update({
        plano_id,
        modulos: plano.modulos,
        limite_usuarios: plano.limite_usuarios,
        limite_produtos: plano.limite_produtos,
        updated_at: new Date().toISOString(),
      })
      .eq('id', organizacao_id);

    if (error) throw error;
  } catch (error) {
    console.warn('Erro ao atualizar módulos:', error.message);
  }
}

/**
 * Inicia trial gratuito (7 dias)
 */
export async function iniciarTrial(organizacao_id) {
  const dataInicio = new Date();
  const dataFim = new Date();
  dataFim.setDate(dataFim.getDate() + 7);

  // Buscar plano gratuito
  const { data: plano } = await supabase
    .from('planos')
    .select('id')
    .eq('slug', 'basico') // Trial começa no plano básico
    .single();

  if (!plano) throw new Error('Plano básico não encontrado');

  return criarAssinatura(organizacao_id, plano.id, {
    status: 'trial',
    data_fim: dataFim.toISOString().split('T')[0],
  });
}

/**
 * Cancela assinatura
 */
export async function cancelarAssinatura(organizacao_id, motivo = '') {
  const { data, error } = await supabase
    .from('assinaturas')
    .update({
      status: 'cancelada',
      data_fim: new Date().toISOString().split('T')[0],
      observacoes: motivo,
      updated_at: new Date().toISOString(),
    })
    .eq('organizacao_id', organizacao_id)
    .select()
    .single();

  if (error) throw error;

  // Atualizar organização para plano gratuito
  const { data: planoGratuito } = await supabase
    .from('planos')
    .select('id, modulos')
    .eq('slug', 'gratuito')
    .single();

  if (planoGratuito) {
    await supabase
      .from('organizacoes')
      .update({
        plano_id: planoGratuito.id,
        modulos: planoGratuito.modulos,
      })
      .eq('id', organizacao_id);
  }

  return data;
}

/**
 * Registra pagamento de assinatura
 */
export async function registrarPagamento(organizacao_id, dadosPagamento) {
  const { data, error } = await supabase
    .from('cobranca_asaas')
    .insert({
      organizacao_id,
      ...dadosPagamento,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Verifica se a assinatura está ativa
 */
export function isAssinaturaAtiva(assinatura) {
  if (!assinatura) return false;
  
  const statusValidos = ['ativa', 'trial'];
  if (!statusValidos.includes(assinatura.status)) return false;

  // Verificar se não expirou
  if (assinatura.data_fim) {
    const dataFim = new Date(assinatura.data_fim);
    if (dataFim < new Date()) return false;
  }

  return true;
}

/**
 * Obtém dias restantes do trial
 */
export function obterDiasTrial(assinatura) {
  if (!assinatura || assinatura.status !== 'trial' || !assinatura.data_fim) {
    return null;
  }

  const dataFim = new Date(assinatura.data_fim);
  const hoje = new Date();
  const diff = dataFim - hoje;
  
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

/**
 * Formata valor para exibição
 */
export function formatarValor(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export default {
  listarPlanos,
  obterAssinatura,
  criarAssinatura,
  iniciarTrial,
  cancelarAssinatura,
  registrarPagamento,
  isAssinaturaAtiva,
  obterDiasTrial,
  formatarValor,
};
