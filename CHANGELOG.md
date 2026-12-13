# Changelog

## [2.8.0] — 2026-12-13 (Modo Learn & Banner Compacto)
### Adicionado
- **Modo Learn (`--learn`):** novo agente somente leitura `specman-mentor`, `docs/LEARN.md`, schema `schemas/learn-progress.schema.json`, templates `lesson-template.md` e `hints-template.md`.
- **Comandos `specman learn` e `start --learn`:** `status`, `hint [--level 1|2|3]`, `checkpoint [--cmd "..."]`, `review`, `seal` e `solution` com lacre SHA-256 validado em `validate`.
- **Banner compacto na instalação:** `install` exibe fantasminhas compactos de 2 linhas para caber sem scroll vertical.

## [2.7.1] — 2026-12-13 (Alinhamento de Documentação & Roteamento em 2 Eixos)
### Adicionado / Atualizado
- **Roteamento em 2 eixos no `specman start`:** separa **quantidade de fatias** (`Planner` entra só em 2+ tasks) de **risco da fatia** (`Architect`/`Security` entram por risco mesmo em 1 task).
- **Documentação alinhada à v2.7:** `README.md`, `docs/CLI_REFERENCE.md`, `docs/WORKFLOW.md`, `docs/AGENTS.md`, `docs/CONTROL.md` e `examples/orders-mvp/README.md` atualizados com `start`, `lite` (`brief.md`), `_sdd/HISTORY.md`, `_sdd/constitution.md`, nomes de agentes por papel em inglês, gate `policy` e Action em `@v2.7.0`.

## [2.7.0] — 2026-12-13 (Trilhas Proporcionais & Roteador `start`)
### Adicionado
- **Roteador `specman start "<demanda>"`:** classifica tipo (`bugfix`, `hotfix`, `ui_tweak`, `refactor`, `feature`), gatilhos de risco e sugere branch GitFlow (`feature/...`, `bugfix/...`, `hotfix/...`) com gate curto de confirmação (`lite` vs `control`). Nunca propõe `factory` automaticamente.
- **Trilha `lite` (`brief.md`):** artefato único enxuto com seção de Decisão Técnica (Architect apenas sob gatilho), `files_scope` e Teste de Regressão.
- **Auto-escalonamento determinístico (`lite → control`):** `validate --diff` bloqueia e exige escalonamento se o diff exceder `5` arquivos / `250` linhas ou tocar caminhos críticos/compartilhados (`auth`, `payment`, `billing`, `migrations`, `design-system`, `tokens.*`) ou adicionar nova dependência.

## [2.6.0] — 2026-12-13 (Prova e Evidência)
### Adicionado
- **Evidência obrigatória (`evidence.md`):** novo template `templates/artifacts/evidence-template.md`, schema `schemas/evidence.schema.json` e validador determinístico `lib/validator/evidence-checks.js`. `specman validate --phase business` falha se não houver `evidence.md`, entrevista/fonte externa ou critério de matar/pivotar. `specman-market` passa a ser obrigatório antes do PO fechar `business-case.md`.
- **Gate humano não forjável:** `gate approve business|cto|design|policy` exige terminal interativo real e confirmação digitada (`APROVAR <GATE>`), falhando em CI/pipe/subshell. Registra `git_user`, `artifact_sha256`, `prev_hash` e `entry_hash` em `gates-log.jsonl`. Qualquer edição no artefato aprovado invalida o gate automaticamente no `validate`.
- **Trava corporativa protegida:** `validate --diff` bloqueia alterações em `.specman/config.toml`, `action.yml`, `schemas/**`, `.github/workflows/**` e `CODEOWNERS` sem gate `policy` aprovado.
- **Handoff `factory → control` rastreável:** aprovação de `business` + `cto` gera `handoff-factory.md`; todo `REQ-xx` de MVP exige `Origem:` rastreável e é consolidado em `specman trace`.
- **Exemplo real & Evals dourados:** adicionado `examples/orders-mvp/` (agnóstico de stack) e suíte `tests/evals/evals.test.mjs`, além de teste de migração `v2.2.0 → v2.6.0` preservando customizações.
- **Documentação & Licença:** criados `docs/CONTROL.md` e `docs/FACTORY.md` (quickstarts de 5 min); corrigida `LICENSE` para detecção MIT padrão no GitHub; exemplo da Action fixado em `@v2.6.0`.

## [2.5.0] — 2026-12-13
- Renomeado `specman-coordinator` → `specman-techlead` com migração automática.
- Adicionados especialistas sob demanda `specman-security`, `specman-debugger` e `specman-market`.
- Reposicionado UX/UI após `requirements.md` e antes de `design.md`/`Planner`, com protótipo HTML multi-tela e suporte MCP a Penpot, Pen.dev/OpenPencil, FigCraft (ArtCraft), Stitch e Figma.
- Adicionados comandos `specman trace` e `specman hooks`.

## [2.4.1] — 2026-12-13
- Refinada a camada `factory` como idealização interativa (`PO → gate business → CTO → gate cto`) com handoff direto para o fluxo normal do SpecMan.

## [2.4.0] — 2026-12-12
- Namespace unificado `specman-*` com migrador automático de `sdd-*`, modo dual `control ↔ factory`, `mode`, `factory`, `resume`, `connect`, `modules` e splash exclusiva da SpecFactory.

## [2.3.0] — 2026-12-12
- Schemas formais (`state`, `backlog`, `gates-log`, `config`), parser TOML nativo, `validate --diff` bloqueante, GitHub Action (`action.yml`), `--dry-run`, merge delimitado, backup/rollback, `--json` e CI multi-OS.
