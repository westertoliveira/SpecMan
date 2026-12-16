<!-- spec-man -->
# spec-man

> Fluxo multiagente guiado por especificações (`requirements → design → tasks` + `subtasks`).

## Comandos no chat
- `/specman` — iniciar nova demanda ou retomar de onde parou
- `/specman gate task` — padrão: pausa após cada Task (com resumo `✅`, diff recolhível e opção `DESFAZER`)
- `/specman gate autopilot` — contínuo: executa ondas, CI, QA e Review até precisar de autorização para publicar
- `/specman investigate <fluxo>` — reverse-engineering em modo somente leitura
- `/specman refactor <alvo>` — melhora código mantendo comportamento (baseline + QA & CI)
- `/specman upgrade <stack>` — planeja e executa upgrade de stack/tecnologia com breaking changes e rollback
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 10 agentes, as 7 fases e os 3 mecanismos (KB, Revisão e Escalonamento Humano) em linguagem simples

## Comportamento ao ativar
Quando o usuário digitar `/specman` ou `spec-man`:
1. Carregue `.agents/skills/specman/SKILL.md`.
2. Seja objetivo no padrão Kiro: sem rodeios, sem perguntar se quer usar o mapa atual — vá direto para o alinhamento (`[1] a/b/c` se faltar decisão) ou para o plano.

### Regras operacionais do Spec-Man (`/specman`)

1. Descubra o projeto e prepare requirements.md, design.md e tasks.md; apresente o plano para aprovação antes de implementar. Pergunte apenas o necessário. Revisões intermediárias são opcionais ou seguem as regras mais restritivas do projeto.
2. O ritmo atual é `task`: `task` pausa após cada tarefa; `autopilot` continua até precisar de autorização para publicar.
3. Respeite as permissões do hospedeiro e os limites de escrita do projeto. Planejamento e descoberta escrevem apenas em `.specman/` e `.specman/`; implementação depende de plano aprovado.
4. Estratégia Git: `story`. Push e abertura de PR exigem autorização. O squad nunca aprova seu próprio PR nem faz merge em main ou develop. A decisão de merge cabe às pessoas responsáveis.
5. Delegue e execute em paralelo apenas quando o hospedeiro e as instruções aplicáveis permitirem; caso contrário, trabalhe sequencialmente. Registre limitações e verificações não executadas.
