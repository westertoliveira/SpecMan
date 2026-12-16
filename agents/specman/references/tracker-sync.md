# Adaptadores do Scribber (Jira, Trello, GitHub, Linear e Board Local)

## Mapeamento de Hierarquia

| `spec-man` | Jira | Trello | GitHub Issues / Projects | Linear |
| :--- | :--- | :--- | :--- | :--- |
| **Épico (`E01`)** | Issue Type `Epic` | Lista ou Label `E01` | Milestone / Label `epic:E01` | Project / Milestone |
| **História (`H01`)** | Issue Type `Story` (vinculada ao Epic) | Card principal | Issue pai (com tasklist) | Issue pai |
| **Tarefa (`T01`)** | `Task` ou `Sub-task` | Card ou Checklist item | Sub-issue / Item da tasklist | Sub-issue |
| **Subtarefa (`ST01.1`)** | Checklist / descrição da tarefa | Item de Checklist no Card | Checkbox `- [ ]` no corpo | Checkbox no corpo |

## Mapeamento de Status (Épicos, Histórias e Tarefas)

| `backlog.json` | Coluna / Status nos Quadros (Jira, Trello, GH, Linear, `board.md`) | Quando entra |
| :--- | :--- | :--- |
| `backlog` | **Backlog** | Planejado pelo **Planner** |
| `specification` | **Especificação** *(desenhado pelo Arquiteto)* | Spec criada/aprovada pelo **Architect** |
| `in_progress` | **Em Progresso** | Agentes (**UX Design/UI Design/DB Specialist/Backend Dev / Frontend Dev**) trabalhando |
| `ready_for_test` | **Pronto para Testes** | Dev concluiu a tarefa e gerou resumo |
| `in_qa` | **QA** | **QA Engineer** validando + **CI / Pipeline (CI/Jenkins)** |
| `in_review` | **Review** | **Reviewer (Reviewer Senior)** auditando |
| `pr_open` | **PR Aberto** | Pull Request criado no GitHub aguardando merge |
| `done` | **Concluído** | Merge aprovado e entregue |
| `blocked` | **Bloqueado** | Falha em QA/CI/Jenkins ou aguardando decisão humana |

## Atribuição de Dono e Agentes por Plataforma

| Plataforma | Dono (Assignee) | Agentes que trabalham na Task |
| :--- | :--- | :--- |
| **Jira** | `assignee` = usuário autenticado do projeto (`user_name`) | Labels `agent:<persona>` + `specialty:<tipo>` + bloco *"Time de Agentes na Task"* na descrição/comentário |
| **Trello** | `idMembers` = usuário dono do board (`user_name`) | Labels por especialidade/agente + comentário de andamento |
| **GitHub Issues** | `assignees` = usuário dono autenticado | Labels `agent:<persona>`, `specialty:<tipo>` + checklist/comentário |
| **Linear** | `assigneeId` = usuário dono autenticado | Labels `agent:<persona>`, `specialty:<tipo>` + comentário |

## Regras de Segurança e Idempotência

- Antes de criar qualquer item externo, verifique se `external_id` já existe em `backlog.json`. Se existir, **atualize** em vez de duplicar.
- Nunca grave tokens ou senhas em `.specman/` ou `.specman/config.toml`.
- Se o usuário quiser conectar um MCP rapidamente, sugira executar `npx spec-man mcp add jira` ou `npx spec-man mcp add trello`.
