# Guia Completo dos Agentes — Spec-Man & SpecFactory

O **Spec-Man** organiza **20 agentes + Guia de Ajuda** (`21` skills) com papéis em inglês padronizados, limites rígidos de escrita e ativação proporcional à trilha (`lite`, `control` ou `factory`).

---

## Mapa de Colaboração

```mermaid
flowchart TD
    Market["Market · Challenger"] --> PO["Product Owner · SaaS"]
    PO --> CTO["CTO · Tech/Infra"]
    CTO -->|"handoff-factory.md"| Orch["Orchestrator · SpecMan Core"]

    Orch --> Det["Detective · Discovery"]
    Orch --> Arch["Architect · Specs & Design"]
    Orch --> Plan["Planner · Tasks & Scope"]
    Orch --> Scrib["Scribber · Tracker & HISTORY"]
    Orch --> TL["Tech Lead · Waves & Gate"]

    TL --> UX["UX Design"]
    TL --> UI["UI Design"]
    TL --> DB["DB Specialist"]
    TL --> BE["Backend Dev"]
    TL --> FE["Frontend Dev"]
    TL --> Sec["Security · AppSec/LGPD"]
    TL --> Dbg["Debugger · Root Cause"]

    UX --> UI --> FE
    DB --> BE --> FE

    TL --> CI["CI / Pipeline"]
    CI --> QA["QA Engineer"]
    QA --> Rev["Reviewer · Audit & PR"]
    Rev --> Orch
    Orch --> Rel["Release · DevOps/MVP"]
```

---

## Camada SpecFactory (4 Agentes — Idealização & Empacotamento)

- **`specman-market` (Market · Challenger):** obrigatório na fase `business`; coleta dor observada, entrevistas, fontes externas, concorrentes e critério de matar/pivotar em `evidence.md`.
- **`specman-po-product` (Product Owner · Product / SaaS):** conduz entrevista de ICP, monetização, pricing e recorte MVP em `business-case.md` (só fecha após `evidence.md` válido).
- **`specman-cto` (CTO · Tech / Infra):** discute stack, multi-tenant, billing, LGPD e custo em `cto-blueprint.md`, gerando `handoff-factory.md`.
- **`specman-release` (Release · DevOps / MVP):** Dockerfile, CI/CD, `.env.example`, `RUNBOOK.md` e smoke test `/health` (`release-report.md`).

---

## Núcleo de Coordenação & Planejamento

- **`specman` (Orchestrator · SpecMan Core):** *(única skill model-invoked)* ponto de entrada (`/specman` e `specman start`), triagem `lite`/`control` (`brief.md` vs spec completa), auto-retomada, gates e autorização final de PR. Nunca aprova PR próprio nem faz merge.
- **`specman-escavador` (Detective · Discovery):** **100% somente leitura** no código-fonte; extrai *Alma do Projeto*, steering, módulos progressivos (`_sdd/steering/modules/`) e `/specman investigate`.
- **`specman-arquiteto` (Architect · Specs & Design):** `requirements.md` (EARS + `Origem:`), `design.md` (Mermaid + contratos), `/specman status` e `/specman refactor`. Entra no `lite` apenas sob gatilho arquitetural.
- **`specman-planner` (Planner · Tasks & Scope):** fatia demandas de 2+ tasks em `Épico → História → Task → Subtask` (`tasks.md` + `backlog.json`). Não roda em demandas `lite` de 1 task.
- **`specman-scribber` (Scribber · Tracker Sync):** atualiza `_sdd/HISTORY.md` (`#001`, `#002`...), `board.md` e sincroniza Jira, Trello, GitHub ou Linear (inclusive direto a partir do `brief.md` no `lite`, sem precisar do `Planner`).
- **`specman-techlead` (Tech Lead · Waves & Gate):** orquestra ondas paralelas sem conflito de `files_scope` no `control`.

---

## Especialistas de Construção & Risco

- **`specman-ux-design` (UX Design):** jornadas, fluxos, wireframes e 4 estados (`Sucesso`, `Carregando`, `Vazio`, `Erro`).
- **`specman-ui-design` (UI Design):** Design System, tokens reais, protótipo HTML multi-tela e MCPs (Penpot, Pen.dev, FigCraft, Stitch, Figma).
- **`specman-db-specialist` (DB Specialist):** modelagem, migrations reversíveis (`up`/`down`), índices e trava de segurança (`critical_schema_change`).
- **`specman-dev-senior-backend` (Backend Dev):** endpoints, regras de negócio, idempotência e testes no `files_scope`.
- **`specman-dev-senior-frontend` (Frontend Dev):** componentes, telas, acessibilidade (a11y) e testes E2E no `files_scope`.
- **`specman-security` (Security · AppSec / LGPD):** Threat Model leve (STRIDE) e auditoria OWASP/IDOR sob gatilho de risco.
- **`specman-debugger` (Debugger · Root Cause):** depuração científica de causa raiz e teste de regressão obrigatório antes do fix.

---

## Verificação Independente & Qualidade

- **`specman-ci` (CI / Pipeline):** executa `lint`, `typecheck`, `build` e testes registrando `ci-report.md`.
- **`specman-qa` (QA Engineer):** valida `AC-xx.y`, casos de borda, regressão e checklist UI em `qa-report.md`.
- **`specman-reviewer` (Reviewer):** auditoria independente cruzando spec/brief, diff, testes e rastreabilidade antes do PR humano.

---

## Consultando um Agente Específico

```bash
npx spec-man status                   # Report completo do Architect + árvore + diff
npx spec-man status backend-developer # Tasks, subtasks e diff do Backend Dev (aceita alias "bob")
npx spec-man status qa                # Report focado no QA Engineer
```
