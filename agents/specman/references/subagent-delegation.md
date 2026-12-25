# Protocolo de Delegação Real para Subagentes (`spec-man` v6)

> **Regra de ouro:** **NUNCA** invoque um subagente genérico sem ID/papel oficial. Cada etapa do fluxo deve ser executada pelo **subagente nomeado `specman-<role>`** (definições geradas em `.claude/agents/<id>.md`, `.agents/agents/<id>.md` e `.specman/_config/subagents.json`).

## 1. Cadeia de Handoff entre Papéis

Cada agente conhece seu `next_agents` oficial (em `src/agents/registry.ts`):
- **Se o hospedeiro permitir delegação direta entre subagentes:** invoque diretamente o próximo `specman-<role>` pelo ID oficial.
- **Se o hospedeiro permitir apenas 1 nível (orquestrador → subagente):** retorne um bloco `HANDOFF_PACKET` e o **Orchestrator (`specman`)** é obrigado a invocar exatamente aquele `next_agent` pelo ID oficial.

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
- **PM como único locutor:** todos os subagentes retornam artefatos + `HANDOFF_PACKET` para o **`specman-product-manager`**, que consolida o status, pede gates humanos e dispara o próximo agente (diretamente via `Task` ou via `specman` como roteador interno).
- Delegue em paralelo apenas quando o hospedeiro permitir, cada task tiver seu próprio worktree (quando possível) e `checkParallelScopeConflicts()` retornar 0 conflitos (`files_scope` disjuntos). Em `checkpoint`, peça confirmação do usuário antes da onda paralela (salvo se já autorizada no gate `plan`); em `autopilot`, dispare automaticamente após o gate `plan`.
- Isole **`specman-qa-engineer`** (Fresh Verifier, contexto limpo) e **`specman-security-reviewer`** de quem implementou.
- **Session Loop (Fase 4):** todo agente implementador executa **`Explore (somente leitura) → Plan (sem edições) → Implement (files_scope + locked_tests) → Verify (até passar ou max_retries) → Commit`**.
- **Carregamento seletivo da KB:** cada subagente carrega apenas os pilares de `.specman/knowledge/` listados no seu `Cabeçalho do Agente`.

## 3. Tabela Oficial dos 12 Agentes (11 Core + 1 Mentor)

| ID Oficial (`subagent_type`) | Papel no Chat | Especialidade | Fases | Skill |
| :--- | :--- | :--- | :--- | :--- |
| `specman` | **Orchestrator** | Roteamento `/intent`, loops, ondas, checkpoints & gates | Todas | `specman/SKILL.md` |
| `specman-product-manager` | **Product Manager** | Escopo, `Non-goals` & aceite de `intent.md` | 1 | `specman-product-manager/SKILL.md` |
| `specman-business-analyst` | **Business Analyst** | `requirements.md` & `AC-xx.y` (`GIVEN/WHEN/THEN`) | 1 | `specman-business-analyst/SKILL.md` |
| `specman-architect` | **Architect** | Discovery, `design.md`, `Contracts` & *Threat Model* | 1 e 2 | `specman-architect/SKILL.md` |
| `specman-product-designer` | **Product Designer** | Entrevista UX/UI (`ui/<Hxx>-brief.md`), tokens & protótipo | 2 *(UI)* | `specman-product-designer/SKILL.md` |
| `specman-planner` | **Delivery Planner** | `tasks.md` (`[P]`, `locked_tests`, `files_scope`) | 3 | `specman-planner/SKILL.md` |
| `specman-backend-engineer` | **Backend Engineer** | APIs, domínio, DB/migrations & *Session Loop* | 4 *(Back)* | `specman-backend-engineer/SKILL.md` |
| `specman-frontend-engineer` | **Frontend Engineer** | UI, 4 estados, WCAG AA & *Session Loop* | 4 *(Front)* | `specman-frontend-engineer/SKILL.md` |
| `specman-qa-engineer` | **QA Engineer** | Fresh Verifier, CI real, *locked tests* & `verify.md` | 5 | `specman-qa-engineer/SKILL.md` |
| `specman-security-reviewer` | **Security Reviewer** | Revisão KB + OWASP/LGPD + `FLAGGED` em `review.md` | Todas + 5 | `specman-security-reviewer/SKILL.md` |
| `specman-release-ops` | **Release & Ops Engineer** | `release.md`, smoke `/health`, incidentes, rollback & `compound-note.md` | 6 e 7 | `specman-release-ops/SKILL.md` |
| `specman-mentor` | **Learning Mentor** | `autonomy: learn` (`.specman/learn/**`) | `0 learn` | `specman-mentor/SKILL.md` |
