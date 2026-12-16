# Passo 1 — Início Rápido de Nova Demanda (Estilo Kiro — Sem Enrolação)

> **Regra anti-verborragia:** Nunca faça discurso de boas-vindas, não explique o processo interno dos agentes e não pergunte *"deseja usar o mapa atual ou rodar sync?"*. Vá direto ao ponto.

1. **Verifique retomada automática ANTES de perguntar qualquer coisa:**
   - Cheque `active_demand` em `.specman/state.json` e escaneie `.specman/specs/` no disco (via `npx spec-man resume --json` se disponível).
   - Se houver demanda em andamento e o usuário não pediu explicitamente uma nova demanda (`nova <descrição>` ou `factory <ideia>`), **retome automaticamente** seguindo `references/step-02-resume.md`.
2. **Se NÃO houver demanda em andamento e o usuário ainda não informou a demanda (digitou apenas `/specman`):**
   - Responda em **1 única linha**:
     > `![Orchestrator](<caminho-absoluto>/.specman/assets/ghosts/inline/orchestrator.png) **Orchestrator:** Qual demanda, problema, bug ou melhoria vamos construir? (Modo: \`<mode>\` · Gate: \`<gate_mode>\`)`
3. **Assim que a demanda (ou arquivo de requisitos) for informada:**
   - **Contexto/Steering:** se `.specman/steering/` ou `.specman/context/project-soul.md` ainda não existir, acione **Detective (`specman-escavador`)** diretamente (sem pedir permissão) para mapear o projeto (`existing` ou `greenfield`). Se já existir, apenas reutilize.
   - **Pasta da feature:** crie `.specman/specs/D00X-<slug-curto>/` (ou `F00X-<slug-curto>/` no modo `factory`), salve `active_demand` em `.specman/state.json` e registre em `timeline.jsonl`.
   - **Escavação Progressiva de Módulo (projetos existentes grandes):** se a demanda apontar para um módulo específico sem `.specman/steering/modules/<modulo>.md` atualizado, acione **Detective (`specman-escavador`)** para mapear e documentar **apenas aquele módulo** antes do `design.md`.
   - **No modo `factory`:** acione primeiro `specman-market` (`evidence.md`), `specman-po-product` (`business-case.md`) e `specman-cto` (`cto-blueprint.md`), depois siga para o Arquiteto.
   - **No modo `learn` (SpecLearn):** delegue diretamente para `speclearn/SKILL.md` (Mentor Professor), sem exigir Jira/GitFlow, entregando o Roadmap em Fases (anti-overengineering) e a Fase 1 completa no chat e em `.specman/learn/phases/phase-01/guide.md`.
   - **No modo `control`:** acione **Architect (`specman-arquiteto`)** diretamente (máx. 2–3 perguntas curtas `[1] a / b / c` apenas se houver decisão real em aberto).
