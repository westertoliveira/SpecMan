# Guia Detalhado do Fluxo Spec-Man (10 Agentes · 7 Fases · 3 Mecanismos)

O **Spec-Man** organiza todo o ciclo de engenharia em **7 Fases oficiais do SDLC**, operadas por **10 agentes equilibrados** (9 Core + 1 Mentor) e sustentadas por **3 Mecanismos Transversais**, com todos os artefatos centralizados em **`.specman/`**.

---

## 1. As 7 Fases Oficiais

| Fase | Nome Oficial | Agente(s) | Entregas | Revisão & Gate |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Requirements & Analysis** | `Architect` | `.specman/context/project-soul.md`, `.specman/steering/*`, `requirements.md` *(ou `brief.md` / `investigations/*`)* | `Reviewer` vs KB · ambiguidades escalam ao humano |
| **2** | **Design & Architecture** | `Architect` + `Designer` *(se UI)* | `design.md` *(+ Threat Model)*, `ui-spec.md`, protótipo interativo | `Reviewer` vs KB · **👤 gate `design`** *(se UI)* · `risk_approval` |
| **3** | **Planning & Decomposition** | `Planner` | `tasks.md` + `backlog.json` (`files_scope`, `depends_on`, `AC-xx.y`) | `Reviewer` vs KB · **👤 gate `plan`** |
| **4** | **Implementation & Build** | `Orchestrator` → `Backend Dev` + `Frontend Dev` *(ou `Mentor` em `learn`)* | Código + testes no `files_scope`, migrations reversíveis, RCA, `tasks/<Txx>-summary.md` | **Checkpoint ao fim de cada task** · **👤 `db_migration` / `risk_approval`** |
| **5** | **Test & Verification** | `QA & CI` → `Reviewer & Security` | `qa-report.md` (CI real + 100% ACs), `validate --diff`, `trace`, `reviews/*.md` | `Reviewer` vs KB + OWASP/LGPD · **👤 gate `pr_merge`** |
| **6** | **Deployment & Release** | `Ops & Release` + `QA & CI` | `Dockerfile`/CI-CD/`RUNBOOK.md`, `release-report.md`, smoke test `/health` | `Reviewer` vs KB · `validate --phase release` · **👤 gate `deploy`** |
| **7** | **Operations & Maintenance** | `Ops & Release` + `Orchestrator` | Health pós-deploy, `.specman/ops/incident-*.md`, rollback (`git revert`), propostas KB | **👤 gate `rollback`** · **👤 gate `kb_update`** |

---

## 2. Os 3 Mecanismos Transversais

### Mecanismo 1 — Base de Conhecimento Viva (`.specman/knowledge/`)
7 pilares instalados automaticamente em `.specman/knowledge/`:
1. `architecture-patterns.md` — Padrões de Arquitetura
2. `security-policies.md` — Políticas de Segurança
3. `coding-conventions.md` — Convenções de Código
4. `approved-tech-stack.md` — Stack de Tecnologias Aprovadas
5. `past-decisions.md` — Decisões Passadas (ADRs)
6. `design-patterns.md` — Padrões de Design (UX/UI)
7. `testing-standards.md` — Padrões de Teste

- **Carregamento seletivo:** antes de cada tarefa, cada agente carrega apenas os pilares listados no seu `Cabeçalho do Agente`.
- **Evolução governada:** novas decisões viram propostas (`npx @wester.toliveira/spec-man kb propose --category <pilar> --title "..." --decision "..."`) e só são gravadas na memória permanente após aprovação humana (`npx @wester.toliveira/spec-man kb approve KB-00X`).

### Mecanismo 2 — Revisão de Todo Artefato contra a Base de Conhecimento
- Todo artefato produzido em qualquer uma das 7 Fases é revisado pelo **`Reviewer & Security`** contra os pilares relevantes de `.specman/knowledge/` antes da entrega.
- Se reprovado, retorna ao autor com descobertas objetivas e contador de ciclo (`X / max_review_cycles`, padrão `2`).

### Mecanismo 3 — Escalonamento & Aprovação Humana
O fluxo pausa e escala imediatamente ao humano em 3 situações:
1. **Limite de falhas atingido** (`max_review_cycles` / `max_auto_fix_retries` esgotados).
2. **Itens ambíguos** (requisitos incompletos ou conflito com a KB).
3. **Atividades baseadas em risco** (`payment`, `auth`, `pii`, `multi_tenant`, `db_migration`, `policy`, `pr_merge`, `deploy`, `rollback`, `kb_update` → gates interativos com SHA-256 em `gates-log.jsonl`).
