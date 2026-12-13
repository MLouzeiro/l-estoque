# Lia - assistente portatil + marca M.Louzeiro

Widget de assistente flutuante extraido do L-Sistema. Funciona em qualquer projeto web, sem React, sem build e sem dependencias. A base de respostas e local e deterministica: a Lia consulta os guias que voce fornecer, mostra o passo a passo e navega para a tela correspondente.

## Arquivos

| Arquivo | Funcao |
| --- | --- |
| `lia.js` | Componente, mascote animado, chat, busca nos guias e marca do desenvolvedor |
| `lia.css` | Tema escuro, animacoes, hover "Tchal!", giro/pulo ao tocar e responsividade |
| `logo-mlouzeiro.svg` | Logo M.Louzeiro para favicon ou material de marca |
| `exemplo.html` | Demonstracao funcional com tres guias |
| `conhecimento.l-estoque.js` | Conhecimento completo do L-Sistema, gerado por script |

## Instalar em outro projeto

```bash
# a partir deste repositorio
npm run lia:instalar -- C:\caminho\do\outro-projeto --public
# opcional: copiar tambem os prints da autoajuda
npm run lia:instalar -- C:\caminho\do\outro-projeto --public --prints
```

O comando copia `lia.js`, `lia.css`, `logo-mlouzeiro.svg` e o conhecimento exportado para `outro-projeto/public/lia`.

Antes do `</body>`:

```html
<link rel="stylesheet" href="/lia/lia.css" />
<script>
  window.LIA_CONFIG = {
    nome: 'Lia',
    desenvolvedor: 'M.Louzeiro',
    saudacao: 'Tchal! Eu sou a Lia. Como posso ajudar?',
    rotasOcultas: ['/pdv'],
    sugestoes: ['Como cadastrar um cliente?'],
    guias: [],
    onNavegar: function (rota) {
      // Em SPA, use o router do projeto:
      // navigate(rota); history.pushState({}, '', rota);
      window.location.assign(rota);
    }
  };
</script>
<script src="/lia/lia.js"></script>
```

Se preferir usar o conhecimento deste projeto:

```html
<link rel="stylesheet" href="/lia/lia.css" />
<script src="/lia/conhecimento.l-estoque.js"></script>
<script src="/lia/lia.js"></script>
```

O widget inicia sozinho quando encontra `window.LIA_CONFIG` ou `window.LIA_CONHECIMENTO`. Tambem e possivel iniciar manualmente:

```js
LiaAssistente.init({ guias: [], sugestoes: [] });
LiaAssistente.abrir();
LiaAssistente.fechar();
LiaAssistente.atualizarRota();
```

## Formato de um guia

```js
{
  id: 'clientes',
  titulo: 'Clientes',
  subtitulo: 'Cadastro e historico',
  resumo: 'A tela concentra contatos, historico e oportunidades.',
  rota: '/clientes',                 // botao "Ir para a tela"
  palavrasChave: ['cliente', 'cadastro', 'contato'],
  passos: [
    { titulo: 'Abra Clientes', detalhe: 'Use o menu lateral.' },
    { titulo: 'Clique em Novo cliente', detalhe: 'Preencha nome e telefone.' }
  ],
  duvidas: [
    { pergunta: 'Posso editar?', resposta: 'Sim, abra o cliente e clique em Editar.' }
  ],
  prints: [
    { src: '/ajuda/prints/clientes.png', titulo: 'Tela de clientes', legenda: 'Lista e cadastro.' }
  ]
}
```

## Comportamentos

- Mascote sempre animado: flutuacao, olhar, bracos, antena e nucleo pulsante.
- Hover/foco: balao com **"Tchal!"**.
- Clique/toque: reacao aleatoria de **giro** ou **pulinho**, seguida da abertura do chat.
- Busca sem acentos, com sinonimos opcionais e pontuacao por titulo, palavras-chave, resumo, passos e duvidas.
- Resultado mostra o guia completo, prints e o botao **Ir para a tela**.
- `rotasOcultas` esconde a Lia em telas de foco, como o PDV.
- `body.captura-sem-lia` oculta a Lia em capturas automatizadas.
- Respeita `prefers-reduced-motion`.
- Rodape exibe a marca **M.Louzeiro**.

## Marca do desenvolvedor

O nome e o logo sao configuraveis:

```js
window.LIA_CONFIG = {
  nome: 'Lia',
  desenvolvedor: 'M.Louzeiro',
  guias: []
};
```

O rodape do painel mostra o logo e o nome. Para usar o logo no favicon:

```html
<link rel="icon" type="image/svg+xml" href="/lia/logo-mlouzeiro.svg" />
```

## Atualizar o conhecimento do L-Sistema

```bash
npm run lia:exportar
```

Isso regenera `integracao/lia/conhecimento.l-estoque.js` a partir de `src/data/autoajudaGuias.js`. Depois rode `npm run lia:instalar -- <destino> --public` novamente ou copie o arquivo atualizado.

## Teste local

Abra `integracao/lia/exemplo.html` no navegador ou sirva a pasta:

```bash
npx serve integracao/lia
```

Nao ha chamadas de IA, banco de dados ou rede. O conteudo das respostas vem apenas dos guias configurados.
