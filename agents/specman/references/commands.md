# Catálogo de Comandos do Orchestrator (`spec-man` v6)

## Comandos por Intenção (`/intent`)

1. **`/task <intent>`** — tarefa pequena e clara (`intent` curto → `Explore → Plan → Implement → Verify → Commit`).
2. **`/feature <intent>`** — feature completa (7 fases: `product-manager` → `business-analyst` → `architect` (+ `product-designer` se UI) → `planner` → Devs → `qa-engineer` → `security-reviewer` → `release-ops`).
3. **`/refactor <intent>`** — baseline no `specman-qa-engineer` → `Explore` + invariantes no `specman-architect` → implementação → re-baseline → review.
4. **`/bugfix <intent>`** — evidência → **locked test** (vermelho→verde) → fix mínimo → fresh verify (`verify.md`) → review.
5. **`/debug <intent>`** *(alias: `investigate`)* — 100% somente leitura; `specman-architect`/Devs geram RCA ou `.specman/investigations/<slug>.md`.
6. **`/optimize <intent>`** — benchmark baseline → hipótese → otimização → re-benchmark antes/depois.
7. **`/migrate <intent>`** *(alias: `upgrade`)* — breaking changes + rollback → `dependency_approval` → execução incremental → smoke test.
8. **`/design <intent>`** — **entrevista humana UX/UI obrigatória** (`ui/<Hxx>-brief.md` + gate `design_brief`) → tokens/4 estados → protótipo (`gate design`).
9. **`/beautify <intent>`** — refino visual sem mudar lógica: entrevista rápida → tokens/spacing/a11y → screenshot antes/depois.

## Comandos de Controle & Governança

- **`autonomy <0..6>`** — ajusta `[autonomy] level` (`0 autocomplete`, `1 guided-example`, `2 pair-programming`, `3 reviewed-task`, `4 spec-driven`, `5 supervised-autopilot`, `6 dark-factory`).
- **`gate task` | `gate autopilot`** — aliases legados para níveis `3` e `5` (`references/gate-controller.md`).
- **`pause` / `resume [id]`** — salva/retoma `handoff.md`.
- **`amend <descrição>`** — registra emenda em `requirements.md` e avalia impacto.
- **`sync`** — atualiza `project-soul.md`, `project-profile.json` e `steering/*`.
- **`status [agente]`** — progresso, `autonomy-level` e `Flow & Quality Signals` (*leading metrics*).
- **`hooks install [--pre-commit]`** — instala `pre-push` e/ou `pre-commit` determinístico.
- **`kb status | propose | approve | reject`** — Base de Conhecimento viva (7 pilares).
- **`pr-status`** — checks do CI remoto e comentários de review.
- **`help`** — leia `references/help.md`.


| `specman refine suggest/list/show/create/approve/request-changes/reject/defer/waive` | Refinamentos de especificação por demanda (alias legado: `addendum`) |
| `specman spec workspace` | Workspace visual HTML offline dos refinamentos |
| `specman flow status/advance/next` | Estado/evidência por task (explore→…→done) |
