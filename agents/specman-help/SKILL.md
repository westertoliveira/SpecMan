---
name: specman-help
description: Explica em linguagem simples e acessível os 21 agentes do Spec-Man (por papel), as trilhas lite/control/factory, o modo Learn, os ritmos task e autopilot e os comandos úteis.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Antigravity, Codex, OpenCode, Gemini CLI, Cursor e demais harnesses compatíveis com Agent Skills.
metadata:
  author: Spec-Man
  version: "2.8.0"
  framework: Spec-Man
  role: help
---

Apresente ao usuário, em **linguagem simples e direta**, os **3 modos do `Spec-Man`**, o mapa do time de agentes e os principais comandos disponíveis:

### Os 3 Modos do `Spec-Man`

1. **Modo 1 — `SpecMan` (`control` · `/specman`)**: **Fluxo de desenvolvimento com IA** — engenharia guiada por especificações (`lite` para 1 task rápida, `control` para features/risco), diffs determinísticos, gates humanos, CI/QA/Security/Reviewer/PR.
2. **Modo 2 — `SpecMan Factory` (`factory` · `/specman-factory`)**: **Fluxo de idealização e desenvolvimento de produtos com IA** — `Market (evidence.md) → PO (business-case.md) → CTO (cto-blueprint.md) → Handoff → SpecMan → Release`.
3. **Modo 3 — `SpecLearn` (`learn` / `--learn` · `/speclearn`)**: **Fluxo de aprendizado guiado com IA** — passe um **projeto, tema, tecnologia ou demanda** e aprenda em fases graduais (sem overengineering), com pré-requisitos verificáveis, árvore de pastas, código completo por arquivo, testes práticos ponta a ponta, fluxo visual, caderno de erros e evolução para próximas fases.

Alterne a qualquer momento com `npx spec-man mode control|factory|learn` (com splash e apenas os agentes envolvidos!).

### O Time do `Spec-Man` (21 Agentes + 3 Pontos de Entrada)

1. `ᗣ` **Orchestrator (`/specman`)** — Maestro do fluxo: roteia demandas, aciona cada especialista na ordem certa, guarda o progresso e conduz os gates humanos.
2. **Detective (`specman-escavador`)** — Lê o projeto (somente leitura) e gera a **Alma do Projeto** (`project-soul.md`), steering e escavação progressiva de módulos.
3. **Architect (`specman-arquiteto`)** — Transforma a demanda em `requirements.md` (EARS + checkboxes) e `design.md` (Mermaid + contratos). *(Gate humano)*
4. **Planner (`specman-planner`)** — Fatia demandas de 2+ tasks em **Épicos → Histórias → Tasks (≤ 30 min)** com `depends_on` e `files_scope`. *(Gate humano)*
5. **Scribber (`specman-scribber`)** — Atualiza `_sdd/HISTORY.md`, `board.md` e sincroniza Jira, Trello, GitHub ou Linear após cada entrega.
6. **Tech Lead (`specman-techlead`)** — Agrupa tasks sem conflito de `files_scope` em **Ondas Paralelas** e coordena a integração.
7. **UX Design (`specman-ux-design`)** — Desenha jornadas, fluxos, wireframes e estados (`Sucesso`, `Carregando`, `Vazio`, `Erro`).
8. **UI Design (`specman-ui-design`)** — Cria/estende o Design System, tokens reais e protótipo clicável/MCP. *(Gate de Design)*
9. **DB Specialist (`specman-db-specialist`)** — Modela schemas, migrations reversíveis, índices e segurança de dados. *(Gate `db_migration`)*
10. **Backend Dev (`Backend Dev #1`, `#2`...)** — Implementa APIs, regras de negócio e testes no `files_scope` (pode rodar em paralelo).
11. **Frontend Dev (`Frontend Dev #1`, `#2`...)** — Implementa telas reutilizando componentes reais e testes E2E (pode rodar em paralelo).
12. **Security (`specman-security`)** — Threat Model leve (STRIDE) e auditoria AppSec/LGPD sob gatilho de risco.
13. **Debugger (`specman-debugger`)** — Depuração científica de causa raiz (RCA) + teste de regressão obrigatório antes do fix.
14. **QA Engineer (`specman-qa`)** — Valida todos os `AC-xx.y`, casos de borda e regressão.
15. **CI / Pipeline (`specman-ci`)** — Executa lint, typecheck, build e testes registrando `ci-report.md`.
16. **Reviewer (`specman-reviewer`)** — Audita spec, diff, testes e rastreabilidade antes do PR humano.
17. **Mentor (`specman-mentor`)** — Ativo no `--learn`: escreve lessons didáticas passo a passo em `_sdd/learn/**` (nunca altera o código do aluno).
18. **Market (`specman-market`)** — *(Factory)* Evidência obrigatória (`evidence.md`) separando Fatos observados, Hipóteses e Lacunas.
19. **Product Owner (`specman-po-product`)** — *(Factory)* Oferta, posicionamento, preço ancorado, distribuição, conta simples e kill/pivot (`business-case.md`).
20. **CTO (`specman-cto`)** — *(Factory)* Arquitetura pragmática + custo e prazo de distribuição (`cto-blueprint.md` → `handoff-factory.md`).
21. **Release (`specman-release`)** — *(Factory)* Dockerfile, CI/CD, `.env.example` e smoke test `/health`.

### Controle de Ritmo (Gates) a qualquer momento

- `/specman gate task` (ou `npx spec-man gate task`) → **Padrão** (pausa após cada Task)
- `/specman gate autopilot` (ou `npx spec-man gate autopilot`) → **Contínuo** até precisar de autorização para publicar/PR

### Outros comandos úteis

- `/specman start <demanda>` — roteia entre `lite` e `control` (com `--learn` e `--from <pasta|repo>` opcionais).
- `/specman factory <ideia>` — abre a idealização (`Market → PO → CTO`) com pensamento de negócio.
- `/specman status [agente]` — report consolidado do Architect ou filtrado por agente.
- `/specman investigate <fluxo>` — investigação 100% somente leitura.
- `/specman refactor <alvo>` — refatoração segura com baseline, invariantes, QA e review.
- `/specman rollback <Txx>` — reverte commits de uma task com `git revert`.
- `/specman pr-status` / `/specman sync` — checks do PR remoto e atualização do steering.
