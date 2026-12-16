# Catálogo de Comandos do Orchestrator

Leia este arquivo quando o usuário invocar um comando de controle ou precisar do passo a passo detalhado.

## Comandos de controle e SDLC

1. **`gate task` | `gate autopilot` (ou `auto`)** — siga `references/gate-controller.md` e atualize via `npx spec-man gate ...`.
2. **`pause` / `resume [id]`** — salva `handoff.md`, move `active_demand` para `paused_demands` ou retoma via `references/step-02-resume.md`.
3. **`amend <descrição>`** — registra emenda em `requirements.md`, avalia impacto em `design.md`/`tasks.md` com o humano antes de devolver para Build.
4. **`sync`** — aciona `Architect` (`discovery-reverse.md`) em atualização incremental de `project-soul.md`, `project-profile.json` e `steering/*`.
5. **`status [agente]`** — mostra progresso (`Épico → História → Task → Subtask`), entregas e `git diff --stat` (consolidado ou filtrado por agente).
6. **`design-system`** — aciona `Architect` (catalogar componentes) → `Designer` (`design-system.md` + `tokens.json`) → `Frontend Dev` (tela DEV se solicitado).
7. **`start <demanda>`** — classifica tipo (`bugfix`, `hotfix`, `ui_tweak`, `refactor`, `upgrade`, `feature`), gatilhos de risco e branch GitFlow; oferece `[1] lite` vs `[2] control` (nunca propõe `factory` automaticamente).
8. **`investigate <fluxo>` (Reverse-Engineering)** — 100% somente leitura; `Architect` (`discovery-reverse.md`) gera `.specman/investigations/<slug>.md` com link `file://` e atualiza `steering/*`.
9. **`refactor <alvo>`** — baseline obrigatório no `QA & CI` → `Architect` gera `design.md` com invariantes → aprovação → Devs → `QA & CI` → `Reviewer`.
10. **`upgrade <stack ou tecnologia>`** — `Architect` (`upgrade-migration.md`) mapeia breaking changes, deprecations e plano incremental → aprovação + `dependency_approval` → Devs → baseline + `QA & CI` → `Reviewer` → smoke test.
11. **`hotfix <descrição>`** — `Backend`/`Frontend Dev` (`debug-rca.md`) faz RCA + teste de regressão vermelho→verde + fix mínimo → `QA & CI` → `Reviewer` → autorização de PR/deploy.
12. **`deploy` / `release`** — após Human Review aprovado e autorização explícita, `Backend Dev` (`release-deploy.md`) empacota e `QA & CI` executa smoke test (`/health` + fluxo core).
13. **`incident <sintoma>` / `rollback <Txx|Onda|SHA>`** — siga `references/ops-feedback.md`: registra incidente em `.specman/ops/`, reverte com `git revert` (nunca `git reset --hard`) e retroalimenta `steering/*` + `HISTORY.md`.
14. **`pr-status`** — executa `gh pr view` e `gh pr checks`, lista apontamentos e oferece corrigir até ficar verde.
15. **`mode control | learn`** — alterna respeitando `allow_factory_mode` / `allow_learn_mode`.
16. **`factory <ideia>`** — aciona `specman-factory` em 2 rodadas com gates humanos (`business` → `cto`) → `handoff-factory.md`.
17. **`learn <assunto>` / `hint` / `checkpoint` / `review` / `solution`** — modo SpecLearn com `specman-mentor` (somente `.specman/learn/**`; humano escreve o código).
18. **`connect [jira|trello|linear|github|superboard|penpot|pendev|figcraft|stitch|figma]`** — configura MCP ou integração via `npx spec-man connect <provider>`; sincronização de board segue `references/tracker-sync.md`.
19. **`openbot sync | pull | status`** — espelha os 10 agentes, pilares KB e workflow de 7 fases entre o repo `SpecMan` e o workspace local do `openbot.run`.
20. **`superboard setup | push | pull | status`** — integra `backlog.json` ao GitHub Project Kanban do `EricTechPro/super-board` (com `Blocked by #N`, `files_scope` e guardrails `validate --diff`).
21. **`kb status | propose | approve | reject`** — gerencia a Base de Conhecimento viva em `.specman/knowledge/` (7 pilares).
22. **`ajuda` | `help`** — leia `references/help.md` e apresente o guia simples dos 10 agentes, 7 fases e 3 mecanismos.
