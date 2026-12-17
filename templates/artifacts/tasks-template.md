# Tasks — {{DEMAND_ID}}: {{TITLE}}

> **Modo de Gate:** `{{GATE_MODE}}` (`task` = pausa por tarefa | `autopilot` = só para no PR final)
> **Legenda:** `[ ]` Pendente · `[-]` Em progresso · `[x]` Implementação concluída · `[!]` Bloqueado. QA e entrega são acompanhados separadamente.
> **Sincronizado pelo Orchestrator:** `tasks.md` em tempo real · Trello/Jira nos checkpoints (`{{PROVIDER}}`)

## Progresso Geral
- **Requisitos cobertos:** `REQ-01`, `REQ-02`
- **Status:** `0 / N tasks` · `0 / M subtasks`

---

## Onda 1 — Épico E01 → História H01 (Execução Paralela sem Conflito)

- [ ] **Task 1 (T01): [Nome da funcionalidade única]** · `Backend Dev` · `Card: -`
  - **Objetivo:** O que passa a existir e funcionar ao concluir esta task.
  - **Requirements:** `REQ-01` (`AC-01.1`, `AC-01.2`) · **Design:** `design.md#5-contratos-de-api--backend`
  - **Escopo de arquivos:** `src/...`
  - **Implementação (Subtasks):**
    - [ ] `ST01.1` Implementar camada principal espelhando arquivo-modelo
    - [ ] `ST01.2` Cobrir validações, regras e casos de borda
  - **Testes:** Unitários e de integração validando cenário feliz e erros esperados.
  - **Demo:** Como testar na prática que funcionou (ex.: `POST /recurso` retorna `201`; chamada sem token retorna `401`).
  - **Entrega (`✅ O que foi construído`):** *(resumo agrupado com `✅` + regras atendidas + `git diff --stat` + commit)*

## Onda 2 — após T01

- [ ] **Task 2 (T02): [Nome da funcionalidade única]** · `Frontend Dev` · `depends_on: [T01]` · `Card: -`
  - **Objetivo:** O que a tela/fluxo passa a entregar ao usuário.
  - **Requirements:** `REQ-02` (`AC-02.1`) · **Design:** `design.md#6-ux--ui--frontend`
  - **Escopo de arquivos:** `src/ui/...`
  - **Implementação (Subtasks):**
    - [ ] `ST02.1` Criar componente/tela reutilizando catálogo
    - [ ] `ST02.2` Implementar estados loading, vazio, erro e sucesso e integrar API
  - **Testes:** Testes de componente e validação dos 4 estados.
  - **Demo:** Abrir tela, executar fluxo completo e confirmar atualização em tempo real.
  - **Entrega (`✅ O que foi construído`):** *(resumo agrupado com `✅` + regras atendidas + `git diff --stat` + commit)*

---

## Verificação & Entrega (CI → QA → Review humano)
- [ ] **CI (`CI / Pipeline`):** Lint + Typecheck + Build + Testes + Jenkinsfile (`🟢 PASS` / `🔴 FAIL`)
- [ ] **QA (`QA Engineer`):** Todos os `AC-xx.y` verificados + casos de borda + segurança
- [ ] **Review (`Reviewer`):** Auditoria (`requirements` + `design` + `tasks` + diff transparente) e abertura do PR
- [ ] **PR:** Link do PR + `release-notes.md`; revisão e merge cabem às pessoas responsáveis

---

## Resumo do Plano
- **Hierarquia:** `X Épico(s)` · `Y História(s)` · `Z Task(s)` · `W Subtask(s)`
- **Ordem de execução:** Onda 1 (...) → Onda 2 (...) → CI (`CI / Pipeline`) → QA (`QA Engineer`) → Review (`Reviewer`)
- **Entrega final esperada:** *(1–2 frases simples descrevendo o resultado completo funcionando)*
