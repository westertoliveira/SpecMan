<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos Rápidos (`lite` | `control` + `learn`)
- `/specman` — **SpecMan (`lite` / `control`):** desenvolvimento com IA guiado por specs em código existente
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **SpecLearn (`learn`):** aprendizado guiado progressivo por fases (projeto, tema, tecnologia ou demanda)
- `/specman mode control|learn` — alterna entre `control` e `learn` a qualquer momento
- `/specman gate task` — padrão: pausa após cada Task (resumo `✅`, diff recolhível e `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até o PR final
- `/specman investigate <fluxo>` — analisa fluxo em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento
- `/specman pr-status` — checa CI remoto e comentários no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explicação simples dos 10 agentes, 7 fases e modos (`lite`, `control`, `learn`)

## Instrução de Execução
1. Carregue `.claude/skills/specman/SKILL.md` (ou diretamente `.claude/skills/specman-mentor/SKILL.md` para `/speclearn`).
2. Seja objetivo no padrão Kiro: sem conversa fiada, perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, e avance direto para os gates ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
