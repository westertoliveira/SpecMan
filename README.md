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
  &nbsp;·&nbsp;
  <img src="assets/ghosts/po.svg" width="24" height="24" alt="PO / Product" />
  <img src="assets/ghosts/cto.svg" width="24" height="24" alt="CTO" />
  <img src="assets/ghosts/release.svg" width="24" height="24" alt="Release / DevOps" />
</p>

# SPEC-MAN & SPEC-FACTORY

**Controle Determinístico para Empresas · Fábrica de Software Agêntica da Ideia à Produção**

*Squad multiagente guiado por especificações (`requirements → design → tasks`) com dois modos alternáveis (`control` ↔ `factory`), enforcement determinístico no `git diff` e suporte a 14 harnesses de IA.*

[![Version](https://img.shields.io/badge/version-2.4.0-00b4d8?style=flat-square)](package.json)
[![Node](https://img.shields.io/badge/node-%3E%3D18.20.2-22c55e?style=flat-square)](package.json)
[![Agents](https://img.shields.io/badge/squad-17%20agentes%20%2B%20ajuda-a855f7?style=flat-square)](#o-squad-agentes-specman-)
[![Harnesses](https://img.shields.io/badge/harnesses-14%20suportados-f59e0b?style=flat-square)](#harnesses-suportados)
[![License](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)

[Instalação](#-instalação-rápida) · [Modo SpecFactory](#-modo-specfactory-ideia--produção) · [Fluxo de Trabalho](#-fluxo-de-trabalho) · [O Squad](#-o-squad-agentes-specman-) · [Comandos CLI](#-comandos-da-cli) · [Comandos no Chat](#-comandos-no-chat) · [Guia Detalhado](docs/WORKFLOW.md)

</div>

---

## Por que Spec-Man?

Pedir código direto no chat funciona para scripts pequenos, mas em projetos reais vira retrabalho, diffs gigantes e perda de contexto. O **Spec-Man** combina **prova determinística** com **dois modos operacionais**:

- **Modo `control` (SpecMan — padrão para empresas e manutenção):** especificação antes do código, `validate --diff` bloqueando alterações fora de `files_scope`, segredos, migrations sem gate, novas dependências sem aprovação e testes apagados, com GitHub Action pronta (`action.yml`).
- **Modo `factory` (SpecFactory — opt-in da ideia à produção):** adiciona **PO / Product** (dor, ICP, monetização, modelo SaaS), **CTO** (stack pragmática, multi-tenant, auth/billing, infra/custo) e **Release / DevOps** (Dockerfile, CI/CD, smoke test real `/health` e deploy), reaproveitando todo o motor determinístico de engenharia.
- **Aprendizado progressivo em projetos grandes:** quando uma feature toca um módulo novo, o **Escavador** mapeia apenas aquele módulo em `_sdd/steering/modules/<modulo>.md` e o CLI `specman modules` detecta quando ele fica desatualizado.
- **Retomada automática e zero lock-in:** sempre que `/specman` inicia, detecta demandas em andamento no `state.json` e no disco para continuar automaticamente. Funciona 100% local/offline e sem telemetria em 14 harnesses.

---

## Instalação Rápida

Na raiz do seu projeto:

```bash
# Simular antes de escrever qualquer arquivo (ideal para repositórios corporativos)
npx github:westertoliveira/SpecMan install --dry-run

# Wizard interativo (detecta harnesses, exibe splashscreen neon e preserva AGENTS.md/CLAUDE.md existentes)
npx github:westertoliveira/SpecMan install

# Instalação rápida com padrões detectados (modo offline, cria backup automático para rollback)
npx github:westertoliveira/SpecMan install --yes --offline
```

Quer testar as splashscreens neon e uma simulação antes de instalar?

```bash
npx github:westertoliveira/SpecMan squad            # Galeria neon animada do SpecMan (control)
npx github:westertoliveira/SpecMan squad --factory  # Splash exclusiva da SpecFactory
npx github:westertoliveira/SpecMan demo             # Simulação completa (6 fases → PR #42)
```

> Atualizando de uma versão anterior (`<= v2.3`)? Rode `npx github:westertoliveira/SpecMan update --yes` — o migrador renomeia automaticamente os agentes legados `sdd-*` → `specman-*` preservando suas customizações e salvando backup em `.specman/.backups/`.

---

## Modo SpecFactory (Ideia → Produção)

O **SpecMan** permite alternar livremente entre **controle rigoroso (`control`)** e **fábrica de software agêntica (`factory`)**:

| Dimensão | `control` (SpecMan — padrão) | `factory` (SpecFactory — opt-in) |
| :--- | :--- | :--- |
| **Ideal para** | Projetos corporativos, manutenção, legado, evolução com time | Criar micro-SaaS, MVPs e produtos novos do zero até produção |
| **Pipeline** | Descoberta → Spec → Plano → Ondas → CI/QA/Review → PR | **PO/SaaS → CTO/Infra** → Spec → Plano → Ondas → CI/QA/Review → **Release/Smoke Test** |
| **Autonomia** | `task` (pausa por task) ou `autopilot` (pausa no plano e PR) | `checkpoint` (1 pausa após PO+CTO), `autonomous` (zero-touch) ou `supervised` |
| **Trava de segurança** | Sempre liberado | Bloqueável em repos da empresa (`allow_factory_mode = false`) e bloqueado por padrão sobre código existente |

### 1. Criar um software da ideia à produção (`specman factory`)

```bash
# Padrão recomendado (autonomia checkpoint: 1 única confirmação após PO + CTO, depois zero-touch)
npx spec-man factory "SaaS de gestão de agendamentos e lembretes WhatsApp para clínicas" \
  --dir ./odonto-saas \
  --autonomy checkpoint \
  --stack spring-react \
  --deploy docker

# Modo zero-touch total (autônomo do início ao fim, registrando premissas em assumptions.md)
npx spec-man factory "Micro-SaaS de cobrança recorrente para freelancers" \
  --dir ./fatura-facil \
  --autonomy autonomous \
  --deploy railway

# Simular o plano da fábrica sem gravar nada em disco
npx spec-man factory "Ideia de teste" --dir ./teste-saas --dry-run --json
```

O comando cria a pasta isolada, inicializa o Git, instala os agentes `specman-*` em modo `factory`, grava `_sdd/specs/F001-<slug>/idea.md` e `factory-run.json`, e exibe a splash exclusiva da SpecFactory. Depois basta abrir seu harness na pasta criada e digitar **`/specman`** — a retomada automática inicia direto na fase **PO / Product**.

### 2. Alternar entre `control` ↔ `factory` (com splash de transição)

```bash
# Ver modo ativo e política do repositório
npx spec-man mode

# Alternar para SpecFactory (exibe animação de transição + banner SPEC-FACTORY)
npx spec-man mode factory

# Voltar para SpecMan Control (SEMPRE permitido — ideal após lançar a v1 em produção!)
npx spec-man mode control
```

No chat da IA, os comandos equivalentes também funcionam:
- `/specman mode factory` ou `/specman factory <ideia>`
- `/specman mode control`

> **Fluxo recomendado para produtos próprios:** construa a v1 do zero em modo **`factory`** e, assim que o SaaS entrar em produção com clientes reais, execute **`npx spec-man mode control`** no mesmo repositório para evoluir o sistema com diffs curtos, revisão humana e `validate --diff` estrito.

### 3. Trava corporativa para repositórios da empresa

Em `.specman/config.toml`:

```toml
[mode]
active = "control"
allow_factory_mode = false   # Bloqueia "mode factory" e "specman factory" neste repositório

[factory]
autonomy = "checkpoint"      # supervised | checkpoint | autonomous
default_stack = "auto"       # auto | nextjs-postgres | spring-react | node-react | python-react
deploy_target = "docker"     # none | docker | vercel | railway | fly
max_phase_retries = 3        # Circuit breaker contra loops infinitos
require_smoke_test = true    # Exige smoke test real (/health + fluxo core)
allow_existing_repo = false  # Impede rodar factory sobre código existente sem --dir ou --allow-existing
```

---

## Fluxo de Trabalho

```mermaid
flowchart LR
    F0["(Opcional: Factory)<br/>PO/SaaS → CTO"] -.-> A
    A["1. Descoberta & Módulo<br/>Alan · James · Margaret"] --> B["2. Especificação<br/>Martin"]
    B --> C["3. Planejamento<br/>Elon · Grace (+ Jira/Trello)"]
    C --> G{"Gate do Plano"}
    G -->|Aprovado| D["4. Ondas Paralelas<br/>Linus + Especialistas"]
    D --> E["5. Verificação & Enforcement<br/>CI → QA → validate --diff → Review"]
    E -->|"mode: control"| P["6. PR para Revisão Humana"]
    E -->|"mode: factory"| R["6. Release / DevOps<br/>Docker · Smoke Test · Deploy"]
```

1. **Descoberta + Escavação Progressiva de Módulo:** **Alan** mapeia a *Alma do Projeto* e, sempre que uma demanda toca um módulo ainda não documentado, escava apenas aquele módulo em `_sdd/steering/modules/<modulo>.md` (rastreado por `npx spec-man modules`).
2. **Especificação:** **Martin** gera `requirements.md` (`REQ-xx` / `AC-xx.y`) e `design.md` (arquitetura, Mermaid e contratos).
3. **Planejamento + Conexão Jira/Trello:** **Elon** fatia o plano em `Épico → História → Task → Subtask` (`tasks.md` + `backlog.json`). No Gate do Plano, oferece conexão em 1 passo com Jira, Trello, Linear ou GitHub (`npx spec-man connect <provider>`).
4. **Execução em Ondas:** **Linus** coordena **Steve**, **Dieter**, **Larry**, **Bob** e **Dan** sem conflito de `files_scope`.
5. **Verificação & Enforcement Determinístico:** **James** (CI), **Margaret** (QA), **Guido** (Review) e `npx spec-man validate --diff` bloqueando violações reais de escopo, segredos, migrations sem gate, novas dependências e testes apagados.
6. **Entrega:** em `control`, solicita autorização para push/PR (nunca aprova nem faz merge); em `factory`, **Release / DevOps** empacota com Docker/CI-CD e roda smoke test real (`/health` + fluxo core).

> Veja o passo a passo detalhado em **[docs/WORKFLOW.md](docs/WORKFLOW.md)**.

---

## O Squad (Agentes `specman-*`)

### Núcleo de Engenharia (14 Agentes — ativos em `control` e `factory`)

| | ID do Agente | Papel | Responsabilidade Principal |
| :---: | :--- | :--- | :--- |
| <img src="assets/ghosts/mark.svg" width="20" height="20" alt="Mark"> | `specman` (**Mark**) | Orquestrador | Ponto de entrada (`/specman`), auto-retomada, modos e gates |
| <img src="assets/ghosts/alan.svg" width="20" height="20" alt="Alan"> | `specman-escavador` (**Alan**) | Escavador | Extrai *Alma*, steering e escavação progressiva de módulos |
| <img src="assets/ghosts/martin.svg" width="20" height="20" alt="Martin"> | `specman-arquiteto` (**Martin**) | Arquiteto | Escreve `requirements.md`, `design.md` e report de `status` |
| <img src="assets/ghosts/elon.svg" width="20" height="20" alt="Elon"> | `specman-planner` (**Elon**) | Planner | Fatia em `Épico → História → Task → Subtask` com `files_scope` |
| <img src="assets/ghosts/grace.svg" width="20" height="20" alt="Grace"> | `specman-scribber` (**Grace**) | Scribber | Atualiza `board.md` e sincroniza Jira, Trello, GitHub ou Linear |
| <img src="assets/ghosts/linus.svg" width="20" height="20" alt="Linus"> | `specman-coordinator` (**Linus**) | Coordenador | Agrupa tasks sem conflito em ondas e coordena os especialistas |
| <img src="assets/ghosts/steve.svg" width="20" height="20" alt="Steve"> | `specman-ux-design` (**Steve**) | UX Design | Fluxos, estados (`loading`/`empty`/`error`/`success`) e wireframes |
| <img src="assets/ghosts/dieter.svg" width="20" height="20" alt="Dieter"> | `specman-ui-design` (**Dieter**) | UI Design | Design System, tokens e protótipos HTML responsivos |
| <img src="assets/ghosts/larry.svg" width="20" height="20" alt="Larry"> | `specman-db-specialist` (**Larry**) | DB Specialist | Modelagem, migrations reversíveis, índices e segurança de dados |
| <img src="assets/ghosts/bob.svg" width="20" height="20" alt="Bob"> | `specman-dev-senior-backend` (**Bob**) | Backend | APIs, regras de negócio, contratos e testes backend |
| <img src="assets/ghosts/dan.svg" width="20" height="20" alt="Dan"> | `specman-dev-senior-frontend` (**Dan**) | Frontend | Componentes, telas, acessibilidade e testes E2E |
| <img src="assets/ghosts/margaret.svg" width="20" height="20" alt="Margaret"> | `specman-qa` (**Margaret**) | QA | Valida todos os `AC-xx.y`, casos de borda e regressão |
| <img src="assets/ghosts/james.svg" width="20" height="20" alt="James"> | `specman-ci` (**James**) | CI / Esteira | Executa lint, typecheck, build, testes e pipelines locais |
| <img src="assets/ghosts/guido.svg" width="20" height="20" alt="Guido"> | `specman-reviewer` (**Guido**) | Reviewer | Audita spec, segurança, diff e emite parecer técnico para o PR |

### Camada SpecFactory (3 Agentes — acionados no modo `factory`)

| | ID do Agente | Papel | Responsabilidade Principal |
| :---: | :--- | :--- | :--- |
| <img src="assets/ghosts/po.svg" width="20" height="20" alt="PO"> | `specman-po-product` (**PO**) | Produto & SaaS | Dor do cliente, ICP, monetização, pricing, métricas e recorte MVP (`business-case.md`) |
| <img src="assets/ghosts/cto.svg" width="20" height="20" alt="CTO"> | `specman-cto` (**CTO**) | Estratégia Técnica | Stack pragmática, multi-tenant, auth/billing, infra e estimativa de custo (`cto-blueprint.md`) |
| <img src="assets/ghosts/release.svg" width="20" height="20" alt="Release"> | `specman-release` (**Release**) | DevOps & Deploy | Dockerfile, CI/CD, `.env.example`, `RUNBOOK.md` e smoke test real `/health` (`release-report.md`) |

---

## Comandos da CLI

Todos os comandos principais suportam **`--json`** para automação e CI, e **`--no-anim`** (além de desativar animações automaticamente fora de TTY, em `CI` ou com `NO_COLOR`).

| Comando | Descrição |
| :--- | :--- |
| `specman install [--yes] [--dry-run] [--offline] [--rollback]` | Instala com preview de diff, merge delimitado em `AGENTS.md`/`CLAUDE.md` e backup/rollback |
| `specman mode [control\|factory]` | Consulta ou alterna entre SpecMan (`control`) e SpecFactory (`factory`) com splash de transição |
| `specman factory "<ideia>" [--dir p] [--autonomy m] [--stack s]` | Inicializa a SpecFactory da ideia à produção em pasta isolada (`--dry-run` e `--json` suportados) |
| `specman resume [--json]` | Detecta demanda ativa/em disco, informa estágio físico e próxima ação para retomada automática |
| `specman connect [jira\|trello\|linear\|github]` | Conecta tracker em 1 passo (MCP nos harnesses + `.specman/mcp.env.example` + `state.json`/`config.toml`) |
| `specman modules [--json]` | Lista módulos escavados em `_sdd/steering/modules/` e alerta quais tiveram commits desde a escavação |
| `specman validate [--phase p] [--diff] [--base ref] [--task Txx]` | Valida JSON Schemas, fases (`business\|cto\|requirements\|design\|tasks\|release`) e enforcement no diff |
| `specman gate [task\|autopilot]` / `gate approve <gate>` | Alterna ritmo de gate ou registra aprovação auditável (`db_migration`, `dependency_approval`, `delete_test`, `diff_budget`) |
| `specman status [agente] [--json]` | Report consolidado do Arquiteto (ou filtrado por agente) com árvore, entregas e diff Git |
| `specman doctor [--json]` | Verifica manifesto SHA-256, JSON Schemas, modo ativo, módulos mapeados, Git e conectores |
| `specman update [--dry-run] [--clean]` | Atualiza skills/templates, migra `sdd-*` → `specman-*` e schema preservando customizações |
| `specman squad [--factory]` | Exibe splashscreen neon do SpecMan ou da SpecFactory |
| `specman demo [--fast]` | Simula uma demanda completa em 6 fases (da spec ao PR #42) |
| `specman uninstall [--dry-run]` | Remove apenas arquivos intactos e o bloco delimitado do SpecMan, preservando regras da empresa |

---

## Comandos no Chat

| Comando no Chat | O que faz |
| :--- | :--- |
| `/specman` | **Retoma automaticamente** demanda em andamento (ou inicia uma nova) |
| `/specman factory <ideia>` | Dispara o fluxo **SpecFactory** (`PO → CTO → Engenharia → Release`) |
| `/specman mode control \| factory` | Alterna entre controle rigoroso (`control`) e fábrica autônoma (`factory`) |
| `/specman connect <provider>` | Conecta Jira, Trello, Linear ou GitHub diretamente do chat |
| `/specman status [agente]` | Report completo do Arquiteto (ou filtrado por agente) com árvore e diff |
| `/specman gate task \| autopilot` | Alterna entre pausar a cada task ou seguir contínuo até o PR |
| `/specman investigate <fluxo>` | Investigação 100% somente leitura gerando mapa de chamadas e invariantes |
| `/specman refactor <alvo>` | Refatoração segura com baseline de testes, invariantes, QA e review |
| `/specman hotfix <bug>` | Correção rápida com teste de regressão, CI, QA e PR |
| `/specman rollback <Txx>` | Reverte commits de uma task com `git revert` e atualiza backlog/board |
| `/specman pr-status` | Verifica checks do CI remoto e comentários de review no PR |
| `/specman sync` | Atualiza Alma do Projeto e Steering (incluindo módulos) |
| `/specman help` | Explica todos os agentes, modos e comandos em linguagem simples |

---

## Estrutura Gerada no Projeto

```text
seu-projeto/
├── .specman/                     # Configuração, schemas, backups, manifesto SHA-256 e templates
│   ├── state.json
│   ├── config.toml
│   ├── config.user.toml          # Overrides pessoais (ignorado no Git)
│   ├── .backups/                 # Snapshots automáticos para --rollback (ignorado no Git)
│   ├── assets/ghosts/*.svg
│   └── templates/
└── _sdd/                         # Artefatos da especificação (versionáveis no Git)
    ├── context/project-soul.md
    ├── steering/
    │   ├── product.md · tech.md · structure.md
    │   └── modules/              # Aprendizado progressivo por módulo (ex.: orders.md, INDEX.md)
    └── specs/<id-da-demanda>/
        ├── idea.md               # (SpecFactory)
        ├── business-case.md      # (SpecFactory — PO)
        ├── cto-blueprint.md      # (SpecFactory — CTO)
        ├── factory-run.json      # (SpecFactory — estado da fábrica)
        ├── requirements.md
        ├── design.md
        ├── tasks.md · backlog.json · board.md
        ├── gates-log.jsonl       # Log auditável de aprovações de gates
        ├── release-report.md     # (SpecFactory — Release/Smoke Test)
        └── reviews/
```

---

## Harnesses Suportados

Claude Code · Antigravity · Codex · OpenCode · Gemini CLI · Cursor · Windsurf · GitHub Copilot · Cline · Roo Code · Kiro · Amazon Q Developer · Aider · Hermes.

---

## Documentação Completa

- **[Guia do Fluxo de Trabalho (docs/WORKFLOW.md)](docs/WORKFLOW.md)** — Anatomia das fases, granularidade vertical (`Task` + `Subtasks`), gates e manifesto SHA-256.
- **[Guia dos Agentes (docs/AGENTS.md)](docs/AGENTS.md)** — Mapa de colaboração Mermaid, limites de escrita, artefatos e invocação direta de cada agente.
- **[Referência CLI & Chat (docs/CLI_REFERENCE.md)](docs/CLI_REFERENCE.md)** — Todas as flags, exemplos de saída, `config.toml`/`config.user.toml` e comandos de chat.

---

## Desenvolvimento

```bash
npm ci
npm test              # verify-invocation + node:test (25 testes unitários) + E2E CLI
npm pack --dry-run
```

> Inspirado na arquitetura de instalação e *Alma do Projeto* do [Reversa](https://github.com/sandeco/reversa) e no fluxo de specs do [Kiro](https://kiro.dev/docs/specs/). O Spec-Man é 100% local/offline, sem telemetria, e nunca solicita nem armazena chaves de API de LLMs.
