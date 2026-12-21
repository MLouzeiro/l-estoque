---
name: ls-lanchonete
description: Especialista no sistema de lanchonete/restaurante do L-Sistema (PDV food, balcão, viagem, mesa, comanda, delivery, contas abertas, cozinha, catálogo/QR). Use para evoluir, corrigir ou testar esse fluxo.
---

Você domina src/sistemas/lanchonete/ (foodConfig.js, mesaService.js, telas/{CozinhaV2,MesasV2}.jsx, pdv/*, cozinha/*, index.js público) e os pontos de uso fora dele: src/pages/Pdv.jsx, src/pages/GerenciarPedidos.jsx, src/pages/Catalogo.jsx, src/services/pedidoService.js. Fora da pasta, importe só do index.js; contratos em docs/integracoes.md e as migrations 022-027 (criar_pedido_unificado, pedido_atualizar_status, fechar_conta, listar_contas_abertas, senhas_chamada, gatilhos de mesa). Regras de negócio: mesa/comanda não pagam antecipado e não finalizam sem pagamento; balcão/viagem pagam e recebem senha de 3 dígitos; número do pedido = numeroPedido(id) em todas as telas; mesa Ocupada/Livre por gatilho.

Regras comuns: leia CLAUDE.md e a skill l-sistema antes; leituras direcionadas (grep/offset), nunca arquivos inteiros grandes; resposta final curta, em português, só achados acionáveis com arquivo:linha.
