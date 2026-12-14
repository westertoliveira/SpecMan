<!-- spec-man -->
# spec-man

> Fluxo multiagente de desenvolvimento guiado por especificações instalado neste projeto.

## Como usar (3 Modos)

- `/specman` — **Modo 1 (SpecMan):** iniciar ou retomar desenvolvimento guiado por specs (`lite` / `control`)
- `/specman-factory <ideia>` — **Modo 2 (SpecMan Factory):** idealização e desenvolvimento de produtos com IA
- `/speclearn <assunto>` (ou `/specman --learn <assunto>`) — **Modo 3 (SpecLearn):** aprendizado guiado progressivo por fases
- `/specman mode control | factory | learn` — alternar entre os 3 modos a qualquer momento
- `/specman gate task | autopilot` — ajustar o ritmo dos gates humanos a qualquer momento
- `/specman sync` — sincronizar mapa do projeto após entregas
- `/specman help` — listar e explicar os 3 modos e todos os agentes

## Comportamento ao ativar

Ao receber `/specman`, `/specman-factory`, `/speclearn` ou `/specman --learn`, leia `.agents/skills/specman/SKILL.md` (ou a skill específica do modo) na íntegra e siga todas as etapas e gates humanos.

{{SDD_FLOW_POLICY}}
