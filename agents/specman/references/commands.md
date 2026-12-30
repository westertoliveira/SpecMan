# Catálogo de Comandos do SpecMan

## Comandos por Intenção (`/intent`)

1. **`/new <ideia>`** *(ou `/specman new <ideia>`)* — projeto novo: Product Discovery em ciclos (pesquisa, concorrentes, tradeoffs, protótipo e revisão humana) → gate `product_plan` → spec → 7 fases do SDLC. Papéis técnicos só entram depois do plano de produto aprovado.
2. **`/task <intent>`** — tarefa pequena e clara (`intent` curto → Explore → Plan → Build → Verify → Commit).
3. **`/feature <intent>`** — feature completa nas 7 fases: PM → BA → Architect (+ Product Designer se UI) → Planner → Devs → QA → Security Reviewer → Release & Ops.
4. **`/refactor <intent>`** — baseline no QA → invariantes no Architect → implementação → re-baseline → review.
5. **`/bugfix <intent>`** — evidência → **locked test** (vermelho→verde) → fix mínimo → fresh verify (`verify.md`) → review.
6. **`/debug <intent>`** *(alias: `investigate`)* — 100% somente leitura; Architect/Devs geram RCA ou `.specman/investigations/<slug>.md`.
7. **`/optimize <intent>`** — benchmark baseline → hipótese → otimização → re-benchmark antes/depois.
8. **`/migrate <intent>`** *(alias: `upgrade`)* — breaking changes + rollback → `dependency_approval` quando aplicável → execução incremental → smoke test.
9. **`/design <intent>`** — **entrevista humana UX/UI obrigatória** (`ui/<Hxx>-brief.md` + gate `design_brief`) → tokens/estados → protótipo (`gate design`).
10. **`/beautify <intent>`** — refino visual sem mudar lógica: entrevista rápida → tokens/spacing/a11y → screenshot antes/depois.

## Comandos de Controle e Governança

- **`autonomy <0..3|learn|supervised|checkpoint|autopilot>`** — fonte única de ritmo: `0 learn`, `1 supervised`, `2 checkpoint`, `3 autopilot`.
- **`gate task` | `gate autopilot`** — aliases para os níveis `2` e `3`; mantêm `[autonomy].level`, `[gates].execution_level` e `state.gate_mode` sincronizados.
- **`gate approve|reject|waive <gate>`** — decisão humana auditável em `gates-log.jsonl`. Aprovar/waivar gate humano exige confirmação interativa (TTY); agentes e scripts não aprovam.
- **`gate approve discovery_review --cycle <N> --outcome continue|pivot|stop`** — decisão de um ciclo de descoberta.
- **`mode control|learn`** — alterna modo; `learn` fixa nível 0 e `control` restaura o último nível não-learn.
- **`pause` / `resume [id]`** — salva/retoma `handoff.md`.
- **`amend <descrição>`** — registra emenda em `requirements.md` e avalia impacto.
- **`sync`** — atualiza `project-soul.md`, `project-profile.json` e `steering/*`.
- **`status [agente]`** — progresso, autonomia e Flow & Quality Signals.
- **`review status|record <artefato> --verdict APPROVED|REJECTED --finding "..."`** — conta ciclos de revisão e marca `ESCALATED_TO_HUMAN` no limite `max_review_cycles`.
- **`hooks install [--pre-commit]`** — instala `pre-push` e/ou `pre-commit` determinístico.
- **`kb status | propose | approve | reject`** — Base de Conhecimento viva (7 pilares).
- **`pr-status`** — checks do CI remoto e comentários de review.
- **`flow status|next|advance <task> <etapa>`** — registra evidência por task: `explore → plan → build → verify → commit → test → review → done`.
- **`help`** — leia `references/help.md`.

## Delegação e contexto

- Somente o **Product Manager** fala com o usuário e invoca subagentes. O Orchestrator mantém processo, estado e checkpoints, mas não delega.
- Os demais papéis devolvem artefatos + `HANDOFF_PACKET` ao PM; não invocam outros especialistas.
- Cada subagente recebe uma sessão/contexto próprio, com apenas objetivo, artefatos de entrada, pilares de KB e restrições da task. Não há repasse de transcrições nem estado global.

## Fluxo e fases

- Backbone: as **7 fases do SDLC**; projeto novo adiciona a pré-fase **Product Discovery**.
- Loop de task: `explore → plan → build → verify → commit → test → review → done`.
  - Implementador: explore, plan, build, verify, commit.
  - QA: test.
  - Security Reviewer: review.
  - PM: done.
- Gates humanos: `discovery_brief`, `discovery_review`, `product_plan`, `spec`, `plan`, `task`, `pr_merge`, `deploy` e condicionais (`design_brief`, `design`, `db_migration`, `dependency_approval`, `risk_approval`, `kb_update`, `rollback`).
