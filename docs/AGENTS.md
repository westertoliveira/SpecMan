# Guia Completo dos Agentes — Spec-Man (10 Agentes · 7 Fases SDLC · 3 Mecanismos)

O **Spec-Man** organiza **10 agentes equilibrados** (**9 Core + 1 Mentor** `specman-mentor`), com limites rígidos de escrita, leitura seletiva da Base de Conhecimento (`.specman/knowledge/`), playbooks sob demanda em `references/*.md`, cabeçalho operacional padronizado e ativação proporcional ao tipo de demanda.

> **Contrato dos agentes:** cada `agents/<id>/SKILL.md` traz `Cabeçalho do Agente` e as seções `Etapas`, `Atividades por Etapa`, `Checklists do Escopo`, `Entregas`, `Situações Especiais` e `Estilo de Comunicação`. A fonte única de metadados é `lib/agents/registry.js`, validada por `scripts/verify-skills.mjs` (incluído em `npm test`).

---

## Mapa de Colaboração (7 Fases SDLC)

```mermaid
flowchart TD
    Orch["Orchestrator (specman) - Coordena ondas, checkpoints, tracker e gates"]
    Orch --> Arch["Architect (specman-arquiteto) - Fases 1 e 2: Discovery, Requirements, Design e Threat Model"]
    Arch -->|"Se envolve UI"| Des["Designer (specman-designer) - Fase 2 (UI): UX + UI + Prototipo"]
    Des --> Arch
    Arch --> Plan["Planner (specman-planner) - Fase 3: tasks.md + backlog.json"]
    Plan --> Orch
    Orch --> BE["Backend Dev - Fase 4: APIs, DB/Migrations, Debug/RCA"]
    Orch --> FE["Frontend Dev - Fase 4: UI, 4 Estados, A11y e Debug UI"]
    Orch -->|"Modo learn"| Ment["Mentor (specman-mentor) - Somente .specman/learn/"]
    BE --> QA["QA e CI - Fase 5: Esteira CI real, ACs, Bordas e Smoke Test"]
    FE --> QA
    Ment --> QA
    QA --> Rev["Reviewer e Security - Mecanismo 2 (KB em todas as fases) + Fase 5 (OWASP/PR)"]
    Rev --> Ops["Ops e Release (specman-ops) - Fases 6 e 7: Deploy, Health, Incidentes e Feedback"]
    Ops --> Orch
```

---

## Núcleo de Engenharia (9 Agentes Core)

- **`specman` (Orchestrator):** *(única skill model-invoked)* ponto de entrada (`/specman`), roteamento de demandas (`lite`, `control`, `hotfix`, `refactor`, `investigate`, `upgrade`), ondas paralelas sem conflito de `files_scope`, checkpoints por task, sincronização de board/trackers (`references/tracker-sync.md`), escalonamentos humanos e `/specman help` (`references/help.md`).
- **`specman-arquiteto` (Architect):** **100% somente leitura** no código-fonte; executa Fases 1 e 2:
  - Discovery & Reverse-Engineering (`references/discovery-reverse.md`: `project-soul.md`, `.specman/steering/*`, `.specman/investigations/*`);
  - Requirements & Design (`requirements.md`, `design.md` + Threat Model STRIDE via `references/threat-model.md`);
  - Upgrade de Stack (`references/upgrade-migration.md`).
- **`specman-designer` (Designer · UX & UI):** Fase 2 (UI) — unifica jornadas, 4 estados (`loading`, `empty`, `error`, `success`), acessibilidade WCAG AA, Design System, tokens e protótipo interativo (`references/design-system-prototype.md`) para o gate humano `design`.
- **`specman-planner` (Planner):** Fase 3 (`Planning & Decomposition`) — fatia `requirements.md` + `design.md` em Épicos, Histórias, Tasks ≤30min e Subtasks com `files_scope`, `spec_refs` e ondas paralelas (`references/planning-slicing.md`: `tasks.md` + `backlog.json`).
- **`specman-dev-senior-backend` (Backend Dev):** Fase 4 (Backend) — APIs e domínio no `files_scope`, com playbooks sob demanda:
  - `references/database.md` (migrations reversíveis + gate `db_migration`),
  - `references/debug-rca.md` (RCA + teste de regressão vermelho→verde),
  - `references/upgrade-execution.md` (upgrades por camadas).
- **`specman-dev-senior-frontend` (Frontend Dev):** Fase 4 (Frontend) — interfaces fiéis ao protótipo aprovado, reutilização de componentes, 4 estados × 3 viewports e a11y (`references/frontend-a11y.md` + `references/debug-rca.md`).
- **`specman-qa` (QA & CI):** Fase 5 (`Test & Verification`) — executa comandos reais de CI (`references/ci-pipeline.md`: lint, typecheck, build, testes); valida 100% dos `AC-xx.y`, casos de borda, baseline de refactor/upgrade e smoke tests (`references/regression-smoke.md`).
- **`specman-reviewer` (Reviewer & Security):** Mecanismo 2 (revisa TODO artefato contra os 7 pilares da KB com limite `max_review_cycles`) + Fase 5 (auditoria independente cruzando spec, diff, `qa-report.md`, `validate --diff` e `trace`, com OWASP/IDOR/LGPD/CVEs via `references/security-audit.md`).
- **`specman-ops` (Ops & Release):** Fases 6 e 7 — empacotamento, CI/CD, `release-report.md` e smoke test (`references/release-deploy.md`) + monitoramento, incidentes, rollback seguro e propostas de lições na KB (`references/ops-maintenance.md`).

---

## Modo Learn (1 Agente)

- **`specman-mentor` (Mentor · SpecLearn):** ponto de entrada `/speclearn` e professor guiado progressivo por fases (`references/phase-pedagogy.md`). **100% somente leitura no código do aluno** (escreve exclusivamente em `.specman/learn/**`).

---

## Identidade Visual e Consultas

- **Avatares PNG:** cada agente possui PNG `24×24` para chat inline (`.specman/assets/ghosts/inline/<agente>.png`) e PNG `512×512` HD (`.specman/assets/ghosts/<agente>.png`, espelhado como `avatar.png` no `openbot.run`). Em ambientes sem suporte a imagem, exibe apenas `**Papel:**` sem emojis substitutos.
- **Apelidos de papel aceitos em `specman status` (apenas os 10 agentes atuais):**

```bash
npx @wester.toliveira/spec-man status                   # Report completo do Architect + árvore + diff
npx @wester.toliveira/spec-man status orchestrator      # Report do Orchestrator (aliases: orchestrator, orquestrador)
npx @wester.toliveira/spec-man status architect         # Report do Architect (aliases: architect, arquiteto)
npx @wester.toliveira/spec-man status designer          # Report do Designer (alias: designer)
npx @wester.toliveira/spec-man status planner           # Report do Planner (aliases: planner, planejador)
npx @wester.toliveira/spec-man status backend           # Tasks, subtasks e diff do Backend Dev (aliases: backend, backend-dev, backend-developer)
npx @wester.toliveira/spec-man status frontend          # Report do Frontend Dev (aliases: frontend, frontend-dev, frontend-developer)
npx @wester.toliveira/spec-man status qa                # Report do QA & CI (alias: qa)
npx @wester.toliveira/spec-man status reviewer          # Report do Reviewer & Security (alias: reviewer)
npx @wester.toliveira/spec-man status ops               # Report do Ops & Release (alias: ops)
npx @wester.toliveira/spec-man status mentor            # Report do Mentor (aliases: mentor, learn)
```
