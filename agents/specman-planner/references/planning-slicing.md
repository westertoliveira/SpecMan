# Playbook: Planning e Fatiamento de Tasks (`tasks.md` + `backlog.json`)

## Regras de Fatiamento
1. **Tasks verticais ≤ 30 min:** cada task entrega valor testável e fecha um conjunto claro de `AC-xx.y`.
2. **`files_scope` rigoroso:** liste os arquivos exatos (ou globs mínimos) que a task pode tocar — **incluindo os arquivos de teste**. Isso garante paralelismo sem conflito e aprovação no `validate --diff`.
3. **Especialidade (`specialty`):** classifique cada task como `backend`, `frontend` ou `fullstack` (migrations/schema/deploy entram em `backend` com flag `db_migration` ou `release` quando aplicável).
4. **Grafo de dependências acíclico (`depends_on`):** valide que não existe ciclo e maximize tasks independentes para ondas paralelas.
5. **Gate humano obrigatório:** rode `npx @wester.toliveira/spec-man validate --phase tasks` e devolva ao PM para abrir o **👤 gate `plan`** (`npx @wester.toliveira/spec-man gate approve plan`). O Planner não invoca outros papéis; nunca marque `approved: true` por conta própria.
