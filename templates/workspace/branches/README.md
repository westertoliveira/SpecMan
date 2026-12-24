# Branches por Funcionalidade

Esta pasta centraliza a convenção e o registro de branches ligadas às features do projeto.

## Convenção Obrigatória
- Nova feature: `feat/<NNN>-<slug>` (ex.: `feat/001-checkout-pix`)
- Correção: `fix/<NNN>-<slug>` (ex.: `fix/002-timeout-webhook`)
- Refactor / Optimize / Migrate: `refactor/<NNN>-<slug>`, `perf/<NNN>-<slug>`, `chore/<NNN>-<slug>`

## Regras
- Nunca faça commit ou push direto em `main` ou `develop`.
- 1 branch por feature/história; desenvolvimento paralelo exige `files_scope` disjunto ou `git worktree` isolado.
- Todo PR deve rodar o CI (GitHub Actions) e aguardar aprovação humana (`pr_merge`).
