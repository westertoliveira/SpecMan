# Retomada Automática da Demanda

Sempre que `/specman` for ativado com uma demanda em andamento (`active_demand` em `.specman/state.json` ou pasta com artefatos pendentes em `.specman/specs/`):

1. **Detecção automática do estágio físico no disco:**
   - Leia `.specman/state.json`, `.specman/specs/<id>/handoff.md`, `factory-run.json` (se modo `factory`), `business-case.md`, `cto-blueprint.md`, `requirements.md`, `design.md`, `tasks.md`, `backlog.json` e `release-report.md` (ou rode `npx spec-man resume --json`).
   - Compare os registros e informe eventuais divergências; a presença de um arquivo não comprova aprovação ou conclusão.
2. **Mostre um resumo ultra-compacto (3 linhas) e já avance para a próxima etapa:**
   - Linha 1: `Retomando automaticamente <id> (modo: <mode> · estágio: <stage>)`
   - Linha 2: Progresso atual (`X/Y tasks concluídas`, bloqueios se houver)
   - Linha 3: Próxima ação imediata *(+ dica curta: "digite `pause` ou `nova <demanda>` para trocar")*
3. **Sequência de retomada sem repetir trabalho concluído:**
   - Em modo `learn` (SpecLearn): leia `.specman/learn/progress.json`, `.specman/learn/roadmap.md` e `.specman/learn/phases/phase-XX/guide.md` e continue exatamente da fase/lição atual (ou avance com `speclearn phase next` se o checkpoint da fase atual já passou).
   - Em modo `factory`: se faltar `business-case.md` → `specman-po-product`; se faltar `cto-blueprint.md` → `specman-cto`.
   - Se faltarem `requirements.md`, `design.md` (incluindo escavação do módulo alvo se faltante) ou `tasks.md`, gere os artefatos ausentes.
   - Se o plano (`tasks.md`) não estiver aprovado (em modo `control` ou `factory` `supervised`), apresente-o para aprovação + ofereça conexão Jira/Trello/Linear/GitHub (`npx spec-man connect`).
   - Se houver tarefas pendentes ou interrompidas, retome da primeira tarefa pronta no último estado confirmado.
   - Depois da implementação, execute CI, QA, `npx spec-man validate --diff` e Reviewer; em modo finalize com `specman-release` (Docker + smoke test real).
   - Em modo `control`, solicite autorização antes de push ou abertura de PR; nunca aprove o próprio PR nem faça merge em `main` ou `develop`.
