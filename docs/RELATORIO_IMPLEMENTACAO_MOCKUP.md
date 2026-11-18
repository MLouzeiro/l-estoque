# Relatório de Implementação — Interface v2 (Mockup)

**Data:** 14/11/2026
**Referência visual:** `mockup/index.html` + `mockup-shots/`
**Método:** implementação paralela ("camada v2") inspecionada via Playwright, sem alterar funcionalidades existentes.

---

## 1. Estratégia adotada

Todas as telas refeitas foram implementadas como **páginas novas em `src/pages/v2/`**, compartilhando:

- **CSS do mockup** extraído e escopado em `src/styles/mockup-v2.css` — todos os seletores foram prefixados com `.lsys-v2`, evitando qualquer conflito com as páginas antigas (Tailwind).
- **Shell v2** (`src/components/v2/AppShell.jsx`): sidebar com grupos (Operação / Financeiro & CRM / Gestão), topbar com busca global (Ctrl+K → command palette), botão PDV, notificações com contadores reais, seletor de empresa (super admin) e avatar/logout.
- **Biblioteca de UI** (`src/components/v2/ui.jsx`): Modal, Drawer, PageHead, Card, KpiCard, Badge, Field, KV, toast global, hooks utilitários.

As rotas refeitas usam `LayoutV2` (AppShell); as páginas **ainda não refeitas** (`/perfil`, `/assinatura`, detalhes de contrato/OS/cliente, nova OS, tarefas CRM, pedidos, relatórios, subrotinas de admin) continuam no `LayoutComHeader` (header antigo) e funcionam normalmente.

## 2. Telas implementadas (v2)

| Tela | Rota | Dados reais | Observações |
|------|------|-------------|-------------|
| Login | `/login` | Supabase auth | Hero + painel, mensagens de erro traduzidas |
| Dashboard | `/` | vendas, despesas, produtos, contratos+itens | KPIs, alertas, fluxo de caixa 6 meses, composição de estoque |
| Produtos & Estoque | `/produtos` | `produtoService` + categorias/marcas | Filtros, CRUD com modal, badges crítico/zerado |
| Financeiro | `/financeiro` | `financeiroService` | KPIs (saldo, a pagar, a receber, movimento), CRUD, marcar pago |
| Ordens de Serviço | `/ordens-servico` | `ordemServicoService` | Tabela + drawer com stepper de etapas, itens e histórico; mudança de status |
| CRM Pipeline | `/crm/oportunidades` | `crmOportunidadeService` | Kanban com drag-and-drop nativo entre etapas |
| CRM Clientes | `/crm/clientes` | `crmClienteService` | Tabela → detalhe antigo |
| Contratos | `/contratos` | `contratoService` + `contrato_itens` | Agregados (total/recebido/pendente, atraso), criar contrato |
| Notas Fiscais | `/notas-fiscais` | `notaService` | KPIs de serviços/ISS, filtros status/origem, cancelar nota |
| Equipe & Permissões | `/equipe` | `usuarioEmpresaService` + `perfis` | Toggle admin, permissões por módulo (chips), adicionar membro (signUp com restauração de sessão), remover vínculo |
| Super Admin | `/admin` | `organizacoes` | KPIs, status de assinatura, acessar como (`trocarEmpresa`), criar empresa, deletar com senha master |

**PDV**: mantido o existente (`/pdv`), acessível pelo botão verde e pela tecla **F2** (mockup).

## 3. Funcionalidades verificadas com Playwright (login real)

Screenshots em `v2-shots/`. Fluxo testado com conta master (super admin):

- ✅ Login v2 → redireciona ao dashboard (`login.png`)
- ✅ Dashboard com KPIs zerados (org do master sem dados) e com dados de empresa real
- ✅ Troca de empresa via rodapé do sidebar (super admin) → dashboard/produtos/financeiro/notas refletem a empresa escolhida
- ✅ Produtos: tabela com 26 produtos reais, badges críticos, filtros
- ✅ Financeiro: criação de lançamento via modal (toast "Lançamento criado ✓"), exclusão — **registro de teste removido do banco após o teste**
- ✅ Contratos: 3 contratos reais com agregados e pendências atrasadas
- ✅ Notas: 5 notas válidas, ISS R$ 13,84, badges SIMULADA/CANCELADA, origens PDV/FINANCEIRO/CONTRATO/MANUAL
- ✅ CRM: kanban 5 etapas renderizado
- ✅ Equipe: membro com toggle admin e gerenciador de permissões
- ✅ Super Admin: 8 empresas, KPIs, seletor de status
- ✅ Bloqueio por plano ("Módulo Não Disponível") para empresas sem módulo — comportamento pré-existente preservado
- ✅ Páginas antigas (`/perfil`, `/pdv`) operando no layout antigo
- ✅ `npm run build` sem erros

## 4. Decisões e correções durante o trabalho

1. **Acesso como empresa**: o AdminV2 usa `trocarEmpresa()` do `AuthContext` (mais correto que o modo espião via `localStorage` do Admin antigo, que não é lido pelo AuthContext).
2. **Troca de empresa é in-memory**: após F5 o super admin volta para a organização do perfil — comportamento do AuthContext, mantido.
3. **`window.confirm`/`prompt`** mantidos para ações destrutivas (deletar empresa exige senha master `VITE_MASTER_PASSWORD`).
4. **Erros HTTP 406** em console vêm de `.single()` em `assinaturas` sem registro — pré-existentes, sem impacto funcional.
5. Duplicação de prefixo no CSS (`.lsys-v2 .lsys-v2`) e seletor não escopado (`.k-delta.up`) corrigidos durante o escopamento.

## 5. Limitações conhecidas

- Páginas antigas (header clássico) convivem com o shell v2 — o redesign completo delas ficou fora do escopo desta fase.
- O botão de tema do topbar v2 apenas avisa (o v2 é dark por padrão); o tema claro segue disponível nas telas antigas.
- Kanban CRM usa drag-and-drop nativo (HTML5) — para o pipeline v2 isto atende; o Board de Leads usa `@dnd-kit` conforme regra do projeto.

## 6. Como rodar

```bash
npm run dev      # http://localhost:5173
npm run build    # build de produção (verificado)
```

Credenciais de teste usadas: conta master fornecida pelo usuário (não armazenada em arquivos do projeto).
