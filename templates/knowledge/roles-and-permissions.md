# Papéis, Responsabilidades e Permissões (RACI)

> Fonte única consolidada de governança dentro de `.specman/knowledge/`.

## Matriz RACI por Macro-Fase

| Macro-Fase | A (Aprovador/Dono) | R (Responsável) | C (Consultado) | I (Informado) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Concepção** | Humano (`intent`, `design_brief`, `design`) | `specman-product-manager`, `specman-business-analyst`, `specman-architect`, `specman-product-designer` | `specman-security-reviewer` | Equipe |
| **2. Planejamento** | Humano (`plan`) | `specman-planner` | `specman-architect`, `specman-product-manager` | Equipe |
| **3. Desenvolvimento** | Humano (`risk_approval`, `db_migration`, `pr_merge`) | `specman-backend-engineer`, `specman-frontend-engineer` → `specman-security-reviewer` → `specman-qa-engineer` | `specman-architect`, `specman-product-designer` | `specman-product-manager` |
| **4. Publicação** | Humano (`deploy`, `rollback`, `kb_update`) | `specman-product-manager` (`delivery-summary.md`), `specman-release-ops` | `specman-qa-engineer`, `specman-security-reviewer` | Stakeholders |

## Permissões de Escrita por Agente
- **Produto/Coordenação (`specman-product-manager`, `specman-business-analyst`):** apenas artefatos em `.specman/features/` e coordenação; **zero código de produção**.
- **Design/Arquitetura (`specman-architect`, `specman-product-designer`, `specman-planner`):** specs, ADRs, `steering/`, `design-system/`, `tasks.md`/`backlog.json`; **zero código de produção**.
- **Engenharia (`specman-backend-engineer`, `specman-frontend-engineer`):** restrito ao `files_scope` da task; proibido editar `locked_tests` ou pilares da KB sem gate humano.
- **Qualidade/Segurança (`specman-qa-engineer`, `specman-security-reviewer`):** `verify.md`, testes de regressão/evals e `review.md`; **nunca aprovam o próprio PR nem fazem merge**.
- **Release (`specman-release-ops`):** `Dockerfile`, `RUNBOOK.md`, `release.md`, incidentes; deploy/rollback exigem gate humano.

## Gates Humanos Insubstituíveis
`intent`, `design_brief`, `design`, `plan`, `db_migration`, `dependency_approval`, `risk_approval`, `policy`, `kb_update`, `pr_merge`, `deploy`, `rollback`.
