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

const { SUPABASE_URL, SUPABASE_ANON_KEY, L_SISTEMA_EMAIL, L_SISTEMA_SENHA } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !L_SISTEMA_EMAIL || !L_SISTEMA_SENHA) {
  console.error("[mcp-l-sistema] Faltam variáveis: SUPABASE_URL, SUPABASE_ANON_KEY, L_SISTEMA_EMAIL, L_SISTEMA_SENHA (veja exemplo.env).");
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

const f = criarFerramentas(supabase);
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
