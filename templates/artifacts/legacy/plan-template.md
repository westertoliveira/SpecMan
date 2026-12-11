# Plano de Execução — {{DEMAND_ID}}: {{TITLE}}

> **Status:** Aguardando Gate do Planner | **Regra:** Tarefas de no máximo **30 minutos**, **verticais e incrementais**, ordenadas por dependência.

## 1. Resumo do Fatiamento
- **Total:** X Épico(s) · Y História(s) · Z Tarefa(s) · W Onda(s) Paralelas
- **Inclui tarefas de Frontend (inclui UX + UI no plano):** Sim / Não
- **Especialidades envolvidas:** `ux`, `ui`, `database`, `backend`, `frontend`

## 2. Grafo de Dependências e Ondas Paralelas
```mermaid
flowchart LR
    T01["T01 [ux · Steve] (15m)"] --> T02["T02 [ui · Dieter] (15m)"]
    T03["T03 [db · Larry] (20m)"] --> T04["T04 [backend · Bob] (25m)"]
    T02 --> T05["T05 [frontend · Dan] (25m)"]
    T04 --> T05
```

## 3. Hierarquia (Épicos → Histórias → Tarefas → Subtarefas)

### Épico E01 — [Nome do Épico]
> Valor entregue pelo épico em 1 frase.

#### História H01 — [Nome da História] (`frontend: true|false`)
> Critério de pronto da história em linguagem simples.

- [ ] **T01** — [Título vertical da tarefa] (`~15 min`, `specialty: ux`, `wave: 1`, `depends_on: []`, `spec_refs: ["RF-01", "CA-01"]`, `files_scope: ["_sdd/demands/<id>/ux/"]`)
  - **Valor incremental:** O que passa a funcionar ou ficar definido ao final desta tarefa.
  - **Subtarefas:**
    - [ ] **ST01.1** — ...
    - [ ] **ST01.2** — Validar cenários de borda / testes aplicáveis.
  - **Critério de Pronto (DoD):** ...
