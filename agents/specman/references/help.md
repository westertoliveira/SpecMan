# Guia Rápido do Spec-Man (12 Agentes · 7 Fases · 3 Mecanismos)

Apresente este resumo em linguagem simples sempre que o usuário digitar `/specman help` ou `/specman ajuda` (sem alterar arquivos):

## Os 12 Agentes (11 Core + 1 Mentor)
1. **Orchestrator (`specman`):** mantém processo, estado, ondas, checkpoints, `board.md`/`HISTORY.md` e conduz gates e escalonamentos. Não delega.
2. **Product Manager (`specman-product-manager`):** único locutor e único despachante; abre a demanda, aciona os papéis, apresenta gates humanos e consolida a entrega.
3. **Business Analyst (`specman-business-analyst`):** `requirements.md` com critérios `AC-xx.y` testáveis e sem ambiguidade; em projeto novo participa da descoberta, entrevistas e tradeoffs.
4. **Architect (`specman-architect`):** Discovery, Reverse-Engineering, `design.md`, contratos, Threat Model e planos de refactor/upgrade.
5. **Product Designer (`specman-product-designer`):** protótipos leves de validação, fluxos UX, 4 estados, WCAG AA, Design System e protótipo clicável.
6. **Delivery Planner (`specman-planner`):** fatia em Épicos → Histórias → Tasks → Subtasks com `files_scope`, dependências e critérios.
7. **Backend Dev (`specman-backend-engineer`):** APIs, domínio, migrations reversíveis e debug/RCA com teste de regressão.
8. **Frontend Dev (`specman-frontend-engineer`):** interfaces, 4 estados, a11y e testes UI.
9. **QA & CI (`specman-qa-engineer`):** Fresh Verifier; roda lint/typecheck/build/testes reais e valida 100% dos ACs.
10. **Reviewer & Security (`specman-security-reviewer`):** revisa artefatos contra a KB, audita OWASP/LGPD e prepara o PR.
11. **Ops & Release (`specman-release-ops`):** empacotamento, deploy, smoke test `/health`, monitoramento, incidentes e rollback.
12. **Mentor (`specman-mentor`):** Modo `/speclearn`; ensina projetos, replicação, temas e tecnologias sem editar o código do aluno.

## As 7 Fases + Discovery + 3 Mecanismos
- **Pré-fase de projeto novo:** **Product Discovery** — enquadramento, ciclos de pesquisa/tradeoffs/protótipos, revisão humana e `product_plan` aprovado.
- **SDLC:** `1. Requirements & Analysis` → `2. Design & Architecture` → `3. Planning & Decomposition` → `4. Implementation & Build` → `5. Test & Verification` → `6. Deployment & Release` → `7. Operations & Maintenance`.

- **Mecanismo 1 (Base de Conhecimento):** `.specman/knowledge/` (7 pilares; novas decisões via `specman kb propose` + aprovação humana).
- **Mecanismo 2 (Revisão contra KB):** todo artefato é revisado antes da entrega com limite `max_review_cycles`; o contador escala para humano no limite.
- **Mecanismo 3 (Escalonamento Humano):** limite de falhas, ambiguidades e atividades de risco (`payment`, `auth`, `pii`, `db_migration`, `pr_merge`, `deploy`, `rollback`, `kb_update`) escalam para decisão humana.

## Fluxo e delegação
- **Somente o PM** invoca subagentes. Os demais papéis retornam artefatos + `HANDOFF_PACKET` ao PM.
- Cada papel recebe **sessão/contexto próprio** e somente o necessário: objetivo, artefatos de entrada, KB e restrições. Sem transcrições ou estado global de outros papéis.
- **Task Loop:** `explore → plan → build → verify → commit → test → review → done`. Implementador faz até commit; QA faz test; Security faz review; PM fecha done.
- **Gates humanos:** `discovery_brief`, `discovery_review`, `product_plan`, `spec`, `plan`, `task`, `pr_merge`, `deploy` e condicionais. Aprovar/waivar exige ação humana; agentes não aprovam.
- **Autonomia (0–3):** `0 learn`, `1 supervised`, `2 checkpoint` (padrão), `3 autopilot`.

## Refinamento e operação
- `specman review record <artefato> --verdict APPROVED|REJECTED --finding "..."` — ciclos de revisão e escalonamento.
- `specman refine suggest|create|approve|waive` — refinamentos por aspecto; humano aprova/dispensa bloqueante em TTY.
- `specman spec workspace` — workspace visual offline (projeção; fonte é `.specman/`).
- `specman flow advance <task> <etapa> --actor <papel> --evidence "..."` — evidência por task, com papel autorizado.
- Modos: `control` (trilha `lite` ou `control`) e `learn`; `autopilot` é ritmo de gates.
