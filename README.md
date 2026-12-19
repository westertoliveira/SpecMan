<div align="center">

<p>
  <img src="assets/ghosts/specman.svg" width="36" height="36" alt="Spec-Man" />
  &nbsp;&nbsp;
  <img src="assets/ghosts/orchestrator.svg" width="24" height="24" alt="Orchestrator" />
  <img src="assets/ghosts/architect.svg" width="24" height="24" alt="Architect" />
  <img src="assets/ghosts/designer.svg" width="24" height="24" alt="Designer" />
  <img src="assets/ghosts/planner.svg" width="24" height="24" alt="Planner" />
  <img src="assets/ghosts/backend-dev.svg" width="24" height="24" alt="Backend Dev" />
  <img src="assets/ghosts/frontend-dev.svg" width="24" height="24" alt="Frontend Dev" />
  <img src="assets/ghosts/qa-engineer.svg" width="24" height="24" alt="QA & CI" />
  <img src="assets/ghosts/reviewer.svg" width="24" height="24" alt="Reviewer & Security" />
  <img src="assets/ghosts/ops.svg" width="24" height="24" alt="Ops & Release" />
  &nbsp;·&nbsp;
  <img src="assets/ghosts/mentor.svg" width="24" height="24" alt="Mentor (SpecLearn)" />
</p>

# SPEC-MAN · SPEC-LEARN

**12 Agentes Nomeados · 3 Loops Aninhados · `autonomy-level 0–6` · 7 Fases do SDLC · 3 Mecanismos Transversais**

*Squad multiagente AI-Native guiado por especificações em **12 agentes nomeados** (11 Core + 1 Learning Mentor), com **delegação nativa de subagentes** (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json` + `HANDOFF_PACKET`), **9 comandos por intenção** (`/task`, `/feature`, `/refactor`, `/bugfix`, `/optimize`, `/migrate`, `/design`, `/beautify`, `/debug`), **escala `autonomy-level 0–6`**, **entrevista humana UX/UI** (`ui/<Hxx>-brief.md` + gate `design_brief`) e **3 Loops Aninhados** (`Lifecycle → Unit → Session` com `Explore` read-only prévio).*

[![Version](https://img.shields.io/badge/version-5.0.0-00b4d8?style=flat-square)](package.json)
[![Node](https://img.shields.io/badge/node-%3E%3D22.0.0-22c55e?style=flat-square)](package.json)
[![Agents](https://img.shields.io/badge/squad-12%20agentes%20(11%20core%20%2B%201%20mentor)-a855f7?style=flat-square)](#o-squad-10-agentes)
[![Harnesses](https://img.shields.io/badge/harnesses-14%20suportados-f59e0b?style=flat-square)](#harnesses-suportados)
[![License](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)

## Novidades AI-Native SDLC

- **Delegação real de subagentes nomeados:** o instalador gera definições nativas de subagente em `.claude/agents/<id>.md`, `.agents/agents/<id>.md` e `.specman/_config/subagents.json`. Nenhum agente genérico é usado; cada papel entrega um `HANDOFF_PACKET` para o próximo ID oficial.
- **9 Comandos por Intenção (`/intent`):** `specman /task`, `/feature`, `/refactor`, `/bugfix`, `/debug`, `/optimize`, `/migrate`, `/design`, `/beautify`.
- **12 Agentes Padronizados:** inclui **`specman-product-manager`** e **`specman-business-analyst`**, renomeia `qa` → **`specman-qa-engineer`**, e padroniza os demais IDs (`specman-architect`, `specman-product-designer`, `specman-backend-engineer`, `specman-frontend-engineer`, `specman-security-reviewer`, `specman-release-ops`) com **aliases retrocompatíveis**.
- **Entrevista UX/UI com Gate Humano:** `specman-product-designer` sempre coleta referências, sites exemplo, prints, paleta, tipografia e densidade em `ui/<Hxx>-brief.md` e aguarda **`design_brief`** antes de gerar tokens/protótipo (`design`).
- **Escala `autonomy-level` (`0` a `6`):** `0 autocomplete` → `1 guided-example` → `2 pair-programming` → `3 reviewed-task` → **`4 spec-driven` *(padrão)*** → `5 supervised-autopilot` → `6 dark-factory`. Aliases legados (`lite`, `control`, `autopilot`, `learn`) continuam aceitos.
- **3 Loops Aninhados + Guardrails:** `Lifecycle` (7 fases) → `Unit` (`Compound` triage: `check → rule → note`) → `Session` (`Explore` read-only → `Plan` → `Implement` → `Verify` → `Commit`). Inclui **`locked_tests`**, **`spec drift check`**, hook **`pre-commit`**, **`verify.md`** (Fresh Verifier), **`compound-note.md`**, **`EVAL 5/6`** e métricas *leading* (**`Flow Signals`**) em `specman status`.

[Instalação](#instalação-rápida) · [7 Fases & 3 Mecanismos](#as-7-fases-do-sdlc--3-mecanismos-transversais) · [O Squad (10 Agentes)](#o-squad-10-agentes) · [OpenBot & Super-Board](#espelho-openbotrun--integração-super-board) · [Modo Learn (`--learn`)](#modo-learn--adaptação-de-projetos---learn----from) · [Enforcement no PR](#enforcement-determinístico-no-pr-github-action) · [Comandos CLI](#comandos-da-cli) · [Comandos no Chat](#comandos-no-chat) · [Guia Detalhado](docs/WORKFLOW.md)

</div>

---

## Por que Spec-Man?

Pedir código direto no chat funciona para scripts pequenos, mas em projetos reais vira retrabalho, diffs gigantes e perda de contexto. O **Spec-Man** organiza tudo em **2 modos claros** (alternáveis com `specman mode control|learn`) e **3 mecanismos transversais de governança**:

- **Modo 1 — `SpecMan` (`lite` | `control` · `specman` · `/specman`):** **fluxo de desenvolvimento guiado por especificações para código já existente.** Cobre correções pontuais e ajustes locais (`lite`), features médias e grandes nas 7 Fases (`control`), bugfix, refactor, reverse-engineering (`investigate`) e upgrade de stack (`upgrade`). Todos os artefatos são revisados contra a Base de Conhecimento, com `validate --diff` bloqueando alterações fora de `files_scope`, segredos, migrations sem gate, alterações diretas na KB sem aprovação e testes apagados.
- **Modo 2 — `SpecLearn` (`learn` / `--learn` · `speclearn` · `/speclearn`):** **fluxo de aprendizado guiado com IA** (combinável com `lite` e `control`). Passe um **projeto, caso de uso, tema, tecnologia ou aplicação** (ex.: `speclearn "microsserviços com Spring Boot" --stack java-spring` ou `specman start --from ./projeto-ref --learn`) e o **Mentor (Professor)** ensina de forma didática, detalhada, simples e ilustrativa em um **Roadmap Progressivo por Fases**, escrevendo **somente no chat e em `.specman/learn/**`** (nunca no código do aluno).
- **Regra de bolso:** **código existente, feature e correção, SpecMan. Produto novo e negócio, SpecFactory** (repositório separado — veja [decisão de separação](docs/DECISION-SPECFACTORY-SEPARATION.md)).
- **Tudo unificado em `.specman/`:** specs, steering, Base de Conhecimento (`.specman/knowledge/`), operações (`.specman/ops/`), aprendizado (`.specman/learn/`), avatares PNG (`24×24` inline e `512×512` HD) e estado ficam em um único diretório.
- **Retomada automática e zero lock-in:** sempre que `/specman` inicia, detecta demandas em andamento no `state.json` e no disco para continuar automaticamente. Funciona 100% local/offline e sem telemetria em 14 harnesses.

---

## Instalação Rápida

Canal oficial de distribuição: **npm** (`npx @wester.toliveira/spec-man`). Alternativa via GitHub: `npx github:westertoliveira/SpecMan`. Na raiz de qualquer projeto (novo ou existente):

```bash
# Instalação completa em 1 comando: SpecMan + espelho OpenBot + integração Super-Board
npx @wester.toliveira/spec-man install --full --yes

# Wizard interativo (detecta harnesses, exibe splashscreen neon e pergunta se deseja OpenBot/Super-Board)
npx @wester.toliveira/spec-man install

# Simular antes de escrever qualquer arquivo (ideal para repositórios corporativos)
npx @wester.toliveira/spec-man install --dry-run

# Instalação enxuta apenas do SpecMan (offline, cria backup automático para rollback)
npx @wester.toliveira/spec-man install --yes --offline

# Combinações seletivas
npx @wester.toliveira/spec-man install --with-openbot --with-superboard --yes
```

Quer testar as splashscreens neon e uma simulação antes de instalar?

```bash
npx @wester.toliveira/spec-man squad          # Galeria neon animada dos 9 agentes Core
npx @wester.toliveira/spec-man squad --learn  # Splash do SpecLearn (Mentor Professor)
npx @wester.toliveira/spec-man demo           # Simulação completa das 7 Fases → PR & Release
```

> Atualizando de uma versão anterior? Rode `npx @wester.toliveira/spec-man update --yes` — o comando atualiza agentes/templates preservando customizações e salva backup em `.specman/.backups/`. A partir da v4.0.0 não há migração automática de agentes legados de versões anteriores; se você vem de uma instalação antiga, reinstale os 10 agentes atuais.

---

## As 7 Fases do SDLC + 3 Mecanismos Transversais

```mermaid
flowchart TB
    subgraph M1["Mecanismo 1 · Base de Conhecimento Viva (.specman/knowledge/)"]
        KB["7 Pilares: Arquitetura · Segurança · Código · Stack · ADRs · Design · Testes<br/>Leitura seletiva antes de cada tarefa · Atualização só via proposta + aprovação humana"]
    end

    P1["1. Requirements & Analysis<br/>Architect → requirements.md"]
    P2["2. Design & Architecture<br/>Architect + Designer → design.md / ui-spec.md"]
    P3["3. Planning & Decomposition<br/>Planner → tasks.md / subtasks.md"]
    P4["4. Implementation & Build<br/>Backend Dev + Frontend Dev → código + testes"]
    P5["5. Test & Verification<br/>QA & CI + Reviewer → ci-report / qa-report / pr-review"]
    P6["6. Deployment & Release<br/>Ops & Release → release-report.md"]
    P7["7. Operations & Maintenance<br/>Ops & Release → ops-health / incidents / feedback"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7
    P7 -.->|"Feedback Loop (lições & propostas)"| KB

    subgraph M2["Mecanismo 2 · Revisão Independente contra a KB"]
        REV["Reviewer & Security valida todo artefato contra os pilares da KB<br/>Reprovado → retorna com achados estruturados (máx. 2 ciclos em review-cycles.json)"]
    end

    subgraph M3["Mecanismo 3 · Escalonamento & Aprovação Humana"]
        HUM["Dispara quando: limite de ciclos atingido · item ambíguo · domínio de alto risco<br/>Gates: requirements · design · plan · policy · db_migration · risk_approval · kb_update · pr_merge · deploy · rollback"]
    end

    KB -.-> P1 & P2 & P3 & P4 & P5 & P6 & P7
    P1 & P2 & P3 & P4 & P5 & P6 -.-> REV
    REV -.->|"Ciclos > limite / risco / ambiguidade"| HUM
```

### Os 3 Mecanismos em detalhe

1. **Mecanismo 1 — Base de Conhecimento Viva (`.specman/knowledge/`):**
   - 7 pilares versionados no repositório: `architecture-patterns.md`, `security-policies.md`, `coding-conventions.md`, `approved-tech-stack.md`, `past-decisions.md`, `design-patterns.md` e `testing-standards.md`.
   - Antes de cada tarefa, cada agente carrega **apenas os pilares relevantes ao seu papel** (declarados em `Base de Conhecimento (lê)` no cabeçalho da skill).
   - Quando uma nova decisão técnica é tomada, o agente abre uma proposta em `.specman/knowledge/proposals/` via `specman kb propose`; ela só entra no pilar oficial após **aprovação humana interativa (TTY)** via `specman kb approve` (gate `kb_update`). Alterações diretas nos pilares sem gate são bloqueadas pelo `validate --diff`.

2. **Mecanismo 2 — Revisão Independente contra a Base de Conhecimento:**
   - Todo artefato relevante (`requirements.md`, `design.md`, `ui-spec.md`, `tasks.md`, código/diff, `release-report.md`) passa por revisão do **Reviewer & Security** contra os pilares da KB.
   - Se reprovado, retorna ao autor com descobertas estruturadas (arquivo, pilar violado, evidência e correção esperada).
   - O contador de ciclos é persistido em `.specman/specs/<id>/review-cycles.json` com limite padrão `max_review_cycles = 2` (em demandas `lite`, a revisão é otimizada para **1 rodada consolidada** no PR/diff).

3. **Mecanismo 3 — Escalonamento & Aprovação Humana:**
   - **Limite de tentativas atingido:** ao bater `max_review_cycles`, o item é marcado como `ESCALATED_TO_HUMAN` e pausa até decisão humana.
   - **Ambiguidade:** requisitos ou trade-offs sem resposta objetiva escalam com opções claras `[1] a/b/c`.
   - **Alto risco:** mudanças envolvendo pagamentos, autenticação, PII, multi-tenant, migrations de banco, políticas/KB, merge de PR, deploy ou rollback exigem gate humano explícito (`risk_approval`, `db_migration`, `policy`, `kb_update`, `pr_merge`, `deploy`, `rollback`).

---

## O Squad (10 Agentes)

Todos os agentes possuem cabeçalho padronizado (**Fase**, **Base de Conhecimento (lê)**, **Lê**, **Produz**, **Entrega**) e identidade visual baseada exclusivamente nos PNGs do Pac-Man (`24×24` inline em `.specman/assets/ghosts/inline/*.png` para chat e `512×512` HD para OpenBot, sem emojis de fallback).

### 9 Agentes Core (`control`)

| Agente | Skill | Fase(s) | Responsabilidade Principal |
| :--- | :--- | :--- | :--- |
| **Orchestrator** | `specman` | Todas (1–7) | Roteamento, checkpoints de estado, controle de gates/escalonamento e orquestração de ondas |
| **Architect** | `specman-arquiteto` | Fases 1 e 2 | Descoberta do repositório, `requirements.md` (EARS + `AC-xx.y`), `design.md` e ADRs |
| **Designer** | `specman-designer` | Fase 2 (UI) | `ui-spec.md`, tokens, estados de interface, fluxos e acessibilidade (WCAG AA) |
| **Planner** | `specman-planner` | Fase 3 | Decomposição em `tasks.md` / `subtasks.md`, grafo de ondas paralelas e `files_scope` |
| **Backend Dev** | `specman-dev-senior-backend` | Fase 4 (Back) | Implementação de APIs, regras de negócio, integrações, migrations e testes backend |
| **Frontend Dev** | `specman-dev-senior-frontend` | Fase 4 (Front) | Implementação de UI, estado, acessibilidade, integrações e testes frontend |
| **QA & CI** | `specman-qa` | Fase 5 | Execução de CI/testes (`ci-report.md`), validação E2E/ACs (`qa-report.md`) e regressão |
| **Reviewer & Security** | `specman-reviewer` | Mecanismo 2 (Todas) + Fase 5 | Revisão independente contra a KB, OWASP/segurança, `validate --diff` e `pr-review.md` |
| **Ops & Release** | `specman-ops` | Fases 6 e 7 | Deploy/release (`release-report.md`), monitoramento, incidentes, rollback e feedback loop |

### 1 Agente de Aprendizado (`learn`)

| Agente | Skill | Escopo | Responsabilidade Principal |
| :--- | :--- | :--- | :--- |
| **Mentor (Professor)** | `specman-mentor` | `.specman/learn/**` | Ensina qualquer projeto, caso de uso, tema, tecnologia ou aplicação de forma didática, simples e ilustrativa |

---

## Espelho `openbot.run` & Integração `super-board`

### 1. Espelhamento Bidirecional com `openbot.run`

Use os mesmos 10 agentes, avatares HD (`512×512`) e o workflow completo das 7 Fases dentro do **OpenBot** sem depender manualmente de copiar arquivos:

```bash
# Espelha os 10 agentes, avatares HD, skills e o workflow das 7 fases para o OpenBot
npx @wester.toliveira/spec-man openbot sync

# Verifica drift (SHA-256) entre SpecMan e OpenBot
npx @wester.toliveira/spec-man openbot status

# Traz customizações feitas no OpenBot de volta para o projeto
npx @wester.toliveira/spec-man openbot pull
```

O `openbot sync` preserva automaticamente o `model` e `provider` configurados pelo usuário em cada `agent.json` e registra o manifesto `.specman-mirror.json`.

### 2. Integração Nativa com `EricTechPro/super-board` (Kanban de Issues)

Transforme o `tasks.md` aprovado pelo Planner em cards Kanban ordenados topologicamente no `super-board`, com dependências `Blocked by #N`, `files_scope` e `AC-xx.y`:

```bash
# Instala/configura o super-board e gera .specman/superboard-guardrails.md
npx @wester.toliveira/spec-man superboard setup

# Publica as tasks aprovadas (exige gate `plan` aprovado) como issues no Kanban
npx @wester.toliveira/spec-man superboard push

# Sincroniza status concluídos/em progresso do board de volta para tasks.md
npx @wester.toliveira/spec-man superboard pull

# Verifica estado da integração e mapeamento de cards
npx @wester.toliveira/spec-man superboard status
```

Também disponível via `npx @wester.toliveira/spec-man connect superboard` ou automaticamente em `npx @wester.toliveira/spec-man install --full`.

---

## Modo Learn & Adaptação de Projetos (`--learn` / `--from`)

Quer aprender uma tecnologia, replicar um caso de uso ou adaptar um projeto de referência passo a passo?

```bash
# Aprender um tema/tecnologia do zero com Roadmap Progressivo por Fases
npx @wester.toliveira/spec-man --learn "microsserviços com Spring Boot e Kafka" --stack java-spring

# Ou usando o alias dedicado
npx speclearn "Next.js App Router com autenticação e Prisma"

# Adaptar um projeto de referência (pasta local ou repo Git) em modo guiado
npx @wester.toliveira/spec-man start "Adaptação para minha clínica" --from ./projeto-referencia --learn
```

O **Mentor (`specman-mentor`)** escreve **apenas no chat e em `.specman/learn/**`** (nunca altera seu código-fonte) e entrega pré-requisitos, árvore de pastas, explicação visual, código completo comentado, testes práticos e checkpoints de fixação. Veja [docs/LEARN.md](docs/LEARN.md).

---

## Enforcement Determinístico no PR (GitHub Action)

O Spec-Man valida as regras do projeto de forma determinística tanto localmente quanto no CI:

```bash
# Valida artefatos de uma fase específica
npx @wester.toliveira/spec-man validate --phase requirements
npx @wester.toliveira/spec-man validate --phase design
npx @wester.toliveira/spec-man validate --phase tasks

# Valida o diff contra files_scope, segredos, migrations sem gate, alterações na KB sem kb_update e testes apagados
npx @wester.toliveira/spec-man validate --diff --base origin/main
```

No GitHub Actions, adicione a action oficial do repositório (`action.yml`) para bloquear PRs que violem o escopo ou gates obrigatórios. Veja [docs/CONTROL.md](docs/CONTROL.md).

---

## Comandos da CLI

| Comando | Descrição |
| :--- | :--- |
| `specman install [--full] [--with-openbot] [--with-superboard] [--yes] [--dry-run]` | Instala SpecMan (e opcionalmente OpenBot + Super-Board) em projeto novo ou existente |
| `specman update [--yes]` | Atualiza skills e templates preservando customizações |
| `specman mode [control\|learn]` | Consulta ou alterna entre Modo Control e Modo Learn |
| `specman start <demanda> [--from <origem>] [--learn]` | Inicia uma nova demanda (`lite`/`control`) ou adaptação de projeto |
| `specman learn [status\|level\|generate\|hint\|checkpoint\|complete\|error\|solution]` | Gerencia sessões, níveis (`beginner`/`guided`/`practice`), dicas e checkpoints do modo Learn |
| `specman kb status\|init\|propose\|approve\|reject` | Gerencia os 7 pilares e propostas da Base de Conhecimento (aprovação exige TTY humano) |
| `specman gate list\|approve\|reject\|revoke` | Gerencia aprovações humanas (`requirements`, `design`, `plan`, `policy`, `db_migration`, `risk_approval`, `kb_update`, `pr_merge`, `deploy`, `rollback`) |
| `specman validate [--phase <fase>] [--diff]` | Valida artefatos, escopo de diff, segredos, migrations e proteção da KB |
| `specman openbot sync\|pull\|status` | Espelhamento bidirecional de agentes, avatares HD e workflow com `openbot.run` |
| `specman superboard setup\|push\|pull\|status` | Integração Kanban de tasks/issues com `EricTechPro/super-board` |
| `specman connect <github\|gitlab\|jira\|linear\|superboard>` | Configura integrações externas do projeto |
| `specman modules [status\|stale]` | Detecta módulos de `.specman/steering/modules/` desatualizados |
| `specman status` / `specman doctor` | Mostra progresso da demanda ativa e diagnostica integridade da instalação |
| `specman squad [--learn]` / `specman demo` | Exibe galeria neon dos agentes ou simulação completa das 7 Fases |
| `specman uninstall` | Remove a instalação com segurança preservando backups |

Referência completa de flags em [docs/CLI_REFERENCE.md](docs/CLI_REFERENCE.md).

---

## Comandos no Chat

| Comando | Ação |
| :--- | :--- |
| `/specman` | Iniciar nova demanda ou retomar automaticamente de onde parou |
| `/specman gate task` | Padrão: pausa após cada Task (resumo `✅`, diff recolhível e opção `DESFAZER`) |
| `/specman gate autopilot` | Contínuo: executa ondas, CI, QA e Review até um gate humano obrigatório |
| `/specman investigate <fluxo>` | Reverse-engineering em modo somente leitura |
| `/specman refactor <alvo>` | Refatoração preservando comportamento (baseline + QA & CI) |
| `/specman upgrade <stack>` | Planeja e executa upgrade de stack/tecnologia com breaking changes e rollback |
| `/specman deploy` / `/specman incident` / `/specman rollback` | Fases 6 e 7: release controlado, triagem de incidente e rollback |
| `/specman pr-status` | Verifica checks de CI remoto e comentários de review no PR |
| `/specman sync` | Atualiza Alma e Steering (`product`, `tech`, `structure` e módulos) |
| `/specman help` | Explica os 10 agentes, as 7 fases e os 3 mecanismos em linguagem simples |
| `/speclearn <tema>` | Ativa o Mentor (`specman-mentor`) em modo aprendizado guiado |

---

## Harnesses Suportados

Funciona localmente e sem telemetria em **14 harnesses**:

`Antigravity` · `Claude Code` · `Cursor` · `Windsurf` · `GitHub Copilot` · `Codex CLI` · `Cline` · `Roo Code` · `Kilo Code` · `Continue` · `Aider` · `Gemini CLI` · `OpenCode` · `OpenBot`

---

## Estrutura Gerada (`.specman/`)

```text
.specman/
├── config.toml                       # Configuração do projeto, gates, OpenBot e Super-Board
├── state.json                        # Demanda ativa, fase atual e checkpoints
├── superboard-guardrails.md          # Regras para agentes operarem com Super-Board (quando habilitado)
├── assets/ghosts/                    # Avatares SVG, PNG HD (512x512) e inline (24x24)
├── knowledge/                        # Mecanismo 1: Base de Conhecimento Viva (7 pilares)
│   ├── architecture-patterns.md
│   ├── security-policies.md
│   ├── coding-conventions.md
│   ├── approved-tech-stack.md
│   ├── past-decisions.md
│   ├── design-patterns.md
│   ├── testing-standards.md
│   └── proposals/                    # Propostas aguardando aprovação humana (kb approve)
├── steering/                         # Contexto do repositório (product, tech, structure, modules/)
├── specs/<id>/                       # Artefatos da demanda (requirements, design, ui-spec, tasks, subtasks,
│   │                                 # ci-report, qa-report, pr-review, release-report, gates-log.json,
│   └── review-cycles.json            # Mecanismo 2/3: contador de ciclos de revisão e escalonamento
├── ops/                              # Fase 7: healthchecks, incidentes, rollbacks e feedback loop
└── learn/                            # Modo SpecLearn: roadmaps, guias e checkpoints do aluno
```

---

## Documentação Completa

- [Guia do Fluxo de Trabalho (7 Fases + 3 Mecanismos)](docs/WORKFLOW.md)
- [Guia do Modo Control & Enforcement no PR](docs/CONTROL.md)
- [Guia do Modo SpecLearn (Mentor)](docs/LEARN.md)
- [Catálogo dos 10 Agentes](docs/AGENTS.md)
- [Referência Completa da CLI](docs/CLI_REFERENCE.md)
- [Exemplo Completo (`orders-mvp`)](examples/orders-mvp/README.md)

---

## Desenvolvimento

```bash
git clone https://github.com/westertoliveira/SpecMan.git
cd SpecMan
npm test
```

A suíte `npm test` executa validação de invocação, auditoria das 10 skills (`verify-skills.mjs`), **55 testes unitários**, **4 evals comportamentais** e **testes E2E da CLI**.

---

## Licença

MIT © [Wester Oliveira](LICENSE)
