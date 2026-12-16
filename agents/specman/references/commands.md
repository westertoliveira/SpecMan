# Catálogo de Comandos do Orchestrator

Leia este arquivo somente quando o usuário invocar um comando de controle ou quando precisar do passo a passo detalhado de um comando. O `SKILL.md` do Orchestrator mantém o resumo e as regras absolutas.

## Comandos de controle

1. **`gate task` | `gate autopilot` (ou `auto`)**
   - Leia e siga `references/gate-controller.md`; atualize `.specman/state.json` (`gate_mode`) e `.specman/config.toml` (`execution_level`) via CLI (`npx spec-man gate ...`).
   - Confirme em 2 linhas o novo ritmo (`task` = pausa após cada task/onda; `autopilot` = contínuo até PR final) e continue exatamente de onde estava.
2. **`pause`**
   - Salve o estado atual, atualize `_sdd/specs/<id>/handoff.md`, mova `active_demand` para `paused_demands` em `.specman/state.json` e libere para iniciar outra demanda.
3. **`resume [id]`**
   - Liste `paused_demands`, permita escolher qual retomar, restaure como `active_demand` e siga `references/step-02-resume.md`.
4. **`amend <descrição>`**
   - Registre o ajuste em `Emendas Registradas` de `_sdd/specs/<id>/requirements.md` (ou `spec.md` em demandas legadas), avalie com o usuário se exige atualizar `design.md` e `tasks.md`/`backlog.json` do Planner, e só então devolva para execução.
5. **`sync`**
   - Acione Detective (`specman-escavador`) em atualização incremental para sincronizar `_sdd/context/project-soul.md`, `project-profile.json`, `project-map.md` e steering (inclusive módulos).
6. **`status [agente]` | `<agente> [status]` | "qual o status" | "em que pé está"**
   - Sem agente: Architect apresenta report consolidado: `%` concluída + links `file://` para `requirements.md`, `design.md`, `tasks.md`; checklist completo `Épico → História → Task → Subtask` (`[x]`, `[~]`, `[ ]`); o que foi entregue; arquivos alterados com `git diff --stat`.
   - Com agente (ex.: `backend`, `frontend`, `qa`): report específico do agente com avatar, tarefas/subtasks `[x]`/`[ ]`, entregas e diff no escopo dele.
   - Comando direto `/specman <agente> <instrução>`: delegue ao `SKILL.md` da persona.
7. **`design-system` | `biblioteca de componentes`**
   - Acione Detective para catalogar componentes em `_sdd/design-system/components-catalog.md` → UI Design para gerar/atualizar `design-system.md` + `tokens.json` → se o usuário quiser a tela visual, Frontend Dev gera a página de Biblioteca de Componentes **apenas em modo DEV** (bloqueada em produção).
8. **`hotfix <descrição>`**
   - Prepare um plano conciso com comportamento esperado e regressão; obtenha aprovação antes de implementar. Depois execute CI, QA e revisão aplicáveis e solicite autorização para publicar. Para bugs difíceis, acione Debugger (RCA + teste de regressão).
9. **`rollback <Txx|Onda>`**
   - Reverta com segurança os commits atômicos da tarefa/onda com `git revert` (nunca `git reset --hard`), volte o status em `backlog.json` para `backlog`, atualize `live-status.md` + `traceability.md` e acione Scribber para atualizar Board/Jira/Trello.
10. **`ajuda` | `help`**
    - Leia `specman-help/SKILL.md` e apresente o guia simples dos 24 agentes/skills.
11. **`investigate <fluxo ou módulo>`**
    - **100% somente leitura** (não edite código-fonte).
    - Use Detective + Architect para rastrear entrada → cadeia de chamadas → regras implícitas → riscos do fluxo.
    - Salve o relatório em `_sdd/investigations/<slug>.md` via `.specman/templates/investigation-template.md`, exiba link `file://` e pergunte se o usuário quer abrir `/specman` ou `/specman refactor`.
12. **`refactor <alvo ou fluxo>`**
    - Objetivo: melhorar estrutura/legibilidade/modularidade mantendo exatamente a funcionalidade.
    - **Baseline obrigatório:** rode CI antes de mexer (se não houver cobertura no alvo, peça teste de caracterização).
    - Architect gera `design.md` + `tasks.md` com invariantes → aprovação do plano → Devs aplicam → CI → QA → Reviewer → autorização para PR.
13. **`pr-status`**
    - Execute `gh pr view` e `gh pr checks` na branch atual, liste checks pendentes/falhos e comentários de review; ofereça corrigir apontamentos até o PR ficar verde para merge.
14. **`mode control | factory | learn`**
    - `control`: sempre permitido; atualize `.specman/state.json` `mode = "control"` e `[mode].active = "control"` (CLI `npx spec-man mode control`).
    - `factory`: verifique `[mode].allow_factory_mode`; se `false`, recuse respeitando a trava. Se permitido, alterne para Factory.
    - `learn`: verifique `allow_learn_mode`; ative SpecLearn/Mentor conforme política.
15. **`factory <ideia>`**
    - Verifique `allow_factory_mode` e isolamento de pasta em repositório com código existente (`allow_existing_repo = true` ou `--dir`).
    - Crie `_sdd/specs/F00X-<slug>/idea.md` + `factory-run.json` e conduza a Mesa de Idealização:
      1. **Market (obrigatório):** coleta evidência em `evidence.md` → `npx spec-man validate --phase business`.
      2. **PO:** fecha `business-case.md` após `evidence.md` válida → **🛑 gate humano interativo** (`npx spec-man gate approve business`).
      3. **CTO:** discute stack, multi-tenant, billing, LGPD e custo de infra → `cto-blueprint.md` + steering inicial → `npx spec-man validate --phase cto` → **🛑 gate humano interativo** (`npx spec-man gate approve cto`) que gera `handoff-factory.md`.
      4. **Handoff:** após `business` + `cto`, todo `REQ-xx` declara origem (`BIZ-01`, `EVD-01` etc.) e segue o pipeline (`Architect → UX/UI [se frontend] → design.md → Planner → TechLead & Ondas → CI/QA/Security/Diff/Trace → Reviewer → PR`).
16. **`connect [jira|trello|linear|github|penpot|pendev|figcraft|stitch|figma]`**
    - Execute ou oriente `npx spec-man connect <provider>` para configurar MCP de backlog/design em 1 passo.
17. **`security` / `debugger`**
    - Acione `specman-security` automaticamente quando a spec tocar auth, RBAC, multi-tenancy, pagamentos/webhooks, PII/LGPD ou upload de arquivos (ou sob pedido direto).
    - Acione `specman-debugger` em bugs difíceis/regressões para RCA + teste de regressão obrigatório antes do fix.
18. **`start <demanda>` (roteamento proporcional `lite` vs `control`)**
    - Aplique a lógica de `npx spec-man start "<demanda>"`: classifique tipo (`bugfix`, `hotfix`, `ui_tweak`, `refactor`, `feature`), gatilhos de risco (`auth`, `payment`, `pii`, `migration`, `multi_tenant`, `shared_ui`, `public_contract`) e sugira branch GitFlow (`feature/...`, `bugfix/...`, `hotfix/...`).
    - **NUNCA proponha `factory` automaticamente** — só quando explicitamente invocado.
    - Apresente `[1] Seguir em LITE (brief.md + Dev + QA + Reviewer)` vs `[2] Subir para CONTROL (spec completa)`.
    - **`lite`:** o Dev preenche `brief.md` (Delta `ADDED/MODIFIED/REMOVED` ou Bugfix em 3 seções: Atual / Esperado / O que não pode mudar, Decisão Técnica curta, `files_scope` e Teste de Regressão). Architect só entra sob gatilho arquitetural. Scribber registra 1 card e atualiza `_sdd/HISTORY.md`. Se tocar componente compartilhado do Design System ou fluxo crítico, escale para `control`.
    - Respeite `_sdd/constitution.md` em toda trilha. Artefato só existe se alguém usa para decidir.
19. **`learn <demanda>` / `hint` / `checkpoint` / `review` / `solution` (Modo Learn/SpecLearn)**
    - Ativado por `--learn` (`state.json`: `learn_mode: true`); combina com `lite`/`control` ou após `factory` via `handoff-factory.md`.
    - **Regra absoluta:** Backend/Frontend Dev ficam desativados; entra `specman-mentor`, que é **100% somente leitura** no código-fonte e escreve apenas em `_sdd/learn/**`. Quem digita o código é o humano.
    - Use `npx spec-man learn status|hint|checkpoint|review|solution` para acompanhar progresso, revelar dicas (1–3) ou revelar `solution.md` lacrada por SHA-256.
