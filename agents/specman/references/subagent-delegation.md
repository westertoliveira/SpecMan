# Protocolo de Delegação para Subagentes (`spec-man`)

> **Regra de ouro:** **NUNCA** use um agente genérico. Cada etapa do fluxo deve ser executada pelo **subagente nomeado `specman-<role>`** (definições geradas em `.claude/agents/<id>.md`, `.agents/agents/<id>.md` e `.specman/_config/subagents.json`). **Somente o `specman-product-manager` (PM) invoca subagentes.** Os demais papéis não têm ferramenta de delegação e devolvem artefatos + `HANDOFF_PACKET` ao PM.

## 1. Cadeia de Handoff entre Papéis

Cada agente conhece seu `next_agents` oficial (em `src/agents/registry.ts`):
- Todo subagente devolve um bloco `HANDOFF_PACKET` ao **PM** com o `next_agent` sugerido.
- O **PM** decide o próximo passo e invoca exatamente aquele `specman-<role>` pelo ID oficial, com um contexto mínimo do papel. Especialistas não invocam outros especialistas.
- O **Orchestrator (`specman`)** mantém processo, estado e checkpoints, mas não é despachante e não tem `Task`.

```yaml
HANDOFF_PACKET:
  from_agent: specman-business-analyst
  next_agent: specman-architect
  intent_command: /feature
  autonomy_level: 2
  artifacts_ready:
    - .specman/features/<id>/intent.md
    - .specman/features/<id>/requirements.md
  kb_pillars:
    - architecture-patterns
    - security-policies
  flagged: []
  gate_required: null
  next_action: "Gerar design.md (+ Contracts + Threat Model)"
```

## 2. Capacidades do hospedeiro e isolamento
- **PM como único locutor e despachante:** todos os subagentes retornam artefatos + `HANDOFF_PACKET` para o **`specman-product-manager`**, que consolida o status, pede gates humanos e invoca o próximo agente pelo ID oficial.
- O PM delega em paralelo apenas quando cada task tiver seu próprio worktree (quando possível) e `checkParallelScopeConflicts()` retornar 0 conflitos (`files_scope` disjuntos). Em `checkpoint`, peça confirmação do usuário antes da onda paralela (salvo se já autorizada no gate `plan`); em `autopilot`, dispare automaticamente após o gate `plan`.
- Isole **`specman-qa-engineer`** (Fresh Verifier, contexto limpo) e **`specman-security-reviewer`** de quem implementou.
- **Task Loop:** o implementador executa **`Explore → Plan → Build → Verify → Commit`**; QA executa `Test` e Security Review; o PM fecha `Done`. O fluxo canônico é `explore → plan → build → verify → commit → test → review → done`.
- **Carregamento seletivo da KB:** cada subagente carrega apenas os pilares de `.specman/knowledge/` listados no seu `Cabeçalho do Agente`.
- **Contexto mínimo:** o PM entrega a cada subagente apenas artefatos, tarefa e pilares de KB necessários ao papel. Não repasse transcrições de outros agentes nem o estado global.

## 3. Tabela Oficial dos 12 Agentes (11 Core + 1 Mentor)

| ID Oficial (`subagent_type`) | Papel no Chat | Especialidade | Fases | Skill |
| :--- | :--- | :--- | :--- | :--- |
| `specman` | **Orchestrator** | Processo, estado, checkpoints & gates; sem delegação | Todas | `specman/SKILL.md` |
| `specman-product-manager` | **Product Manager** | Escopo, `Non-goals` & aceite de `intent.md` | 1 | `specman-product-manager/SKILL.md` |
| `specman-business-analyst` | **Business Analyst** | `requirements.md` & `AC-xx.y` (`GIVEN/WHEN/THEN`) | 1 | `specman-business-analyst/SKILL.md` |
| `specman-architect` | **Architect** | Discovery, `design.md`, `Contracts` & *Threat Model* | 1 e 2 | `specman-architect/SKILL.md` |
| `specman-product-designer` | **Product Designer** | Entrevista UX/UI (`ui/<Hxx>-brief.md`), tokens & protótipo | 2 *(UI)* | `specman-product-designer/SKILL.md` |
| `specman-planner` | **Delivery Planner** | `tasks.md` (`[P]`, `locked_tests`, `files_scope`) | 3 | `specman-planner/SKILL.md` |
| `specman-backend-engineer` | **Backend Engineer** | APIs, domínio, DB/migrations & *Task Loop* | 4 *(Back)* | `specman-backend-engineer/SKILL.md` |
| `specman-frontend-engineer` | **Frontend Engineer** | UI, 4 estados, WCAG AA & *Task Loop* | 4 *(Front)* | `specman-frontend-engineer/SKILL.md` |
| `specman-qa-engineer` | **QA Engineer** | Fresh Verifier, CI real, *locked tests* & `verify.md` | 5 | `specman-qa-engineer/SKILL.md` |
| `specman-security-reviewer` | **Security Reviewer** | Revisão KB + OWASP/LGPD + `FLAGGED` em `review.md` | Todas + 5 | `specman-security-reviewer/SKILL.md` |
| `specman-release-ops` | **Release & Ops Engineer** | `release.md`, smoke `/health`, incidentes, rollback & `compound-note.md` | 6 e 7 | `specman-release-ops/SKILL.md` |
| `specman-mentor` | **Learning Mentor** | `autonomy: learn` (`.specman/learn/**`) | `0 learn` | `specman-mentor/SKILL.md` |
