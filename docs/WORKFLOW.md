# Guia do Fluxo SpecMan

O **SpecMan** organiza o desenvolvimento em **7 fases do SDLC**, com uma pré-fase de **Product Discovery** para projetos novos, operadas por **12 papéis nomeados** (11 Core + 1 Mentor) e **gates humanos insubstituíveis**.

## 1. Loops

- **Lifecycle Loop:** as 7 fases oficiais, do requisito à operação. Projeto novo adiciona a pré-fase **Product Discovery** antes da Fase 1.
- **Unit Loop:** agrupamento e checkpoint de épico/história/tasks no backlog. Não é um terceiro motor de estado; é uma projeção do backlog e dos checkpoints.
- **Task Loop:** `explore → plan → build → verify → commit → test → review → done`.
  - Implementador: explore, plan, build, verify, commit.
  - QA: test.
  - Security Reviewer: review.
  - PM: done.

O estado canônico do processo é `run.json` por demanda, com decisões humanas em `gates-log.jsonl`. Artefatos continuam sendo a fonte do conteúdo.

## 2. Fases, papéis e gates

| Fase | Papéis | Saídas principais | Gate de saída |
|---|---|---|---|
| **0. Product Discovery** *(projeto novo)* | PM, BA, Product Designer | brief, validation-plan, ciclos, product-plan | `discovery_brief`, `discovery_review` (repetível), `product_plan` |
| **1. Requirements & Analysis** | BA | requirements, critérios AC | `requirements` (opcional por fluxo) |
| **2. Design & Architecture** | Architect, Product Designer (UI) | design, contratos, UI spec | `spec`; `design_brief`/`design` em UI |
| **3. Planning & Decomposition** | Planner | tasks, backlog, files_scope | `plan` |
| **4. Implementation & Build** | Backend, Frontend | código e testes no files_scope | Task Loop; `db_migration`/`risk_approval` condicionais |
| **5. Test & Verification** | QA, Security Reviewer | verify, review, validate --diff | `pr_merge` |
| **6. Deployment & Release** | PM, Release & Ops | delivery-summary, release-report | `deploy` |
| **7. Operations & Maintenance** | Release & Ops, PM | runbook, incidentes, proposta KB | `rollback`/`kb_update` condicionais |

O **PM** é o único locutor e o único que invoca subagentes. O **Orchestrator** mantém processo, estado e checkpoints, sem delegar. Os demais papéis devolvem artefatos + `HANDOFF_PACKET` ao PM.

Cada subagente recebe uma sessão/contexto próprio com apenas o necessário: objetivo, artefatos de entrada, KB e restrições da task. Não há repasse de transcrições ou estado global.

## 3. Autonomia (`0–3`)

- **`0 learn`:** não toca código; escreve `.specman/learn/**`.
- **`1 supervised`:** aprovação a cada edição/execução mutante.
- **`2 checkpoint`** *(padrão)*: implementa uma task/subtask completa com QA + Review e pausa no checkpoint.
- **`3 autopilot`:** executa story/epic com QA + Review consolidado e para no PR/gate humano obrigatório.

`[autonomy].level` é a fonte única; `mode`, `gate_mode` e `execution_level` são projeções sincronizadas.

## 4. Três mecanismos transversais

1. **Base de Conhecimento viva:** `.specman/knowledge/` (7 pilares); novas decisões exigem proposta e aprovação humana.
2. **Revisão independente:** Security Reviewer revisa artefatos contra a KB; o limite `max_review_cycles` é registrado em `review-cycles.json` e escala para humano no limite.
3. **Escalonamento e gates humanos:** aprovação/`waive` de gate humano exige confirmação interativa e fica registrada em `gates-log.jsonl` com hash e proveniência. Agentes e scripts não aprovam.

## 5. Fluxo de projeto novo

`specman new "<ideia>"` cria `run.json` com workflow `new`, fase `discovery`, ciclo 1 e artefatos iniciais em `discovery/`. Ciclos de pesquisa, concorrentes, tradeoffs, protótipos e evidências terminam em `discovery_review` (`continue|pivot|stop`). O `product_plan` só é liberado após revisão de ciclo; depois dele entram Architect/Designer/Security na spec, Planner no plano técnico e Devs/QA/Release nas fases seguintes.
