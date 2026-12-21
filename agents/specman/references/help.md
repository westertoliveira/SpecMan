# Guia Rápido do Spec-Man (12 Agentes · 7 Fases · 3 Mecanismos)

Apresente este resumo em linguagem simples sempre que o usuário digitar `/specman help` ou `/specman ajuda` (sem alterar arquivos):

## Os 12 Agentes (11 Core + 1 Mentor)
1. **Orchestrator (`specman`):** coordena o fluxo, ondas paralelas, checkpoints ao fim de cada task, `board.md`/`HISTORY.md`, gates humanos e escalonamentos.
2. **Architect (`specman-architect`):** **Fases 1 e 2** — Discovery, Reverse-Engineering, `requirements.md`, `design.md` (+ Threat Model) e planos de refactor/upgrade.
3. **Designer (`specman-product-designer`):** **Fase 2 (UI)** — fluxos UX, 4 estados, acessibilidade WCAG AA, Design System e protótipo clicável.
4. **Planner (`specman-planner`):** **Fase 3** — fatia em `Épicos → Histórias → Tasks ≤30min → Subtasks` com `files_scope` e dependências.
5. **Backend Dev (`specman-backend-engineer`):** **Fase 4 (Back)** — APIs, domínio, migrations reversíveis e debug/RCA com teste de regressão.
6. **Frontend Dev (`specman-frontend-engineer`):** **Fase 4 (Front)** — interfaces, 4 estados, a11y e testes UI.
7. **QA & CI (`specman-qa-engineer`):** **Fase 5** — roda lint/typecheck/build/testes reais, valida 100% dos ACs, bordas e regressão.
8. **Reviewer & Security (`specman-security-reviewer`):** **Mecanismo 2 (todas as fases) + Fase 5** — revisa TODO artefato contra a Base de Conhecimento (`.specman/knowledge/`), audita OWASP/LGPD e prepara o PR.
9. **Ops & Release (`specman-release-ops`):** **Fases 6 e 7** — empacotamento, deploy, smoke test `/health`, monitoramento, incidentes e rollback (`git revert`).
10. **Mentor (`specman-mentor`):** **Modo `/speclearn`** — ensina projetos, replicação (`--from`), casos de uso, temas e tecnologias de forma didática e ilustrativa sem editar o código do aluno.

## As 7 Fases + 3 Mecanismos
`1. Requirements & Analysis` → `2. Design & Architecture` → `3. Planning & Decomposition` → `4. Implementation & Build` → `5. Test & Verification` → `6. Deployment & Release` → `7. Operations & Maintenance`

- **Mecanismo 1 (Base de Conhecimento):** `.specman/knowledge/` (7 pilares carregados antes de cada tarefa; novas decisões via `specman kb propose` + aprovação humana `specman kb approve`).
- **Mecanismo 2 (Revisão contra KB):** todo artefato é revisado antes da entrega com limite de tentativas (`max_review_cycles`).
- **Mecanismo 3 (Escalonamento Humano):** limite de falhas, ambiguidades e atividades de risco (`payment`, `auth`, `pii`, `db_migration`, `pr_merge`, `deploy`, `rollback`, `kb_update`) escalam para decisão humana.


## Refinamento e fluxo
- `specman refine suggest|create|approve|waive` — refinamentos por aspecto; humano aprova/dispensa bloqueante em TTY.
- `specman spec workspace` — workspace visual offline (projeção; fonte é `.specman/`).
- `specman flow advance <task> <etapa> --evidence "..."` — explore→plan→build→verify→test→review→done com evidência.
- Modos: `control` (trilha `lite` ou `control`) e `learn` combinável; `autopilot` é ritmo de gates.
