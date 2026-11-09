# Modulo CRM — L-ESTOQUE PRO

## Visao Geral

O modulo CRM (Customer Relationship Management) permite gerenciar o relacionamento com clientes, acompanhar oportunidades de vendas em pipeline Kanban, registrar historico de contatos e controlar tarefas e follow-ups.

### Rotas do Modulo

| Rota | Descricao |
|------|-----------|
| `/crm/clientes` | Listagem de clientes com KPIs |
| `/crm/clientes/:id` | Detalhes do cliente (dados, contatos, oportunidades, tarefas) |
| `/crm/oportunidades` | Pipeline Kanban de vendas |
| `/crm/tarefas` | Gerenciamento de tarefas e follow-ups |

### Ativacao

O modulo CRM deve estar ativo na empresa (campo `modulos` em `organizacoes`, deve conter `"crm"`). A ativacao é feita pelo Super Admin na pagina `/admin`.

---

## 1. Clientes

### Listagem (`/crm/clientes`)

- Grade de clientes com cards contendo: razao social, nome fantasia, CNPJ/CPF, telefone, email, cidade/estado, status
- Busca por nome, fantasia ou CNPJ/CPF
- Filtros por status (todos/ativo/inativo/prospect) e segmento (todos/laboratorio_clinico/hospital/clinica/outro)
- Botao "Filtrar" para aplicar os filtros manualmente

#### KPIs no Topo

| Indicador | Descricao |
|-----------|-----------|
| Total | Total de clientes cadastrados |
| Ativos | Clientes com status `ativo` |
| Prospects | Clientes com status `prospect` |
| Conversao | Taxa de conversao (oportunidades ganhas / (ganhas + perdidas)) |

### Cadastro

Clique em "+ Novo Cliente". Campos:

- **Razao Social** (obrigatorio)
- Nome Fantasia
- CNPJ/CPF
- Segmento (laboratorio_clinico / hospital / clinica / outro)
- Status (ativo / inativo / prospect)
- Telefone, Email
- Cidade, Estado
- Observacoes

### Edicao

Clique no cliente para acessar `/crm/clientes/:id`. Na aba "Dados", clique no icone de edicao (lapis) para alterar os campos.

### Exclusao

Clique no icone de lixeira no card da listagem. Confirmacao via `confirm()`.

---

## 2. Oportunidades — Pipeline Kanban (`/crm/oportunidades`)

### Estrutura do Pipeline

Visualizacao estilo Kanban com 5 colunas:

| Etapa | Cor | Descricao |
|-------|-----|-----------|
| Prospeccao | Azul | Primeiro contato, identificacao da necessidade |
| Proposta | Roxo | Envio de proposta comercial |
| Negociacao | Amarelo | Ajustes de valores e condicoes |
| Fechado Ganho | Verde | Venda concretizada |
| Fechado Perdido | Vermelho | Venda perdida |

### Criar Oportunidade

Clique em "+ Nova Oportunidade". Campos:
- **Cliente** (obrigatorio, select com clientes cadastrados)
- **Titulo** (obrigatorio)
- Descricao
- Valor (numerico)
- Probabilidade (0-100%)
- Etapa inicial (padrao: Prospeccao)
- Responsavel

### Mover Cards

- Use as setas `<-` e `->` no card para avancar ou voltar entre as etapas
- A movimentacao persiste imediatamente no banco de dados
- Cards em "Fechado Ganho" ou "Fechado Perdido" nao podem ser movidos

### Exclusao

Clique no icone `X` no card para remover a oportunidade.

### Informacoes Visuais

- Cada coluna exibe: nome da etapa, quantidade de cards e soma total dos valores
- Cards mostram: titulo, nome do cliente, valor, responsavel

---

## 3. Contatos — Historico de Interacoes

Disponivel na aba "Contatos" em `/crm/clientes/:id`.

### Tipos de Contato

| Tipo | Descricao |
|------|-----------|
| Ligacao | Telefonema |
| Visita | Visita presencial |
| Email | Comunicacao por email |
| WhatsApp | Mensagem via WhatsApp |
| Reuniao | Reuniao agendada |
| Outro | Outro tipo de interacao |

### Campos do Registro

- Tipo (select)
- Descricao (textarea)
- Resultado
- Proximo passo
- Data do proximo contato

### Listagem

- Ordenado do mais recente para o mais antigo
- Exibe: tipo (com badge colorido), data/hora, descricao, resultado, proximo passo
- Botao "Excluir" por registro

---

## 4. Tarefas e Follow-ups (`/crm/tarefas`)

### Criar Tarefa

Clique em "+ Nova Tarefa". Campos:
- **Titulo** (obrigatorio)
- Descricao
- Tipo (follow_up / ligacao / visita / email / proposta / outro)
- Prioridade (baixa / media / alta / urgente)
- Cliente (opcional, vincula a tarefa a um cliente)
- Data de Vencimento
- Responsavel

### Filtros

| Filtro | Opcoes |
|--------|--------|
| Status | Pendente, Todas, Em Andamento, Concluidas, Canceladas |
| Prioridade | Todas, Baixa, Media, Alta, Urgente |

Os filtros sao aplicados automaticamente ao selecionar (useEffect com dependencia em `filtros`).

### Conclusao

Clique no icone de check (`CheckCircle2`) para marcar a tarefa como concluida.

### Indicadores Visuais

- **Prioridade**: Badge colorido (urgente=vermelho, alta=laranja, media=azul, baixa=cinza)
- **Vencimento**: Tarefas vencidas e nao concluidas destacadas em vermelho com icone de alerta
- Tarefas concluidas exibem titulo riscado e opacidade reduzida

---

## 5. Estrutura de Dados

### crm_clientes

| Coluna | Tipo | Descricao |
|--------|------|-----------|
| id | UUID PK | Identificador unico |
| organizacao_id | UUID FK | Empresa proprietaria |
| razao_social | TEXT | Nome do cliente |
| nome_fantasia | TEXT | Nome fantasia |
| cnpj_cpf | TEXT | Documento |
| inscricao_estadual | TEXT | Inscricao estadual |
| segmento | TEXT | laboratorio_clinico, hospital, clinica, outro |
| endereco, cidade, estado, cep | TEXT | Endereco |
| telefone, email, site | TEXT | Contato |
| responsavel_nome, responsavel_cargo | TEXT | Contato interno |
| responsavel_telefone, responsavel_email | TEXT | Contato interno |
| observacoes | TEXT | Anotacoes |
| status | TEXT | ativo, inativo, prospect |
| created_at, updated_at | TIMESTAMPTZ | Auditoria |

### crm_contatos

| Coluna | Tipo | Descricao |
|--------|------|-----------|
| id | UUID PK | Identificador unico |
| organizacao_id | UUID FK | Empresa proprietaria |
| cliente_id | UUID FK | Cliente relacionado |
| tipo | TEXT | ligacao, visita, email, whatsapp, reuniao, outro |
| descricao | TEXT | Resumo do contato |
| data_contato | TIMESTAMPTZ | Data/hora do contato |
| responsavel | TEXT | Quem realizou o contato |
| resultado | TEXT | Resultado obtido |
| proximo_passo | TEXT | Acao seguinte |
| data_proximo_contato | DATE | Data da proxima interacao |

### crm_oportunidades

| Coluna | Tipo | Descricao |
|--------|------|-----------|
| id | UUID PK | Identificador unico |
| organizacao_id | UUID FK | Empresa proprietaria |
| cliente_id | UUID FK | Cliente relacionado |
| titulo | TEXT | Nome da oportunidade |
| descricao | TEXT | Detalhamento |
| valor | DECIMAL(12,2) | Valor potencial |
| etapa | TEXT | prospeccao, proposta, negociacao, fechado_ganho, fechado_perdido |
| probabilidade | INTEGER | 0-100% |
| data_prevista_fechamento | DATE | Previsao de fechamento |
| motivo_perda | TEXT | Justificativa se perdida |
| responsavel | TEXT | Dono da oportunidade |

### crm_tarefas

| Coluna | Tipo | Descricao |
|--------|------|-----------|
| id | UUID PK | Identificador unico |
| organizacao_id | UUID FK | Empresa proprietaria |
| cliente_id | UUID FK | Cliente relacionado (opcional) |
| oportunidade_id | UUID FK | Oportunidade relacionada (opcional) |
| titulo | TEXT | Nome da tarefa |
| descricao | TEXT | Detalhamento |
| tipo | TEXT | follow_up, ligacao, visita, email, proposta, outro |
| prioridade | TEXT | baixa, media, alta, urgente |
| status | TEXT | pendente, em_andamento, concluida, cancelada |
| data_vencimento | DATE | Data limite |
| responsavel | TEXT | Responsavel pela tarefa |

---

## 6. RLS e Permissoes

Todas as tabelas do CRM possuem RLS (Row Level Security) habilitado.

### Politica Padrao

```sql
-- SELECT: usuario ve apenas registros da sua empresa
CREATE POLICY "crm_clientes_select" ON crm_clientes FOR SELECT
  USING (organizacao_id = (SELECT organizacao_id FROM perfis WHERE id = auth.uid())
    OR (SELECT cargo FROM perfis WHERE id = auth.uid()) = 'super_admin');
```

### Regras

1. **Usuarios comuns**: Apenas registros da propria empresa (`organizacao_id`)
2. **Super Admin**: Acesso a todas as empresas (cargo = `super_admin`)
3. As mesmas regras se aplicam para SELECT, INSERT, UPDATE e DELETE em todas as 4 tabelas

### Indices

```sql
-- Performance para queries por empresa, status e segmento
CREATE INDEX idx_crm_clientes_org ON crm_clientes(organizacao_id);
CREATE INDEX idx_crm_clientes_status ON crm_clientes(status);
CREATE INDEX idx_crm_clientes_segmento ON crm_clientes(segmento);
CREATE INDEX idx_crm_oportunidades_etapa ON crm_oportunidades(etapa);
CREATE INDEX idx_crm_tarefas_status ON crm_tarefas(status);
CREATE INDEX idx_crm_tarefas_vencimento ON crm_tarefas(data_vencimento);
```

### Triggers

As tabelas `crm_clientes`, `crm_oportunidades` e `crm_tarefas` possuem trigger `update_updated_at_column()` que atualiza automaticamente a coluna `updated_at` em toda atualizacao.
