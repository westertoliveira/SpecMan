<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos Rápidos (3 Modos)
- `/specman` — **Modo 1 (SpecMan):** desenvolvimento com IA guiado por specs (`lite` / `control`)
- `/specman-factory <ideia>` — **Modo 2 (SpecMan Factory):** idealização e desenvolvimento de produtos com IA (`Market → PO → CTO → SpecMan`)
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **Modo 3 (SpecLearn):** aprendizado guiado progressivo por fases (projeto, tema, tecnologia ou demanda)
- `/specman mode control|factory|learn` — alterna entre os 3 modos a qualquer momento
- `/specman gate task` — padrão: pausa após cada Task (resumo `✅`, diff recolhível e `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até o PR final
- `/specman investigate <fluxo>` — analisa fluxo em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento
- `/specman pr-status` — checa CI remoto e comentários no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explicação simples dos 3 modos e dos agentes

## Instrução de Execução
Quando o usuário chamar `/specman`, `/specman-factory`, `/speclearn` ou `/specman --learn`:
1. Carregue `.claude/skills/specman/SKILL.md` (ou diretamente `specman-factory/SKILL.md` / `speclearn/SKILL.md`).
2. Seja objetivo no padrão Kiro: sem conversa fiada, perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, e avance direto para os gates ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
