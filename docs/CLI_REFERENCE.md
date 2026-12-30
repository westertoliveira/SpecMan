# Referência Completa — CLI, Chat & Configuração (`v3.0.0+`)

---

## 1. Comandos da CLI (`npx @wester.toliveira/spec-man <comando>` ou `specman <comando>`)

Todos os comandos principais suportam **`--json`** (saída estruturada para CI/automação) e **`--no-anim`** (além de desativar animações automaticamente fora de TTY, em `CI` ou com `NO_COLOR`).

### `start "<demanda>"`
Roteador inteligente de entrada: classifica o **tipo** (`bugfix`, `hotfix`, `ui_tweak`, `refactor`, `feature`), analisa **2 eixos independentes** (quantidade de fatias para o `Planner` + gatilhos de risco para `Architect`/`Security`), sugere a branch no padrão **GitFlow** (`feature/...`, `bugfix/...` em `develop`; `hotfix/...` em `main`/`master`), cria `.specman/features/<seq>-<id>/brief.md` (se `lite`) e registra a demanda no histórico cronológico `.specman/HISTORY.md` (`#001`, `#002`...).

> **Trilhas:** `start` roteia automaticamente entre `lite` (1 task sem risco) e `control` (2+ tasks ou gatilho de risco).

```bash
npx @wester.toliveira/spec-man start "trocar cor do botão salvar na tela de perfil"
npx @wester.toliveira/spec-man start "corrigir typo no rodapé" --yes --json
npx @wester.toliveira/spec-man start "criar checkout PIX" --track control
```

| Flag | Efeito |
| :--- | :--- |
| `--track <lite\|control>` | Força a trilha desejada sem prompt interativo |
| `--learn` | Ativa o Modo Learn com Mentor (`beginner` detalhado por padrão) |
| `--stack <stack>` | Informa a tecnologia-alvo para as lições (ex.: `quarkus`, `node-ts`, `python`) |
| `--level <beginner\|guided\|practice>` | Define o nível de detalhe da lição (padrão: `beginner`) |
| `--from <pasta\|repo-git>` | Aponta pasta local ou repositório Git de referência para adaptar para outra stack (gera `.specman/references/source-analysis.md` sem alterar a origem) |
| `--yes` / `-y` | Aceita automaticamente a trilha recomendada e inicializa |
| `--json` | Emite resultado estruturado (`seq`, `track`, `slice_scope`, `needs_planner`, `branch`, `active_agents`) |

---

### `new "<ideia>" [--json]`

Inicia um **projeto novo** com o workflow `new`: cria a demanda, o `run.json` (fase `discovery`, ciclo `1`) e o scaffold de Product Discovery em `.specman/features/<id>/discovery/` (`brief.md`, `validation-plan.md`, `cycles/001/plan.md`). Diferente de `start`, não cria `intent.md`/`brief.md` na raiz da demanda — o enquadramento inicial vive em `discovery/brief.md`.

Fluxo: `discovery_brief` → ciclos de descoberta (`research.md`, `tradeoffs.md`, `prototype/` ou `experiment.md`, `results.md`) → `discovery_review` (`continue|pivot|stop`) → `product_plan` → fases técnicas (spec → planner → plan → implementação → QA → review → deploy). O gate `product_plan` exige ao menos um ciclo aprovado com `continue`/`pivot` e a evidência mínima de cada ciclo aprovado; um ciclo encerrado com `stop` bloqueia o plano de produto.

```bash
npx @wester.toliveira/spec-man new "produto de assinaturas para lojas" --json
```

---

### `install`
Instala o Spec-Man no projeto atual (`.specman/`, `.specman/constitution.md`, `.specman/features/`, skills `specman-*` nos harnesses escolhidos e blocos delimitados `<!-- spec-man:start/end -->` em `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` etc.). Cria backup automático em `.specman/.backups/` antes de gravar.

```bash
npx @wester.toliveira/spec-man install --dry-run
npx @wester.toliveira/spec-man install
npx @wester.toliveira/spec-man install --yes --offline --engines=claude-code,antigravity,codex --gate=task
npx @wester.toliveira/spec-man install --list-backups
npx @wester.toliveira/spec-man install --rollback [backup-id]
```

| Flag | Efeito |
| :--- | :--- |
| `--yes` / `-y` | Instalação não-interativa usando harnesses detectados e defaults seguros |
| `--dry-run` | Simula toda a instalação exibindo diff preview sem alterar nenhum arquivo |
| `--offline` | Confirma operação 100% offline/local e zero telemetria |
| `--rollback [id]` | Restaura arquivos pré-existentes e remove arquivos criados a partir do snapshot |
| `--list-backups` | Lista snapshots salvos em `.specman/.backups/` |
| `--no-anim` | Pula a animação arcade inicial |
| `--json` | Emite resultado estruturado em JSON |

---

### `mode [control | learn]`
Consulta ou alterna o modo oficial. `lite` é trilha dentro de `control`; `autopilot` é ritmo de gates. Aliases legados (`supervised`, `autopilot`, `lite`) são migrados na leitura:
- **`control` (padrão):** desenvolvimento guiado por specs; trilha `lite` (1 task) ou `control` (fatiado, 7 fases quando aplicável), com KB, revisão e gates humanos.
- **`learn`:** combinável com `lite`/`control`; Mentor escreve só no chat e em `.specman/learn/**`.
- **`learn` (SpecLearn):** ativa o Mentor (`specman-mentor`), gerando em `.specman/learn/` o guia completo passo a passo + código-fonte detalhado da task (explicando decisões, motivos e para que serve), sem alterar o código do projeto.

### `refine [suggest | list | show | create | approve | request-changes | reject | defer | waive]`
Gerencia os **refinamentos de especificação** em `.specman/features/<id>/addenda/` (veja [REFINE.md](REFINE.md); alias legado: `addendum`). `approve` exige TTY (`APROVAR REFINE <ID>`) e grava `approved_sha256`; rejeitar/adiar/dispensar refinamento **bloqueante** também exige TTY. `request-changes` incrementa a versão, volta para `em_revisao` e marca tasks vinculadas com `needs_review: true`.

### `spec workspace [--demand <id>] [--open] [--check] [--json]`
Gera o workspace visual HTML/CSS/JS/data 100% offline em `.specman/features/<id>/workspace/`, adaptando tokens visuais do projeto (`.specman/design-system/tokens.json` ou fallback SpecMan). `--check` detecta workspace desatualizado.

### `github [status | bootstrap | pull | sync-task <taskId> <status>]`
Detecta projetos novos sem remoto GitHub, pergunta antes de criar repo + GitHub Project (v2) com as 7 colunas (`Backlog`, `Todo`, `In Progress`, `Ready for Test`, `In Review`, `Done`, `Blocked`), faz pull de status ao iniciar/retomar (com fallback offline seguro) e atualiza cards ao concluir/transicionar tasks.

---

### `kb [status | init | propose | approve | reject]`
Gerencia a **Base de Conhecimento Viva** (`.specman/knowledge/`, 7 pilares). Propostas criadas por agentes via `kb propose` só são mescladas aos pilares oficiais mediante aprovação humana em terminal interativo (TTY) via `kb approve`.

---

### `superboard [setup | push | pull | status]`
Integra o `backlog.json` aprovado (exige gate `plan`) ao GitHub Project Kanban do `EricTechPro/super-board` com ordenação topológica, `Blocked by #N`, `files_scope` e `AC-xx.y`.

---

### `resume`, `connect`, `trace`, `hooks`, `modules`, `intro`

```bash
npx @wester.toliveira/spec-man resume [--json]                 # Detecta demanda ativa e próximo passo
npx @wester.toliveira/spec-man connect <provider> [--json]    # jira | trello | linear | github | superboard | penpot | pendev | figcraft | stitch | figma
npx @wester.toliveira/spec-man trace [--strict] [--json]      # Gera e valida matriz REQ → AC → Task → Commit → Gate
npx @wester.toliveira/spec-man hooks [install|uninstall|status] [--json]
npx @wester.toliveira/spec-man modules [--json]               # Lista módulos escavados e detecta defasagem por commit
npx @wester.toliveira/spec-man intro [on|off|status] [--control|--learn]
```

---

### `flow [status | advance | next]`
Estado/evidência por task: `explore → plan → build → verify → commit → test → review → done`, sem pular etapa.
`specman flow advance <taskId> <etapa> --actor <papel> --evidence "<comando/artefato/resultado>"` registra quem fez, com qual papel e evidência em `run.json`; `validate` cobra coerência com o backlog. Em `lite`, opcional.

### `review [status | record]`

`specman review record <artefato> --verdict APPROVED|REJECTED [--finding "..."] [--json]` incrementa o ciclo de revisão do artefato, respeita `max_review_cycles` do config e o marca como `ESCALATED_TO_HUMAN` no limite. O contador fica em `.specman/features/<id>/review-cycles.json`.

### `gate [task | autopilot]` e `gate approve|reject|waive <gate>`
Consulta/altera o ritmo humano ou registra decisão auditável em `.specman/features/<id>/gates-log.jsonl` (cadeia SHA-256 + `artifact_sha256` + `git_user` + proveniência). Aprovar ou waivar gate humano exige terminal interativo real e confirmação digitada (`APROVAR <GATE>` / `DISPENSAR <GATE>`); agente, script ou CI não aprovam. Gate `design` vincula protótipo/UI/design-system; `plan` vincula `tasks.md` + `backlog.json`; `spec` vincula requisitos + design; `discovery_*` vinculam o ciclo; `deploy` vincula `release-report.md`/`delivery-summary.md`; alterações posteriores invalidam o gate.

Gates suportados: `discovery_brief`, `discovery_review`, `product_plan`, `spec`, `intent`, `requirements`, `design_brief`, `design`, `plan`, `task`, `db_migration`, `dependency_approval`, `delete_test`, `diff_budget`, `policy`, `risk_approval`, `kb_update`, `pr_merge`, `deploy`, `rollback`. Em `discovery_review`, use `--cycle <N> --outcome continue|pivot|stop`.

`product_plan` também exige a evidência mínima de cada ciclo de descoberta aprovado (`research.md`/concorrentes, `tradeoffs.md`, protótipo ou experimento e `results.md`); ciclo com `outcome: stop` bloqueia o plano de produto.

---

### `learn [status | level | generate | error | hint | checkpoint | complete | review | seal | solution]`
Opera o **Modo Learn** com o agente `specman-mentor` (somente leitura no código do aluno; escreve exclusivamente em `.specman/learn/**`; padrão `beginner` bem detalhado sem precisar configurar perfil):

```bash
npx @wester.toliveira/spec-man start "<demanda>" --learn --stack node-ts --level beginner
npx @wester.toliveira/spec-man learn level [beginner|guided|practice] [--reason "..."]
npx @wester.toliveira/spec-man learn generate [--task T01] [--level beginner|guided|practice]
npx @wester.toliveira/spec-man learn status [--json]
npx @wester.toliveira/spec-man learn error "<sintoma>" [--cause "..."] [--rule "..."] [--lesson <id>]
npx @wester.toliveira/spec-man learn hint [--level 1|2|3] [--lesson <id>]
npx @wester.toliveira/spec-man learn checkpoint --cmd "npm test" [--evidence "..."]
npx @wester.toliveira/spec-man learn complete [--lesson <id>]
npx @wester.toliveira/spec-man learn review [--lesson <id>]
npx @wester.toliveira/spec-man learn seal [--lesson <id>]
npx @wester.toliveira/spec-man learn solution [--lesson <id>]
```

---

### `validate [--phase <fase>] [--track <trilha>] [--diff] [--actor mentor] [--base <ref>] [--task <Txx>] [--strict] [--json]`
Executa validação determinística de JSON Schemas (`state.json`, `config.toml`, `backlog.json`, `gates-log.jsonl`), `.specman/constitution.md`, fases (`requirements`, `design`, `tasks`, `release`), **trilha `lite` (`brief.md`)** e enforcement real sobre o `git diff`.

- **Auto-escalonamento determinístico (`lite → control`):** na trilha `lite`, se o diff exceder `[lite].max_files` (`5`) ou `[lite].max_diff_lines` (`250`), tocar em `[lite].critical_path_patterns` (`auth`, `payment`, `billing`, `migrations`, `design-system`, `tokens.*`), adicionar dependência ou alterar fora de `files_scope`, o `validate --diff` bloqueia e exige escalonar para `control`.
- **Checks bloqueantes no modo `learn`:** falha quando lesson `beginner` omite conceito, configuração ou checkpoint; quando código comentado (`beginner`), esqueleto `TODO(learn)` (`guided`) ou `solution.md` lacrada (`practice`) está ausente; quando checkpoint é aprovado sem evidência; quando a lição fecha sem respostas de fixação em `notes.md`; ou quando `--actor mentor` detecta arquivo alterado fora de `.specman/learn/**`.
- **Checks bloqueantes no `--diff`:** arquivo fora de `files_scope`, segredos/arquivos sensíveis, migrations sem gate `db_migration`, novas dependências sem `dependency_approval`, alteração direta nos pilares de `.specman/knowledge/*.md` sem gate `kb_update`, alteração em arquivos protegidos (`.specman/config.toml`, `action.yml`, `schemas/**`, `.github/workflows/**`, `CODEOWNERS`) sem gate `policy`, diff acima do teto e testes apagados sem `delete_test`.

---

### `status`, `doctor`, `mcp`, `add-engine`, `update`, `uninstall`, `squad` e `demo`

```bash
npx @wester.toliveira/spec-man status [agente] [--json]       # Report do Architect ou de um agente
npx @wester.toliveira/spec-man doctor [--json]                # Integridade SHA-256, schemas, modo, módulos, Git, conectores
npx @wester.toliveira/spec-man mcp [list|add <ids>]           # Catálogo e instalação de MCPs
npx @wester.toliveira/spec-man add-engine <harness>           # Adiciona suporte a outro harness
npx @wester.toliveira/spec-man update [--dry-run] [--clean]   # Atualiza skills/templates preservando customizações
npx @wester.toliveira/spec-man uninstall [--dry-run] [--yes]  # Remove arquivos intactos e apenas o bloco delimitado do SpecMan
npx @wester.toliveira/spec-man squad [--learn] [--no-anim]    # Galeria neon dos 12 agentes (11 Core ou Learn)
npx @wester.toliveira/spec-man demo [--fast]                  # Simulação completa das 7 Fases → PR
```

---

## 2. Configuração (`.specman/config.toml` e `config.user.toml`)

```toml
[mode]
active = "control"                  # "control" | "learn"
allow_learn_mode = true

[gates]
execution_level = "task"            # "task" | "autopilot"
db_migration = true

[enforcement]
strict_scope = true
block_secrets = true
require_migration_gate = true
require_dependency_approval = true
block_deleted_tests = true
max_diff_files = 25
max_diff_lines = 1200

[lite]
max_files = 5
max_diff_lines = 250
critical_path_patterns = [
  "**/auth/**",
  "**/payment*/**",
  "**/billing/**",
  "**/migration*/**",
  "**/prisma/migrations/**",
  "**/design-system/**",
  "**/tokens.*"
]

[git]
branch_strategy = "story"           # "story" | "epic" | "current"
atomic_commits = true

[scribber]
provider = "auto"                   # "auto" | "jira" | "trello" | "github" | "linear" | "local"
```

---

## 3. Comandos no Chat da IA

| Comando | Uso |
| :--- | :--- |
| `/specman start <demanda>` | Classifica tipo, risco, 2 eixos (`lite` vs `control`) e sugere branch GitFlow |
| `/specman` | Retoma automaticamente demanda em andamento ou inicia uma nova |
| `/specman mode control \| learn` | Alterna entre desenvolvimento (`control`) e aprendizado guiado (`learn`) |
| `/specman connect <provider>` | Conecta Jira, Trello, Linear, GitHub ou MCP visual em 1 passo |
| `/specman status [agente]` | Report executivo do Architect (ou de um agente) com árvore e diff |
| `/specman gate task \| autopilot` | Troca o ritmo sem sair da conversa |
| `/specman investigate <fluxo>` | Investigação 100% somente leitura |
| `/specman refactor <alvo>` | Refatoração segura com baseline, invariantes, QA e review |
| `/specman hotfix <bug>` | Correção rápida com regressão, CI, QA e PR |
| `/specman rollback <Txx>` | Reverte commits de uma task usando `git revert` |
| `/specman pr-status` | Verifica checks e comentários do PR remoto |
| `/specman sync` | Atualiza Alma do Projeto e Steering (incluindo módulos) |
| `/specman help` | Guia rápido dos agentes e comandos |

---

## Nível de Autonomia (`specman autonomy`)

```bash
# Consultar nível atual e listar todos os níveis (0–3)
npx @wester.toliveira/spec-man autonomy status [--json]
npx @wester.toliveira/spec-man autonomy list [--json]

# Alterar nível 0..3 (atualiza [autonomy] level no config e sincroniza state.json/gate_mode)
npx @wester.toliveira/spec-man autonomy 2
```
