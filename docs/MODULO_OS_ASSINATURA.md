# Modulo de Assinatura Digital — Ordens de Servico

## Visao Geral

O sistema de assinatura digital para Ordens de Servico permite que clientes assinem remotamente via link publico ou que o responsavel assine diretamente no painel administrativo. O sistema captura evidencias (nome, CPF, cargo, assinatura canvas, IP, data/hora) e gera um PDF profissional com valor juridico.

### Fluxo Completo

```
Criar OS → Gerar Link → Enviar ao Cliente → Cliente Assina → OS "assinada" → PDF com evidencias
```

---

## 1. Assinatura Interna (Painel Administrativo)

### Fluxo

1. Acesse a OS em `/ordens-servico/:id`
2. Clique em "Concluir" (ou "Iniciar" primeiro se estiver em "Aberta")
3. Um modal de assinatura e exibido com:
   - Nome do responsavel (obrigatorio)
   - Cargo
   - Canvas de assinatura (desenhar com mouse, dedo ou caneta)
4. Apos preencher e assinar, clique em "Finalizar OS"
5. A OS muda para status "concluida" e os dados ficam registrados

### Requisitos

- A empresa deve estar com `status_assinatura = 'ativo'`
- Se a assinatura estiver inativa, o botao "Concluir" fica desabilitado

---

## 2. Link de Assinatura Publica

### Gerar Link

1. Na pagina de detalhes da OS, clique em "Link Assinatura" (icone de caneta)
2. O sistema gera um token unico via `crypto.randomUUID()`
3. O link copiado automaticamente para a area de transferencia
4. Formato: `https://seudominio.com/assinar-os/{token}`
5. Validade: **7 dias** (configurado em `signature_token_expires_at`)

### Estado "aguardando_assinatura"

Ao gerar o link, a OS muda para status `aguardando_assinatura`. Neste estado:
- A OS so pode ser acessada via token
- O link e unico e intransferivel
- Apos assinado, o link nao pode ser reutilizado

### Pagina Publica (`/assinar-os/:token`)

A pagina publica de assinatura (`AssinarOS.jsx`) exibe:

1. **Cabecalho**: Logo da empresa (se configurada), numero da OS, instrucao "Revise os dados abaixo e assine digitalmente"
2. **Dados da OS**: Cliente, telefone, data de emissao, tipo de servico, descricao, itens, valor total
3. **Formulario de Assinatura**:
   - Nome Completo (obrigatorio)
   - CPF
   - Cargo
   - Canvas de Assinatura (componente `SignaturePadCanvas`)
4. **Botao "Assinar Documento"**

### Componente SignaturePadCanvas

- Canvas HTML5 de 600x200px (renderizado responsivo)
- Suporte a mouse, touch e caneta
- Funcoes: `onMouseDown/Move/Up`, `onTouchStart/Move/End`
- Calculo de posicao ajustado para DPI do dispositivo
- Botao "Limpar" para refazer
- Callback `onSave` retorna base64 PNG da assinatura

---

## 3. Evidencias Capturadas

Apos a assinatura, os seguintes dados sao registrados na tabela `ordens_servico`:

| Coluna | Descricao |
|--------|-----------|
| `assinante_nome` | Nome completo informado |
| `assinante_cpf` | CPF informado |
| `assinante_cargo` | Cargo informado |
| `responsavel_assinatura` | Assinatura em base64 PNG |
| `assinante_ip` | Endereco IP (via api.ipify.org) |
| `assinado_em` | Data/hora exata (ISO 8601) |

### Captura de IP

```javascript
const ip = await fetch("https://api.ipify.org?format=json")
  .then(r => r.json())
  .then(d => d.ip)
  .catch(() => "nao_detectado");
```

### Validacoes no Backend (Service Layer)

1. Token existe? → `getOrdemServicoPorToken`
2. Token expirado? → `signature_token_expires_at < now()`
3. OS em status valido? → deve ser `aguardando_assinatura`
4. Token corresponde a OS? → `WHERE id = os.id AND signature_token = token`

---

## 4. PDF Profissional

### Geracao (`gerarPDF` em `DetalhesOrdemServico.jsx`)

Usando jsPDF + jspdf-autotable:

#### Estrutura do PDF

1. **Logo**: `doc.addImage(logoUrl, "PNG", 15, y, 40, 15)` — caso exista
2. **Titulo**: "ORDEM DE SERVICO" centralizado
3. **Linha separadora** azul (#2563eb)
4. **Dados da OS** (2 colunas):
   - OS #, Status
   - Cliente, Telefone
   - Emissao, Previsao
   - Tecnico responsavel
   - Data conclusao
5. **Descricao do Servico**: Texto completo com word-wrap
6. **Tabela de Itens** (autoTable):
   - Descricao, Tipo (Peca/Servico), Qtd, Valor Unit., Total
   - Cabecalho azul, linhas com tema grid
7. **Valor Total**: Destacado a direita
8. **Secao de Assinatura** (se existir):
   - Linha separadora azul
   - "Assinatura do Responsavel"
   - Nome, Cargo, CPF, Data
   - Imagem da assinatura
9. **Rodape**:
   - `OS #{id} | Emitida em: {data}`
   - `Assinado de: {IP}` (se houver)
   - "Documento com valor juridico - Codemed Software Lab"

### Exemplo de Saida

```
┌─────────────────────────────────────┐
│  [LOGO]      ORDEM DE SERVICO       │
│─────────────────────────────────────│
│  OS: #123     Status: Concluida     │
│  Cliente: ... Telefone: ...         │
│  ...                                │
│─────────────────────────────────────│
│  Descricao do Servico               │
│  ...                                │
│─────────────────────────────────────│
│  Tabela de Itens                    │
│─────────────────────────────────────│
│  Item 1         Servico   R$ 100,00 │
│  Item 2         Peca      R$ 50,00  │
│─────────────────────────────────────│
│              Valor Total: R$ 150,00 │
│─────────────────────────────────────│
│  Assinatura do Responsavel          │
│  Nome: Joao Silva                   │
│  Cargo: Gerente                     │
│  CPF: 000.000.000-00               │
│  Data: 01/01/2026 14:30:00         │
│  [ASSINATURA]                       │
│─────────────────────────────────────│
│  OS #123 | Emitida em: 01/01/2026  │
│  Assinado de: 192.168.1.1          │
│  Documento com valor juridico       │
└─────────────────────────────────────┘
```

---

## 5. Validade Juridica

### Base Legal

- **MP 2.200-2/2001**: Institui a Infra-Estrutura de Chaves Publicas Brasileira (ICP-Brasil) e reconhece a validade de documentos eletronicos
- **Art. 10**: "Os documentos eletronicos [...] serao considerados validos para todos os fins legais"

### Evidencias Coletadas

| Evidencia | Como e coletada |
|-----------|-----------------|
| Assinatura visual | Canvas HTML5 → base64 PNG |
| Identificacao do assinante | Nome + CPF + Cargo |
| Data/hora | `new Date().toISOString()` no servidor |
| Endereco IP | api.ipify.org |
| Token unico | `crypto.randomUUID()` |
| Link expira em | 7 dias |

### Boas Praticas

1. O link de assinatura e pessoal e intransferivel
2. O PDF gerado contem todas as evidencias em uma unica pagina
3. O rodape do PDF explicita "Documento com valor juridico"
4. A pagina de sucesso exibe escudo azul com confirmacao
5. O protocolo (data/hora) e exibido ao usuario apos assinar

---

## 6. Estrutura de Dados

### Colunas Adicionadas em `ordens_servico`

```sql
ALTER TABLE ordens_servico
  ADD COLUMN cliente_id UUID REFERENCES crm_clientes(id),
  ADD COLUMN signature_token TEXT UNIQUE,
  ADD COLUMN signature_token_expires_at TIMESTAMPTZ,
  ADD COLUMN assinante_ip TEXT,
  ADD COLUMN assinante_nome TEXT,
  ADD COLUMN assinante_cpf TEXT,
  ADD COLUMN assinante_cargo TEXT,
  ADD COLUMN assinado_em TIMESTAMPTZ,
  ADD COLUMN logo_url TEXT;
```

### Indice

```sql
CREATE INDEX idx_ordens_servico_token ON ordens_servico(signature_token);
```

---

## 7. Servicos (ordemServicoService.js)

### Funcoes Relacionadas a Assinatura

| Funcao | Descricao |
|--------|-----------|
| `salvarAssinatura(id, dados)` | Salva nome, cargo e assinatura interna |
| `gerarTokenAssinatura(osId)` | Gera token UUID, define expiracao (7d), muda status para `aguardando_assinatura` |
| `getOrdemServicoPorToken(token)` | Busca OS por token, valida expiracao e status |
| `assinarOS(token, dados)` | Atualiza OS com dados do assinante, IP, data; muda status para `assinada` |

### Fluxo de Chamadas

```
[Painel] gerarTokenAssinatura(id)
  → UPDATE ordens_servico SET signature_token=uuid, signature_token_expires_at=now()+7d, status='aguardando_assinatura'
  → retorna { token, expiresAt }

[Publico] getOrdemServicoPorToken(token)
  → SELECT * FROM ordens_servico WHERE signature_token = token
  → valida: existe? expirado? status 'aguardando_assinatura'?
  → retorna OS + itens

[Publico] assinarOS(token, { nome, cpf, cargo, assinatura, ip })
  → SELECT id FROM ordens_servico WHERE signature_token = token
  → UPDATE ordens_servico SET status='assinada', assinante_nome, assinante_cpf, etc.
  → retorna OS atualizada
```
