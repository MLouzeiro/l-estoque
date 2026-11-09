// supabase/functions/asaas-cobranca/index.ts
// Edge Function segura para integração com Asaas
// A API key fica protegida no servidor, nunca no frontend

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Variáveis de ambiente (configuradas no Supabase Dashboard)
const ASAAS_API_URL = Deno.env.get("ASAAS_API_URL") || "https://sandbox.asaas.com/api/v3";
const ASAAS_API_KEY = Deno.env.get("ASAAS_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

// Headers CORS
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Criar cliente Supabase para verificar autenticação
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Verificar autenticação do usuário
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validar token e obter usuário
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Token inválido" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Obter dados da requisição
    const { 
      acao, // 'criar_cliente', 'criar_cobranca', 'consultar_cobranca', 'gerar_pix'
      cliente, // { nome, cpf_cnpj, email, telefone }
      valor, 
      dataVencimento, 
      descricao,
      organizacao_id 
    } = await req.json();

    // Verificar se a organização tem permissão (opcional)
    const { data: org } = await supabase
      .from("organizacoes")
      .select("id, status_assinatura")
      .eq("id", organizacao_id)
      .single();

    if (!org || org.status_assinatura === "suspenso") {
      return new Response(
        JSON.stringify({ error: "Organização sem permissão" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Função auxiliar para chamar API do Asaas
    const callAsaas = async (endpoint, method = "GET", body = null) => {
      const options: RequestInit = {
        method,
        headers: {
          "Content-Type": "application/json",
          "access_token": ASAAS_API_KEY,
        },
      };
      if (body) {
        options.body = JSON.stringify(body);
      }
      
      const response = await fetch(`${ASAAS_API_URL}${endpoint}`, options);
      const data = await response.json();
      
      if (data.errors) {
        throw new Error(data.errors[0].description || "Erro na API Asaas");
      }
      
      return data;
    };

    let resultado;

    switch (acao) {
      case "criar_cliente": {
        // Criar cliente no Asaas
        resultado = await callAsaas("/customers", "POST", {
          name: cliente.nome,
          cpfCnpj: cliente.cpf_cnpj?.replace(/\D/g, ""),
          email: cliente.email,
          phone: cliente.telefone?.replace(/\D/g, ""),
        });
        
        // Salvar ID do Asaas no banco
        await supabase
          .from("crm_clientes")
          .update({ asaas_customer_id: resultado.id })
          .eq("id", cliente.id);
        
        break;
      }

      case "criar_cobranca": {
        // Criar cobrança (boleto ou PIX)
        const cobranca: Record<string, unknown> = {
          customer: cliente.asaas_customer_id,
          billingType: cliente.tipo_pagamento || "PIX", // PIX ou BOLETO
          dueDate: dataVencimento,
          value: valor,
          description: descricao,
          externalReference: organizacao_id,
        };

        // Se PIX, adicionar configurações
        if (cliente.tipo_pagamento === "PIX") {
          cobranca.paymentMethod = "PIX";
        }

        resultado = await callAsaas("/payments", "POST", cobranca);
        
        // Registrar no banco
        await supabase.from("cobranca_asaas").insert({
          organizacao_id,
          asaas_payment_id: resultado.id,
          cliente_id: cliente.id,
          valor,
          data_vencimento: dataVencimento,
          status: resultado.status,
          tipo: cliente.tipo_pagamento || "PIX",
        });
        
        break;
      }

      case "consultar_cobranca": {
        // Consultar status de uma cobrança
        const paymentId = cliente.payment_id;
        resultado = await callAsaas(`/payments/${paymentId}`);
        
        // Atualizar status no banco
        await supabase
          .from("cobranca_asaas")
          .update({ 
            status: resultado.status,
            data_pagamento: resultado.paymentDate,
          })
          .eq("asaas_payment_id", paymentId);
        
        break;
      }

      case "gerar_pix": {
        // Gerar PIX para uma cobrança existente
        const pixPaymentId = cliente.payment_id;
        resultado = await callAsaas(`/payments/${pixPaymentId}/pixQrCode`);
        
        break;
      }

      case "listar_cobrancas": {
        // Listar cobranças de um cliente
        const customerId = cliente.asaas_customer_id;
        resultado = await callAsaas(
          `/payments?customer=${customerId}&limit=50&offset=0`
        );
        
        break;
      }

      default:
        return new Response(
          JSON.stringify({ error: "Ação inválida" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }

    // Retornar sucesso
    return new Response(
      JSON.stringify({ sucesso: true, dados: resultado }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );

  } catch (error) {
    console.error("Erro na Edge Function:", error);
    
    return new Response(
      JSON.stringify({ 
        erro: true, 
        mensagem: error.message || "Erro interno do servidor" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
