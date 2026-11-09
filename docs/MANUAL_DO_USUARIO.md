
# Manual do Usuário - L-ESTOQUE PRO

## 1. Login

Acesse o sistema pelo navegador. Faça login com email e senha cadastrados.

- **Esqueceu a senha?** Clique em "Esqueci minha senha" na tela de login.
- **Sem empresa vinculada?** Contate o administrador para vincular seu perfil a uma empresa.

## 2. Dashboard

Ao entrar, você vê o Dashboard com:
- **KPIs**: Faturamento hoje, mês, pedidos pendentes, itens com estoque baixo
- **Gráfico financeiro**: Entradas vs Saídas por mês
- **Gráfico de estoque**: Pizza com saúde do estoque (normal, crítico, zerado, vencendo)
- **Alerta de validade**: Produtos próximos ao vencimento

## 3. Estoque ( /produtos )

### Produtos
- **Listar**: Grade ou lista com busca, filtro por categoria/marca
- **Cadastrar**: Clique em "+ Novo Produto" — preencha nome, preço, custo, validade, categoria e marca
- **Editar**: Clique no produto e altere os campos
- **Excluir**: Botão de lixeira no card/linha

### Categorias e Marcas
- Gerenciadas pelo modal "Gerenciar" no topo da página
- Podem ser **privadas** (só sua empresa vê) ou **globais** (todas empresas veem)

### Estoque por Unidade
- Selecione uma unidade para ver o estoque específico
- Use os botões "+" e "-" para movimentar (entrada/saída)
- O estoque total do produto é recalculado automaticamente

### Alertas
- **Estoque crítico**: < 5 unidades (destacado em laranja)
- **Estoque zerado**: 0 unidades (destacado em vermelho)
- **Vencimento**: Próximo ao vencimento (destacado em roxo)

## 4. Financeiro ( /financeiro )

### Lançamentos
- Use "Novo Lançamento" para adicionar receitas ou despesas
- Filtre por mês, tipo (entrada/saída), categoria ou status de pagamento

### OCR (Leitura de Boleto)
- Clique no ícone de câmera para escanear um boleto com a câmera do celular
- O sistema extrai valor, vencimento e descrição automaticamente

### Scanner QR Code
- Use o scanner para ler QR Codes de boletos ou PIX

### Gráficos
- Donut de gastos por categoria
- Barras de evolução mensal
- Top exames (via integração laboratorial)

### Formas de Pagamento
- Gerencie em /formas-pagamento
- Badges coloridos: PIX (verde), Crédito (azul), Boleto (laranja), Dinheiro (verde escuro)

## 5. PDV ( /pdv )

### Realizar Venda
1. Busque o produto pelo nome ou código
2. Ajuste a quantidade
3. O produto vai para o carrinho
4. Selecione a forma de pagamento:
   - **PIX**: Gera QR Code automaticamente (padrão EMV)
   - **Crédito/Débito**: Opção de parcelamento
   - **Dinheiro**: Calcula troco
   - **Boleto**: Gera link
5. Confirme a venda

### Recursos
- Impressão automática do comprovante (jsPDF)
- Notificação sonora ao finalizar
- Carrinho com edição e remoção de itens
- Modo tela cheia (sem header)

## 6. Contratos ( /contratos )

### Gerenciar Contratos
- **Lista**: Cards ou tabela com filtro por status e texto
- **Criar**: Clique em "+ Novo Contrato" — informe cliente, valores, endereço
- **Detalhes**: Clique no contrato para ver itens/parcelas

### Itens do Contrato
- Cada item tem: descrição, valor, valor pago, data de execução, situação
- Dashboard com: total contratado, recebido, a receber, previsão do mês

### Relatórios
- Relatório financeiro de contratos em /relatorioscontratos

## 7. Ordens de Serviço ( /ordens-servico )

### Criar OS
1. Clique em "+ Nova OS"
2. Preencha dados do cliente (nome, telefone)
3. Descreva o serviço
4. Defina prioridade, técnico e data prevista
5. Adicione itens: serviços manuais ou produtos do estoque
6. Salve

### Acompanhar
- **Status**: Aberta → Em Andamento → Concluída / Cancelada
- Botões de ação: "Iniciar", "Concluir", "Cancelar"
- Histórico automático de mudanças de status

### Assinatura Digital
- **Assinatura interna**: Ao concluir a OS, o responsavel assina diretamente no sistema (canvas de assinatura)
- **Link de assinatura publica**: Clique em "Link Assinatura" para gerar um link que pode ser enviado ao cliente
- O link expira em 7 dias e pode ser acessado em `/assinar-os/:token`
- **Pagina publica de assinatura**: O cliente informa nome, CPF e cargo, desenha a assinatura no canvas
- Apos assinar, o IP e data/hora sao registrados como evidencias
- O status da OS muda para "assinada"

### PDF Profissional
- O PDF gerado agora inclui:
  - Logo da empresa (se configurado)
  - Cabecalho profissional com dados completos da OS
  - Tabela de itens (servicos e pecas)
  - Secao de assinatura com nome, cargo, CPF e data/hora
  - Rodape com evidencias de IP e valor juridico
  - Texto "Documento com valor juridico"

## 8. CRM ( /crm/clientes )

### Cadastro de Clientes
- **Listar**: Grade com busca, filtro por status (Ativo/Inativo/Prospect) e segmento
- **Cadastrar**: Clique em "+ Novo Cliente" — informe razao social, fantasia, CNPJ/CPF, segmento, telefone, email, cidade/estado e observacoes
- **Editar**: Clique no cliente para ver detalhes; use o icone de edicao para alterar campos
- **Excluir**: Botao de lixeira — remove cliente e todos os dados associados
- **KPIs**: Cards no topo mostram Total de Clientes, Ativos, Prospects e Taxa de Conversao

### Pipeline de Oportunidades ( /crm/oportunidades )
- Visualizacao estilo **Kanban** com 5 colunas: Prospeccao → Proposta → Negociacao → Fechado Ganho → Fechado Perdido
- **Criar**: Selecione um cliente, defina titulo, valor, probabilidade e responsavel
- **Mover**: Use as setas para avancar/voltar o card entre as etapas
- **Excluir**: Clique no "X" no card para remover a oportunidade
- Cada coluna exibe o total de cards e soma dos valores

### Historico de Contatos
- Registre interacoes com o cliente: Ligacao, Visita, Email, WhatsApp, Reuniao
- Campos: tipo, descricao, resultado, proximo passo, data do proximo contato
- Disponivel na aba "Contatos" dentro do detalhe do cliente

### Tarefas e Follow-ups ( /crm/tarefas )
- **Criar tarefa**: Titulo, descricao, tipo (Follow-up, Ligacao, Visita, Email, Proposta), prioridade (Baixa/Media/Alta/Urgente)
- **Filtrar**: Por status (Pendente/Todas/Em Andamento/Concluidas/Canceladas) e prioridade
- **Concluir**: Clique no icone de check para marcar como concluida
- Tarefas vencidas sao destacadas em vermelho com icone de alerta
- Data de vencimento e responsavel sao exibidos em cada card

### KPIs do CRM
- Exibidos na pagina de Clientes e no Dashboard:
  - Total de clientes cadastrados
  - Clientes ativos vs prospects
  - Oportunidades abertas, ganhas e perdidas
  - Valor total do pipeline
  - Taxa de conversao (ganhas / (ganhas + perdidas))
  - Tarefas pendentes e com vencimento hoje

## 9. Catálogo Público

### Ativar Catálogo
- O catálogo é ativado por empresa (campo `catalogo_ativo` em organizacoes)
- Acessível em `/catalogo/:organizacaoSlug` (público)

### Cliente Final
- Navega pelos produtos
- Adiciona ao carrinho
- Faz checkout com nome, telefone, endereço
- Gera PIX para pagamento

### Gerenciar Pedidos ( /pedidos )
- Veja pedidos recebidos em tempo real
- Notificação sonora e do navegador para novos pedidos
- Atualize status manualmente

## 10. Equipe ( /equipe )

### Gerenciar Usuários
- **Lista**: Todos os membros da equipe (exceto você)
- **Adicionar**: Email, nome, senha e cargo (admin/vendedor)
- **Permissões**: Ative/desative módulos por usuário:
  - Financeiro, Estoque, PDV, Contratos

### Cargos
- **super_admin**: Acesso total a todas empresas (via /admin)
- **admin**: Acesso completo à própria empresa
- **vendedor**: Acesso limitado (conforme permissões configuradas)

## 11. Admin ( /admin ) — Apenas Super Admin

### Empresas
- **Lista**: Todas as empresas cadastradas com status
- **Criar**: Nova empresa (nome + documento)
- **Status**: Ativo, Atrasado, Suspenso
- **Modo Espião**: Clique em "Acessar Painel" para ver o sistema como se fosse aquela empresa
- **Excluir**: Requer senha master (configurada em VITE_MASTER_PASSWORD)

### Gerenciar Módulos por Empresa
- No card de cada empresa, clique em "Editar" ao lado de "Modulos Ativos"
- Uma janela modal exibe todos os modulos disponiveis com checkboxes
- Modulos disponiveis: Dashboard, Financeiro, Estoque, Contratos, PDV, Relatorios, Ordens de Servico, CRM
- Apenas os modulos marcados aparecerao para os usuarios daquela empresa
- A alteracao é imediata apos salvar

### Upload de Logo
- No card da empresa, na secao "Logo", selecione um arquivo de imagem
- A logo é enviada para o storage do Supabase e a URL salva na empresa
- A logo aparece no PDF das Ordens de Servico e na pagina publica de assinatura
- Uma pre-visualizacao da logo aparece apos o upload

## 12. Relatórios ( /relatorios )

### Relatório Financeiro
- Filtro por período
- Tabela com todas as despesas
- Exportação para Excel (xlsx) e PDF

### Relatório de Contratos
- Filtro por status
- Visão geral financeira dos contratos

## 13. Perfil ( /perfil )

- Edite seu nome e email
- Altere sua senha

## 14. Tema

Use o botão de sol/lua no header para alternar entre tema claro e escuro.
