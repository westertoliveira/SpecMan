# Changelog

## [8.0.0] — 2026-12-30 (Product Discovery, run.json e PM como único despachante)

### Breaking Changes
- **Task Loop canônico com `commit` e ordem QA → Review:** `explore → plan → build → verify → commit → test → review → done`. O implementador vai até `commit`; QA faz `test`; Security Reviewer faz `review`; PM fecha `done`. Fluxos legados são normalizados na migração.
- **`flow advance` exige `--actor`:** a CLI exige o ID do papel autorizado para a etapa e o motor rejeita papel sem propriedade da etapa.
- **`run.json` como estado canônico por demanda:** substitui `flow-state.json` em `.specman/features/<id>/run.json`; arquivos legados `flow-state.json` e `gates-log.jsonl` são lidos e migrados.
- **PM é o único despachante:** o Orchestrator (`specman`) não tem a tool `Task` e não delega; somente `specman-product-manager` fala com o usuário e invoca subagentes. Especialistas retornam artefatos + `HANDOFF_PACKET` ao PM.
- **Gates humanos com proveniência:** aprovação e dispensa exigem confirmação interativa e gravam `interactive_confirmed` + `gate_policy_version: 1`; entradas legadas sem esses campos são aceitas. Aprovar ou waivar continua bloqueado em CI, pipe ou sessão não interativa.
- **Autonomia única 0–3:** `[autonomy].level` (`0 learn`, `1 supervised`, `2 checkpoint`, `3 autopilot`) é a fonte; `mode`, `gate_mode`, `execution_level` e `state.autonomy_level` são projeções sincronizadas. Níveis legados 4–6 são rejeitados.

### Adicionado
- **Workflow `new` + `specman new "<ideia>"`:** Product Discovery em ciclos conduzida por PM, Business Analyst e Product Designer — pesquisa de concorrentes/alternativas, tradeoffs, protótipo ou experimento, resultados e revisão humana.
- **Gates `discovery_brief`, `discovery_review` (`continue|pivot|stop`) e `product_plan`:** `product_plan` só é liberado após ao menos um ciclo aprovado (`continue`/`pivot`) com evidência mínima completa; último ciclo com `stop` bloqueia o plano de produto.
- **`specman review status|record`:** ciclos de revisão contra a KB, respeito a `max_review_cycles` e escalonamento para `ESCALATED_TO_HUMAN`.
- **Núcleo de workflow:** manifesto único de fases/gates/papéis, motor de transições, estado canônico, autonomia unificada, contratos de papel e serviço de gates (`src/workflow/`).
- **Templates de Discovery:** brief, validation plan, ciclo e plano de produto.

### Alterado
- **CLI:** novos comandos `new` e `review`; `flow advance` exige `--actor`; ajuda atualizada para autonomia 0–3, Task Loop canônico e gates de Discovery.
- **Gates e artefatos:** gate `spec` vincula `requirements.md` + `design.md` (+ `ui/` e `security/`); gates de Discovery vinculam o ciclo; validação de artefatos, `gates-log`, `run.json` e proveniência humana alinhados.
- **Validação e estado:** `validate` usa o estado do run; `start` não cria `intent.md`/`brief.md` na raiz no workflow `new` (o enquadramento fica em `discovery/brief.md`); `status`, `metrics`, `mode` e `autonomy` leem o estado sincronizado.
- **Documentação e skills:** README, `AGENTS.md`, `docs/`, skills e referências dos 12 agentes alinhados ao PM como único despachante, ao Task Loop e aos gates de Discovery; `docs/DECISION-SPECFACTORY-SEPARATION.md` ganhou a emenda de Product Discovery.
- **`HANDOFF_PACKET` consultivo:** artefatos e `run.json` são a fonte de verdade; o packet sugere o próximo passo, mas não autoriza gate nem substitui artefato.
- **Action/CI:** template `specman-gate.yml` atualizado para `@v8.0.0`; verificação de skills/invocation, evals e e2e alinhados.

### Corrigido
- **E2E de gates:** não tenta mais aprovar gate humano fora de TTY; usa `gate reject` para decisão auditável.
- **Nomenclatura legada:** referências a `Session Loop`, `flow-state.json` em templates e autonomia 0–6 foram removidas de docs, registry, README e templates.

## [6.1.0] — 2026-12-21 (Refine, workspace visual e fechamento de consistência)

### Adicionado
- **`specman refine`:** refinamentos de especificação por aspecto (15 aspectos genéricos, 9 arquétipos), com sugestão por gatilho, separação fato/proposta/decisão aprovada/pendência/rejeitado/pós-gate, aprovação humana em TTY com SHA-256 e bloqueio do gate `plan` para refinamento bloqueante pendente ou alterado após aprovação. `addendum` permanece como alias legado.
- **`specman spec workspace`:** projeção visual HTML/CSS/JS offline dos refinamentos, decisões, opções, impacto e histórico. Markdown/JSON em `.specman/` continuam sendo a fonte da verdade.
- **`specman flow`:** estado/evidência por task (`explore → plan → build → verify → test → review → done`), sem pular etapa e com evidência obrigatória; `validate` cobra coerência com o backlog. Em `lite`, o uso é opcional.
- **`specman start`:** cria `intent.md` e `brief.md`, define modo/trilha e devolve sugestões de refinamento.
- **GitHub Projects idempotente:** reusa Project/campo de status/issues/cards existentes, define o status do card por IDs e grava a URL real da issue em `external_id`.

### Alterado
- **Modelo de modos restaurado e alinhado:** modos `control` e `learn`; `lite` é trilha enxuta dentro de `control`; `learn` é combinável; `autopilot` é ritmo de gates (`gate task|autopilot`), não modo. Aliases legados (`supervised`, `autopilot`, `lite`) são migrados na leitura.
- **Governança:** rejeitar, adiar ou dispensar refinamento bloqueante exige confirmação humana em TTY, igual à aprovação.
- **Testes:** `npm run verify`/`npm test` compilam o TypeScript antes de rodar testes que importam `dist/`.
- **Núcleo 100% TypeScript** (`src/**/*.ts` → `dist/`).

## [6.0.0] — 2026-12-19
- 12 agentes nomeados (inclui Product Manager e Business Analyst), delegação nativa de subagentes, comandos por intenção (`/intent`), escala `autonomy-level 0–6`, remoção do OpenBot e migração parcial para TypeScript (`src/` → `dist/`).

## [5.0.0] — 2026-12-18
- Consolidação do squad de 12 agentes nomeados com delegação nativa, IDs oficiais `specman-<role>` e aliases retrocompatíveis.

## [4.0.0] — 2026-12-17 (Remoção da migração de agentes legados)

### Breaking Changes
- **Migração automática de agentes legados removida:** `install` e `update` não renomeiam mais pastas/ids antigos (prefixo `sdd-*` e perfis aposentados da v2) preservando customizações. Projetos vindos de instalações antigas devem reinstalar os 10 agentes atuais.
- **`lib/installer/agent-migrations.js` removido:** mapas `LEGACY_AGENT_ID_MAP`/`RETIRED_AGENT_ID_MAP` e funções `migrateLegacyAgentIds`/`migrateLegacyAgentSkills` deixam de existir.
- **`state.json` (`migrateState`):** a lista `agents` mantém apenas ids do registro atual (os 10 agentes), deduplicados; ids legados/desconhecidos são descartados com registro em `migrationsApplied` (sem renomear).
- **`status`:** `AGENT_ALIASES` cobre apenas apelidos dos 10 agentes atuais (e `learn`); aliases de ids antigos foram removidos.
- **CLI e README:** ajuda do `update` e documentação deixam de anunciar migração de agentes legados.

### Testes
- Removido `tests/unit/agent-migration.test.mjs`; `tests/unit/schema-validator.test.mjs` passa a verificar o descarte de agentes legados/desconhecidos. `npm test` completo verde.

## [3.0.0] — 2026-12-16 (Separação SpecMan × SpecFactory, 10 Agentes & Proporcionalidade)

### Breaking Changes (Remoção do modo `factory`)
- **Separação SpecMan × SpecFactory (`docs/DECISION-SPECFACTORY-SEPARATION.md`):** o SpecMan passa a focar exclusivamente em fluxo de desenvolvimento para código existente (`lite`, `control` e `learn`). Todo o fluxo `factory` / `business` / `cto` foi removido (ganhará repositório próprio posteriormente como **SpecFactory**).
- **Remoções na CLI, schemas e templates:** removidos modo `factory`, gates `business` e `cto`, `allow_factory_mode`, `schemas/evidence.schema.json`, referências a `business-case.md`, `cto-blueprint.md`, `handoff-factory.md`, agentes `market`/`po`/`cto` e caminhos legados `_sdd/`.

### Adicionado / Atualizado
- **10 Agentes, 7 Fases SDLC e 3 Mecanismos Transversais:** arquitetura unificada em 9 agentes Core (`Orchestrator`, `Architect`, `Designer`, `Planner`, `Backend Dev`, `Frontend Dev`, `QA & CI`, `Reviewer & Security`, `Ops & Release`) + 1 `Mentor` (`SpecLearn`), com Base de Conhecimento viva em `.specman/knowledge/` (7 pilares), revisão independente contra a KB e escalonamento humano por ciclo, ambiguidade ou risco.
- **Proporcionalidade (`lite` formal + gates por gatilho + válvula do `files_scope`):**
  - `lite`: `brief.md` único com subtasks internas, 1 rodada consolidada de QA/Reviewer e auto-escalonamento determinístico `lite → control` no `validate --diff` (> 5 arquivos, > 250 linhas, caminho crítico/compartilhado, migration, nova dependência ou risco declarado em `state.json`).
  - **Válvula legítima no `validate --diff` (`checkFilesScope`):** permite teste correspondente ao próprio `files_scope`, lockfile de dependência aprovada (`approved_dependencies` / gate `dependency_approval`) e arquivos de configuração declarados em `config_files` do plano.
- **Espelhamento `openbot.run` & integração `super-board`:** `specman openbot sync|pull|status` e `specman superboard setup|push|pull|status`, mantendo `state.json` como fonte única de status.
- **CI alinhado:** matriz declarada em `ubuntu-latest` e `macos-latest` com Node `>=22.0.0`.

## [Unreleased] *(Histórico pré-separação — v2.x)*
### Adicionado / Atualizado (Factory com Pensamento de Negócio)
- **Documentação e papéis do SpecFactory (`docs/FACTORY.md`, `README.md`, `docs/CLI_REFERENCE.md`):** formalizada a tese de negócio antes do código (7 perguntas obrigatórias, humano decide modelo de negócio, fábrica 100% autônoma não é objetivo), separação de responsabilidades (`Market → evidence.md`, `Product Owner → business-case.md`, `CTO → cto-blueprint.md`, `Humano → gates business/cto`), validação assistida antes de código novo e handoff rastreável (`BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`).
- **Templates atualizados (`evidence-template.md`, `business-case-template.md`, `cto-blueprint-template.md`, `handoff-factory-template.md`):** separação obrigatória de *Fatos observados*, *Hipóteses* e *Lacunas* em `evidence.md`; oferta/escada de preço ancorada no gasto atual, sazonalidade, distribuição, conta simples e kill/pivot em `business-case.md`; custo e prazo de distribuição obrigatórios em `cto-blueprint.md`.
- **Validação determinística em `validate --phase business` e `--phase cto` (`lib/validator/evidence-checks.js`):** bloqueia `evidence.md` ausente ou sem separar fato de hipótese, preço sem âncora ou sem plano de teste, distribuição não declarada, métrica ou kill/pivot ausente, gate aprovado sobre artefato alterado depois e `cto-blueprint.md` sem custo/prazo de distribuição.

### Adicionado / Atualizado (Learn Detalhado — Fatia 2)
- **Templates por nível (`templates/learn/lesson-beginner.md`, `lesson-guided.md`, `lesson-practice.md`):** criado template `beginner` com as 12 seções obrigatórias (incluindo passo a passo numerado e código-fonte completo comentado em português dentro do `.md` para o aluno copiar e entender), mantendo `guided` (`TODO(learn)`) e `practice` (solução lacrada SHA-256) mais enxutas. Templates instalados automaticamente em `.specman/templates/learn/`.
- **Divisão Planner × Mentor e geração de lessons por task (`lib/commands/learn.js`, `docs/LEARN.md`, `agents/specman-mentor/SKILL.md`):** Planner mantém o corte idêntico ao `control`; `specman learn generate` transforma cada task de `backlog.json` em `_sdd/learn/<task-id>/lesson.md` + `_sdd/learn/curriculum.md`, preservando `depends_on`, ordem, `files_scope` e critério de pronto; `specman learn complete` exige checkpoint com evidência e 3 perguntas de fixação respondidas.
- **Validação determinística no modo Learn (`lib/validator/learn-checks.js`, `lib/commands/validate.js`):** bloqueia lesson `beginner` sem conceito/configuração/checkpoint, ausência de código ou esqueleto conforme o nível, checkpoint aprovado sem evidência, fechamento sem fixação e qualquer alteração do Mentor fora de `_sdd/learn/**` (`validate --diff --actor mentor`).

### Adicionado / Atualizado (Learn Detalhado — Fatia 3)
- **Nível `beginner` detalhado como padrão e flag `--level` (`lib/commands/start.js`, `lib/commands/learn.js`):** `specman start "<demanda>" --learn --stack <stack> [--level beginner|guided|practice]` inicia em `beginner` bem detalhado por padrão sem exigir configuração de perfil; novo subcomando `specman learn level [beginner|guided|practice]` exibe evidência acumulada e troca o nível apenas por decisão humana explícita (nunca automática).
- **Schema `schemas/learn-progress.schema.json` retrocompatível:** adicionado `profile` opcional (`level`, `target_stack`, `session_minutes`, `language`), `level`, `level_history` e campos por lesson (`concept`, `level_at_start`, `max_hint_level`, `checkpoints` com `evidence`, `fixation_answered`, `fixation_completed`, `duration_minutes`). Arquivos v2.8.0 sem `profile` continuam válidos.

### Adicionado / Atualizado (Learn Detalhado — Fatia 4)
- **Estrutura completa de `_sdd/learn/` (`error-notebook.md` e `concept-map.md`):** inicialização e geração de lessons passam a manter `curriculum.md`, `progress.json`, `error-notebook.md` e `concept-map.md` (com grafo Mermaid de dependências entre conceitos e estado `em estudo` → `praticado` → `fixado`).
- **Revisão de erro antigo & mini-desafio de variação (`lib/commands/learn.js`, `templates/learn/*.md`):** adicionado `specman learn error "<sintoma>" [--cause "..."] [--rule "..."]` (além de registro automático quando um checkpoint falha); toda lesson nova injeta automaticamente a revisão de um erro anterior antes do conceito novo; após o checkpoint aprovado, todas as lessons incluem o **Mini-Desafio de Variação (Sem Roteiro)**.
- **Splash de instalação unificado (`7×3` · `21 Agentes`):** grade única sem rótulos de camadas/esteira.
- **Adaptação de projeto de referência para outra stack (`--from <pasta|repo-git>` + `--learn`):** novo inspetor somente leitura (`lib/utils/source-inspector.js`) que lê pasta local ou clona temporariamente repositório Git (`--depth 1`), gera `_sdd/references/source-analysis.md` e integra todo o fluxo `factory` (`Market → PO → CTO → Arquiteto → Planner → Mentor/Learn`) e `start` com adaptação idiomática na stack-alvo.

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
