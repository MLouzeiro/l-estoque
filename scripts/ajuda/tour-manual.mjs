// Navega por todas as telas e gera os prints com pontos clicáveis do manual (docs/manual).
// É chamado pelo script da vitrine quando MANUAL=1: mesmo login de QA, mesmos dados fictícios, nenhuma escrita no banco.
// Uso (Vite em http://localhost:5181):
//   MANUAL=1 PARTE=0/4 node scripts/landing/capturar-prints-vitrine.mjs <pasta-temporária> nenhum   (repita 1/4, 2/4, 3/4)
//   node scripts/ajuda/gerar-manual.mjs
// ponto: [alvo, título, explicação]; alvo "b:" = botão, "t:" = texto, senão seletor CSS.
import fs from 'node:fs'
import path from 'node:path'

const OUT = path.resolve('docs/manual')
const b = (p, n) => p.getByRole('button', { name: n }).first()
// O caixa da lanchonete começa com o cardápio fechado.
const cardapio = async (p) => { await b(p, /^Caixa$/).click(); await b(p, /Abrir cardápio para adicionar itens/).click({ timeout: 6000 }).catch(() => {}) }
const aba = (p, n) => p.getByRole('tab', { name: n }).or(p.getByRole('button', { name: n })).first()
const agora = Date.now()
const dias = (d) => new Date(agora - d * 864e5).toISOString()

export const TELAS = [
  // ---- Entrada e conta ----
  { id: 'apresentacao', grupo: 'Entrada e conta', nome: 'Página inicial', rota: '/', publica: true, guia: 'super-admin', quem: 'Visitante',
    pontos: [['b:Entrar|a:Entrar', 'Entrar', 'Quem já é cliente vai para o login por aqui.'], ['a:Quero assinar', 'Quero assinar', 'Abre o cadastro com 7 dias grátis.']] },
  { id: 'login', grupo: 'Entrada e conta', nome: 'Login', rota: '/login', publica: true, guia: 'perfil-assinatura', quem: 'Todos',
    pontos: [['input[type=email]', 'E-mail', 'O mesmo e-mail cadastrado em Equipe & Permissões.'], ['input[type=password]', 'Senha', 'Troque em Meu Perfil. Não compartilhe: o histórico grava quem fez cada ação.'], ['b:^Entrar', 'Entrar', 'Abre o Dashboard da sua empresa.']] },
  { id: 'quero-assinar', grupo: 'Entrada e conta', nome: 'Quero assinar', rota: '/quero-assinar', publica: true, guia: 'super-admin', quem: 'Novo cliente',
    pontos: [['t:Completo', 'Escolha do plano', 'Marque um dos cinco planos de venda; o preço aparece no cartão.'], ['input[type=email]', 'Seus dados', 'Quem se cadastra vira o Administrador da empresa nova.']] },
  { id: 'dashboard', grupo: 'Entrada e conta', nome: 'Dashboard', rota: '/', guia: 'dashboard', quem: 'Todos',
    pontos: [['b:^Abrir PDV$', 'Abrir PDV (F2)', 'Vai direto para a frente de caixa.'], ['t:Como funciona sua loja', 'Como funciona sua loja', 'Mostra, passo a passo, quem faz o quê no seu tipo de negócio.'], ['b:Ativar modo|Alternar tema', 'Claro ou escuro', 'A escolha fica salva neste navegador.'], ['b:Atualizar', 'Atualizar', 'Recarrega os números sem sair da tela.'], ['t:Produtos & Estoque', 'Menu lateral', 'Só aparecem os módulos do plano e da sua permissão.'], ['b:^Caixa$', 'Caixa', 'Abre direto a frente de caixa (grupo Atendimento).']] },
  { id: 'perfil', grupo: 'Entrada e conta', nome: 'Meu Perfil', rota: '/perfil', guia: 'perfil-assinatura', quem: 'Todos',
    pontos: [['t:Alterar Senha', 'Alterar senha', 'Defina a nova senha e salve.'], ['b:Salvar Alterações', 'Salvar alterações', 'Nada muda antes deste clique.']] },
  { id: 'assinatura', grupo: 'Entrada e conta', nome: 'Assinatura e plano', rota: '/assinatura', guia: 'perfil-assinatura', quem: 'Administrador', pontos: [['t:Completo', 'Planos', 'Os mesmos planos e preços do cadastro; o seu aparece marcado.'], ['t:Para trocar de plano', 'Trocar de plano', 'O pedido vai pelo WhatsApp do atendimento.']] },
  { id: 'ajuda', grupo: 'Entrada e conta', nome: 'Autoajuda', rota: '/ajuda', guia: 'assistente', quem: 'Todos',
    pontos: [['b:Ver tour de boas-vindas', 'Tour de boas-vindas', 'Repete a apresentação do primeiro acesso.'], ['b:Operação diária', 'Filtro por assunto', 'Reduz a lista aos guias daquela área.']] },
  // ---- Atendimento ----
  { id: 'pdv-visao', grupo: 'Atendimento', nome: 'PDV: visão geral', rota: '/pdv', espera: 9000, guia: 'pdv', quem: 'Caixa e gestor',
    pontos: [['b:Sistema', 'Voltar ao sistema', 'O PDV abre em tela cheia; este botão volta ao menu.'], ['t:Indicadores do gestor', 'Indicadores do gestor', 'Só administradores veem: faturamento, ticket médio, tempo da cozinha.'], ['t:Últimas Vendas', 'Últimas vendas', 'Cada venda com o status real.'], ['b:^Caixa$', 'Caixa', 'Abre a frente de caixa.']] },
  { id: 'pdv-caixa', grupo: 'Atendimento', nome: 'Frente de caixa', rota: '/caixa', guia: 'pdv', quem: 'Caixa', contaMesa: true,
    acao: async (p) => { await cardapio(p); await p.waitForTimeout(1500); for (const n of ['X-Salada', 'Refrigerante 2 L']) await p.getByText(n, { exact: true }).first().click(); await p.waitForTimeout(700) },
    pontos: [['[aria-label="Buscar por nome, código ou código de barras"]', 'Buscar produto (F2)', 'Nome, código ou leitor de código de barras.'], ['[aria-label="Filtrar por categoria"]', 'Categorias', 'Mostra só os itens da categoria.'], ['b:^Abrir caixa|^Caixa aberto', 'Abrir ou fechar o caixa', 'Fundo de troco, sangria, reforço e fechamento.'], ['[aria-label="Escolha a mesa"]', 'Mesas', 'Verde está livre; âmbar tem conta aberta. Toque para ver a conta.'], ['b:Balcão', 'Como o cliente vai receber', 'Venda direta, balcão, viagem, mesa, comanda ou delivery.'], ['t:Cupom do cliente', 'Cupom do cliente', 'Sem cupom, comprovante ou NFC-e.'], ['[aria-label="Ajustes do caixa"]', 'Ajustes', 'O administrador liga aqui os jeitos de atender.']] },
  { id: 'caixa-mesa', grupo: 'Atendimento', nome: 'Mesa no caixa', rota: '/caixa', guia: 'lanchonete', quem: 'Caixa', contaMesa: true,
    acao: async (p) => { await p.locator('[aria-label="Escolha a mesa"] button', { hasText: 'Mesa 2' }).click(); await p.getByText('Calabresa', { exact: false }).first().waitFor() },
    pontos: [['[aria-label="Escolha a mesa"]', 'Faixa de mesas', 'Toque na mesa para abrir a conta dela.'], ['b:^Imprimir comanda$', 'Imprimir comanda', 'Uma via para cada pedido da mesa.'], ['b:^Imprimir conta$', 'Imprimir conta', 'Conferência para o cliente (não é fiscal).'], ['b:Fechar conta|cupom fiscal', 'Fechar conta', 'Recebe o pagamento; com NFC-e configurada, emite o cupom fiscal.']] },
  { id: 'pdv-opcoes', grupo: 'Atendimento', nome: 'Produto com opções', rota: '/caixa', guia: 'lanchonete', quem: 'Caixa',
    acao: async (p) => { await cardapio(p); await b(p, 'Adicionar Combo X-Burguer').click(); const o = p.locator('#pdv-opcoes-inline'); await o.waitFor(); await o.getByRole('button', { name: 'M', exact: true }).click(); await o.getByRole('button', { name: 'Coca lata' }).click(); await p.waitForTimeout(500) },
    pontos: [['#pdv-opcoes-inline', 'Painel de opções', 'Escolha tamanho, bebida e adicionais na própria tela. Esc fecha.']] },
  { id: 'pdv-abrir', grupo: 'Atendimento', nome: 'Abrir o caixa', rota: '/caixa', guia: 'pdv', quem: 'Caixa', sessao: null,
    acao: async (p) => { await b(p, /^Caixa$/).click(); await b(p, /^Abrir caixa/).click(); await p.waitForTimeout(700) },
    pontos: [['[role=dialog] input', 'Fundo de troco', 'O dinheiro que já está na gaveta. Pode ser zero.'], ['[role=dialog] button.w-full', 'Abrir', 'Só existe um caixa aberto por empresa.']] },
  { id: 'pdv-turno', grupo: 'Atendimento', nome: 'Caixa do turno', rota: '/caixa', guia: 'pdv', quem: 'Caixa', sessao: true,
    acao: async (p) => { await b(p, /^Caixa$/).click(); await b(p, /^Caixa aberto/).click(); await p.waitForTimeout(700) },
    pontos: [['b:Sangria', 'Sangria', 'Dinheiro que sai da gaveta. Não passa do valor esperado.'], ['b:Reforço', 'Reforço', 'Troco que entra na gaveta.'], ['b:Fechar caixa', 'Fechar caixa', 'Leva à conferência por forma de pagamento.']] },
  { id: 'pdv-fechar', grupo: 'Atendimento', nome: 'Fechar o caixa', rota: '/caixa', guia: 'pdv', quem: 'Caixa', sessao: true,
    acao: async (p) => { await b(p, /^Caixa$/).click(); await b(p, /^Caixa aberto/).click(); await p.waitForTimeout(500); await b(p, /Fechar caixa/).click(); await p.locator('[aria-label^="Valor contado em"]').first().fill('412,00'); await p.waitForTimeout(500) },
    pontos: [['[aria-label^="Valor contado em"]', 'Valor contado', 'Digite o que você contou; a diferença aparece na hora.'], ['[role=dialog] textarea,[role=dialog] input:not([inputmode])', 'Observação', 'Explique qualquer diferença antes de fechar.']] },
  { id: 'pizzaria', grupo: 'Atendimento', nome: 'Montador de pizza', rota: '/caixa', guia: 'lanchonete', quem: 'Caixa', modo: 'pizzaria',
    acao: async (p) => { await cardapio(p); const m = p.locator('#montador-pizza'); await m.waitFor(); await m.getByRole('radio', { name: /Grande/ }).click(); await m.getByRole('radio', { name: '2 sabores' }).click(); await m.getByRole('button', { name: /Calabresa/ }).click(); await m.getByRole('button', { name: /Quatro queijos/ }).click(); await p.waitForTimeout(500) },
    pontos: [['#montador-pizza [role=radio]', 'Tamanho', 'Define o preço base.'], ['b:Quatro queijos', 'Sabores', 'De 1 a 4 sabores; cada um mostra a fração.'], ['b:Adicionar ao pedido', 'Adicionar ao pedido', 'O preço é conferido de novo pelo servidor.']] },
  { id: 'pedidos', grupo: 'Atendimento', nome: 'Catálogo & Pedidos', rota: '/pedidos', guia: 'pedidos-relatorios', quem: 'Atendimento',
    pontos: [['b:^Hoje$', 'Período', 'Hoje, 7 dias, 30 dias ou tudo.'], ['b:^Pendentes', 'Status', 'Cada botão mostra a quantidade daquele status.'], ['b:Confirmar Pix recebido', 'Confirmar Pix recebido', 'Só depois de ver o valor no app do banco.'], ['b:Marcar pronto', 'Marcar pronto', 'Avança o pedido.'], ['b:^Cancelar$', 'Cancelar', 'Pede o motivo.']] },
  { id: 'cozinha', grupo: 'Atendimento', nome: 'Cozinha', rota: '/cozinha', guia: 'cozinha', quem: 'Cozinha',
    pontos: [['b:Ativar som', 'Ativar som', 'Toque uma vez por turno, ou o aviso não toca.'], ['b:Tela cheia', 'Tela cheia', 'Para TV ou tablet.'], ['b:Aceitar e preparar', 'Aceitar e preparar', 'Move o pedido para Em preparo.'], ['b:^Pronto$', 'Pronto', 'Hora de chamar a senha ou o garçom.'], ['b:^Servido$', 'Servido', 'Tira da tela; a conta da mesa continua aberta.']] },
  { id: 'mesas', grupo: 'Atendimento', nome: 'Mesas & QR', rota: '/mesas', guia: 'mesas-qr', quem: 'Atendimento e gestor',
    pontos: [['b:Nova mesa', 'Nova mesa', 'Cria a mesa e o QR dela.'], ['b:Imprimir todos os QR', 'Imprimir todos os QR', 'Quatro cartões por folha, só mesas com QR ativo.'], ['b:^Ocupadas', 'Filtro do salão', 'Livres, ocupadas ou reservadas.'], ['b:^Ver QR$', 'Ver QR', 'Abre o código para imprimir ou testar.'], ['b:^Novo QR$', 'Novo QR', 'Invalida o cartão já impresso.']] },
  { id: 'catalogo', grupo: 'Atendimento', nome: 'Catálogo do cliente', rota: '/catalogo', catalogo: true, guia: 'pedidos-relatorios', quem: 'Cliente final', pontos: [['b:Adicionar', 'Adicionar', 'Itens com opções abrem a escolha antes.']] },
  { id: 'pedido-cliente', grupo: 'Atendimento', nome: 'Acompanhar pedido', rota: '/pedido', pedido: true, guia: 'pedidos-relatorios', quem: 'Cliente final', pontos: [['b:Copiar chave Pix', 'Pagar com Pix', 'Copia a chave ou lê o QR. Depois toque em "Já paguei", logo abaixo: isso avisa o caixa, que confere antes de confirmar.'], ['t:Aguardando a loja', 'Situação do pedido', 'Muda sozinha quando a loja avança o pedido.']] },
  // ---- Estoque ----
  { id: 'produtos', grupo: 'Estoque', nome: 'Produtos', rota: '/produtos', guia: 'produtos', quem: 'Estoque', modo: 'varejo',
    pontos: [['b:Novo Produto', 'Novo produto', 'Cadastro com preço, custo, mínimo e unidade.'], ['b:Entrada / saída', 'Entrada / saída', 'Único jeito de mudar a quantidade depois de salvo.'], ['b:NO MÍNIMO', 'No mínimo ou abaixo', 'Abre a lista de compra.'], ['b:^Histórico$', 'Histórico', 'Saldo antes e depois, quem fez e quando.'], ['b:Importar planilha', 'Importar planilha', 'CSV com a coluna nome; as outras são opcionais.']] },
  { id: 'produto-novo', grupo: 'Estoque', nome: 'Cadastro de produto', rota: '/produtos', guia: 'produtos', quem: 'Estoque', modo: 'varejo',
    acao: async (p) => { await b(p, /Novo Produto/).click(); await p.waitForTimeout(900) }, pontos: [['t:Estoque inicial', 'Estoque inicial', 'Só vale no cadastro; depois use Entrada ou Saída.'], ['t:Estoque mínimo', 'Estoque mínimo', 'Abaixo dele o produto entra na lista de compra.'], ['t:Dados fiscais da NFC-e', 'Dados fiscais', 'NCM, CFOP e CSOSN. Em branco, vale o padrão da empresa.']] },
  { id: 'estoque-mov', grupo: 'Estoque', nome: 'Entrada e saída', rota: '/produtos', guia: 'produtos', quem: 'Estoque', modo: 'varejo',
    acao: async (p) => { await p.getByRole('button', { name: 'Entrada', exact: true }).first().click(); await p.locator('#modal-movimentar').waitFor(); await p.locator('#mov-quantidade').fill('24'); await p.waitForTimeout(400) },
    pontos: [['#mov-quantidade', 'Quantidade', 'Aceita decimais, como 1,5 kg.'], ['#mov-fornecedor', 'Fornecedor', 'Vem da aba Fornecedores.'], ['#mov-validade', 'Validade', 'Alimenta o aviso de lote vencendo.'], ['#modal-movimentar >> text=Perda', 'O que aconteceu', 'Saída e perda exigem permissão; ajuste, só administrador ou gestor.']] },
  { id: 'estoque-historico', grupo: 'Estoque', nome: 'Movimentações', rota: '/produtos', guia: 'produtos', quem: 'Estoque e gestor', modo: 'varejo',
    acao: async (p) => { await aba(p, /^Movimentações$/).click(); await p.waitForTimeout(1500) }, pontos: [['b:^Movimentações$', 'Movimentações', 'Todas as entradas, saídas, vendas e ajustes da empresa.'], ['select', 'Filtrar por tipo', 'Use para achar perdas e ajustes.']] },
  { id: 'inventario', grupo: 'Estoque', nome: 'Inventário', rota: '/produtos', guia: 'produtos', quem: 'Estoque e gestor', modo: 'varejo', inventario: true,
    acao: async (p) => { await p.locator('#aba-estoque-inventario').click(); await p.locator('#inventario-aberto').waitFor(); await p.waitForTimeout(700) },
    pontos: [['#inventario-aberto input', 'Bipar ou digitar', 'Cada leitura do código soma 1.'], ['b:Aplicar ajustes', 'Aplicar ajustes', 'Só administrador ou gestor. Cada diferença vira um ajuste no histórico.']] },
  { id: 'fornecedores', grupo: 'Estoque', nome: 'Fornecedores', rota: '/produtos', guia: 'produtos', quem: 'Estoque', modo: 'varejo', inventario: true,
    acao: async (p) => { await aba(p, /^Fornecedores$/).click(); await p.waitForTimeout(1500) }, pontos: [['b:Novo fornecedor', 'Novo fornecedor', 'Nome, documento, telefone e e-mail.']] },
  { id: 'estoque-relatorios', grupo: 'Estoque', nome: 'Relatórios do estoque', rota: '/produtos', guia: 'produtos', quem: 'Gestor', modo: 'varejo',
    acao: async (p) => { await p.getByRole('tab', { name: /^Relatórios$/ }).or(p.locator('#aba-estoque-relatorios')).first().click(); await p.waitForTimeout(1500) }, pontos: [['b:^Lista de compra', 'Lista de compra', 'O que está no mínimo e quanto comprar.'], ['b:Curva ABC', 'Curva ABC', 'O que mais vende.'], ['b:Exportar planilha', 'Exportar planilha', 'Baixa o relatório aberto.']] },
  // ---- Financeiro ----
  { id: 'financeiro', grupo: 'Financeiro', nome: 'Lançamentos', rota: '/financeiro', guia: 'financeiro', quem: 'Financeiro',
    pontos: [['b:Novo Lançamento', 'Novo lançamento', 'Entrada ou saída, com vencimento e comprovante.'], ['t:Contas atrasadas', 'Contas atrasadas', 'Clique para dar baixa nos vencidos.'], ['b:Conciliação bancária', 'Conciliação bancária', 'Confere o extrato com o sistema.'], ['b:Importar débitos', 'Importar débitos', 'Lê PDFs do e-CAC, Registrato, Serasa e Detran.']] },
  { id: 'financeiro-novo', grupo: 'Financeiro', nome: 'Novo lançamento', rota: '/financeiro', guia: 'financeiro', quem: 'Financeiro',
    acao: async (p) => { await b(p, /Novo Lançamento/).click(); await p.waitForTimeout(900) }, pontos: [['[role=dialog] select, .modal select', 'Tipo', 'Entrada ou saída; muda as categorias sugeridas.'], ['b:Anexar comprovante', 'Anexar comprovante', 'Foto ou PDF de até 10 MB.'], ['t:Já está pago', 'Já está pago', 'Marque só se o dinheiro já entrou ou saiu.']] },
  { id: 'financeiro-analista', grupo: 'Financeiro', nome: 'Saúde e alertas', rota: '/financeiro', guia: 'financeiro', quem: 'Gestor',
    acao: async (p) => { await aba(p, /Saúde e alertas/).click(); await p.waitForTimeout(2000) }, pontos: [['t:Saúde financeira da empresa', 'Nota de 0 a 100', 'Liquidez, rentabilidade, reserva, recebíveis e organização.'], ['t:Alertas do analista', 'Alertas', 'Críticos primeiro, com o que fazer.'], ['t:DRE gerencial', 'DRE gerencial', 'Resultado do mês por linha.']] },
  { id: 'conciliacao', grupo: 'Financeiro', nome: 'Conciliação bancária', rota: '/financeiro', guia: 'financeiro', quem: 'Financeiro',
    acao: async (p) => { await aba(p, /Conciliação bancária/).click(); await p.waitForTimeout(1500) }, pontos: [['input[type=file]', 'Extrato do banco', 'Envie o arquivo OFX ou CSV.'], ['t:^Saldo final do extrato', 'Saldo final', 'No OFX o valor já vem no arquivo.'], ['t:Conciliações salvas', 'Conciliações salvas', 'Histórico do que já foi conferido.']] },
  { id: 'debitos', grupo: 'Financeiro', nome: 'Importar débitos', rota: '/financeiro', guia: 'financeiro', quem: 'Financeiro',
    acao: async (p) => { await aba(p, /Importar débitos/).click(); await p.waitForTimeout(1500) }, pontos: [['a:Abrir site oficial', 'Site oficial', 'Onde baixar cada relatório.'], ['input[type=file]', 'Enviar PDF', 'Pode enviar vários de uma vez.'], ['b:Ler texto colado', 'Colar o texto', 'Alternativa quando o PDF não abre.']] },
  { id: 'saude', grupo: 'Financeiro', nome: 'Saúde Financeira', rota: '/saude?ambiente=empresarial&aba=dashboard', guia: 'saude', quem: 'Gestor',
    pontos: [['b:^Pessoal$', 'Ambiente', 'Pessoal, familiar e empresa ficam separados.'], ['b:^Fluxo Financeiro$', 'Fluxo financeiro', 'Lançamentos do ambiente escolhido.'], ['b:^Diagnóstico$', 'Diagnóstico', 'Reserva, comprometimento de renda e recomendações.']] },
  { id: 'uber-ir', grupo: 'Financeiro', nome: 'Uber & IR', rota: '/saude?ambiente=pessoal&aba=uberir', guia: 'uber-ir', quem: 'Motorista e autônomo',
    pontos: [['b:\\+ Corrida', 'Lançar corrida', 'Bruto, gorjeta e taxa do aplicativo.'], ['b:Importar extrato', 'Importar extrato', 'OFX ou CSV; ganhos repetidos não entram duas vezes.'], ['b:Configurar IR', 'Configurar IR', 'Autônomo (carnê-leão) ou MEI.']] },
  { id: 'contador', grupo: 'Financeiro', nome: 'Contador', rota: '/saude?ambiente=pessoal&aba=contador', guia: 'contador', quem: 'Pessoa física',
    pontos: [['b:Baixar PDF', 'Baixar PDF', 'Relatório anual para guardar ou enviar ao contador.']] },
  { id: 'notas', grupo: 'Financeiro', nome: 'Notas de serviço (NFS-e)', rota: '/notas-fiscais', guia: 'notas-fiscais', quem: 'Financeiro',
    pontos: [['b:Emitir NFS-e', 'Emitir NFS-e', 'Nota avulsa; contratos e OS também emitem.'], ['b:NFC-e · cupom', 'NFC-e', 'Troca para o cupom fiscal do caixa.']] },
  { id: 'nfse', grupo: 'Financeiro', nome: 'Emitir NFS-e', rota: '/notas-fiscais', guia: 'notas-fiscais', quem: 'Financeiro',
    acao: async (p) => { await b(p, /Emitir NFS-e/).click(); await p.waitForTimeout(1200) }, pontos: [['b:Abrir Emissor Nacional|a:Abrir Emissor Nacional', 'Emissor Nacional', 'Emissão gratuita no gov.br, sem certificado.'], ['t:Código IBGE', 'Código IBGE', 'Sete dígitos do município.'], ['t:Alíquota ISS', 'Alíquota do ISS', 'Confirme com o contador.']] },
  { id: 'nfce', grupo: 'Financeiro', nome: 'Cupom fiscal (NFC-e)', rota: '/notas-fiscais', guia: 'nfce', quem: 'Administrador',
    acao: async (p) => { await aba(p, /NFC-e · cupom/).click(); await p.locator('#nfce-painel').waitFor({ timeout: 15000 }); await p.waitForTimeout(800) }, pontos: [['#nfce-painel input', 'Dados da empresa', 'Complete até sumir a linha "Falta".']] },
  // ---- Serviços e clientes ----
  { id: 'os', grupo: 'Serviços e clientes', nome: 'Ordens de Serviço', rota: '/ordens-servico', guia: 'ordens-servico', quem: 'Técnico e atendimento',
    pontos: [['b:Nova OS', 'Nova OS', 'Abre o formulário da ordem.']] },
  { id: 'os-nova', grupo: 'Serviços e clientes', nome: 'Nova OS', rota: '/ordens-servico/nova', guia: 'ordens-servico', quem: 'Técnico e atendimento',
    pontos: [['b:\\+ Produto', 'Peças', 'Itens do estoque usados no serviço.'], ['b:\\+ Serviço', 'Serviços', 'Mão de obra e valores.']] },
  { id: 'os-detalhe', grupo: 'Serviços e clientes', nome: 'Detalhe da OS', rota: '/ordens-servico', guia: 'ordens-servico', quem: 'Técnico', osDetalhe: true,
    acao: async (p) => { await p.getByRole('cell', { name: /Rafaela/ }).first().click(); await p.getByText(/Marcar concluída/).first().waitFor(); await p.waitForTimeout(700) }, pontos: [['b:Marcar concluída', 'Marcar concluída', 'Avança o status da OS.'], ['t:^Progresso', 'Progresso', 'Da abertura até a assinatura do cliente.']] },
  { id: 'crm-clientes', grupo: 'Serviços e clientes', nome: 'Clientes (CRM)', rota: '/crm/clientes', guia: 'crm', quem: 'Comercial',
    pontos: [['b:Ver pipeline', 'Ver pipeline', 'Vai para as negociações em aberto.']] },
  { id: 'crm-oportunidades', grupo: 'Serviços e clientes', nome: 'Oportunidades', rota: '/crm/oportunidades', espera: 9000, guia: 'crm', quem: 'Comercial',
    pontos: [['b:Nova Oportunidade', 'Nova oportunidade', 'Cliente, valor e etapa.']] },
  { id: 'crm-tarefas', grupo: 'Serviços e clientes', nome: 'Tarefas', rota: '/crm/tarefas', guia: 'crm', quem: 'Comercial',
    pontos: [['b:Nova Tarefa', 'Nova tarefa', 'Lembrete com data ligado ao cliente.']] },
  { id: 'contratos', grupo: 'Serviços e clientes', nome: 'Contratos', rota: '/contratos', guia: 'contratos', quem: 'Financeiro',
    pontos: [['b:Novo Contrato', 'Novo contrato', 'Depois de criar, abra o contrato para gerar as parcelas.']] },
  { id: 'contrato-detalhe', grupo: 'Serviços e clientes', nome: 'Detalhe do contrato', rota: '/contratos', guia: 'contratos', quem: 'Financeiro',
    acao: async (p) => { await p.getByRole('cell', { name: /Academia|Clínica/ }).first().click(); await p.getByText(/Ver Dados Completos/).first().waitFor(); await p.waitForTimeout(2500) },
    pontos: [['b:Emitir NFS-e', 'Emitir NFS-e', 'Uma nota por mês de competência.'], ['b:Ver Dados Completos', 'Dados da empresa', 'Edite antes de emitir a nota.']] },
  // ---- Gestão ----
  { id: 'equipe', grupo: 'Gestão', nome: 'Equipe & Permissões', rota: '/equipe', guia: 'equipe', quem: 'Administrador',
    acao: async (p) => { await b(p, /· ajustar/).click(); await p.waitForTimeout(700) },
    pontos: [['b:Adicionar Membro', 'Adicionar membro', 'Nome, e-mail, senha inicial e função.'], ['select.select-mini', 'Função', 'Garçom, Cozinha, Caixa, Estoquista, Financeiro ou Gerente.'], ['b:· ajustar|fechar|Fechar', 'Telas liberadas', 'Ajuste tela por tela. Só aparece o que a empresa contratou.']] },
  { id: 'pagamentos', grupo: 'Gestão', nome: 'Pagamentos e Pix', rota: '/configuracoes/pagamentos', guia: 'pagamentos-pix', quem: 'Administrador',
    pontos: [['b:Salvar dados do Pix', 'Salvar dados do Pix', 'O sistema confere o formato da chave antes de gravar.'], ['t:Formas de pagamento aceitas', 'Formas aceitas', 'Valem no catálogo online e no QR da mesa.']] },
  { id: 'relatorios', grupo: 'Gestão', nome: 'Relatórios gerenciais', rota: '/relatorios', guia: 'pedidos-relatorios', quem: 'Gestor',
    pontos: [['b:Filtrar', 'Filtrar', 'Aplica o período escolhido.'], ['b:Imprimir', 'Imprimir', 'Imprime ou salva em PDF pelo navegador.']] },
  { id: 'relatorio-contratos', grupo: 'Gestão', nome: 'Relatório de contratos', rota: '/relatorioscontratos', guia: 'pedidos-relatorios', quem: 'Gestor',
    pontos: [['b:Imprimir', 'Imprimir', 'Imprime ou salva em PDF pelo navegador.']] },
  // ---- Super Admin ----
  ...[['uso', 'Uso e alertas'], ['empresas', 'Empresas'], ['solicitacoes', 'Solicitações de adesão'], ['planos', 'Planos e preços'], ['cobranca', 'Cobrança']].map(([k, n]) => ({
    id: 'admin-' + k, grupo: 'Super Admin', nome: n, rota: '/admin', guia: 'super-admin', quem: 'Dono da plataforma', admin: true,
    acao: async (p) => { await p.getByRole('tab', { name: new RegExp('^' + n) }).click(); await p.waitForTimeout(1500) },
    pontos: k === 'cobranca' ? [['#cobranca-gerar', 'Gerar mensalidades', 'Mostra uma prévia antes de criar.'], ['b:Configurar cobrança', 'Configurar cobrança', 'Prazos, Pix e WhatsApp da plataforma.'], ['b:^Pagou$', 'Pagou', 'Lança o recebimento e libera o acesso.']] : { uso: [['t:Saúde da base de clientes', 'Saúde da base', 'Toque numa cor para filtrar as empresas.'], ['t:Alertas e o que fazer', 'Alertas', 'Quem parou de usar e como agir.']], empresas: [['b:Nova empresa', 'Nova empresa', 'Pode começar com 7 dias de teste.']], solicitacoes: [['b:Criar empresa', 'Criar empresa', 'Aproveita os dados do pedido.']], planos: [['b:Novo pacote', 'Novo pacote', 'Nome, valor e módulos incluídos.'], ['t:Preço de cada módulo', 'Preço por módulo', 'Vale para o plano Personalizado e módulos extras.']] }[k],
  })),
]

const EMPRESAS = [['Sabor da Casa', 'food', 149.9, 120], ['Mercadinho Bom Preço', 'varejo', 89.9, 64], ['Pizzaria Forno a Lenha', 'food', 149.9, 33], ['Oficina do Zé', 'financeiro', 59.9, 90], ['Doces da Vila', 'food', 149.9, 4]]
const orgId = (i) => `77777777-1111-4111-8111-00000000000${i}`

async function resolver(page, alvo) {
  if (alvo.startsWith('b:')) {
    const [n, link] = alvo.slice(2).split('|a:'); const re = new RegExp(n, 'i')
    let l = page.getByRole('button', { name: re }).or(page.getByRole('tab', { name: re })).or(page.getByRole('radio', { name: re }))
    if (link) l = l.or(page.getByRole('link', { name: new RegExp(link, 'i') }))
    return l.first()
  }
  if (alvo.startsWith('a:')) return page.getByRole('link', { name: new RegExp(alvo.slice(2)) }).first()
  if (alvo.startsWith('t:')) return page.getByText(new RegExp(alvo.slice(2), 'i')).first()
  return page.locator(alvo).first()
}

export default async function tour({ page, ir, base, modoLoja, ORG }) {
  const [parte, total] = (process.env.PARTE || '0/1').split('/').map(Number)
  const so = process.env.SO?.split(',')
  for (const d of ['prints', 'pontos']) fs.mkdirSync(path.join(OUT, d), { recursive: true })
  const lista = TELAS.filter((t, i) => (so ? so.includes(t.id) : i % total === parte))
  let tela = null
  const umOuLista = (route, l) => route.fulfill({ json: String(route.request().headers().accept || '').includes('vnd.pgrst.object') ? l[0] ?? null : l })
  // Respostas fictícias extras, só nesta aba.
  await page.route(/\/rest\/v1\//, async (route) => {
    const u = new URL(route.request().url()); const r = u.pathname.replace(/^.*\/rest\/v1\//, '')
    const get = ['GET', 'HEAD'].includes(route.request().method())
    if (tela?.contaMesa) {
      const mesas = [['Mesa 1', 'livre'], ['Mesa 2', 'ocupada'], ['Mesa 3', 'livre']].map(([nome, status], i) => ({ id: orgId(i), organizacao_id: ORG, nome, status, ativa: true, token: 'demo' + i }))
      if (r === 'mesas' && get) return umOuLista(route, mesas)
      if (r === 'rpc/listar_contas_abertas') return route.fulfill({ json: [{ tipo: 'mesa', ref: 'Mesa 2', pedidos: 1, total: 74, aberta_desde: new Date(agora - 40 * 6e4).toISOString(), venda_ids: [orgId(6)] }] })
      if (r === 'vendas' && get && u.search.includes(orgId(6))) return route.fulfill({ json: [{ id: orgId(6), organizacao_id: ORG, total: 74, created_at: new Date(agora - 40 * 6e4).toISOString(), venda_itens: [{ nome_produto: 'Pizza Calabresa grande', qtd: 1, subtotal: 62 }, { nome_produto: 'Refrigerante 2 L', qtd: 1, subtotal: 12 }] }] })
    }
    if (r === 'rpc/caixa_sessao_atual' && tela && 'sessao' in tela) {
      return route.fulfill({ json: tela.sessao ? { sessao: { id: orgId(9), organizacao_id: ORG, status: 'aberto', valor_abertura: 150, aberto_em: new Date(agora - 5 * 36e5).toISOString() }, movimentos: [{ id: orgId(8), tipo: 'sangria', valor: 100, motivo: 'Depósito', created_at: new Date(agora - 36e5).toISOString() }], resumo: { abertura: 150, vendas_dinheiro: 362, pix: 540.5, cartao: 418, outros: 0, sangrias: 100, reforcos: 0, dinheiro: 412, total_vendas: 1320.5, qtd_vendas: 41 } } : null })
    }
    if (tela?.inventario && r === 'estoque_fornecedores' && get) return umOuLista(route, [['Atacadão Central', '(98) 3000-0000'], ['Laticínios Bom Leite', '(98) 3000-0001']].map(([nome, telefone], i) => ({ id: orgId(i), organizacao_id: ORG, nome, telefone, ativo: true })))
    if (tela?.inventario && r === 'estoque_inventarios' && get) return umOuLista(route, [{ id: orgId(7), organizacao_id: ORG, descricao: 'Inventário de fim de mês', status: 'aberto', created_at: dias(0) }])
    if (tela?.inventario && r === 'estoque_inventario_itens' && get) return route.fulfill({ json: [['Arroz tipo 1 5 kg', '7890000', 42, 41, 11.72], ['Feijão carioca 1 kg', '7890001', 60, 60, 3.57], ['Óleo de soja 900 ml', '7890002', 5, 8, 3.36], ['Café torrado 500 g', '7890003', 30, null, 7.94]].map(([nome, codigo, saldo, contado, custo], i) => ({ id: 'i' + i, produto_id: orgId(i), saldo_sistema: saldo, contado, custo, produtos: { nome, codigo, sigla: 'UN', categoria: 'Mercearia' } })) })
    if (tela?.osDetalhe && r === 'ordem_servico_itens') return route.fulfill({ json: [['Tela OLED iPhone 12', 1, 520], ['Mão de obra', 1, 170]].map(([descricao, quantidade, valor_total], i) => ({ id: i + 1, tipo: i ? 'servico' : 'produto', descricao, quantidade, valor_unitario: valor_total, valor_total, created_at: dias(1) })) })
    if (tela?.osDetalhe && r === 'ordem_servico_historico') return route.fulfill({ json: [{ id: 1, status_anterior: 'aberta', status_novo: 'em_andamento', alterado_por: 'Carlos', observacao: null, created_at: dias(0) }] })
    if (tela?.osDetalhe && r === 'ordens_servico' && u.searchParams.get('id')) return umOuLista(route, [{ id: u.searchParams.get('id').replace('eq.', ''), organizacao_id: ORG, numero: 1040, cliente_nome: 'Rafaela Souza', cliente_telefone: '(98) 90000-0000', descricao: 'Troca de tela iPhone 12', status: 'em_andamento', prioridade: 'alta', valor_total: 690, data_abertura: dias(1), created_at: dias(1), updated_at: dias(0), tecnico: 'Carlos' }])
    if (r === 'planos' && get) { const resp = await route.fetch(); const j = await resp.json(); return route.fulfill({ response: resp, json: Array.isArray(j) ? j.filter((x) => ['gratuito', 'estoque', 'financeiro', 'varejo', 'food', 'completo', 'personalizado'].includes(x.slug)) : j }) }
    if (r === 'crm_clientes' && get) return umOuLista(route, [['Clínica Bem Viver', 'ativo'], ['Academia Força Total', 'ativo'], ['Restaurante Maré Alta', 'prospect'], ['Mercadinho Bom Preço', 'ativo']].map(([n, status], i) => ({ id: orgId(i), organizacao_id: ORG, razao_social: n, nome_fantasia: n, cnpj_cpf: null, telefone: '(98) 90000-0000', email: 'contato@exemplo.com.br', status, created_at: dias(i * 9) })))
    if (r === 'crm_tarefas' && get) return route.fulfill({ json: [['Ligar para fechar a proposta', 'alta', -1, 'Clínica Bem Viver'], ['Enviar contrato revisado', 'media', -3, 'Academia Força Total']].map(([titulo, prioridade, d, n], i) => ({ id: orgId(i), organizacao_id: ORG, titulo, descricao: null, tipo: 'ligacao', prioridade, status: 'pendente', responsavel: 'Carlos', data_vencimento: dias(d).slice(0, 10), created_at: dias(1), crm_clientes: { razao_social: n, nome_fantasia: n } })) })
    if (r === 'rpc/obter_catalogo_publico') return route.fulfill({ json: { organizacao: { id: ORG, nome: 'Sabor da Casa', cidade: 'São Luís', chave_pix: 'pix@sabordacasa.com.br', catalogo_ativo: true }, produtos: [['X-Burguer artesanal', 24.9, 'Lanches'], ['X-Salada', 22.9, 'Lanches'], ['Batata frita média', 16, 'Porções'], ['Açaí 500 ml', 18, 'Açaí'], ['Bolo de pote ninho com morango', 12, 'Doces'], ['Suco de acerola 1 L', 15, 'Bebidas']].map(([nome, preco, categoria], i) => ({ id: orgId(i), nome, preco, categoria, estoque: 20, descricao: null, img_url: null, cardapio_ativo: true, cardapio_config: null })) } })
    if (r === 'rpc/acompanhar_pedido_publico') return route.fulfill({ json: { id: orgId(5), status: 'pendente_aprovacao', status_operacional: 'aguardando_confirmacao', pagamento_status: 'pendente', forma_pagamento: 'pix', forma_escolhida: 'pix', troco_para: null, pix_informado_em: null, total: 40.9, modalidade: 'delivery', forma_entrega: 'entrega', mesa_ref: null, senha_chamada: null, agendado_para: null, sinal_valor: null, sinal_informado_em: null, sinal_pago_em: null, cliente: 'Ana', created_at: dias(0), itens: [{ nome: 'X-Burguer artesanal', qtd: 1, subtotal: 24.9 }, { nome: 'Batata frita média', qtd: 1, subtotal: 16 }], empresa: { nome: 'Sabor da Casa', telefone: '(98) 90000-0000', cidade: 'São Luís', chave_pix: 'pix@sabordacasa.com.br', pix_tipo: 'email', pix_titular: 'Sabor da Casa Lanches', pix_banco: 'Banco do Brasil', slug: null } } })
    if (tela?.admin) {
      if (r === 'perfis' && get) { const resp = await route.fetch(); const j = await resp.json(); const p = (o) => ({ ...o, nome: 'Carlos', email: 'carlos@exemplo.com.br', cargo: 'super_admin' }); return route.fulfill({ response: resp, json: Array.isArray(j) ? j.map(p) : p(j) }) }
      if (r === 'organizacoes' && get && !String(route.request().headers().accept).includes('vnd.pgrst.object') && !u.searchParams.get('id')) {
        const resp = await route.fetch(); const m = (await resp.json())[0] || {}
        return route.fulfill({ response: resp, json: EMPRESAS.map(([nome, slug, v, d], i) => ({ ...Object.fromEntries(Object.keys(m).map((k) => [k, null])), id: orgId(i), nome, slug: 'empresa-' + i, valor_mensal_fixo: v, status: 'ativa', ativo: true, bloqueado: false, modulos: { food: ['estoque', 'pdv', 'catalogo', 'financeiro', 'relatorios'], varejo: ['estoque', 'pdv', 'financeiro'], financeiro: ['financeiro', 'contratos'] }[slug], created_at: dias(d), trial_inicio: i === 4 ? dias(4).slice(0, 10) : null, trial_fim: i === 4 ? dias(-3).slice(0, 10) : null })) })
      }
      if (r === 'rpc/admin_uso_empresas') { const q = (a, c, u2) => ({ q30: a, q60: c, total: a + c + 40, ultimo: dias(u2) }); return route.fulfill({ json: { gerado_em: dias(0), ausentes: [], uso: { vendas_pdv: { [orgId(0)]: q(310, 280, 0), [orgId(1)]: q(120, 190, 1), [orgId(2)]: q(60, 0, 2), [orgId(4)]: q(9, 0, 0) }, produtos: { [orgId(0)]: q(12, 4, 3), [orgId(1)]: q(8, 20, 5) }, financeiro: { [orgId(0)]: q(44, 40, 1), [orgId(3)]: q(0, 14, 22) } }, usuarios: Object.fromEntries([4, 2, 3, 1, 1].map((n, i) => [orgId(i), { total: n, login30: i === 3 ? 0 : n, login7: i === 3 ? 0 : 1, ultimo_login: dias(i === 3 ? 22 : 0) }])) } }) }
      if (r === 'plataforma_mensalidades' && get) { const h = new Date(agora); const c = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}`; return route.fulfill({ json: [0, 1, 2, 3].map((i) => ({ id: orgId(i), organizacao_id: orgId(i), competencia: c + '-01', descricao: null, valor: EMPRESAS[i][2], vencimento: i === 2 ? dias(-3).slice(0, 10) : c + '-10', status: i < 2 ? 'paga' : 'aberta', pago_em: i < 2 ? c + '-09' : null, valor_pago: i < 2 ? EMPRESAS[i][2] : null, forma: i < 2 ? 'pix' : null })) }) }
      if (r === 'solicitacoes_adesao' && get) return route.fulfill({ json: [['Açaí do Porto', 'Marina Lopes', 'nova', 0], ['Papelaria Central', 'João Reis', 'em_contato', 2]].map(([empresa, nome, status, d], i) => ({ id: orgId(i), empresa, nome, status, email: 'contato@exemplo.com.br', telefone: '(98) 90000-0000', modulos: ['pdv', 'estoque'], mensagem: null, created_at: dias(d) })) })
    }
    return route.fallback()
  })

  let publica = null
  const pub = async () => {
    if (publica) return publica
    const c = await page.context().browser().newContext({ viewport: { width: 1440, height: 900 } })
    publica = await c.newPage(); publica.setDefaultTimeout(12000); return publica
  }
  page.setDefaultTimeout(12000)
  const pronta = async (p) => { await p.waitForFunction(() => !/Carregando|Calculando/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900) }
  const falhas = []
  page.on('response', async (r) => { if (r.status() >= 400) falhas.push([tela?.id, r.status(), new URL(r.url()).pathname, (await r.text().catch(() => '')).slice(0, 160)]) })
  page.on('pageerror', (e) => falhas.push([tela?.id, 'erro', e.message.slice(0, 140)]))
  for (const t of lista) {
    tela = t; modoLoja(t.modo || 'lanchonete')
    const p = t.publica ? await pub() : page
    let problema = null
    try {
      if (t.publica) { await p.goto(base + t.rota, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500) } else await ir(t.catalogo ? '/catalogo/' + ORG : t.pedido ? '/pedido/' + orgId(5) : t.rota, 1500)
      await pronta(p)
      if (t.acao) await t.acao(p)
      await p.waitForTimeout(t.espera || 0)
      await pronta(p)
      await p.mouse.move(2, 2)
    } catch (e) { problema = e.message.split('\n')[0].slice(0, 200) }
    const pontos = []
    for (const [alvo, titulo, texto] of t.pontos) {
      const loc = await resolver(p, alvo)
      const c = await loc.boundingBox({ timeout: 1500 }).catch(() => null)
      if (c && c.y < 895 && c.x < 1435 && c.y + c.height > 0) pontos.push({ x: +(c.x / 14.4).toFixed(2), y: +(c.y / 9).toFixed(2), w: +(c.width / 14.4).toFixed(2), h: +(Math.min(c.height, 900 - c.y) / 9).toFixed(2), titulo, texto })
      else falhas.push([t.id, 'ponto fora da tela', alvo])
    }
    await p.screenshot({ path: path.join(OUT, 'prints', t.id + '.jpg'), type: 'jpeg', quality: 78 })
    // Um arquivo por tela; gerar-manual.mjs junta tudo na ordem de TELAS.
    fs.writeFileSync(path.join(OUT, 'pontos', t.id + '.json'), JSON.stringify({ id: t.id, grupo: t.grupo, nome: t.nome, rota: t.rota, guia: t.guia, quem: t.quem, pontos }, null, 1) + '\n')
    console.log(problema ? '!' : '✓', t.id, pontos.length + '/' + t.pontos.length, problema || '')
  }
  // Sem isto, uma requisição pendente ao fechar o navegador imprime os cabeçalhos (com o token) no log.
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  for (const f of falhas) console.log('  ·', ...f)
}
