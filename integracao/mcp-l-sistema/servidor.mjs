#!/usr/bin/env node
// Servidor MCP do L-Sistema (stdio). Entra com o usuário de L_SISTEMA_EMAIL/L_SISTEMA_SENHA
// usando a chave pública (anon): o banco aplica as mesmas permissões do sistema.
// Nunca escrever no stdout fora do protocolo: logs vão para stderr, sem segredos.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { criarFerramentas } from "./ferramentas.mjs";

const aqui = dirname(fileURLToPath(import.meta.url));
const arquivoEnv = join(aqui, ".env");
if (existsSync(arquivoEnv)) {
  for (const linha of readFileSync(arquivoEnv, "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// URL e chave pública podem vir do .env do app (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).
for (const nome of [".env.local", ".env"]) {
  const arq = join(aqui, "..", "..", nome);
  if (!existsSync(arq)) continue;
  for (const linha of readFileSync(arq, "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*VITE_(SUPABASE_URL|SUPABASE_ANON_KEY)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const { SUPABASE_URL, SUPABASE_ANON_KEY, L_SISTEMA_EMAIL, L_SISTEMA_SENHA } = process.env;
const faltando = Object.entries({ SUPABASE_URL, SUPABASE_ANON_KEY, L_SISTEMA_EMAIL, L_SISTEMA_SENHA }).filter(([, v]) => !v).map(([k]) => k);
if (faltando.length) {
  console.error(`[mcp-l-sistema] Faltam variáveis: ${faltando.join(", ")} (veja exemplo.env).`);
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: true },
});
const { error: erroLogin } = await supabase.auth.signInWithPassword({ email: L_SISTEMA_EMAIL, password: L_SISTEMA_SENHA });
if (erroLogin) {
  console.error("[mcp-l-sistema] Login recusado. Confira e-mail e senha.");
  process.exit(1);
}

// Cliente sem sessão só para cadastrar usuários (signUp trocaria a sessão do Super Admin).
const f = criarFerramentas(supabase, {
  clienteAvulso: () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }),
});
const server = new McpServer({ name: "l-sistema", version: "1.0.0" });

const orgOpcional = { organizacao_id: z.string().uuid().optional().describe("Empresa (uuid). Vazio = a empresa do usuário logado.") };

function registrar(nome, descricao, schema, fn) {
  server.registerTool(nome, { title: nome.replace(/_/g, " "), description: descricao, inputSchema: schema }, async (args) => {
    try {
      const resultado = await fn(args || {});
      return { content: [{ type: "text", text: JSON.stringify(resultado, null, 1) }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: e.message || "Erro inesperado." }] };
    }
  });
}

registrar("quem_sou_eu", "Mostra o usuário logado, cargo e empresa.", {}, f.quem_sou_eu);
registrar("criar_empresa", "Super Admin: cria uma empresa cliente (nome, CNPJ/CPF opcional e módulos: dashboard, estoque, pdv, financeiro, crm, contratos, ordens_servico, catalogo, relatorios). Recusa nome repetido.",
  { nome: z.string().min(2).max(160), documento: z.string().max(30).optional(), modulos: z.array(z.string()).max(12).optional() }, f.criar_empresa);
registrar("liberar_teste", "Super Admin: libera o teste grátis (todos os módulos) por N dias a partir de hoje, padrão 7.",
  { organizacao_id: z.string().uuid(), dias: z.number().int().min(1).max(90).optional() }, f.liberar_teste);
registrar("criar_usuario_empresa", "Super Admin: cria o usuário de uma empresa (nome, e-mail, cargo admin/gestor/vendedor; padrão admin) com senha aleatória; a pessoa define a senha em \"Esqueci minha senha\".",
  { organizacao_id: z.string().uuid(), nome: z.string().max(120).optional(), email: z.string().email().max(160), cargo: z.enum(["admin", "gestor", "vendedor"]).optional() }, f.criar_usuario_empresa);
registrar("uso_empresas", "Super Admin: uso de cada empresa (situação ativa/esfriando/em risco/parada/nunca usou, última atividade, atividades em 30 dias, usuários e logins). Filtro opcional por nome.",
  { busca: z.string().max(60).optional() }, f.uso_empresas);
registrar("listar_empresas", "Lista empresas clientes (Super Admin vê todas). Filtro opcional por nome.",
  { busca: z.string().max(60).optional() }, f.listar_empresas);
registrar("atualizar_empresa", "Super Admin: muda status da assinatura (ativo/atrasado/suspenso) ou bloqueia/libera a empresa.",
  { organizacao_id: z.string().uuid(), status: z.enum(["ativo", "atrasado", "suspenso"]).optional(), ativo: z.boolean().optional() }, f.atualizar_empresa);
registrar("listar_solicitacoes", "Super Admin: pedidos de adesão de quem quer assinar (página /quero-assinar).",
  { status: z.enum(["nova", "em_contato", "convertida", "descartada"]).optional() }, f.listar_solicitacoes);
registrar("atualizar_solicitacao", "Super Admin: muda o status ou a observação interna de uma solicitação de adesão.",
  { id: z.string().uuid(), status: z.enum(["nova", "em_contato", "convertida", "descartada"]).optional(), observacao: z.string().max(2000).optional() }, f.atualizar_solicitacao);
registrar("resumo_vendas", "Total, quantidade, ticket médio e vendas por modalidade (hoje, 7d ou 30d).",
  { periodo: z.enum(["hoje", "7d", "30d"]).optional(), ...orgOpcional }, f.resumo_vendas);
registrar("pedidos_abertos", "Pedidos em andamento (aguardando, em preparo, pronto, em entrega).", orgOpcional, f.pedidos_abertos);
registrar("contas_abertas", "Contas de mesa e comanda ainda não fechadas.", orgOpcional, f.contas_abertas);
registrar("estoque_baixo", "Produtos com estoque no mínimo ou abaixo (padrão 5).", orgOpcional, f.estoque_baixo);
registrar("buscar_produtos", "Busca produtos pelo nome com preço e estoque.",
  { termo: z.string().min(2).max(60), ...orgOpcional }, f.buscar_produtos);

await server.connect(new StdioServerTransport());
console.error("[mcp-l-sistema] pronto.");
