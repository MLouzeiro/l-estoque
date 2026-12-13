# Squad Memories

> Updated automatically after each pipeline execution.
> Contains learnings, user preferences, and decisions from past runs.

## Execution History

- 13/12/2026 — Nova marca M Louzeiro (M geométrico ciano/laranja) e novo personagem da Lia; artes centralizadas em `src/components`, injetadas no widget portátil por `npm run lia:exportar`, favicon/logo regenerados. Testes 115/115, build OK.

## User Preferences

- Usar as artes enviadas pelo usuário como referência de marca/personagem, mantendo o nome "M.Louzeiro" nos textos.
- Responder e documentar em português.

## Key Learnings

- Imagens anexadas no chat podem não estar acessíveis no disco; recriar como SVG vetorial é aceitável e escala bem (favicon, widget, painel).
- Não repetir `id` de `linearGradient` em SVGs inline duplicados: o Chrome usa a primeira ocorrência (mesmo oculta/0×0) e o fill some. Preferir fills sólidos quando a arte é injetada em vários pontos.
- Playwright bloqueia `file://`; validar arte com servidor estático local e screenshot de página com `clip` (screenshot de elemento falha quando há `filter: drop-shadow`).
