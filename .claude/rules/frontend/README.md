# Regras de Frontend (Componentes, Páginas, Hooks)

Aplica para: `src/components/**`, `src/app/*/page.tsx`, `src/hooks/**`, `src/types/**`, `src/constants/**`

## localStorage (chaves fixas)
- Token: `crm_token` — nunca usar nome diferente
- User object: `crm_user` — JSON stringify do objeto `{ userId, email, name, role }`
- Nunca tornar essas chaves configuráveis ou usar constants para os nomes

## API calls
- URL base é string vazia (`fetch("/api/auth/login")`) — nunca `http://localhost:3000`
- `Authorization` header sempre `Bearer ${token}` lido do localStorage
- Nunca importar módulos server-side (Prisma, auth helpers) em client components

## useClient
- Todo arquivo que usa hooks React (`useState`, `useEffect`, `useRouter`), browser APIs (`localStorage`, `fetch`), ou event handlers DEVE ter `"use client";` na primeira linha
- Páginas que só montam componentes client-side (ex: dashboard que importa useMetrics) também precisam

## TanStack Query
- Toda `useMutation` deve ter `onSuccess` invalidando as queries afetadas via `queryClient.invalidateQueries`
- Toda `useQuery` deve tratar estado `isLoading` e `error` na UI
- `staleTime` mínimo de 15s para evitar refetch excessivo
