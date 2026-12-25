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
- `/specman help` — explicação simples dos 12 agentes, 7 fases e modos (`lite`, `control`, `learn`)

## Instrução de Execução
1. **Entrada única pelo PM:** em `/specman`, quem assume o comando é **`specman-product-manager`** (carregue `.claude/skills/specman-product-manager/SKILL.md` + `.claude/skills/specman/SKILL.md`). Toda demanda **começa** e **termina** no PM (`delivery-summary.md`). Em `/speclearn`, carregue diretamente `.claude/skills/specman-mentor/SKILL.md`.
2. **Invocação automática de subagentes nomeados:** nunca use agente genérico. Sempre invoque via tool nativa `Task` o subagente oficial `specman-<role>` definido em `.claude/agents/<id>.md` (referência em `.specman/_config/subagents.json`):
   - Produto / abertura / fechamento → `specman-product-manager`
   - Requisitos (`AC-xx.y`) → `specman-business-analyst`
   - Arquitetura / discovery / `/debug` / `/refactor` / `/migrate` → `specman-architect`
   - UX/UI / `/design` / `/beautify` → `specman-product-designer`
   - Fatiamento (`tasks.md`, `backlog.json`) → `specman-planner`
   - Implementação → `specman-backend-engineer` / `specman-frontend-engineer`
   - Verificação independente / CI / testes → `specman-qa-engineer`
   - Revisão KB / segurança / PR → `specman-security-reviewer`
   - Deploy / incidentes / rollback → `specman-release-ops`
   - Aprendizado (`0–2`, `/speclearn`) → `specman-mentor`
3. Seja objetivo no padrão Kiro: perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, e avance direto para os gates ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
