<div align="center">

<p>
  <img src="assets/ghosts/specman.svg" width="36" height="36" alt="Spec-Man" />
  &nbsp;&nbsp;
  <img src="assets/ghosts/mark.svg" width="24" height="24" alt="Mark" />
  <img src="assets/ghosts/alan.svg" width="24" height="24" alt="Alan" />
  <img src="assets/ghosts/martin.svg" width="24" height="24" alt="Martin" />
  <img src="assets/ghosts/elon.svg" width="24" height="24" alt="Elon" />
  <img src="assets/ghosts/grace.svg" width="24" height="24" alt="Grace" />
  <img src="assets/ghosts/linus.svg" width="24" height="24" alt="Linus" />
  <img src="assets/ghosts/steve.svg" width="24" height="24" alt="Steve" />
  <img src="assets/ghosts/dieter.svg" width="24" height="24" alt="Dieter" />
  <img src="assets/ghosts/larry.svg" width="24" height="24" alt="Larry" />
  <img src="assets/ghosts/bob.svg" width="24" height="24" alt="Bob" />
  <img src="assets/ghosts/dan.svg" width="24" height="24" alt="Dan" />
  <img src="assets/ghosts/margaret.svg" width="24" height="24" alt="Margaret" />
  <img src="assets/ghosts/james.svg" width="24" height="24" alt="James" />
  <img src="assets/ghosts/guido.svg" width="24" height="24" alt="Guido" />
</p>

# SPEC-MAN

**Explorar · Especificar · Evoluir**

*Squad multiagente guiado por especificações (`requirements → design → tasks`) para qualquer harness de IA e qualquer stack.*

[![Version](https://img.shields.io/badge/version-2.2.0-00b4d8?style=flat-square)](package.json)
[![Node](https://img.shields.io/badge/node-%3E%3D18.20.2-22c55e?style=flat-square)](package.json)
[![Agents](https://img.shields.io/badge/squad-14%20agentes-a855f7?style=flat-square)](#o-squad-14-agentes)
[![Harnesses](https://img.shields.io/badge/harnesses-14%20suportados-f59e0b?style=flat-square)](#harnesses-suportados)
[![License](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)

[Instalação](#-instalação-rápida) · [Como funciona](#-fluxo-de-trabalho) · [O Squad](#-o-squad-14-agentes) · [Comandos CLI](#-comandos-da-cli) · [Comandos no Chat](#-comandos-no-chat) · [Guia Detalhado](docs/WORKFLOW.md)

</div>

---

## Por que Spec-Man?

Pedir código direto no chat funciona para scripts pequenos, mas em projetos reais vira retrabalho, diffs gigantes e perda de contexto. O **Spec-Man** organiza o desenvolvimento em um fluxo previsível, rastreável e transparente:

- **Especificação antes do código:** nenhuma linha de código é alterada antes de `requirements.md`, `design.md` e `tasks.md` serem aprovados.
- **Tasks verticais enxutas:** cada **Task** representa uma funcionalidade coesa (ex.: `CRUD de Produtos`) fatiada em **Subtasks verticais** (`getAll`, `getById`, `insert`, `update`, `delete`), mantendo os diffs curtos e fáceis de revisar ou reverter.
- **Gates humanos sob seu controle:** alterne a qualquer momento entre `task` (pausa após cada tarefa com diff e opção `DESFAZER`) e `autopilot` (contínuo até pedir autorização para abrir o PR).
- **Zero lock-in:** funciona direto no seu harness favorito (Claude Code, Codex, OpenCode, Antigravity, Gemini CLI, Cursor, Windsurf, Copilot, etc.) sem pedir nem armazenar chaves de LLM.

---

## Instalação Rápida

Na raiz do seu projeto:

```bash
# Wizard interativo (detecta harnesses, exibe splashscreen neon e configura o squad)
npx github:westertoliveira/SpecMan install

# Instalação rápida com padrões detectados
npx github:westertoliveira/SpecMan install --yes
```

Quer testar o visual neon e ver uma demanda simulada da spec até o PR antes de instalar?

```bash
npx github:westertoliveira/SpecMan squad         # Galeria neon animada dos 14 agentes
npx github:westertoliveira/SpecMan demo          # Simulação completa (6 fases → PR #42)
```

> Depois de instalar, abra seu harness de IA e digite **`/specman`** para iniciar ou retomar uma demanda.

---

## Fluxo de Trabalho

```mermaid
flowchart LR
    A["1. Descoberta<br/>Alan · James · Margaret"] --> B["2. Especificação<br/>Martin"]
    B --> C["3. Planejamento<br/>Elon · Grace"]
    C --> G{"Gate Humano<br/>Aprovar Plano"}
    G -->|Aprovado| D["4. Ondas Paralelas<br/>Linus + Especialistas"]
    D --> E["5. Verificação<br/>James CI → Margaret QA → Guido Review"]
    E --> P{"Autorização<br/>Push & PR"}
    P -->|Autorizado| F["6. PR Aberto<br/>Revisão & Merge Humanos"]
```

1. **Descoberta:** **Alan** mapeia a *Alma do Projeto* (`_sdd/context/project-soul.md`) e o *Steering* (`product.md`, `tech.md`, `structure.md`); **James** e **Margaret** registram comandos reais de CI e testes.
2. **Especificação:** **Martin** gera `requirements.md` (critérios `REQ-xx` / `AC-xx.y`) e `design.md` (arquitetura, Mermaid e contratos).
3. **Planejamento:** **Elon** fatia o plano em `Épico → História → Task → Subtask` (`tasks.md` + `backlog.json`). **A implementação só começa após sua aprovação.**
4. **Execução em Ondas:** **Linus** coordena **Steve**, **Dieter**, **Larry**, **Bob** e **Dan** sem conflito de `files_scope`; **Grace** mantém `board.md` e trackers sincronizados.
5. **Verificação Independente:** **James** roda lint/build/testes, **Margaret** valida cada critério `AC-xx.y` e **Guido** audita spec, segurança e diff.
6. **Entrega Segura:** `git push` e abertura de PR exigem autorização explícita. O squad **nunca aprova o próprio PR nem faz merge** em `main` ou `develop`.

> Veja o passo a passo detalhado com exemplos de artefatos em **[docs/WORKFLOW.md](docs/WORKFLOW.md)**.

---

## O Squad (14 Agentes)

| | Agente | Papel | Responsabilidade Principal |
| :---: | :--- | :--- | :--- |
| <img src="assets/ghosts/mark.svg" width="20" height="20" alt="Mark"> | **Mark** | Orquestrador | Ponto de entrada (`/specman`), controle de gates e fechamento |
| <img src="assets/ghosts/alan.svg" width="20" height="20" alt="Alan"> | **Alan** | Escavador | Extrai *Alma do Projeto*, stack, invariantes e steering |
| <img src="assets/ghosts/martin.svg" width="20" height="20" alt="Martin"> | **Martin** | Arquiteto | Escreve `requirements.md`, `design.md` e gera o report de `status` |
| <img src="assets/ghosts/elon.svg" width="20" height="20" alt="Elon"> | **Elon** | Planner | Fatia em `Épico → História → Task → Subtask` com `files_scope` |
| <img src="assets/ghosts/grace.svg" width="20" height="20" alt="Grace"> | **Grace** | Scribber | Atualiza `board.md` e sincroniza Jira, Trello, GitHub ou Linear |
| <img src="assets/ghosts/linus.svg" width="20" height="20" alt="Linus"> | **Linus** | Coordenador | Agrupa tasks sem conflito em ondas e coordena os especialistas |
| <img src="assets/ghosts/steve.svg" width="20" height="20" alt="Steve"> | **Steve** | UX Design | Fluxos, estados (`loading`/`empty`/`error`/`success`) e wireframes |
| <img src="assets/ghosts/dieter.svg" width="20" height="20" alt="Dieter"> | **Dieter** | UI Design | Design System, tokens e protótipos HTML responsivos |
| <img src="assets/ghosts/larry.svg" width="20" height="20" alt="Larry"> | **Larry** | DB Specialist | Modelagem, migrations reversíveis, índices e segurança de dados |
| <img src="assets/ghosts/bob.svg" width="20" height="20" alt="Bob"> | **Bob** | Backend | APIs, regras de negócio, contratos e testes backend |
| <img src="assets/ghosts/dan.svg" width="20" height="20" alt="Dan"> | **Dan** | Frontend | Componentes, telas, acessibilidade e testes E2E |
| <img src="assets/ghosts/margaret.svg" width="20" height="20" alt="Margaret"> | **Margaret** | QA | Valida todos os `AC-xx.y`, casos de borda e regressão |
| <img src="assets/ghosts/james.svg" width="20" height="20" alt="James"> | **James** | CI / Jenkins | Executa lint, typecheck, build, testes e pipelines locais |
| <img src="assets/ghosts/guido.svg" width="20" height="20" alt="Guido"> | **Guido** | Reviewer | Audita spec, segurança, diff e emite parecer técnico para o PR |

---

## Comandos da CLI

| Comando | Descrição |
| :--- | :--- |
| `specman install [--yes] [--no-anim]` | Instala skills, templates e configuração em `.specman/` e `_sdd/` |
| `specman status` | **Report do Arquiteto (Martin):** % concluída, checklist `Épico → História → Task → Subtask`, entregas e diff Git |
| `specman status <agente>` | Report específico do agente (ex.: `specman status bob`, `specman status qa`) com subtasks e diff do escopo |
| `specman gate [task\|autopilot]` | Consulta ou alterna o ritmo dos gates humanos |
| `specman validate [--phase p] [--diff]` | Valida estrutura, ciclos, cobertura `REQ`/`AC`, `files_scope` e granularidade de tasks |
| `specman doctor` | Verifica integridade via manifesto SHA-256, harnesses, Git, conectores e MCPs |
| `specman mcp [list\|add]` | Conecta servidores MCP (Jira, Trello, Figma, Stitch, IntelliJ, Pencil, Playwright...) |
| `specman add-engine` | Adiciona suporte a novos harnesses no projeto atual |
| `specman update [--clean]` | Atualiza skills, templates e avatares preservando arquivos editados pelo usuário |
| `specman squad` | Exibe a splashscreen arcade neon e a galeria animada dos 14 agentes |
| `specman demo [--fast]` | Simula uma demanda completa em 6 fases (da spec ao PR #42) |
| `specman uninstall` | Remove `.specman/` e arquivos intactos com segurança, preservando customizações |

### Exemplo de `specman status`

```text
  ᗣ Report do Arquiteto (Martin) — Situação Atual:
    % Concluída:    [#######-------------] 33% (1/3)

  Checklist completo (Épicos → Histórias → Tasks → Subtasks):
  [~] Épico E01 — Gestão de Produtos
    [~] História H01 — CRUD Vertical de Produtos
      [x] T01 — CRUD de Produtos (Backend) [done] · backend (2/2 subtasks)
        [x] ST01.1 getAll + getById
        [x] ST01.2 insert + validação
      [~] T02 — Atualização e Remoção [in_progress] · backend (1/2 subtasks)
        [x] ST02.1 update (PUT /api/products/:id)
        [ ] ST02.2 delete (soft-delete + teste)

  O que foi entregue (1/3 task(s)):
    ✅ T01 — CRUD de Produtos (Backend) · escopo: src/products/service.ts

  Arquivos alterados (diff):
    +42 -3  src/products/service.ts
    + src/products/service.test.ts (novo arquivo)
```

---

## Comandos no Chat

| Comando no Chat | O que faz |
| :--- | :--- |
| `/specman` | Inicia nova demanda ou retoma exatamente do ponto salvo em disco |
| `/specman status [agente]` | Report completo do Arquiteto (ou filtrado por agente) com árvore e diff |
| `/specman gate task \| autopilot` | Alterna entre pausar a cada task ou seguir contínuo até o PR |
| `/specman investigate <fluxo>` | Investigação 100% somente leitura gerando mapa de chamadas e invariantes |
| `/specman refactor <alvo>` | Refatoração segura com baseline de testes, invariantes, QA e review |
| `/specman hotfix <bug>` | Correção rápida com teste de regressão, CI, QA e PR |
| `/specman rollback <Txx>` | Reverte commits de uma task com `git revert` e atualiza backlog/board |
| `/specman pr-status` | Verifica checks do CI remoto e comentários de review no PR |
| `/specman design-system` | Cataloga componentes e gera tokens + showroom dev-only |
| `/specman pause \| resume` | Pausa a demanda atual com handoff ou retoma uma demanda pausada |
| `/specman sync` | Atualiza Alma do Projeto e Steering de forma incremental |
| `/specman help` | Explica os 14 agentes e comandos em linguagem simples |

---

## Estrutura Gerada no Projeto

```text
seu-projeto/
├── .specman/                     # Configuração, manifesto SHA-256, templates e avatares 18×18
│   ├── state.json
│   ├── config.toml
│   ├── config.user.toml          # Overrides pessoais (ignorado no Git)
│   ├── assets/ghosts/*.svg
│   └── templates/
└── _sdd/                         # Artefatos da especificação (versionáveis no Git)
    ├── context/project-soul.md
    ├── steering/{product,tech,structure}.md
    └── specs/<id-da-demanda>/
        ├── requirements.md
        ├── design.md
        ├── tasks.md
        ├── backlog.json
        ├── board.md
        ├── ci-report.md
        ├── qa-report.md
        └── reviews/
```

---

## Harnesses Suportados

Claude Code · Codex · OpenCode · Antigravity · Gemini CLI · Cursor · Windsurf · GitHub Copilot · Cline · Roo Code · Amazon Q · Aider · Continue · OpenHands.

---

## Documentação Completa

- **[Guia do Fluxo de Trabalho (docs/WORKFLOW.md)](docs/WORKFLOW.md)** — Anatomia das 6 fases, granularidade vertical (`Task` + `Subtasks`), gates `task`/`autopilot` e segurança de manifesto SHA-256.
- **[Guia dos 14 Agentes (docs/AGENTS.md)](docs/AGENTS.md)** — Mapa de colaboração Mermaid, limites de escrita, artefatos e invocação direta de cada agente.
- **[Referência CLI & Chat (docs/CLI_REFERENCE.md)](docs/CLI_REFERENCE.md)** — Todas as flags, exemplos de saída, `config.toml`/`config.user.toml` e comandos de chat.

---

## Desenvolvimento

```bash
npm ci
npm test
npm pack --dry-run
```

> Inspirado na arquitetura de instalação e *Alma do Projeto* do [Reversa](https://github.com/sandeco/reversa) e no fluxo de specs do [Kiro](https://kiro.dev/docs/specs/). O Spec-Man não solicita nem armazena chaves de API de LLMs.
