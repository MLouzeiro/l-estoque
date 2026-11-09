import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  try {
    const { data, type } = await req.json()
    
    // Verifica se é notificação de pagamento
    if (type === 'payment') {
      const paymentId = data.id
      
      // Busca detalhes do pagamento no Mercado Pago
      const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: {
          'Authorization': `Bearer ${Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')}`
        }
      })
      
      const payment = await mpResponse.json()
      
      // Se pagamento aprovado, atualiza pedido no Supabase
      if (payment.status === 'approved') {
        const supabase = createClient(
          Deno.env.get('SUPABASE_URL') ?? '',
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
        )
        
        await supabase
          .from('pedidos')
          .update({ 
            status: 'pago',
            paid_at: new Date().toISOString()
          })
          .eq('pix_id', paymentId)
        
        // Aqui você pode enviar notificação via WhatsApp, email, etc.
      }
    }
    
    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
