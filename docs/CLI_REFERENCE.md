# Referência Completa — CLI, Chat & Configuração (`v2.8.0+`)

---

## 1. Comandos da CLI (`npx spec-man <comando>` ou `specman <comando>`)

Todos os comandos principais suportam **`--json`** (saída estruturada para CI/automação) e **`--no-anim`** (além de desativar animações automaticamente fora de TTY, em `CI` ou com `NO_COLOR`).

### `start "<demanda>"`
Roteador inteligente de entrada: classifica o **tipo** (`bugfix`, `hotfix`, `ui_tweak`, `refactor`, `feature`), analisa **2 eixos independentes** (quantidade de fatias para o `Planner` + gatilhos de risco para `Architect`/`Security`), sugere a branch no padrão **GitFlow** (`feature/...`, `bugfix/...` em `develop`; `hotfix/...` em `main`/`master`), cria `.specman/specs/<seq>-<id>/brief.md` (se `lite`) e registra a demanda no histórico cronológico `.specman/HISTORY.md` (`#001`, `#002`...).

> **Regra explícita:** `start` **nunca** propõe `factory` automaticamente — ele roteia apenas entre `lite` e `control`. A trilha `factory` só entra quando explicitamente invocada.

```bash
npx spec-man start "trocar cor do botão salvar na tela de perfil"
npx spec-man start "corrigir typo no rodapé" --yes --json
npx spec-man start "criar checkout PIX" --track control
```

| Flag | Efeito |
| :--- | :--- |
| `--track <lite\|control\|factory>` | Força a trilha desejada sem prompt interativo |
| `--learn` | Ativa o Modo Learn com Mentor (`beginner` detalhado por padrão) |
| `--stack <stack>` | Informa a tecnologia-alvo para as lições (ex.: `quarkus`, `node-ts`, `python`) |
| `--level <beginner\|guided\|practice>` | Define o nível de detalhe da lição (padrão: `beginner`) |
| `--from <pasta\|repo-git>` | Aponta pasta local ou repositório Git de referência para adaptar para outra stack (gera `.specman/references/source-analysis.md` sem alterar a origem) |
| `--yes` / `-y` | Aceita automaticamente a trilha recomendada e inicializa |
| `--json` | Emite resultado estruturado (`seq`, `track`, `slice_scope`, `needs_planner`, `branch`, `active_agents`) |

---

### `install`
Instala o Spec-Man no projeto atual (`.specman/`, `.specman/constitution.md`, `.specman/specs/`, skills `specman-*` nos harnesses escolhidos e blocos delimitados `<!-- spec-man:start/end -->` em `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` etc.). Cria backup automático em `.specman/.backups/` antes de gravar.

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
- **`factory` (SpecFactory):** ativa a camada superior de idealização com pensamento de negócio (**Market (`evidence.md` com fatos/hipóteses/lacunas) → Product Owner (`business-case.md` com preço ancorado, distribuição, conta simples e kill/pivot) → Humano (`gate approve business`) → CTO (`cto-blueprint.md` com custo e prazo de distribuição) → Humano (`gate approve cto`) → `handoff-factory.md` (`BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`)**). Fábrica 100% autônoma não é objetivo; bloqueável em repos corporativos via `mode.allow_factory_mode = false`.

---

### `factory "<ideia>"`
Inicializa uma nova pasta isolada (ou diretório vazio) na camada superior de idealização (**SpecFactory**), criando `idea.md`, `factory-run.json` e exibindo a splash exclusiva da SpecFactory. Bloqueia por padrão se o diretório já contiver código-fonte (exige `--dir <nova-pasta>` ou `--allow-existing`).

```bash
npx spec-man factory "SaaS de agendamentos para clínicas" --dir ./clinica-saas
npx spec-man factory --from ../todo-node --stack quarkus --learn --dir ./todo-quarkus
npx spec-man factory "Ideia teste" --dir ./teste-saas --dry-run --json
```

---

### `resume`, `connect`, `trace`, `hooks`, `modules`, `intro`

```bash
npx spec-man resume [--json]                 # Detecta demanda ativa e próximo passo
npx spec-man connect <provider> [--json]    # jira | trello | linear | github | penpot | pendev | figcraft | stitch | figma
npx spec-man trace [--strict] [--json]      # Gera e valida matriz REQ → AC → Task → Commit → Gate
npx spec-man hooks [install|uninstall|status] [--json]
npx spec-man modules [--json]               # Lista módulos escavados e detecta defasagem por commit
npx spec-man intro [on|off|status] [--factory|--control]
```

---

### `gate [task | autopilot]` e `gate approve|reject|waive <gate>`
Consulta/altera o ritmo humano ou registra aprovação auditável em `.specman/specs/<id>/gates-log.jsonl` (cadeia SHA-256 + `artifact_sha256` + `git_user`). Gates humanos (`business`, `cto`, `requirements`, `design`, `plan`, `policy`, `db_migration`) exigem terminal interativo real e confirmação digitada (`APROVAR <GATE>`). Gate `design` vincula protótipo/UI/design-system por SHA-256; gate `plan` vincula `tasks.md` + `backlog.json`; alterações posteriores invalidam o gate automaticamente.

Gates suportados: `business`, `cto`, `requirements`, `design`, `plan`, `task`, `db_migration`, `dependency_approval`, `delete_test`, `diff_budget`, `policy`, `pr_merge`, `rollback`.

---

### `learn [status | level | generate | error | hint | checkpoint | complete | review | seal | solution]`
Opera o **Modo Learn** com o agente `specman-mentor` (somente leitura no código do aluno; escreve exclusivamente em `.specman/learn/**`; padrão `beginner` bem detalhado sem precisar configurar perfil):

```bash
npx spec-man start "<demanda>" --learn --stack node-ts --level beginner
npx spec-man learn level [beginner|guided|practice] [--reason "..."]
npx spec-man learn generate [--task T01] [--level beginner|guided|practice]
npx spec-man learn status [--json]
npx spec-man learn error "<sintoma>" [--cause "..."] [--rule "..."] [--lesson <id>]
npx spec-man learn hint [--level 1|2|3] [--lesson <id>]
npx spec-man learn checkpoint --cmd "npm test" [--evidence "..."]
npx spec-man learn complete [--lesson <id>]
npx spec-man learn review [--lesson <id>]
npx spec-man learn seal [--lesson <id>]
npx spec-man learn solution [--lesson <id>]
```

---

### `validate [--phase <fase>] [--track <trilha>] [--diff] [--actor mentor] [--base <ref>] [--task <Txx>] [--strict] [--json]`
Executa validação determinística de JSON Schemas (`state.json`, `config.toml`, `backlog.json`, `gates-log.jsonl`, `factory-run.json`), `.specman/constitution.md`, fases (`business`, `cto`, `requirements`, `design`, `tasks`, `release`), **trilha `lite` (`brief.md`)** e enforcement real sobre o `git diff`.

- **Auto-escalonamento determinístico (`lite → control`):** na trilha `lite`, se o diff exceder `[lite].max_files` (`5`) ou `[lite].max_diff_lines` (`250`), tocar em `[lite].critical_path_patterns` (`auth`, `payment`, `billing`, `migrations`, `design-system`, `tokens.*`), adicionar dependência ou alterar fora de `files_scope`, o `validate --diff` bloqueia e exige escalonar para `control`.
- **Checks bloqueantes em `--phase business`:** falha quando `evidence.md` está ausente ou não separa Fatos observados de Hipóteses, preço está sem âncora ou sem plano de teste, distribuição não está declarada, métrica principal (`MET-01`) ou critério de matar/pivotar (`KILL-01`) está ausente, ou gate `business` foi aprovado sobre artefato alterado depois (SHA-256 divergente).
- **Checks bloqueantes em `--phase cto`:** exige stack, fundação, diagrama Mermaid/ADRs e **custo e prazo de distribuição** (licença de loja, comissão, revisão, infraestrutura e suporte) antes do gate `cto`.
- **Checks bloqueantes no modo `learn`:** falha quando lesson `beginner` omite conceito, configuração ou checkpoint; quando código comentado (`beginner`), esqueleto `TODO(learn)` (`guided`) ou `solution.md` lacrada (`practice`) está ausente; quando checkpoint é aprovado sem evidência; quando a lição fecha sem respostas de fixação em `notes.md`; ou quando `--actor mentor` detecta arquivo alterado fora de `.specman/learn/**`.
- **Checks bloqueantes no `--diff`:** arquivo fora de `files_scope`, segredos/arquivos sensíveis, migrations sem gate `db_migration`, novas dependências sem `dependency_approval`, alteração em arquivos protegidos (`.specman/config.toml`, `action.yml`, `schemas/**`, `.github/workflows/**`, `CODEOWNERS`) sem gate `policy`, diff acima do teto e testes apagados sem `delete_test`.

---

### `status`, `doctor`, `mcp`, `add-engine`, `update`, `uninstall`, `squad` e `demo`

```bash
npx spec-man status [agente] [--json]       # Report do Architect ou de um agente
npx spec-man doctor [--json]                # Integridade SHA-256, schemas, modo, módulos, Git, conectores
npx spec-man mcp [list|add <ids>]           # Catálogo e instalação de MCPs
npx spec-man add-engine <harness>           # Adiciona suporte a outro harness
npx spec-man update [--dry-run] [--clean]   # Atualiza skills/templates preservando customizações
npx spec-man uninstall [--dry-run] [--yes]  # Remove arquivos intactos e apenas o bloco delimitado do SpecMan
npx spec-man squad [--factory] [--no-anim]  # Galeria dos 20 agentes em duas camadas
npx spec-man demo [--factory] [--fast]      # Simulação completa (Control ou Factory → SpecMan)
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
| `/specman factory <ideia>` | Abre a Mesa de Idealização (`Market + Product Owner → gate business → CTO → gate cto → handoff-factory.md`) |
| `/specman mode control \| factory` | Alterna entre controle direto (`control`) e idealização de produto (`factory`) |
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

## Espelhamento com `openbot.run` (`specman openbot`)

Mantém o repositório `SpecMan` como fonte única versionada no Git espelhando os **9 agentes**, `avatar.png` (`512×512`), playbooks e o workflow de **8 estágios do SDLC** com seu workspace local do `openbot.run`:

```bash
# Pré-visualizar sem gravar nada em disco
npx spec-man openbot sync --dry-run

# Sincronizar para ~/OpenBot (preserva model/provider em agent.json e protege edições locais via SHA-256)
npx spec-man openbot sync [--target ~/OpenBot] [--force] [--json]

# Ver status de sincronização e drift (.specman-mirror.json)
npx spec-man openbot status [--target ~/OpenBot] [--json]

# Importar ajustes feitos no OpenBot de volta para agents/ no Git
npx spec-man openbot pull [--target ~/OpenBot] [--dry-run] [--json]
```

Seção opcional em `.specman/config.toml`:

```toml
[openbot]
enabled = true
root_dir = "~/OpenBot"
sync_mode = "bidirectional"
preserve_model_config = true
```
