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
- `/specman help` — explica os 12 agentes, as 7 fases do SDLC e os modos (`lite`, `control`, `learn`) em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman`, `/speclearn` ou `/specman --learn`:
1. **Entrada única pelo PM:** em `/specman`, quem assume o comando é **`specman-product-manager`** (carregue `.agents/skills/specman-product-manager/SKILL.md` + `.agents/skills/specman/SKILL.md`). Toda demanda **começa** e **termina** no PM (`delivery-summary.md`). Em `/speclearn`, carregue diretamente `.agents/skills/specman-mentor/SKILL.md`.
2. **Invocação automática de subagentes nomeados:** nunca use agente genérico. Sempre resolva o ID oficial `specman-<role>` em `.specman/_config/subagents.json` / `.agents/agents/<id>.md`. Quando o harness suportar ferramenta nativa de subagente (`Task`, `invoke_subagent`, `@specman-<role>`), **invoque diretamente** o subagente nominal ao entrar em cada fase:
   - Produto / abertura / encerramento → `specman-product-manager`
   - Requisitos (`AC-xx.y`) → `specman-business-analyst`
   - Arquitetura / discovery / `/debug` / `/refactor` / `/migrate` → `specman-architect`
   - UX/UI / `/design` / `/beautify` → `specman-product-designer`
   - Fatiamento (`tasks.md`, `backlog.json`) → `specman-planner`
   - Implementação → `specman-backend-engineer` / `specman-frontend-engineer`
   - Verificação independente / CI / testes → `specman-qa-engineer`
   - Revisão KB / segurança / PR → `specman-security-reviewer`
   - Deploy / incidentes / rollback → `specman-release-ops`
   - Aprendizado (`0–2`, `/speclearn`) → `specman-mentor`
   Use `[ACTIVE_AGENT: specman-<role>]` + `HANDOFF_PACKET` inline **apenas** se o harness não possuir subagentes nativos.
3. Seja objetivo no padrão Kiro: perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, e avance direto para os gates ou para a Fase 1 didática no SpecLearn.

{{SDD_FLOW_POLICY}}
