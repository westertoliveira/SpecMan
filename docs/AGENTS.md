# Guia dos Agentes — SpecMan (12 Agentes · 3 Loops · `autonomy-level 0–3`)

O **SpecMan** organiza **12 papéis nomeados** (**11 Core + 1 Learning Mentor** `specman-mentor`), com definições nativas de subagente (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`), limites de escrita, leitura seletiva da Base de Conhecimento (`.specman/knowledge/`) e handoff via `HANDOFF_PACKET`.

> **Contrato dos agentes:** cada `agents/<id>/SKILL.md` traz `Cabeçalho do Agente` e as seções `Etapas`, `Atividades por Etapa`, `Checklists do Escopo`, `Entregas`, `Situações Especiais` e `Estilo de Comunicação`. A fonte única de metadados é `src/agents/registry.ts`, validada por `scripts/verify-skills.mjs` e `scripts/verify-invocation.mjs`.

**Delegação:** somente o **PM** fala com o usuário e invoca subagentes. O **Orchestrator** mantém processo, estado e checkpoints, sem `Task`. Os demais papéis devolvem artefatos + `HANDOFF_PACKET` ao PM. Cada papel recebe sessão/contexto próprio, limitado ao necessário.

> **Fonte de verdade:** os artefatos e evidências registradas em `.specman/` e `run.json` são a autoridade. O `HANDOFF_PACKET` é uma mensagem consultiva ao PM (próximo passo sugerido, artefatos produzidos, riscos e perguntas); não substitui artefato persistido nem autoriza gate, e ainda não possui schema validado pela CLI.

---

## Mapa de Colaboração

```mermaid
flowchart TD
    User["Humano"] --> PM["Product Manager (specman-product-manager)"]
    PM -->|"/new: Product Discovery"| BA["Business Analyst (specman-business-analyst)"]
    PM -->|"protótipo de validação"| Des["Product Designer (specman-product-designer)"]
    PM -->|"spec / design"| Arch["Architect (specman-architect)"]
    Arch -->|"se UI"| Des
    PM --> Plan["Delivery Planner (specman-planner)"]
    Plan --> BE["Backend Engineer (specman-backend-engineer)"]
    Plan --> FE["Frontend Engineer (specman-frontend-engineer)"]
    PM -->|"learn"| Ment["Learning Mentor (specman-mentor)"]
    BE --> Rev["Security Reviewer (specman-security-reviewer)"]
    FE --> Rev
    PM --> QA["QA Engineer (specman-qa-engineer)"]
    QA --> Rev
    PM --> Ops["Release & Ops (specman-release-ops)"]
    Ops -->|"finding -> novo intent.md"| PM
```

## Núcleo de Engenharia (11 Agentes Core)

- **`specman` (Orchestrator):** processo, estado, checkpoints e gates; não fala diretamente com o usuário nem delega.
- **`specman-product-manager` (Product Manager):** único locutor e despachante; abre a demanda, monta o contexto de cada papel, apresenta gates humanos e consolida `delivery-summary.md`.
- **`specman-business-analyst` (Business Analyst):** entrevista, descoberta de produto, pesquisa/tradeoffs e `requirements.md` com `AC-xx.y` em `GIVEN/WHEN/THEN`.
- **`specman-architect` (Architect):** discovery, `design.md` (`Contracts` + *Threat Model*), ADRs, `steering/*` e guardrails.
- **`specman-product-designer` (Product Designer):** protótipos leves de validação, entrevista UX/UI (`ui/<Hxx>-brief.md` + gate `design_brief`), tokens WCAG AA e protótipo.
- **`specman-planner` (Delivery Planner):** `tasks.md` e `backlog.json` (`files_scope`, `locked_tests`).
- **`specman-backend-engineer` (Backend Engineer):** APIs, domínio, migrations reversíveis, RCA e Task Loop.
- **`specman-frontend-engineer` (Frontend Engineer):** UI, estado, 4 estados, WCAG AA, `/beautify` e Task Loop.
- **`specman-qa-engineer` (QA Engineer):** Fresh Verifier, CI real, `locked_tests`, evals e `verify.md`.
- **`specman-security-reviewer` (Security Reviewer):** revisão contra os 7 pilares da KB, OWASP/LGPD e seção `FLAGGED` em `review.md`.
- **`specman-release-ops` (Release & Ops Engineer):** `release.md`, smoke `/health`, incidentes (`Route` + `+1 eval`), rollback (`git revert`) e `compound-note.md`.

## Modo Learn (`autonomy-level 0`)

- **`specman-mentor` (Learning Mentor):** ensino didático progressivo escrevendo exclusivamente em `.specman/learn/**`.

## Fluxo

- **Lifecycle:** 7 fases do SDLC. Projeto novo adiciona a pré-fase **Product Discovery** antes da Fase 1.
- **Unit:** agrupamento/checkpoint de tasks e backlog; não é um terceiro motor de estado.
- **Task Loop:** `explore → plan → build → verify → commit → test → review → done`. Implementador vai até commit; QA faz test; Security faz review; PM fecha done.

## Aliases retrocompatíveis

`specman status <agente>` e `resolveAgentId()` aceitam tanto os IDs atuais quanto os aliases legados (`arquiteto`/`specman-arquiteto`, `designer`/`specman-designer`, `backend`/`specman-dev-senior-backend`, `frontend`/`specman-dev-senior-frontend`, `qa`/`specman-qa`, `reviewer`/`specman-reviewer`, `ops`/`specman-ops`, `pm`, `ba`).
