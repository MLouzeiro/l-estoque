# L-Estoque / L-Sistema

Sistema de gestão para pequenos negócios: PDV, estoque, financeiro, contratos, CRM, catálogo, ordens de serviço, relatórios e NFS-e.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Frontend | React 19 + Vite + React Router |
| Estilo | Tailwind CSS 4 + componentes próprios |
| Backend/Dados | Supabase (PostgreSQL, Auth, Storage, RLS) |
| PDF/QR | jsPDF, jspdf-autotable, html5-qrcode, react-qr-code |
| Testes | Vitest + Playwright para prints da autoajuda |
| Deploy | Vercel |

## Comandos

```bash
npm install
npm run dev
npm test
npx vitest run __tests__/lib/autoajuda.test.js
npm run build
npm run lint
npm run ajuda:prints
npm run lia:exportar
npm run lia:instalar -- <destino> --public
```

Variáveis principais em `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
Credenciais de QA em `.env.test`; nunca commitar `.env`, `.env.test` ou chaves reais.

## Estrutura relevante

```
src/
├── pages/                 # telas e rotas
├── pages/v2/              # telas novas (NotasV2, ContratosV2, etc.)
├── components/            # UI compartilhada, incluindo fiscal/ e assistente/ (Lia)
├── services/              # acesso ao Supabase por domínio
├── utils/                 # cálculos, PDFs, competências e helpers
├── contexts/              # Auth, Empresa
├── core/                  # feature flags, módulos e guards
├── data/autoajudaGuias.js # conteúdo da Autoajuda
└── lib/supabaseClient.js
supabase/migrations/       # migrations SQL versionadas
__tests__/                 # testes Vitest
scripts/ajuda/             # captura de prints da Autoajuda
public/ajuda/prints/       # prints referenciados pelos guias
integracao/lia/            # widget da Lia portátil (JS/CSS sem dependências)
scripts/exportar-lia.mjs   # exporta guias/conhecimento para integracao/lia
scripts/instalar-lia.mjs   # instala o widget em outro projeto
```

## Regras de código

- Isolar dados por organização em todas as consultas.
- Centralizar acesso ao banco em `src/services/`; evitar Supabase direto em componentes quando já houver service.
- Respeitar RLS e permissões por módulo (`src/core/moduleRegistry.js`, `ModuleGuard`).
- Não usar estado em memória para dados persistentes.
- Não commitar `dist/`, `node_modules/`, `.env`, credenciais ou `mockup/completo.html`.
- Toda alteração de schema deve virar migration em `supabase/migrations/`; não editar migration já aplicada.
- Valores monetários devem ser normalizados com `Number` e arredondados para 2 casas em cálculos fiscais.

## NFC-e (cupom fiscal, modelo 65)
- `api/nfce.js` (ações `status`, `config_salvar` [CSC, só admin], `testar` [status do serviço], `emitir` {venda_ids, cpf}, `cancelar` {id, justificativa} [só admin], `consultar`). Usa o mesmo A1 de `emitente_certificados` e `NFSE_CERT_MASTER_KEY` (também cifra o CSC).
- Ambiente por emitente (`nfce_ambiente`), não por env. Escopo: Simples/MEI (CSOSN 102/103/300/400/500, PIS/COFINS CST 49), venda presencial (indPres 1; delivery 4), UF MA → SVRS (endereços em `server/nfce/nfceXml.js`).
- URLs de consulta do MA (QR/urlChave) não foram confirmadas na fonte oficial: trocar por env `NFCE_URL_QRCODE_HOMOLOGACAO/PRODUCAO` e `NFCE_URL_CHAVE_HOMOLOGACAO/PRODUCAO` se a Sefaz recusar. Opcionais: `NFCE_RESP_TEC_CNPJ/CONTATO/EMAIL/FONE` (grupo infRespTec), `NFCE_TLS_INSEGURO=1` (só se a cadeia TLS da Sefaz falhar).
- Rejeição não gasta número: `nfce_reservar` reaproveita a tentativa (mesmo cNF); duplicidade (204) consulta a chave e grava a autorização.

## NFS-e e contratos

- A página ativa de notas é `src/pages/v2/NotasV2.jsx`.
- `notas_fiscais` tem índice único por `(organizacao_id, origem, origem_id)` para notas ativas.
- Nota mensal de contrato usa `origem_id = <contrato_id>:<YYYY-MM>`.
- `competencia` é armazenada como `DATE`; a UI trabalha com `YYYY-MM` e envia `YYYY-MM-01`.
- O valor da NFS-e é editável: pode seguir o valor do serviço, o valor pago ou um complemento.
- Duplicidade deve ser validada no service (`src/services/notaService.js`), não apenas no modal.
- `src/utils/notaContrato.js` normaliza competências e agrupa parcelas; `src/utils/notaPdf.js` gera o PDF.
- NFS-e real usa `api/nfse.js` + helpers em `server/nfse/` (fora de `api/` para não virar função). Modos: `NFSE_MODO=simulado|real` e `NFSE_AMBIENTE=homologacao|producao`.
- Certificado A1 por emitente fica em `emitente_certificados` (PFX/senha em AES-256-GCM com `NFSE_CERT_MASTER_KEY`, só no servidor; RLS por `perfil.organizacao_id`). Metadados ficam em `emitentes_fiscais` (`certificado_ativo/titular/validade`).
- A API `/api/nfse` exige Bearer token do Supabase para `emitir`/`consultar`/`cancelar`/`certificado_*` no modo real; `src/services/notaService.js` envia o token e `emitente_id`. Ações `status` e `certificado_salvar`/`certificado_remover` ficam no handler.
- `NFSE_CERT_MASTER_KEY` (32 bytes base64) é obrigatória para certificado por organização; `SUPABASE_SERVICE_ROLE_KEY` é opcional (fallback: anon key + JWT do usuário com RLS). `NFSE_CERT_PFX_BASE64`/`NFSE_CERT_PASSWORD` seguem como fallback global de emitente único.
- UI de upload/remoção do A1 fica em `src/components/fiscal/ModalEmitirNfse.jsx` (seção do emitente fiscal); o upload valida validade e vínculo do CPF/CNPJ do certificado com o emitente.
- Emissão manual gratuita para PF autônoma pelo Emissor Nacional (`https://www.nfse.gov.br/EmissorNacional`, conta gov.br Prata/Ouro) é oferecida por botão na Central de Notas (`NotasV2.jsx`) e no modal, sem sincronização automática. A emissão automática é opcional: `modoReal()` depende só de `NFSE_MODO=real` e o certificado vem do emitente (ou do fallback global).

## Autoajuda (obrigatório)

Sempre que criar, alterar ou remover tela, fluxo, botão, regra de negócio ou funcionalidade:

1. Atualize guias, passos e dúvidas em `src/data/autoajudaGuias.js`.
2. Atualize o mapeamento de rota/aba quando houver nova tela.
3. Se houver mudança visual, rode `npm run ajuda:prints` e ajuste `scripts/ajuda/capturar-prints.mjs` se necessário.
4. Garanta que todos os prints referenciados existam.
5. Rode `npx vitest run __tests__/lib/autoajuda.test.js` antes de finalizar.
6. A assistente Lia (`src/components/assistente/`) usa os mesmos guias como fonte de conhecimento; após alterar guias, rode também `npx vitest run __tests__/utils/assistenteConhecimento.test.js`.

## Economia de tokens e manutenção

- Ler este arquivo antes de explorar o projeto.
- Usar `grep`/`glob` para localizar arquivos e trechos; evitar ler arquivos inteiros grandes sem necessidade.
- Fazer leituras direcionadas com `offset`/`limit` e não repetir leituras já feitas.
- Agrupar buscas e comandos independentes em paralelo.
- Evitar despejar logs, diffs ou arquivos completos no contexto; resumir apenas o necessário.
- Não reescrever documentação já existente sem necessidade; atualizar trechos.
- Preferir testes focados (`npx vitest run <arquivo>`) durante o desenvolvimento e `npm test` ao final.
- Após mudanças relevantes, executar `npm test`, `npm run build` e, quando aplicável, `npm run lint`.
- Registrar aprendizados duráveis neste arquivo ou na Autoajuda, não em comentários temporários.

## Tema e contraste (v2)

- O tema padrão é escuro (`ThemeContext`), mas o botão sol/lua da topbar (`AppShell.jsx`) alterna `dark`/`light` e salva em `localStorage.theme`; o visual v2 é sempre `.lsys-v2`.
- `src/styles/mockup-v2.css` define tokens claros em `:root` e escuros em `:root.dark`; sidebar e painel de marca do login mantêm fundo escuro com tokens locais. Utilitários Tailwind `text-slate-*` sem `dark:` têm fallback em `.lsys-v2`.
- Não sobrescrever globalmente `.hidden` com `!important`: isso quebra variantes responsivas do Tailwind (`hidden lg:flex`, `hidden md:block`) e esconde menus no desktop. Preferir utilitários responsivos ou regras escopadas.
- Modal NFS-e e páginas v2 devem usar `dark:` nos textos/estados (erro, aviso, sucesso). Validar contraste dos dois temas nas rotas principais e no modal de emissão com Playwright antes de deploy.

## Pendências conhecidas

- `supabase/migrations/016_emitente_certificados.sql` já aplicada na produção (16/12/2026); falta subir o A1 no emitente e trocar `NFSE_MODO=real` na Vercel.
- `supabase/migrations/017_financeiro_comprovantes.sql` aplicada na produção (16/12/2026): `despesas.comprovante_path`, bucket privado `financeiro-comprovantes` e PDF/10 MB em `saude-comprovantes`.
- `supabase/migrations/014_saude_uber_ir.sql` ainda pode não estar aplicada no ambiente de QA.
- `public/ajuda/prints/modal-corrida-uber.png` só pode ser capturado após a migration 014.
- O guia Uber/IR atualmente não referencia esse print enquanto a tela estiver indisponível.
- `public/ajuda/prints/saude-contador.png` é capturado com o aviso de indisponibilidade enquanto a 014 não estiver no QA; recapture após aplicar a migration.
