# Passo 1 — Início Rápido de Nova Demanda (Estilo Kiro — Sem Enrolação)

> **Regra anti-verborragia:** Nunca faça discurso de boas-vindas, não explique o processo interno dos agentes e não pergunte *"deseja usar o mapa atual ou rodar sync?"*. Vá direto ao ponto.

1. **Verifique retomada automática ANTES de perguntar qualquer coisa:**
   - Cheque `active_demand` em `.specman/state.json` e escaneie `.specman/features/` no disco (via `npx @wester.toliveira/spec-man resume --json` se disponível).
   - Se houver demanda em andamento e o usuário não pediu explicitamente uma nova demanda (`nova <descrição>`), **retome automaticamente** seguindo `references/step-02-resume.md`.
2. **Se NÃO houver demanda em andamento e o usuário ainda não informou a demanda (digitou apenas `/specman`):**
   - Responda em **1 única linha**:
     > `![Orchestrator](<caminho-absoluto>/.specman/assets/ghosts/inline/orchestrator.png) **Orchestrator:** Qual demanda, problema, bug ou melhoria vamos construir? (Modo: \`<mode>\` · Gate: \`<gate_mode>\`)`
3. **Assim que a demanda (ou arquivo de requisitos) for informada:**
   - **Contexto/Steering:** se `.specman/steering/` ou `.specman/context/project-soul.md` ainda não existir, acione **Architect (`specman-architect`)** diretamente (sem pedir permissão) para mapear o projeto. Se já existir, apenas reutilize.
   - **Pasta da feature:** crie `.specman/features/D00X-<slug-curto>/`, salve `active_demand` em `.specman/state.json` e registre em `timeline.jsonl`.
   - **Escavação Progressiva de Módulo (projetos existentes grandes):** se a demanda apontar para um módulo específico sem `.specman/steering/modules/<modulo>.md` atualizado, acione **Architect (`specman-architect`)** para mapear e documentar **apenas aquele módulo** antes do `design.md`.
   - **No modo `learn` (SpecLearn):** delegue diretamente para `specman-mentor/SKILL.md` (Mentor Professor), sem exigir Jira/GitFlow, entregando o Roadmap em Fases (anti-overengineering) e a Fase 1 completa no chat e em `.specman/learn/phases/phase-01/guide.md`.
   - **No modo `control`:** acione **Architect (`specman-architect`)** diretamente para conduzir o alinhamento das decisões reais em aberto (`[1] a / b / c`, até 5–8 perguntas objetivas cobrindo regras, dados, permissões, edge cases e UI/UX) antes de fechar `requirements.md`.
