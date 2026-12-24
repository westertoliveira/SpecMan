# Guia Completo dos Agentes — Spec-Man (12 Agentes · 3 Loops · `autonomy-level 0–6`)

O **Spec-Man** organiza **12 agentes nomeados** (**11 Core + 1 Learning Mentor** `specman-mentor`), com definições nativas de subagente (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`), limites rígidos de escrita, leitura seletiva da Base de Conhecimento (`.specman/knowledge/`) e handoff encadeado via `HANDOFF_PACKET`.

> **Contrato dos agentes:** cada `agents/<id>/SKILL.md` traz `Cabeçalho do Agente` e as seções `Etapas`, `Atividades por Etapa`, `Checklists do Escopo`, `Entregas`, `Situações Especiais` e `Estilo de Comunicação`. A fonte única de metadados é `lib/agents/registry.js`, validada por `scripts/verify-skills.mjs` e `scripts/verify-invocation.mjs`.

---

## Mapa de Colaboração (7 Fases SDLC)

```mermaid
flowchart TD
    Orch["Orchestrator (specman)"] --> PM["Product Manager (specman-product-manager)"]
    PM --> BA["Business Analyst (specman-business-analyst)"]
    BA --> Arch["Architect (specman-architect)"]
    Arch -->|"Se envolve UI"| Des["Product Designer (specman-product-designer)"]
    Des -->|"design_brief + design"| Arch
    Arch --> Plan["Delivery Planner (specman-planner)"]
    Plan --> BE["Backend Engineer (specman-backend-engineer)"]
    Plan --> FE["Frontend Engineer (specman-frontend-engineer)"]
    Orch -->|"autonomy 0–2"| Ment["Learning Mentor (specman-mentor)"]
    BE --> Rev["Security Reviewer (specman-security-reviewer)"]
    FE --> Rev
    Rev --> QA["QA Engineer (specman-qa-engineer)"]
    QA --> PMClose["PM Consolidation (specman-product-manager)"]
    PMClose --> Ops["Release & Ops (specman-release-ops)"]
    Ops -->|"finding -> new intent.md"| PM
```

## Núcleo de Engenharia (11 Agentes Core)

- **`specman` (Orchestrator):** ponto de entrada (`/specman` e 9 `/intent`), loops *Lifecycle/Unit/Session*, ondas paralelas, checkpoints e gates.
- **`specman-product-manager` (Product Manager):** visão de produto, escopo, `Non-goals` e aceite de `intent.md`.
- **`specman-business-analyst` (Business Analyst):** entrevista de negócio e `requirements.md` com `AC-xx.y` em `GIVEN/WHEN/THEN`.
- **`specman-architect` (Architect):** discovery, `design.md` (`Contracts` + *Threat Model*), ADRs, `steering/*` e guardrails.
- **`specman-product-designer` (Product Designer):** **entrevista UX/UI (`ui/<Hxx>-brief.md` + gate `design_brief`)**, tokens WCAG AA e protótipo (`design`).
- **`specman-planner` (Delivery Planner):** `tasks.md` (`[P]`, *Session Loop*) e `backlog.json` (`files_scope`, `locked_tests`).
- **`specman-backend-engineer` (Backend Engineer):** APIs, domínio, migrations reversíveis, RCA e *Session Loop*.
- **`specman-frontend-engineer` (Frontend Engineer):** UI, estado, 4 estados, WCAG AA, `/beautify` e *Session Loop*.
- **`specman-qa-engineer` (QA Engineer):** Fresh Verifier, CI real, `locked_tests`, evals e `verify.md`.
- **`specman-security-reviewer` (Security Reviewer):** revisão contra os 7 pilares da KB, OWASP/LGPD e seção `FLAGGED` em `review.md`.
- **`specman-release-ops` (Release & Ops Engineer):** `release.md`, smoke `/health`, incidentes (`Route` + `+1 eval`), rollback (`git revert`) e `compound-note.md`.

## Modo Learn (`autonomy-level 0–2`)

- **`specman-mentor` (Learning Mentor):** ensino didático progressivo escrevendo exclusivamente em `.specman/learn/**`.

## Aliases retrocompatíveis

`specman status <agente>` e `resolveAgentId()` aceitam tanto os IDs atuais quanto os aliases legados (`arquiteto`/`specman-arquiteto`, `designer`/`specman-designer`, `backend`/`specman-dev-senior-backend`, `frontend`/`specman-dev-senior-frontend`, `qa`/`specman-qa`, `reviewer`/`specman-reviewer`, `ops`/`specman-ops`, `pm`, `ba`).
