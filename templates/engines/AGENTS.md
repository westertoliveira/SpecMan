<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos no chat (3 Modos)
- `/specman` — **Modo 1 (SpecMan):** iniciar demanda ou retomar desenvolvimento guiado por specs (`lite` / `control`)
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **Modo 3 (SpecLearn):** aprendizado guiado progressivo por fases (projeto, tema, tecnologia ou demanda)
- `/specman mode control|learn` — alterna entre os 3 modos a qualquer momento
- `/specman gate task` — padrão: pausa após cada Task (com resumo `✅`, diff recolhível e opção `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
- `/specman investigate <fluxo>` — reverse-engineering em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento (baseline + QA & CI)
- `/specman upgrade <stack>` — planeja e executa upgrade de stack/tecnologia com breaking changes e rollback
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 9 agentes, os 8 estágios do SDLC e os 3 modos em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman`, `/speclearn` ou `/specman --learn`:
1. Carregue `.agents/skills/specman/SKILL.md` (ou diretamente `.agents/skills/specman-mentor/SKILL.md` para `/speclearn`).
2. Seja objetivo no padrão Kiro: sem rodeios, sem perguntar se quer usar o mapa atual — vá direto para o alinhamento (`[1] a/b/c` se faltar decisão), para o plano ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
