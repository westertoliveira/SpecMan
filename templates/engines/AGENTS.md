<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos no chat (3 Modos)
- `/specman` — **Modo 1 (SpecMan):** iniciar demanda ou retomar desenvolvimento guiado por specs (`lite` / `control`)
- `/specman-factory <ideia>` — **Modo 2 (SpecMan Factory):** idealização e desenvolvimento de produtos com IA (`Market → PO → CTO → SpecMan`)
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **Modo 3 (SpecLearn):** aprendizado guiado progressivo por fases (projeto, tema, tecnologia ou demanda)
- `/specman mode control|factory|learn` — alterna entre os 3 modos a qualquer momento
- `/specman gate task` — padrão: pausa após cada Task (com resumo `✅`, diff recolhível e opção `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
- `/specman investigate <fluxo>` — analisa fluxo em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento (baseline + CI + QA)
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 3 modos e todos os agentes em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman`, `/specman-factory`, `/speclearn` ou `/specman --learn`:
1. Carregue `.agents/skills/specman/SKILL.md` (ou diretamente `.agents/skills/specman-factory/SKILL.md` / `.agents/skills/speclearn/SKILL.md`).
2. Seja objetivo no padrão Kiro: sem rodeios, sem perguntar se quer usar o mapa atual — vá direto para o alinhamento (`[1] a/b/c` se faltar decisão), para o plano ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
