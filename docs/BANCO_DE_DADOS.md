# Banco de Dados - L-ESTOQUE PRO

## 1. Tabelas

### organizacoes
Empresas/clientes do sistema (multi-tenant).

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID PK | Identificador único |
| nome | TEXT | Nome fantasia |
| cnpj | TEXT | CNPJ/CPF |
| ativo | BOOLEAN | Se a empresa está ativa |
| status_assinatura | TEXT | ativo, atrasado, suspenso |
| modulos | JSONB | Módulos habilitados (ex: ["pdv","estoque","financeiro"]) |
| dono_id | UUID FK → perfis | Dono da empresa |
| catalogo_ativo | BOOLEAN | Se catálogo público está ativo |
| token_integracao | TEXT | Token para webhook de laboratório |
| chave_pix | TEXT | Chave PIX da empresa |
| telefone | TEXT | Telefone de contato |
| created_at | TIMESTAMPTZ | Data de criação |

### perfis
Usuários do sistema.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID PK (mesmo do auth.users) | Identificador |
| nome | TEXT | Nome completo |
| email | TEXT | Email |
| organizacao_id | UUID FK → organizacoes | Empresa vinculada |
| cargo | TEXT | super_admin, admin, vendedor, etc. |
| permissoes | JSONB | Array de permissões |
| nivel | TEXT | Nível hierárquico |
| funcao | TEXT | Função do usuário |
| is_admin | BOOLEAN | Se é admin |
| unidade_id | INTEGER FK → unidades | Unidade vinculada |

### produtos
Produtos do estoque.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID PK | Identificador |
| nome | TEXT | Nome do produto |
| estoque | INTEGER | Quantidade total |
| custo | DECIMAL(12,2) | Preço de custo |
| preco | DECIMAL(12,2) | Preço de venda |
| validade | DATE | Data de validade |
| categoria_id | INTEGER FK → categorias | Categoria |
| marca_id | INTEGER FK → marcas | Marca |
| organizacao_id | UUID FK → organizacoes | Empresa |
| imagem | TEXT | URL da imagem |

### categorias / marcas
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| nome | TEXT | Nome |
| organizacao_id | UUID FK → organizacoes | NULL = global, preenchido = privado |

### estoque_unidade
Estoque por unidade/filial.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| organizacao_id | UUID FK → organizacoes | Empresa |
| produto_id | UUID FK → produtos | Produto |
| unidade_id | INTEGER FK → unidades | Unidade |
| quantidade | INTEGER | Quantidade na unidade |
| updated_at | TIMESTAMPTZ | Última atualização |

### historico_estoque
Movimentações de estoque.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| organizacao_id | UUID FK → organizacoes | Empresa |
| produto_id | UUID FK → produtos | Produto |
| quantidade | INTEGER | Quantidade movimentada |
| tipo | TEXT | entrada, saida, ajuste |
| created_at | TIMESTAMPTZ | Data |

### unidades
Unidades/filiais.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| nome | TEXT | Nome da unidade |
| organizacao_id | UUID FK → organizacoes | Empresa |
| ativo | BOOLEAN | Se está ativa |

### despesas
Lançamentos financeiros (receitas e despesas).

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| descricao | TEXT | Descrição |
| valor | DECIMAL(12,2) | Valor |
| tipo | TEXT | entrada ou saida |
| categoria | TEXT | Categoria (ex: Laboratório, Serviço, etc.) |
| pago | BOOLEAN | Se está pago |
| data_vencimento | DATE | Data de vencimento |
| organizacao_id | UUID FK → organizacoes | Empresa |

### vendas
Vendas realizadas no PDV e Catálogo.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| total | DECIMAL(12,2) | Valor total |
| troco | DECIMAL(12,2) | Troco |
| status | TEXT | concluida, pendente, cancelada |
| pagamento | TEXT | Forma de pagamento |
| organizacao_id | UUID FK → organizacoes | Empresa |
| created_at | TIMESTAMPTZ | Data |
| itens | JSONB | Itens da venda |
| cliente_nome | TEXT | Nome do cliente |
| pix_id | TEXT | ID do PIX |

### contratos
Contratos de prestação de serviço.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| cliente | TEXT | Nome do cliente |
| razao_social | TEXT | Razão social |
| cnpj | TEXT | CNPJ |
| valor_total | DECIMAL(12,2) | Valor total do contrato |
| valor_mensal | DECIMAL(12,2) | Valor mensal |
| status | TEXT | ativo, pendente, atrasado, cancelado |
| data_inicio | DATE | Data de início |
| endereco | TEXT | Endereço |
| organizacao_id | UUID FK → organizacoes | Empresa |

### contrato_itens
Itens/parcelas dos contratos.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| contrato_id | INTEGER FK → contratos | Contrato |
| descricao | TEXT | Descrição |
| valor | DECIMAL(12,2) | Valor |
| valor_pago | DECIMAL(12,2) | Valor já pago |
| data_execucao | DATE | Data de execução |
| situacao | TEXT | pendente, pago, atrasado |
| organizacao_id | UUID FK → organizacoes | Empresa |

### pedidos
Pedidos do catálogo online.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| cliente_nome | TEXT | Nome do cliente |
| total | DECIMAL(12,2) | Total |
| status | TEXT | pendente, pago, concluido |
| pix_id | TEXT | ID do PIX |
| paid_at | TIMESTAMPTZ | Data de pagamento |
| organizacao_id | UUID FK → organizacoes | Empresa |

### formas_pagamento
Métodos de pagamento.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| nome | TEXT | Nome (PIX, Crédito, etc.) |
| user_id | UUID FK → perfis | Usuário |
| ativo | BOOLEAN | Se está ativo |

### integracao_lab
Log de integração com laboratórios.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| lab_atendimento_id | TEXT | ID do atendimento no lab |
| financeiro_id | INTEGER FK → despesas | Lançamento financeiro |
| valor_total | DECIMAL(12,2) | Valor |
| paciente_nome | TEXT | Nome do paciente |
| organizacao_id | UUID FK → organizacoes | Empresa |
| data_integracao | TIMESTAMPTZ | Data |
| payload_json | JSONB | Payload completo |

### ordens_servico
Ordens de Serviço.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| organizacao_id | UUID FK → organizacoes | Empresa |
| cliente_nome | TEXT | Nome do cliente |
| cliente_telefone | TEXT | Telefone |
| cliente_documento | TEXT | CPF/CNPJ |
| descricao | TEXT | Descrição do serviço |
| status | TEXT | aberta, em_andamento, concluida, cancelada |
| prioridade | TEXT | baixa, normal, alta, urgente |
| tecnico_responsavel | TEXT | Técnico |
| data_abertura | TIMESTAMPTZ | Data de abertura |
| data_prevista | DATE | Previsão |
| data_conclusao | TIMESTAMPTZ | Data de conclusão |
| valor_total | DECIMAL(12,2) | Valor total |
| desconto | DECIMAL(12,2) | Desconto |
| observacoes | TEXT | Observações |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

### ordem_servico_itens
Itens das Ordens de Serviço.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| ordem_servico_id | INTEGER FK → ordens_servico | OS |
| tipo | TEXT | servico ou peca |
| descricao | TEXT | Descrição |
| quantidade | DECIMAL(10,2) | Quantidade |
| valor_unitario | DECIMAL(12,2) | Valor unitário |
| valor_total | DECIMAL(12,2) | Valor total |
| produto_id | UUID FK → produtos | Produto (se peça) |
| created_at | TIMESTAMPTZ | Data |

### ordem_servico_historico
Histórico de mudanças de status das OS.

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | SERIAL PK | Identificador |
| ordem_servico_id | INTEGER FK → ordens_servico | OS |
| status_anterior | TEXT | Status anterior |
| status_novo | TEXT | Novo status |
| alterado_por | TEXT | Quem alterou |
| observacao | TEXT | Observação |
| created_at | TIMESTAMPTZ | Data |

## 2. Relacionamentos

```
organizacoes
  ├── perfis (organizacao_id)
  ├── produtos (organizacao_id)
  ├── categorias (organizacao_id)
  ├── marcas (organizacao_id)
  ├── unidades (organizacao_id)
  ├── estoque_unidade (organizacao_id)
  ├── historico_estoque (organizacao_id)
  ├── despesas (organizacao_id)
  ├── vendas (organizacao_id)
  ├── contratos (organizacao_id)
  ├── contrato_itens (organizacao_id)
  ├── pedidos (organizacao_id)
  ├── integracao_lab (organizacao_id)
  └── ordens_servico (organizacao_id)

produtos
  ├── estoque_unidade (produto_id)
  ├── historico_estoque (produto_id)
  └── ordem_servico_itens (produto_id)

contratos
  └── contrato_itens (contrato_id)

ordens_servico
  ├── ordem_servico_itens (ordem_servico_id)
  └── ordem_servico_historico (ordem_servico_id)
```

## 3. Views

### vendas_completas
View que combina dados de vendas para relatórios.

## 4. Edge Functions e suas tabelas

### webhook-lab
- Lê: `organizacoes` (valida token)
- Escreve: `despesas` (cria lançamento), `integracao_lab` (log)

### mercadopago-webhook
- Lê: API Mercado Pago (status pagamento)
- Escreve: `pedidos` (atualiza status)

## 5. RLS (Row Level Security)

Todas as tabelas com `organizacao_id` devem ter políticas RLS:
```sql
CREATE POLICY "isolamento_empresa" ON produtos
  USING (organizacao_id = auth.uid()::text::uuid);
```
