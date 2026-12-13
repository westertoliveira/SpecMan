<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos Rápidos
- `/specman` — iniciar nova demanda ou retomar de onde parou
- `/specman gate task` — padrão: pausa após cada Task (resumo `✅`, diff recolhível e `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até o PR final
- `/specman investigate <fluxo>` — analisa fluxo em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento
- `/specman pr-status` — checa CI remoto e comentários no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explicação simples dos agentes e modos

## Instrução de Execução
Quando o usuário chamar `/specman`, `specman` ou `Spec-Man`:
1. Carregue `.claude/skills/specman/SKILL.md` (ou `.agents/skills/specman/SKILL.md`).
2. Seja objetivo no padrão Kiro: sem conversa fiada, perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, e avance direto para os gates.

{{SDD_FLOW_POLICY}}
