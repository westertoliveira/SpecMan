# Playbook: Matriz de Bordas, Regressão e Smoke Test

## Casos de Borda
- Entradas nulas, vazias, strings gigantes, caracteres especiais, números negativos/zero/limite.
- Erros de rede, timeout, permissões negadas (401/403), recurso inexistente (404), conflito (409).
- Frontend: 4 estados (`loading`, `empty`, `error`, `success`), mobile/tablet/desktop e navegação por teclado.

## Baseline & Smoke Test
- **Refactor / Upgrade:** rode a suíte antes da primeira edição (baseline) e confirme zero regressão ao final.
- **Deployment / Ops (Estágios 6–7):** valide `/health` + 1 fluxo ponta a ponta no build de produção ou ambiente alvo.
