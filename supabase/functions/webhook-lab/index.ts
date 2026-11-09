// supabase/functions/webhook-lab/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

// Configuração do cliente Supabase (usa variáveis de ambiente automáticas)
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! // Usa a chave SERVICE para poder escrever sem restrições
const supabase = createClient(supabaseUrl, supabaseKey)

serve(async (req) => {
  try {
    // 1. Apenas aceitar POST
    if (req.method !== 'POST') {
      return new Response('Método não permitido. Use POST.', { status: 405 })
    }

    // 2. Ler os dados enviados pelo laboratório
    const payload = await req.json()
    const { atendimento_id, paciente, itens, total, token_integracao } = payload

    // Validação básica
    if (!atendimento_id || !total || !token_integracao) {
      return new Response(JSON.stringify({ error: 'Dados incompletos' }), { status: 400 })
    }

    // 3. Validar se o Token pertence a uma Organização Real
    const { data: org, error: errOrg } = await supabase
      .from('organizacoes')
      .select('id')
      .eq('token_integracao', token_integracao)
      .single()

    if (errOrg || !org) {
      return new Response(JSON.stringify({ error: 'Token de organização inválido' }), { status: 401 })
    }

    // 4. Verificar se esse atendimento JÁ FOI processado antes
    const { data: jaExiste } = await supabase
      .from('integracao_lab')
      .select('id')
      .eq('lab_atendimento_id', atendimento_id)
      .eq('organizacao_id', org.id)
      .single()

    if (jaExiste) {
      // Se já existe, retorna sucesso mas não cria de novo (Idempotência)
      return new Response(JSON.stringify({ message: 'Atendimento já integrado anteriormente', id: jaExiste.id }), { status: 200 })
    }

    // 5. Criar a descrição unificada (Ex: "LAB: João Silva - Hemograma, Raio X")
    const listaExames = itens.map((i: any) => i.exame).join(', ')
    const descricaoLancamento = `LAB: ${paciente} - ${listaExames}`.substring(0, 150)

    // 6. INSERIR NO FINANCEIRO (Tabela despesas/transacoes)
    const { data: financeiro, error: errFin } = await supabase
      .from('despesas') // Ajuste se o nome da sua tabela for 'transacoes' ou 'financeiro'
      .insert({
        descricao: descricaoLancamento,
        valor: total,
        tipo: 'entrada',          // É dinheiro entrando
        categoria: 'Laboratório', // Nova categoria
        pago: true,               // Já entra como pago/realizado
        data_vencimento: new Date().toISOString(), // Data de hoje
        organizacao_id: org.id
      })
      .select()
      .single()

    if (errFin) {
      console.error(errFin)
      throw new Error("Erro ao criar lançamento financeiro: " + errFin.message)
    }

    // 7. Registrar no LOG de Integração
    await supabase.from('integracao_lab').insert({
      lab_atendimento_id: atendimento_id,
      financeiro_id: financeiro.id,
      valor_total: total,
      paciente_nome: paciente,
      organizacao_id: org.id,
      payload_json: payload
    })

    // 8. Resposta de Sucesso para o Laboratório
    return new Response(
      JSON.stringify({ success: true, financeiro_id: financeiro.id }),
      { headers: { "Content-Type": "application/json" } },
    )

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }
})
