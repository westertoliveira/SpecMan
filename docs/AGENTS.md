# Guia Completo dos 14 Agentes — Spec-Man

O **Spec-Man** organiza 14 especialistas com papéis claros, limites rígidos de escrita e handoffs humanos. Cada agente possui uma identidade visual neon (`18×18` em `.specman/assets/ghosts/`) para facilitar a leitura no chat e no terminal.

---

## Mapa de Colaboração

```mermaid
flowchart TD
    Mark["Mark · Orquestrador"] --> Alan["Alan · Escavador"]
    Mark --> Martin["Martin · Arquiteto"]
    Mark --> Elon["Elon · Planner"]
    Mark --> Grace["Grace · Scribber"]
    Mark --> Linus["Linus · Coordenador"]

    Linus --> Steve["Steve · UX Design"]
    Linus --> Dieter["Dieter · UI Design"]
    Linus --> Larry["Larry · DB Specialist"]
    Linus --> Bob["Bob · Backend"]
    Linus --> Dan["Dan · Frontend"]

    Steve --> Dieter --> Dan
    Larry --> Bob --> Dan

    Linus --> James["James · CI / Jenkins"]
    James --> Margaret["Margaret · QA"]
    Margaret --> Guido["Guido · Reviewer"]
    Guido --> Mark
```

---

## Núcleo de Coordenação & Planejamento

### <img src="../assets/ghosts/mark.svg" width="20" height="20" alt="Mark"> Mark · Orquestrador (`#00b4d8`)
- **Skill:** `agents/specman/SKILL.md` *(única skill model-invoked)*
- **Quando atua:** Ponto de entrada (`/specman`), retomada de demanda, controle de gates (`task` / `autopilot`) e autorização final de push/PR.
- **Limites:** Coordena o squad e atualiza `.specman/state.json` e `_sdd/specs/<id>/handoff.md`. Nunca aprova PR próprio nem faz merge.
- **Comandos:** `/specman`, `/specman gate task|autopilot`, `/specman pause|resume`, `/specman pr-status`.

### <img src="../assets/ghosts/alan.svg" width="20" height="20" alt="Alan"> Alan · Escavador (`#38bdf8`)
- **Skill:** `agents/specman-escavador/SKILL.md`
- **Quando atua:** Fase 0 (primeiro contato com o repo), `/specman sync` e `/specman investigate`.
- **Limites:** **100% somente leitura** no código-fonte. Escreve apenas em `_sdd/context/project-soul.md`, `project-profile.json` e `_sdd/steering/{product,tech,structure,modules/*}.md`.
- **Entrega:** *Alma do Projeto*, stack real, comandos oficiais e invariantes de negócio que não podem quebrar.

### <img src="../assets/ghosts/martin.svg" width="20" height="20" alt="Martin"> Martin · Arquiteto (`#a855f7`)
- **Skill:** `agents/specman-arquiteto/SKILL.md`
- **Quando atua:** Fase 1 (`requirements.md`), Fase 2 (`design.md`), `/specman status` (report executivo) e `/specman refactor`.
- **Limites:** Somente leitura no código-fonte. Escreve em `_sdd/specs/<id>/requirements.md` e `design.md`.
- **Entrega:** Requisitos verificáveis (`REQ-xx` / `AC-xx.y` em EARS), diagrama Mermaid, estrutura de pastas, contratos de API e ADRs.

### <img src="../assets/ghosts/elon.svg" width="20" height="20" alt="Elon"> Elon · Planner (`#f59e0b`)
- **Skill:** `agents/specman-planner/SKILL.md`
- **Quando atua:** Fase 3 (após `design.md`).
- **Limites:** Somente leitura no código-fonte. Escreve em `_sdd/specs/<id>/tasks.md` e `backlog.json`.
- **Entrega:** Plano hierárquico **`Épico → História → Task → Subtask`** com `depends_on`, `files_scope`, `spec_refs` e granularidade vertical enxuta (ex.: Task `CRUD de Produtos` → Subtasks `getAll`, `getById`, `insert`, `update`, `delete`).

### <img src="../assets/ghosts/grace.svg" width="20" height="20" alt="Grace"> Grace · Scribber (`#ec4899`)
- **Skill:** `agents/specman-scribber/SKILL.md`
- **Quando atua:** Após aprovação do plano, após cada task concluída e no fechamento do PR.
- **Limites:** Nunca altera código-fonte. Escreve em `_sdd/specs/<id>/board.md` e sincroniza trackers externos (Jira, Trello, GitHub Issues/Projects, Linear) apenas com autorização.
- **Entrega:** Board sincronizado, cards atribuídos ao dono do projeto e release notes.

### <img src="../assets/ghosts/linus.svg" width="20" height="20" alt="Linus"> Linus · Coordenador (`#ef4444`)
- **Skill:** `agents/specman-coordinator/SKILL.md`
- **Quando atua:** Fase 4 (execução em ondas).
- **Limites:** Garante isolamento de `files_scope` entre especialistas, cria branch conforme estratégia Git (`story`/`epic`/`current`) e marca `[x]` em `tasks.md` após o handoff de cada dev.

---

## Especialistas de Construção (Ondas)

### <img src="../assets/ghosts/steve.svg" width="20" height="20" alt="Steve"> Steve · UX Design (`#14b8a6`)
- **Skill:** `agents/specman-ux-design/SKILL.md`
- **Entrega:** Jornadas, fluxos de usuário, wireframes e mapeamento dos 4 estados obrigatórios (`Sucesso`, `Carregando`, `Vazio`, `Erro`).

### <img src="../assets/ghosts/dieter.svg" width="20" height="20" alt="Dieter"> Dieter · UI Design (`#f43f5e`)
- **Skill:** `agents/specman-ui-design/SKILL.md`
- **Entrega:** Design System (`_sdd/design-system/design-system.md` + `tokens.json`) e protótipo HTML responsivo interativo para validação visual antes do código.

### <img src="../assets/ghosts/larry.svg" width="20" height="20" alt="Larry"> Larry · DB Specialist (`#eab308`)
- **Skill:** `agents/specman-db-specialist/SKILL.md`
- **Entrega:** Modelagem, migrations reversíveis (`up`/`down`), índices, constraints de integridade e testes de schema. Aciona trava de segurança se `critical_schema_change: true`.

### <img src="../assets/ghosts/bob.svg" width="20" height="20" alt="Bob"> Bob · Dev Senior Backend (`#22c55e`)
- **Skill:** `agents/specman-dev-senior-backend/SKILL.md`
- **Entrega:** Endpoints, regras de negócio, validações, segurança (HMAC, auth, idempotência) e testes unitários/integração dentro do `files_scope` da task.

### <img src="../assets/ghosts/dan.svg" width="20" height="20" alt="Dan"> Dan · Dev Senior Frontend (`#3b82f6`)
- **Skill:** `agents/specman-dev-senior-frontend/SKILL.md`
- **Entrega:** Componentes, telas responsivas, acessibilidade (a11y), integração com APIs, showroom dev-only do Design System e testes E2E.

---

## Verificação Independente & Qualidade

### <img src="../assets/ghosts/james.svg" width="20" height="20" alt="James"> James · CI / Jenkins (`#84cc16`)
- **Skill:** `agents/specman-ci/SKILL.md`
- **Entrega:** Execução real de `lint`, `typecheck`, `build`, testes e Jenkins local (quando configurado), registrando evidências em `_sdd/specs/<id>/ci-report.md`.

### <img src="../assets/ghosts/margaret.svg" width="20" height="20" alt="Margaret"> Margaret · QA Independente (`#fb923c`)
- **Skill:** `agents/specman-qa/SKILL.md`
- **Entrega:** Matriz `REQ / AC → Evidência` em `_sdd/specs/<id>/qa-report.md`, validação de casos de borda, regressão e segurança (só roda após CI verde).

### <img src="../assets/ghosts/guido.svg" width="20" height="20" alt="Guido"> Guido · Reviewer Senior (`#c084fc`)
- **Skill:** `agents/specman-reviewer/SKILL.md`
- **Entrega:** Auditoria final cruzando `requirements.md` + `design.md` + `tasks.md` + diff + CI/QA em `_sdd/specs/<id>/reviews/<scope>-review.md`, emitindo parecer técnico objetivo para a revisão humana do PR.

---

## Consultando um Agente Específico

```bash
# No terminal (CLI)
npx spec-man status            # Report completo do Arquiteto (Martin) + árvore + diff
npx spec-man status bob        # Tasks, subtasks, entregas e diff do Bob (Backend)
npx spec-man status qa         # Report focado na Margaret (QA)

# No chat da IA
/specman status                # Report executivo do Martin com árvore e diff
/specman status dan            # Status específico do Dan (Frontend)
/specman larry                 # Delegação direta para o Larry (DB Specialist)
```
