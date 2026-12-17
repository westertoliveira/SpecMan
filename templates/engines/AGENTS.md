<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos no chat (`lite` | `control` + `learn`)
- `/specman` — **SpecMan (`lite` / `control`):** iniciar demanda ou retomar desenvolvimento guiado por specs em código existente
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **SpecLearn (`learn`):** aprendizado guiado progressivo por fases (projeto, tema, tecnologia ou demanda)
- `/specman mode control|learn` — alterna entre `control` e `learn` a qualquer momento
- `/specman gate task` — padrão: pausa após cada Task (com resumo `✅`, diff recolhível e opção `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
- `/specman investigate <fluxo>` — reverse-engineering em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento (baseline + QA & CI)
- `/specman upgrade <stack>` — planeja e executa upgrade de stack/tecnologia com breaking changes e rollback
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 10 agentes, as 7 fases do SDLC e os modos (`lite`, `control`, `learn`) em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman`, `/speclearn` ou `/specman --learn`:
1. Carregue `.agents/skills/specman/SKILL.md` (ou diretamente `.agents/skills/specman-mentor/SKILL.md` para `/speclearn`).
2. Seja objetivo no padrão Kiro: sem rodeios, sem perguntar se quer usar o mapa atual — vá direto para o alinhamento (`[1] a/b/c` se faltar decisão), para o plano ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
