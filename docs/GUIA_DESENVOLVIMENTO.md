# Guia de Desenvolvimento - L-ESTOQUE PRO

## Convenções de Código

### Nomenclatura
- **Arquivos**: PascalCase para componentes ( `MeuComponente.jsx` ), camelCase para serviços ( `meuServico.js` )
- **Funções**: camelCase ( `carregarDados()`, `handleSave()` )
- **Variáveis**: camelCase ( `empresaAtiva`, `listaUsuarios` )
- **Componentes**: PascalCase ( `Header`, `KPICard` )
- **Tabelas**: snake_case ( `ordens_servico`, `ordem_servico_itens` )

### Imports
```jsx
// 1. React e hooks
import React, { useState, useEffect } from "react";

// 2. Bibliotecas externas
import { Link } from "react-router-dom";

// 3. Contextos
import { useAuth } from "../contexts/AuthContext";

// 4. Serviços
import { listarProdutos } from "../services/produtoService";

// 5. Utilitários
import { getOrganizacaoID } from "../utils/authHelper";

// 6. Ícones
import { Wrench, Plus } from "lucide-react";

// 7. Estilos (raro — preferir Tailwind)
import "./MeuEstilo.css";
```

### Estrutura de uma Página
```jsx
export default function MinhaPagina() {
  // 1. Hooks de estado
  const [dados, setDados] = useState([]);
  const [loading, setLoading] = useState(true);

  // 2. useEffect para carregar dados
  useEffect(() => { if (user) carregarDados(); }, [user]);

  // 3. Funções auxiliares
  async function carregarDados() { /* ... */ }

  // 4. Renderização
  return ( /* JSX */ );
}
```

### Queries Supabase
- Sempre filtrar por `organizacao_id`
- Usar `getOrganizacaoID(perfil)` do `authHelper.js`
- Usar os services em `src/services/` em vez de chamar `supabase.from()` direto no componente

## Como Criar uma Nova Página

1. Crie o arquivo em `src/pages/NovaPagina.jsx`
2. Siga o padrão de estrutura acima
3. Adicione a rota em `src/App.jsx`:
   ```jsx
   import NovaPagina from './pages/NovaPagina';
   // ...
   <Route path="/nova-rota" element={<NovaPagina />} />
   ```
4. Adicione o link no menu em `src/components/Header.jsx`:
   ```jsx
   { nome: "Nova", icon: MeuIcone, path: "/nova-rota", key: "nova_pagina" }
   ```

## Como Adicionar uma Nova Tabela no Supabase

1. Crie o SQL no dashboard do Supabase (SQL Editor)
2. Adicione `organizacao_id UUID REFERENCES organizacoes(id)` para multi-tenancy
3. Adicione índices, triggers e RLS conforme necessário
4. Crie um service em `src/services/` com as queries

## Como Usar os Services

Em vez de:
```jsx
const { data } = await supabase.from("produtos").select("*").eq("organizacao_id", oid);
```

Faça:
```jsx
import { listarProdutos } from "../services/produtoService";
const produtos = await listarProdutos(oid);
```

## Deploy

### Vercel (Frontend)
- Build: `npm run build`
- Output: `dist/`
- Config: `vercel.json` com SPA rewrites

### Supabase (Edge Functions)
```bash
supabase functions deploy nome-da-funcao
```

## Variáveis de Ambiente

Nunca hardcode credenciais. Use `import.meta.env.VITE_*` no frontend e `Deno.env.get()` nas Edge Functions.

Exemplo no frontend:
```jsx
const masterPassword = import.meta.env.VITE_MASTER_PASSWORD || "Senha@123";
```

## Dicas

- Prefira componentes puros (sem estado) para partes da UI
- Use `useMemo` e `useCallback` para performance em listas grandes
- Prefira Tailwind a CSS separado
- Mantenha as páginas com menos de 300 linhas — quebre em componentes se passar disso
