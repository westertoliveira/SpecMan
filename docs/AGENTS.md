# Guia Completo dos Agentes — Spec-Man (9 Agentes · 8 Estágios SDLC)

O **Spec-Man** organiza **9 agentes enxutos** (**7 Core + 2 Modos Opcionais**: `specman-factory` e `specman-mentor`), com limites rígidos de escrita, playbooks sob demanda em `references/*.md`, cabeçalho operacional padronizado e ativação proporcional ao tipo de demanda.

> **Contrato dos agentes:** cada `agents/<id>/SKILL.md` traz `Cabeçalho do Agente` e as seções `Etapas`, `Atividades por Etapa`, `Checklists do Escopo`, `Entregas`, `Situações Especiais` e `Estilo de Comunicação`. A fonte única de metadados é `lib/agents/registry.js`, validada por `scripts/verify-skills.mjs` (incluído em `npm test`).

---

## Mapa de Colaboração (8 Estágios SDLC)

```mermaid
flowchart TD
    Fac["SpecMan Factory (opcional - modo factory)"] -->|"handoff-factory.md"| Orch["Orchestrator (specman) - Coordena ondas, tracker, ops e gates"]
    Orch --> Arch["Architect (specman-arquiteto) - Discovery, Specs, Threat Model, Upgrade e Plan"]
    Arch -->|"Se envolve UI"| Des["Designer (specman-designer) - UX + UI + Prototipo"]
    Des --> Arch
    Arch -->|"tasks.md + backlog.json"| Orch
    Orch --> BE["Backend Dev - APIs, DB/Migrations, Debug/RCA e Deploy"]
    Orch --> FE["Frontend Dev - UI, 4 Estados, A11y e Debug UI"]
    Orch -->|"Modo learn"| Ment["Mentor (specman-mentor) - Somente .specman/learn/"]
    BE --> QA["QA e CI - Esteira CI real, ACs, Bordas e Smoke Test"]
    FE --> QA
    Ment --> QA
    QA --> Rev["Reviewer e Security - Audit, OWASP/LGPD, validate --diff e PR"]
    Rev --> Orch
```

---

## Núcleo de Engenharia (7 Agentes Core)

- **`specman` (Orchestrator):** *(única skill model-invoked)* ponto de entrada (`/specman`), roteamento de demandas (`lite`, `control`, `hotfix`, `refactor`, `investigate`, `upgrade`), ondas paralelas sem conflito de `files_scope`, sincronização de board/trackers (`references/tracker-sync.md`), monitoramento/incidentes/rollback e feedback loop (`references/ops-feedback.md`), além de `/specman help` (`references/help.md`).
- **`specman-arquiteto` (Architect):** **100% somente leitura** no código-fonte; executa em chamadas isoladas por estágio:
  - Discovery & Reverse-Engineering (`references/discovery-reverse.md`: `project-soul.md`, `.specman/steering/*`, `.specman/investigations/*`);
  - Requirements & Design (`requirements.md`, `design.md` + Threat Model STRIDE via `references/threat-model.md`);
  - Upgrade de Stack (`references/upgrade-migration.md`);
  - Planning (`references/planning-slicing.md`: `tasks.md` + `backlog.json`).
- **`specman-designer` (Designer · UX & UI):** unifica jornadas, 4 estados (`loading`, `empty`, `error`, `success`), acessibilidade WCAG AA, Design System, tokens e protótipo interativo (`references/design-system-prototype.md`) para o gate humano `design`.
- **`specman-dev-senior-backend` (Backend Dev):** APIs e domínio no `files_scope`, com playbooks sob demanda:
  - `references/database.md` (migrations reversíveis + gate `db_migration`),
  - `references/debug-rca.md` (RCA + teste de regressão vermelho→verde),
  - `references/upgrade-execution.md` (upgrades por camadas),
  - `references/release-deploy.md` (empacotamento, CI/CD e `release-report.md` no Estágio 6).
- **`specman-dev-senior-frontend` (Frontend Dev):** interfaces fiéis ao protótipo aprovado, reutilização de componentes, 4 estados × 3 viewports e a11y (`references/frontend-a11y.md` + `references/debug-rca.md`).
- **`specman-qa` (QA & CI):** Passo 1 obrigatório: executa comandos reais de CI (`references/ci-pipeline.md`: lint, typecheck, build, testes); valida 100% dos `AC-xx.y`, casos de borda, baseline de refactor/upgrade e smoke tests (`references/regression-smoke.md`).
- **`specman-reviewer` (Reviewer & Security):** auditoria independente cruzando spec, diff, `qa-report.md`, `validate --diff` e `trace`, com auditoria OWASP/IDOR/LGPD/CVEs sob gatilho de risco (`references/security-audit.md`), preparando o parecer para o Human Review (`pr_merge`).

---

## Modos Opcionais (2 Agentes)

- **`specman-factory` (SpecMan Factory):** conduz idealização de produto em 2 rodadas com gates humanos:
  - Rodada 1 (`references/business-evidence.md`): `evidence.md` + `business-case.md` → **👤 gate `business`**;
  - Rodada 2 (`references/cto-blueprint.md`): `cto-blueprint.md` + steering inicial → **👤 gate `cto`** → `handoff-factory.md`.
- **`specman-mentor` (Mentor · SpecLearn):** ponto de entrada `/speclearn` e professor guiado progressivo por fases (`references/phase-pedagogy.md`). **100% somente leitura no código do aluno** (escreve exclusivamente em `.specman/learn/**`).

---

## Identidade Visual e Consultas

- **Avatares PNG:** cada agente possui PNG `24×24` para chat inline (`.specman/assets/ghosts/inline/<agente>.png`) e PNG `512×512` HD (`.specman/assets/ghosts/<agente>.png`, espelhado como `avatar.png` no `openbot.run`). Em ambientes sem suporte a imagem, exibe apenas `**Papel:**` sem emojis substitutos.
- **Aliases legados preservados em `specman status`:**

```bash
npx spec-man status                   # Report completo do Architect + árvore + diff
npx spec-man status backend           # Tasks, subtasks e diff do Backend Dev (aliases: dba, debugger, release)
npx spec-man status designer          # Report do Designer (aliases: ux, ui)
npx spec-man status qa                # Report do QA & CI (alias: ci)
npx spec-man status reviewer          # Report do Reviewer & Security (alias: security)
```
