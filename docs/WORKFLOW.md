# Guia Detalhado do Fluxo Spec-Man (v5 — 12 Agentes · 3 Loops · `autonomy-level 0–6`)

O **Spec-Man** organiza o desenvolvimento AI-Native em **3 loops aninhados** (*Lifecycle*, *Unit*, *Session*), operados por **12 agentes nomeados** (11 Core + 1 Learning Mentor) com **gates humanos insubstituíveis**.

---

## 1. Os 3 Loops Aninhados

1. **Lifecycle Loop (Feature — dias/semanas):** as **7 Fases** oficiais abaixo, fechando com `incident → novo intent.md` e `+1 eval`.
2. **Unit Loop (Story/Módulo — horas/dias):** `Spec → Plan → Tasks → Implement → Verify → Review & Merge → Compound (compound-note.md)`.
3. **Session Loop (Task — minutos, worktree próprio quando paralelo):** **`Explore` (somente leitura)** → `Plan` (sem edições) → `Implement` (`files_scope` + `locked_tests`) → `Verify` (repete até passar ou `max_auto_fix_retries`) → `Commit`.

## 2. As 7 Fases Oficiais & 12 Agentes

| Fase | Nome Oficial | Agente(s) (`subagent_type`) | Artefatos | Revisão & Gate |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Requirements & Analysis** | `specman-product-manager` → `specman-business-analyst` | `intent.md`, `requirements.md` (`GIVEN/WHEN/THEN`, `Non-goals`, `Open Questions`) | **👤 `intent`** · `specman-security-reviewer` vs KB |
| **2** | **Design & Architecture** | `specman-architect` + `specman-product-designer` *(se UI)* | `design.md` (`Contracts`, *Threat Model*), **`ui/<Hxx>-brief.md`**, `ui/<Hxx>-spec.md`, `ui/<Hxx>-preview.html` | **👤 `design_brief`** *(após entrevista)* · **👤 `design`** *(após protótipo)* |
| **3** | **Planning & Decomposition** | `specman-planner` | `tasks.md` (`[P]`, *Session Loop*), `backlog.json` (`files_scope`, `locked_tests`) | **👤 `plan`** |
| **4** | **Implementation & Build** | `specman-backend-engineer` + `specman-frontend-engineer` *(ou `specman-mentor` níveis 0–2)* | Código + testes no `files_scope`, `tasks/<Txx>-summary.md` | **Session Loop** · **👤 `db_migration` / `risk_approval`** |
| **5** | **Test & Verification** | `specman-qa-engineer` *(Fresh Verifier)* → `specman-security-reviewer` | **`verify.md`**, `validate --diff`, `trace`, **`review.md`** (`FLAGGED`) | **👤 `pr_merge`** |
| **6** | **Deployment & Release** | `specman-release-ops` + `specman-qa-engineer` | `Dockerfile`/CI-CD/`RUNBOOK.md`, **`release.md`**, smoke `/health` | **👤 `deploy`** |
| **7** | **Operations & Maintenance** | `specman-release-ops` + `specman-product-manager` | `.specman/ops/incident-*.md` (`Route` + `Eval Case`), **`compound-note.md`**, rollback (`git revert`) | **👤 `rollback`** · **👤 `kb_update`** |

## 3. Escala `autonomy-level` (`0` a `6`)

- **`0` `autocomplete`:** código no terminal/`.md`; humano transcreve.
- **`1` `guided-example`:** 1 exemplo completo + TODOs; humano implementa o restante.
- **`2` `pair-programming`:** 1 micro-passo por vez explicando e aguardando ok.
- **`3` `reviewed-task`:** 1 task completa por vez e pausa com diff.
- **`4` `spec-driven` *(padrão)*:** humano aprova specs/gates; agente executa tasks/ondas com harness + Fresh Verifier.
- **`5` `supervised-autopilot`:** ondas paralelas em worktrees até o PR para gate humano.
- **`6` `dark-factory` *(experimental)*:** *specs in, software out* com *locked tests* + eval suite obrigatórios.

## 4. Os 3 Mecanismos Transversais

1. **Base de Conhecimento & Compound Loop (`check → rule → note`):** prefira um check automático (teste/lint/hook) antes de gravar regra em prosa na KB (`.specman/knowledge/`).
2. **Revisão Independente com `FLAGGED`:** `specman-security-reviewer` destaca no topo apenas o que exige julgamento humano (mudança de contrato, risco, ambiguidade).
3. **Escalonamento & Gates Humanos:** `gate approve` exige TTY e cadeia SHA-256 em `gates-log.jsonl`.
