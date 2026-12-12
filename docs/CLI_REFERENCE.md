# Referência Completa — CLI, Chat & Configuração

---

## 1. Comandos da CLI (`npx spec-man <comando>` ou `specman <comando>`)

### `install`
Instala o Spec-Man no projeto atual (`.specman/`, `_sdd/specs/`, skills nos harnesses escolhidos e arquivos de entrada como `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`).

```bash
npx spec-man install
npx spec-man install --yes
npx spec-man install --yes --engines=claude-code,codex,opencode --gate=autopilot
npx spec-man install --no-anim
```

| Flag | Efeito |
| :--- | :--- |
| `--yes` / `-y` | Instalação não-interativa usando harnesses detectados e defaults seguros |
| `--no-anim` | Pula a animação arcade inicial |
| `--engines=<lista>` | Define harnesses separados por vírgula (`claude-code`, `codex`, `opencode`, `antigravity`, `gemini-cli`, `cursor`, etc.) |
| `--gate=<modo>` | Define ritmo inicial (`task` ou `autopilot`) |

---

### `status [agente]`
Exibe o estado do projeto e da demanda ativa diretamente no terminal.

```bash
npx spec-man status           # Report do Arquiteto (Martin) + árvore completa + entregas + diff
npx spec-man status bob       # Report filtrado para Bob (Backend) + subtasks + diff do escopo
npx spec-man arquiteto status # Atalho equivalente
```

O que é exibido em `specman status`:
1. Metadados do projeto (versão, harnesses, gate ativo, estratégia Git, Scribber).
2. **Report do Arquiteto (Martin):** `% concluída`, links clicáveis `file://`, em andamento e próximas.
3. **Checklist completo:** `Épico [x]/[ ] → História [x]/[ ] → Task [x]/[~]/[ ] → Subtasks [x]/[ ]`.
4. **O que foi entregue:** lista de tasks concluídas (`✅`) com seu escopo.
5. **Arquivos alterados (diff):** resumo `+linhas / -linhas` via `git diff --numstat` e novos arquivos de código.

---

### `gate [task | autopilot]`
Consulta ou alterna o ritmo dos gates humanos (atualiza `.specman/state.json` e `.specman/config.toml`).

```bash
npx spec-man gate             # Mostra o modo ativo
npx spec-man gate task        # Pausa após cada Task com diff e opção DESFAZER
npx spec-man gate autopilot   # Contínuo após aprovação do plano até pedir autorização para PR
```

---

### `validate [--phase <fase>] [--diff]`
Executa verificações determinísticas nos artefatos de especificação e no `backlog.json`.

```bash
npx spec-man validate
npx spec-man validate --phase requirements
npx spec-man validate --phase design
npx spec-man validate --phase tasks
npx spec-man validate --diff
```

Verificações realizadas:
- Teto de linhas recomendadas (`project-soul.md` ≤ 60, `steering/*.md` ≤ 45, `handoff.md` ≤ 45).
- Formato Kiro obrigatório por fase (`- [ ]`, `REQ-xx`/`AC-xx.y`, diagrama Mermaid em `design.md`, blocos `Objetivo`/`Implementação`/`Testes`/`Demo` em `tasks.md`).
- Detecção de ciclos em `depends_on` no `backlog.json`.
- Cobertura cruzada entre `requirements.md` e `tasks.md`/`backlog.json`.
- **Granularidade:** avisa quando uma task ultrapassa 8 itens em `files_scope` ou não possui `subtasks`.
- Com `--diff`: compara arquivos alterados no Git com o `files_scope` planejado.

---

### `doctor`
Diagnóstico completo do ambiente:
- Integridade de todos os arquivos instalados via manifesto **SHA-256** (intactos, customizados, ausentes).
- Harnesses configurados e status do repositório Git.
- Conectores do Scribber (`gh`, `acli`/`jira`, variáveis Jira/Trello, Board local) e MCPs ativos.

---

### `mcp [list | add <nomes>]`
Configura servidores MCP nos arquivos nativos dos harnesses instalados (`.mcp.json`, `.agents/mcp_config.json`, `opencode.json`, etc.) e gera `.specman/mcp.env.example` **sem gravar tokens em disco**.

```bash
npx spec-man mcp list
npx spec-man mcp add jira,figma,playwright
```

---

### `add-engine`, `update`, `uninstall`, `squad` e `demo`

```bash
npx spec-man add-engine cursor   # Adiciona suporte a outro harness
npx spec-man update [--clean]    # Atualiza skills/templates/avatares preservando edições do usuário
npx spec-man uninstall [--yes]   # Remove .specman/ e arquivos intactos (preserva customizações)
npx spec-man squad               # Splashscreen arcade neon + galeria animada dos 14 agentes
npx spec-man demo [--fast]       # Simulação completa de uma demanda (6 fases → PR #42)
```

---

## 2. Configuração (`.specman/config.toml` e `config.user.toml`)

O arquivo `.specman/config.toml` guarda a configuração compartilhada do projeto. Para overrides pessoais na sua máquina (ignorado no Git), edite `.specman/config.user.toml`:

```toml
[gates]
execution_level = "task"     # "task" | "autopilot"
db_migration = true          # Pausa em alterações críticas de schema (Larry)
parallel_dispatch = false    # Ativa despacho paralelo quando o harness suportar
max_parallel_devs = 3

[git]
strategy = "story"           # "story" | "epic" | "current"

[tracker]
provider = "auto"            # "auto" | "jira" | "trello" | "github" | "linear" | "local"
```

---

## 3. Comandos no Chat da IA

| Comando | Uso |
| :--- | :--- |
| `/specman` | Inicia nova demanda ou retoma do ponto exato salvo em disco |
| `/specman status [agente]` | Report executivo do Arquiteto (ou específico de um agente) com árvore e diff |
| `/specman gate task \| autopilot` | Troca o ritmo sem sair da conversa |
| `/specman investigate <fluxo>` | Investigação somente leitura com mapa de chamadas e invariantes |
| `/specman refactor <alvo>` | Refatoração com baseline de testes, invariantes, QA e review |
| `/specman hotfix <bug>` | Correção rápida com teste de regressão, CI, QA e PR |
| `/specman rollback <Txx>` | Reverte commits de uma task usando `git revert` |
| `/specman amend <ajuste>` | Registra emenda formal na spec antes de alterar código |
| `/specman design-system` | Cataloga componentes, tokens e gera showroom dev-only |
| `/specman pr-status` | Verifica checks do CI remoto e comentários de review no PR |
| `/specman pause \| resume` | Pausa demanda com handoff ou retoma uma demanda pausada |
| `/specman sync` | Atualiza Alma do Projeto e Steering incrementalmente |
| `/specman help` | Guia rápido dos 14 agentes em linguagem simples |
