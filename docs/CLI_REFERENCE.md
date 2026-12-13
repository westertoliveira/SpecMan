# Referência Completa — CLI, Chat & Configuração (`v2.5.0`)

---

## 1. Comandos da CLI (`npx spec-man <comando>` ou `specman <comando>`)

Todos os comandos principais suportam **`--json`** (saída estruturada para CI/automação) e **`--no-anim`** (além de desativar animações automaticamente fora de TTY, em `CI` ou com `NO_COLOR`).

### `install`
Instala o Spec-Man no projeto atual (`.specman/`, `_sdd/specs/`, skills `specman-*` nos harnesses escolhidos e blocos delimitados `<!-- spec-man:start/end -->` em `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` etc.). Cria backup automático em `.specman/.backups/` antes de gravar.

```bash
npx spec-man install --dry-run
npx spec-man install
npx spec-man install --yes --offline --engines=claude-code,antigravity,codex --gate=task
npx spec-man install --list-backups
npx spec-man install --rollback [backup-id]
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

### `mode [control | factory]`
Consulta ou alterna o modo operacional com splash animada de transição:
- **`control` (padrão):** controle rigoroso de engenharia (empresa e manutenção). Sempre permitido.
- **`factory` (SpecFactory):** ativa a camada superior de idealização interativa (**Você ↔ PO (`business`) → Você ↔ CTO (`cto`)**) que entrega o produto validado direto para o fluxo normal do SpecMan. Bloqueável em repos corporativos via `mode.allow_factory_mode = false`.

```bash
npx spec-man mode
npx spec-man mode factory
npx spec-man mode control
```

---

### `factory "<ideia>"`
Inicializa uma nova pasta isolada (ou diretório vazio) na camada superior de idealização (**SpecFactory**), criando `idea.md`, `factory-run.json` e exibindo a splash exclusiva da SpecFactory. Bloqueia por padrão se o diretório já contiver código-fonte (exige `--dir <nova-pasta>` ou `--allow-existing`).

```bash
npx spec-man factory "SaaS de agendamentos para clínicas" --dir ./odonto-saas --stack spring-react --deploy docker
npx spec-man factory "Ideia teste" --dir ./teste-saas --dry-run --json
```

---

### `resume [--json]`
Detecta automaticamente demanda em andamento (`state.json` ou escaneando `_sdd/specs/` no disco), identifica o estágio físico real (`business`, `business_approval`, `cto`, `cto_approval`, `requirements`, `design`, `tasks`, `execution`, `verify`, `done`) e mostra a próxima ação.

---

### `connect <provider>`
Conecta ferramentas de **Backlog** (`jira`, `trello`, `linear`, `github`) ou **Design Visual** (`penpot`, `pendev`/`pencil`, `figcraft`, `stitch`, `figma`) em 1 passo: configura MCP nos harnesses instalados, gera `.specman/mcp.env.example` e valida autenticação local.

```bash
npx spec-man connect jira
npx spec-man connect penpot
npx spec-man connect figcraft
npx spec-man connect pendev
```

---

### `trace [--strict] [--no-write] [--json]`
Gera e valida deterministicamente a matriz de rastreabilidade `REQ → AC → Task → Commit → Gate` em `_sdd/specs/<id>/traceability.json` e `traceability.md`.

---

### `hooks [install | uninstall | status] [--json]`
Instala ou remove um bloco delimitado (`# spec-man:start ... # spec-man:end`) em `.git/hooks/pre-push` executando `npx spec-man validate --diff` antes do `git push`, preservando hooks pré-existentes.

---

### `modules [--json]`
Lista todos os módulos documentados progressivamente em `_sdd/steering/modules/*.md` e usa `git log <last_excavated_commit>..HEAD -- <paths>` para apontar quais ficaram desatualizados em projetos grandes.

---

### `gate [task | autopilot]` e `gate approve|reject|waive <gate>`
Consulta/altera o ritmo humano ou registra aprovação auditável em `_sdd/specs/<id>/gates-log.jsonl` (validado contra `schemas/gates-log.schema.json`).

```bash
npx spec-man gate task
npx spec-man gate autopilot
npx spec-man gate approve business --note "ICP e pricing validados"
npx spec-man gate approve cto --note "Stack Spring + React aprovada"
npx spec-man gate approve db_migration --scope src/main/resources/db/migration/V2__idx.sql --note "Revisado com DBA"
npx spec-man gate approve dependency_approval --scope spring-boot-starter-data-redis --note "Cache aprovado"
```

Gates suportados: `business`, `cto`, `requirements`, `design`, `plan`, `task`, `db_migration`, `dependency_approval`, `delete_test`, `diff_budget`, `pr_merge`, `rollback`.

---

### `validate [--phase <fase>] [--diff] [--base <ref>] [--task <Txx>] [--strict] [--json]`
Executa validação determinística de JSON Schemas (`state.json`, `config.toml`, `backlog.json`, `gates-log.jsonl`, `factory-run.json`), fases (`business`, `cto`, `requirements`, `design`, `tasks`, `release`) e enforcement real sobre o `git diff`.

```bash
npx spec-man validate --phase business
npx spec-man validate --phase cto
npx spec-man validate --phase requirements --strict
npx spec-man validate --diff --base origin/main --json
npx spec-man validate --diff --task T01
```

Checks bloqueantes no `--diff`:
- Arquivo alterado fora do `files_scope` planejado.
- Segredos no diff (chaves AWS, GitHub, Slack, Stripe, Google, Private Keys, credenciais hardcoded) e arquivos sensíveis (`.env`, `*.pem`, `*.key`, `id_rsa`).
- Migrations sem gate `db_migration` aprovado em `gates-log.jsonl`.
- Novas dependências (`package.json`, `pom.xml`, `build.gradle*`, `pyproject.toml`, `requirements.txt`, `go.mod`, `Cargo.toml`) sem `dependency_approval`.
- Diff acima de `max_diff_files` / `max_diff_lines`.
- Arquivos de teste apagados sem gate `delete_test`.

---

### `status`, `doctor`, `mcp`, `add-engine`, `update`, `uninstall`, `squad` e `demo`

```bash
npx spec-man status [agente] [--json]       # Report do Arquiteto ou de um agente (aceita aliases legados sdd-*)
npx spec-man doctor [--json]                # Integridade SHA-256, schemas, modo, módulos, Git, conectores
npx spec-man mcp [list|add <ids>]           # Catálogo e instalação de MCPs
npx spec-man add-engine <harness>           # Adiciona suporte a outro harness
npx spec-man update [--dry-run] [--clean]   # Atualiza skills/templates e migra sdd-* → specman-* preservando edições
npx spec-man uninstall [--dry-run] [--yes]  # Remove arquivos intactos e apenas o bloco delimitado do SpecMan
npx spec-man squad [--factory]              # Splash arcade neon do SpecMan ou da SpecFactory
npx spec-man demo [--fast]                  # Simulação completa em 6 fases
```

---

## 2. Configuração (`.specman/config.toml` e `config.user.toml`)

```toml
[mode]
active = "control"                  # "control" | "factory"
allow_factory_mode = true           # false bloqueia modo factory em repos corporativos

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

[scribber]
provider = "auto"                   # "auto" | "jira" | "trello" | "github" | "linear" | "local"
```

---

## 3. Comandos no Chat da IA

| Comando | Uso |
| :--- | :--- |
| `/specman` | Retoma automaticamente demanda em andamento ou inicia uma nova |
| `/specman factory <ideia>` | Abre a Mesa de Idealização (`PO → gate business → CTO → gate cto`) e faz handoff para o SpecMan |
| `/specman mode control \| factory` | Alterna entre controle direto (`control`) e idealização de produto (`factory`) |
| `/specman connect <provider>` | Conecta Jira, Trello, Linear ou GitHub em 1 passo |
| `/specman status [agente]` | Report executivo do Arquiteto (ou de um agente) com árvore e diff |
| `/specman gate task \| autopilot` | Troca o ritmo sem sair da conversa |
| `/specman investigate <fluxo>` | Investigação 100% somente leitura |
| `/specman refactor <alvo>` | Refatoração segura com baseline, invariantes, QA e review |
| `/specman hotfix <bug>` | Correção rápida com regressão, CI, QA e PR |
| `/specman rollback <Txx>` | Reverte commits de uma task usando `git revert` |
| `/specman pr-status` | Verifica checks e comentários do PR remoto |
| `/specman sync` | Atualiza Alma do Projeto e Steering (incluindo módulos) |
| `/specman help` | Guia rápido dos agentes e comandos |
