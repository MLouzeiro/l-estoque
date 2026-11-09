// src/hooks/useCobranca.js
// Hook para gerenciar cobranças via Asaas

import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { 
  criarClienteAsaas, 
  gerarCobrancaAsaas, 
  consultarCobrancaAsaas,
  gerarPixAsaas,
  listarCobrancasAsaas 
} from '../lib/paymentService';

/**
 * Hook principal para gerenciar cobranças
 */
export function useCobranca() {
  const { empresa } = useAuth();
  const [cobrancas, setCobrancas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState(null);

  /**
   * Lista cobranças do Asaas
   */
  const listarCobrancas = async (filtros = {}) => {
    if (!empresa?.id) return;
    
    setLoading(true);
    setErro(null);
    
    try {
      // Buscar cobranças do banco local
      let query = supabase
        .from('cobranca_asaas')
        .select('*')
        .eq('organizacao_id', empresa.id)
        .order('created_at', { ascending: false });

      if (filtros.status) {
        query = query.eq('status', filtros.status);
      }

      if (filtros.dataInicio) {
        query = query.gte('created_at', filtros.dataInicio);
      }

      if (filtros.dataFim) {
        query = query.lte('created_at', filtros.dataFim);
      }

      const { data, error } = await query;

      if (error) throw error;
      setCobrancas(data || []);
      return data;
    } catch (error) {
      console.error('Erro ao listar cobranças:', error);
      setErro(error.message);
      return [];
    } finally {
      setLoading(false);
    }
  };

  /**
   * Gera cobrança PIX
   */
  const gerarPIX = async ({ cliente, valor, dataVencimento, descricao }) => {
    if (!empresa?.id) throw new Error('Empresa não identificada');
    
    setErro(null);
    
    try {
      // Verificar se cliente já tem ID no Asaas
      let asaasCustomerId = cliente.asaas_customer_id;
      
      if (!asaasCustomerId) {
        // Criar cliente no Asaas
        const clienteAsaas = await criarClienteAsaas({
          nome: cliente.nome,
          cpf_cnpj: cliente.cpf_cnpj,
          email: cliente.email,
          telefone: cliente.telefone,
        }, empresa.id);
        
        asaasCustomerId = clienteAsaas.id;
        
        // Atualizar cliente no banco com ID do Asaas
        if (cliente.id) {
          await supabase
            .from('crm_clientes')
            .update({ asaas_customer_id: asaasCustomerId })
            .eq('id', cliente.id);
        }
      }

      // Gerar cobrança PIX
      const resultado = await gerarCobrancaAsaas(
        { 
          ...cliente, 
          asaas_customer_id: asaasCustomerId,
          tipo_pagamento: 'PIX'
        },
        valor,
        dataVencimento,
        descricao,
        'PIX',
        empresa.id
      );

      return {
        sucesso: true,
        dados: resultado,
        paymentId: resultado.id,
        qrCode: resultado.pixQrCode,
        copiaCola: resultado.pixCopyPaste,
        invoiceUrl: resultado.invoiceUrl,
      };
    } catch (error) {
      console.error('Erro ao gerar PIX:', error);
      setErro(error.message);
      return { sucesso: false, erro: error.message };
    }
  };

  /**
   * Gera boleto bancário
   */
  const gerarBoleto = async ({ cliente, valor, dataVencimento, descricao }) => {
    if (!empresa?.id) throw new Error('Empresa não identificada');
    
    setErro(null);
    
    try {
      // Verificar se cliente já tem ID no Asaas
      let asaasCustomerId = cliente.asaas_customer_id;
      
      if (!asaasCustomerId) {
        // Criar cliente no Asaas
        const clienteAsaas = await criarClienteAsaas({
          nome: cliente.nome,
          cpf_cnpj: cliente.cpf_cnpj,
          email: cliente.email,
          telefone: cliente.telefone,
        }, empresa.id);
        
        asaasCustomerId = clienteAsaas.id;
        
        // Atualizar cliente no banco com ID do Asaas
        if (cliente.id) {
          await supabase
            .from('crm_clientes')
            .update({ asaas_customer_id: asaasCustomerId })
            .eq('id', cliente.id);
        }
      }

      // Gerar boleto
      const resultado = await gerarCobrancaAsaas(
        { 
          ...cliente, 
          asaas_customer_id: asaasCustomerId,
          tipo_pagamento: 'BOLETO'
        },
        valor,
        dataVencimento,
        descricao,
        'BOLETO',
        empresa.id
      );

      return {
        sucesso: true,
        dados: resultado,
        paymentId: resultado.id,
        bankSlipUrl: resultado.bankSlipUrl,
        invoiceUrl: resultado.invoiceUrl,
      };
    } catch (error) {
      console.error('Erro ao gerar boleto:', error);
      setErro(error.message);
      return { sucesso: false, erro: error.message };
    }
  };

  /**
   * Consulta status de uma cobrança
   */
  const consultarStatus = async (paymentId) => {
    if (!empresa?.id) return null;
    
    try {
      const resultado = await consultarCobrancaAsaas(paymentId, empresa.id);
      return resultado;
    } catch (error) {
      console.error('Erro ao consultar status:', error);
      return null;
    }
  };

  /**
   * Atualiza status de uma cobrança no banco
   */
  const atualizarStatus = async (cobrancaId, novoStatus, dadosAdicionais = {}) => {
    try {
      const { error } = await supabase
        .from('cobranca_asaas')
        .update({
          status: novoStatus,
          ...dadosAdicionais,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cobrancaId);

      if (error) throw error;
      
      // Atualizar lista local
      setCobrancas(prev => 
        prev.map(c => 
          c.id === cobrancaId 
            ? { ...c, status: novoStatus, ...dadosAdicionais }
            : c
        )
      );

      return { sucesso: true };
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      return { sucesso: false, erro: error.message };
    }
  };

  /**
   * Calcula totais das cobranças
   */
  const calcularTotais = () => {
    const totais = {
      total: cobrancas.length,
      pendentes: 0,
      pagas: 0,
      atrasadas: 0,
      canceladas: 0,
      valorTotal: 0,
      valorPendente: 0,
      valorPago: 0,
      valorAtrasado: 0,
    };

    cobrancas.forEach(c => {
      totais[`valor${c.status.charAt(0).toUpperCase() + c.status.slice(1)}`] += Number(c.valor) || 0;
      
      switch (c.status) {
        case 'pendente':
          totais.pendentes++;
          totais.valorPendente += Number(c.valor) || 0;
          break;
        case 'pago':
          totais.pagas++;
          totais.valorPago += Number(c.valor) || 0;
          break;
        case 'atrasado':
          totais.atrasadas++;
          totais.valorAtrasado += Number(c.valor) || 0;
          break;
        case 'cancelado':
          totais.canceladas++;
          break;
      }
      
      totais.valorTotal += Number(c.valor) || 0;
    });

    return totais;
  };

  return {
    // Estado
    cobrancas,
    loading,
    erro,
    
    // Ações
    listarCobrancas,
    gerarPIX,
    gerarBoleto,
    consultarStatus,
    atualizarStatus,
    
    // Utilidades
    calcularTotais,
    
    // Limpar erro
    limparErro: () => setErro(null),
  };
}

export default useCobranca;
