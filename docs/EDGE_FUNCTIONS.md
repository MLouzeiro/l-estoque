# Edge Functions - L-ESTOQUE PRO

## webhook-lab

Endpoint para integração com laboratórios externos.

### Endpoint
```
POST /webhook-lab
```

### Payload
```json
{
  "atendimento_id": "LAB-12345",
  "paciente": "João Silva",
  "itens": [
    { "exame": "Hemograma" },
    { "exame": "Raio X" }
  ],
  "total": 150.00,
  "token_integracao": "token_unico_da_empresa"
}
```

### Fluxo
1. Recebe POST com dados do exame
2. Valida `token_integracao` na tabela `organizacoes`
3. Verifica idempotência (mesmo `atendimento_id` já processado?)
4. Cria lançamento em `despesas` (tipo: entrada, categoria: Laboratório)
5. Registra log em `integracao_lab`
6. Retorna 200 com `{ success: true, financeiro_id: 123 }`

### Variáveis de Ambiente
| Variável | Descrição |
|----------|-----------|
| SUPABASE_URL | URL do Supabase (automática) |
| SUPABASE_SERVICE_ROLE_KEY | Chave service role (automática) |

### Deploy
```bash
cd supabase/functions/webhook-lab
supabase functions deploy webhook-lab
```

---

## mercadopago-webhook

Endpoint para receber notificações de pagamento do Mercado Pago.

### Endpoint
```
POST /mercadopago-webhook
```

### Fluxo
1. Recebe notificação do Mercado Pago
2. Verifica se `type === "payment"`
3. Consulta API do Mercado Pago para confirmar status
4. Se `status === "approved"`, atualiza `pedidos.status = "pago"`

### Variáveis de Ambiente
| Variável | Descrição |
|----------|-----------|
| SUPABASE_URL | URL do Supabase (automática) |
| SUPABASE_SERVICE_ROLE_KEY | Chave service role (automática) |
| MERCADOPAGO_ACCESS_TOKEN | Access token do Mercado Pago |

### Configurar Webhook no Mercado Pago
1. Acesse sua conta Mercado Pago
2. Vá em Desenvolvedores > Webhooks
3. Adicione a URL: `https://[seu-projeto].supabase.co/functions/v1/mercadopago-webhook`
4. Selecione o evento: "payment"

### Deploy
```bash
cd supabase/functions/mercadopago-webhook
supabase functions deploy mercadopago-webhook
```
