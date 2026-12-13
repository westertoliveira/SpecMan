<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos no chat
- `/specman` — iniciar nova demanda ou retomar de onde parou
- `/specman gate task` — padrão: pausa após cada Task (com resumo `✅`, diff recolhível e opção `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
- `/specman investigate <fluxo>` — analisa fluxo em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento (baseline + CI + QA)
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 20 agentes (Factory + Specs/Eng) em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman` ou `spec-man`:
1. Carregue `.agents/skills/specman/SKILL.md`.
2. Seja objetivo no padrão Kiro: sem rodeios, sem perguntar se quer usar o mapa atual — vá direto para o alinhamento (`[1] a/b/c` se faltar decisão) ou para o plano.

{{SDD_FLOW_POLICY}}
