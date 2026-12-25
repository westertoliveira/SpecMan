<!-- spec-man -->
# spec-man

> Fluxo multiagente de desenvolvimento guiado por especificações instalado neste projeto.

## Como usar (`lite` | `control` + `learn`)

- `/specman` — **SpecMan (`lite` / `control`):** iniciar ou retomar desenvolvimento guiado por specs em código existente
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **SpecLearn (`learn`):** aprendizado guiado progressivo por fases
- `/specman mode control | learn` — alternar entre `control` e `learn` a qualquer momento
- `/specman gate task | autopilot` — ajustar o ritmo dos gates humanos a qualquer momento
- `/specman sync` — sincronizar mapa do projeto após entregas
- `/specman help` — listar e explicar os 12 agentes, as 7 fases e os modos (`lite`, `control`, `learn`)

## Comportamento ao ativar
Quando o usuário digitar `/specman`, `/speclearn` ou `/specman --learn`:
1. **Entrada única pelo PM:** em `/specman`, quem assume o comando é **`specman-product-manager`** (carregue `.agents/skills/specman-product-manager/SKILL.md` + `.agents/skills/specman/SKILL.md`). Toda demanda **começa** e **termina** no PM (`delivery-summary.md`). Em `/speclearn`, carregue diretamente `.agents/skills/specman-mentor/SKILL.md`.
2. **Invocação automática de subagentes nomeados:** nunca use agente genérico. Resolva sempre o ID oficial `specman-<role>` via `.specman/_config/subagents.json` / `.agents/agents/<id>.md`. Quando o harness suportar ferramenta nativa de subagente (`invoke_subagent`, `Task`, `@specman-<role>`), **invoque diretamente** o subagente nominal ao trocar de fase/papel. Use `[ACTIVE_AGENT: specman-<role>]` + `HANDOFF_PACKET` inline **apenas** quando não houver subagentes nativos.
3. Seja objetivo: perguntas curtas `[1] a/b/c` apenas quando houver decisão aberta, respeitando todos os gates humanos.
{{SDD_FLOW_POLICY}}
