<div align="center">

<p>
  <img src="assets/ghosts/specman.svg" width="36" height="36" alt="Spec-Man" />
  &nbsp;&nbsp;
  <img src="assets/ghosts/orchestrator.svg" width="24" height="24" alt="Orchestrator" />
  <img src="assets/ghosts/detective.svg" width="24" height="24" alt="Detective" />
  <img src="assets/ghosts/architect.svg" width="24" height="24" alt="Architect" />
  <img src="assets/ghosts/planner.svg" width="24" height="24" alt="Planner" />
  <img src="assets/ghosts/scribber.svg" width="24" height="24" alt="Scribber" />
  <img src="assets/ghosts/tech-lead.svg" width="24" height="24" alt="Tech Lead" />
  <img src="assets/ghosts/ux-design.svg" width="24" height="24" alt="UX Design" />
  <img src="assets/ghosts/ui-design.svg" width="24" height="24" alt="UI Design" />
  <img src="assets/ghosts/db-specialist.svg" width="24" height="24" alt="DB Specialist" />
  <img src="assets/ghosts/backend-dev.svg" width="24" height="24" alt="Backend Dev" />
  <img src="assets/ghosts/frontend-dev.svg" width="24" height="24" alt="Frontend Dev" />
  <img src="assets/ghosts/qa-engineer.svg" width="24" height="24" alt="QA Engineer" />
  <img src="assets/ghosts/ci-pipeline.svg" width="24" height="24" alt="CI / Pipeline" />
  <img src="assets/ghosts/reviewer.svg" width="24" height="24" alt="Reviewer" />
  <img src="assets/ghosts/security.svg" width="24" height="24" alt="Security" />
  <img src="assets/ghosts/debugger.svg" width="24" height="24" alt="Debugger" />
  <img src="assets/ghosts/mentor.svg" width="24" height="24" alt="Mentor" />
  &nbsp;·&nbsp;
  <img src="assets/ghosts/market.svg" width="24" height="24" alt="Market" />
  <img src="assets/ghosts/product-owner.svg" width="24" height="24" alt="Product Owner" />
  <img src="assets/ghosts/cto.svg" width="24" height="24" alt="CTO" />
  <img src="assets/ghosts/release.svg" width="24" height="24" alt="Release" />
</p>

# SPEC-MAN · SPEC-FACTORY · SPEC-LEARN

**3 Modos Especializados: Desenvolvimento com IA · Idealização de Produtos · Aprendizado Guiado Progressivo**

*Squad multiagente guiado por especificações separado em **3 modos de primeira classe**: **1) `SpecMan` (`control`)** para desenvolvimento com IA (trilhas `lite` e `control`, GitFlow, enforcement determinístico no `git diff`, rastreabilidade `trace`), **2) `SpecMan Factory` (`factory` / `specman-factory`)** para idealização e desenvolvimento de produtos com IA (`Market → PO → CTO → Handoff → SpecMan → Release`) e **3) `SpecLearn` (`learn` / `--learn` / `speclearn`)** para aprendizado guiado progressivo por fases sem overengineering — com suporte a 14 harnesses de IA.*

[![Version](https://img.shields.io/badge/version-2.8.0-00b4d8?style=flat-square)](package.json)
[![Node](https://img.shields.io/badge/node-%3E%3D18.20.2-22c55e?style=flat-square)](package.json)
[![Agents](https://img.shields.io/badge/squad-24%20skills%20(21%20pap%C3%A9is%20%2B%203%20entradas)-a855f7?style=flat-square)](#o-squad-agentes-specman-)
[![Harnesses](https://img.shields.io/badge/harnesses-14%20suportados-f59e0b?style=flat-square)](#harnesses-suportados)
[![License](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)

[Instalação](#-instalação-rápida) · [Modo SpecFactory](#modo-specfactory-camada-de-idealização--handoff-para-specman) · [Modo Learn & Adaptação (`--from`)](#modo-learn--adaptação-de-projetos---learn----from) · [Enforcement no PR](#enforcement-determinístico-no-pr-github-action) · [Fluxo de Trabalho](#fluxo-de-trabalho) · [O Squad](#o-squad-agentes-specman-) · [Comandos CLI](#comandos-da-cli) · [Comandos no Chat](#comandos-no-chat) · [Guia Detalhado](docs/WORKFLOW.md)

</div>

---

## Por que Spec-Man?

Pedir código direto no chat funciona para scripts pequenos, mas em projetos reais vira retrabalho, diffs gigantes e perda de contexto. O **Spec-Man** organiza tudo em **3 modos claros** (alternáveis a qualquer momento com `specman mode control|factory|learn`, exibindo o splash e apenas os agentes daquele modo):

- **Modo 1 — `SpecMan` (`control` · `specman` · `/specman`):** **fluxo de desenvolvimento com IA.** Especificação antes do código (`lite` para 1 task rápida ou `control` para features/risco), `validate --diff` bloqueando alterações fora de `files_scope`, segredos, migrations sem gate, novas dependências sem aprovação e testes apagados, com GitHub Action pronta (`action.yml`).
- **Modo 2 — `SpecMan Factory` (`factory` · `specman-factory` · `/specman-factory`):** **fluxo de idealização e desenvolvimento de produtos com IA.** O humano decide o modelo de negócio, enquanto **Market** (`evidence.md`), **Product Owner** (`business-case.md` com oferta, escada de preço ancorada, distribuição, conta simples e kill/pivot) e **CTO** (`cto-blueprint.md` com custo e prazo de distribuição) organizam evidência e trade-offs antes de passar o `handoff-factory.md` para o SpecMan.
- **Modo 3 — `SpecLearn` (`learn` / `--learn` · `speclearn` · `/speclearn`):** **fluxo de aprendizado guiado com IA.** Passe um **projeto, tema, tecnologia ou demanda** (ex.: `speclearn "microsserviços com Spring Boot" --stack java-spring` ou `specman --learn "..."`) e o **Mentor (Professor)** cria um **Roadmap Progressivo por Fases** sem overengineering (`Fase 1: Base real funcionando → Fase 2: Evolução real → Fase 3: Produção`), entregando no chat e em `_sdd/learn/phases/phase-01/guide.md`: pré-requisitos verificáveis, dependências, árvore de pastas, código completo por arquivo, testes práticos ponta a ponta, diagrama de fluxo visual, caderno de erros, checkpoint com evidência e fixação — escrevendo **somente no chat e em `_sdd/learn/**`** (nunca no código do aluno). Também combina com `start --learn`, `factory --learn` e `--from <pasta|repo>`.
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
npx github:westertoliveira/SpecMan squad --factory  # Splash exclusiva da SpecMan Factory
npx github:westertoliveira/SpecMan squad --learn    # Splash do SpecLearn (Mentor Professor ensinando o Pac-Man!)
npx github:westertoliveira/SpecMan demo             # Simulação completa (6 fases → PR #42)
```

> Atualizando de uma versão anterior (`<= v2.3`)? Rode `npx github:westertoliveira/SpecMan update --yes` — o migrador renomeia automaticamente os agentes legados `sdd-*` → `specman-*` preservando suas customizações e salvando backup em `.specman/.backups/`.

---

## Modo SpecFactory (Camada de Idealização → Handoff para SpecMan)

O **SpecMan** permite alternar livremente entre **controle direto de engenharia (`control`)** e a **camada superior de idealização de produto (`factory`)**:

| Dimensão | `control` (SpecMan — padrão) | `factory` (SpecFactory — camada superior) |
| :--- | :--- | :--- |
| **Ideal para** | Projetos corporativos, manutenção, legado, demandas já definidas | Tirar uma ideia/SaaS do papel com alinhamento de produto e arquitetura antes de codar |
| **Pipeline** | Descoberta → Spec → Plano → Ondas → CI/QA/Review → PR | **Market (`evidence.md`) → PO (`business-case.md`) → Humano (gate `business`) → CTO (`cto-blueprint.md` com distribuição/custo) → Humano (gate `cto`)** → *handoff rastreável para Control* |
| **Decisões de produto** | Já vêm definidas na demanda | Humano decide construir, pivotar ou matar; agentes organizam evidência e trade-offs (nenhum papel aprova o próprio trabalho; debate entre agentes não é evidência) |
| **Trava de segurança** | Sempre liberado | Bloqueável em repos da empresa (`allow_factory_mode = false`) e bloqueado por padrão sobre código existente |

### 1. Iniciar a idealização de um produto (`specman factory`)

```bash
# Cria pasta isolada e abre a Mesa de Idealização (PO + CTO com você)
npx spec-man factory "SaaS de gestão de agendamentos e lembretes WhatsApp para clínicas" \
  --dir ./odonto-saas \
  --stack spring-react \
  --deploy docker

# Simular a inicialização sem gravar nada em disco
npx spec-man factory "Ideia de teste" --dir ./teste-saas --dry-run --json
```

O comando cria a pasta isolada, inicializa o Git, instala os agentes `specman-*` em modo `factory`, grava `_sdd/specs/F001-<slug>/idea.md` e `factory-run.json`, e exibe a splash exclusiva da SpecFactory. Depois basta abrir seu harness na pasta criada e digitar **`/specman`**:
1. **Rodada com Market + PO (`specman-market` + `specman-po-product`):** `evidence.md` separando Fatos observados, Hipóteses e Lacunas → `business-case.md` com oferta, preço ancorado no gasto atual, distribuição, conta simples, métrica e critério de matar/pivotar → `validate --phase business` → você decide (`npx spec-man gate approve business`).
2. **Rodada com CTO (`specman-cto`):** stack, fundação, **custo e prazo de distribuição** (licença de loja, comissão, revisão, infra e suporte) → `cto-blueprint.md` → `validate --phase cto` → você decide (`npx spec-man gate approve cto`).
3. **Handoff rastreável para o SpecMan Control:** gera `handoff-factory.md` (`BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`); cada `REQ-xx` declara origem (feature sem origem volta para decisão humana) e entra em **Arquiteto → Planner → Ondas → CI → QA → `validate --diff` → Reviewer**.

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

> **Fluxo recomendado para produtos próprios:** use o modo **`factory`** para alinhar produto (PO) e arquitetura (CTO) antes de codar; assim que aprovar `business` e `cto`, o projeto segue o fluxo completo do SpecMan (`task` ou `autopilot`), e depois de publicado basta rodar **`npx spec-man mode control`** no mesmo repositório para manter o sistema com controle máximo.

### 3. Trava corporativa para repositórios da empresa

Em `.specman/config.toml`:

```toml
[mode]
active = "control"
allow_factory_mode = false   # Bloqueia "mode factory" e "specman factory" neste repositório

[factory]
default_stack = "auto"       # auto | nextjs-postgres | spring-react | node-react | python-react
deploy_target = "docker"     # none | docker | vercel | railway | fly
require_smoke_test = true    # Exige smoke test real (/health + fluxo core) ao empacotar
allow_existing_repo = false  # Impede rodar factory sobre código existente sem --dir ou --allow-existing
```

> **Importante para empresas:** a trava local em `.specman/config.toml` e o `validate --diff` são a **primeira linha de defesa**. Em repositório corporativo, proteja `.specman/config.toml`, `action.yml`, `schemas/**` e `.github/workflows/**` também com **`CODEOWNERS`** e **branch protection** (veja [docs/CONTROL.md](docs/CONTROL.md)).

---

## Modo Learn & Adaptação de Projetos (`--learn` + `--from`)

No modo **Learn**, o **Planner** decide o quê e em que ordem (mesmo corte do `control`), o **Mentor (`specman-mentor`)** ensina como e por quê escrevendo **somente em `_sdd/learn/**`**, e o **humano** implementa, roda checkpoint com evidência, faz o mini-desafio de variação e responde a fixação.

```bash
# Aprender construindo (padrão: --level beginner bem detalhado com código comentado em .md)
npx spec-man start "criar API de catálogo" --learn --stack quarkus

# Copiar e adaptar um projeto existente (pasta local ou repo Git) para outra stack passando por todo o fluxo:
npx spec-man factory --from https://github.com/org/todo-node --stack rust --learn --dir ./todo-rust
npx spec-man start "adaptar pedidos para Go" --from ../orders-java --stack go --learn --track control

# Ciclo diário no Learn
npx spec-man learn generate                # transforma tasks do Planner em _sdd/learn/<Txx>/lesson.md
npx spec-man learn level [guided|practice] # troca nível apenas por decisão humana (nunca automático)
npx spec-man learn error "<sintoma>" --cause "..." --rule "..."
npx spec-man learn checkpoint --cmd "npm test"
npx spec-man learn complete                # exige checkpoint com evidência + 3 respostas de fixação
npx spec-man validate --diff --actor mentor
```

> Veja o guia completo em **[docs/LEARN.md](docs/LEARN.md)**.

---

## Enforcement Determinístico no PR (GitHub Action)

```yaml
name: Spec-Man Gate
on:
  pull_request:
    branches: [main, develop]

jobs:
  specman-validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - uses: westertoliveira/SpecMan@v2.7.1
        with:
          strict: 'true'
```

O check valida JSON Schemas (`state.json`, `config.toml`, `backlog.json`, `gates-log.jsonl`) e bloqueia no `git diff`: arquivo fora de `files_scope`, segredos/arquivos `.env`/`.pem`/`.key`, migrations sem gate `db_migration`, novas dependências (`package.json`, `pom.xml`, `build.gradle*`, `pyproject.toml`, `go.mod`, `Cargo.toml`) sem `dependency_approval`, diff acima do orçamento e testes apagados sem `delete_test`.

---

## Fluxo de Trabalho

```mermaid
flowchart LR
    F0["(Opcional: mode factory)<br/>Market → PO (business) → CTO (cto)"] -.->|"Handoff aprovado"| A
    A["1. Requirements<br/>Architect (+ Escavação de Módulo)"] -->|"Envolve Frontend"| UX["1.5. UX + UI Interativo<br/>Penpot · Pen.dev · FigCraft · Stitch<br/>ou HTML Multi-Tela · Gate Design"]
    A -->|"Backend only"| B
    UX --> B["2. Design Técnico<br/>Architect (+ Security se risco)"]
    B --> C["3. Planejamento<br/>Planner · Scribber (+ Jira/Trello)"]
    C --> G{"Gate do Plano"}
    G -->|Aprovado| D["4. Ondas Paralelas<br/>Tech Lead + Devs/Debugger"]
    D --> E["5. Prova & Entrega<br/>CI → QA → validate --diff → trace → Review → PR"]
```

1. **Idealização *(opcional — `mode: factory`)*:** **Market** (obrigatório na fase `business`) coleta dor, entrevistas, fontes externas e critério de matar em `evidence.md`; **Product Owner** fecha `business-case.md` (`gate approve business`); **CTO** discute stack/SaaS/custo e fecha `cto-blueprint.md` (`gate approve cto`) gerando `handoff-factory.md`.
2. **Requirements + Escavação Progressiva de Módulo:** **Architect** escreve `requirements.md` (`REQ-xx`/`AC-xx.y`) e **Detective** mapeia módulos novos em `_sdd/steering/modules/<modulo>.md` (`npx spec-man modules`).
3. **UX + UI Interativo *(quando `Envolve Frontend: Sim` — ANTES de `design.md` e `Planner`)*:** **UX Design** e **UI Design** extraem tokens e componentes reais do projeto e demonstram o fluxo em **Penpot**, **Pen.dev/OpenPencil**, **FigCraft (ArtCraft)**, **Google Stitch**, **Figma** ou no **protótipo HTML multi-tela clicável** (com 4 estados, 3 viewports e painel de componentes reutilizados vs. novos) até você aprovar (`gate approve design`).
4. **Design Técnico & Segurança sob Risco:** **Architect** fecha `design.md` já batendo 100% com o protótipo aprovado; quando há auth, pagamentos, multi-tenancy ou LGPD/PII, **`specman-security`** anexa Threat Model leve (STRIDE).
5. **Planejamento + Tech Lead em Ondas:** **Planner** fatia `tasks.md` + `backlog.json` (oferecendo `npx spec-man connect <jira|trello|linear|github>`); **Tech Lead (`specman-techlead`)** coordena ondas paralelas com **DB**, **Backend**, **Frontend** e **`specman-debugger`** (RCA para bugs difíceis).
6. **Prova Determinística & Entrega:** **CI**, **QA**, `npx spec-man validate --diff`, `npx spec-man trace` (`REQ → AC → Task → Commit → Gate`) e **Reviewer** antes de pedir autorização para push/PR (`npx spec-man hooks install` protege também no `pre-push` local).

> Veja o passo a passo detalhado em **[docs/WORKFLOW.md](docs/WORKFLOW.md)**.

---

## O Squad (Agentes `specman-*`)

> **24 skills = 21 papéis + 3 pontos de entrada.** Além dos papéis abaixo, os pontos de entrada são `specman` (`/specman`), `specman-factory` (`/specman-factory`) e `speclearn` (`/speclearn`). Cada skill segue o contrato `Cabeçalho do Agente` + `Etapas` + `Atividades por Etapa` + `Checklists do Escopo` + `Entregas` + `Situações Especiais` + `Estilo de Comunicação` (ver `docs/AGENTS.md`).

### Núcleo de Engenharia & Learn (17 Agentes — ativos em `control`, `factory` e `learn`)

| | ID do Agente | Papel | Responsabilidade Principal |
| :---: | :--- | :--- | :--- |
| <img src="assets/ghosts/orchestrator.svg" width="20" height="20" alt="Orchestrator"> | `specman` (**Orchestrator**) | SpecMan Core | Ponto de entrada (`/specman`), auto-retomada, modos e gates |
| <img src="assets/ghosts/detective.svg" width="20" height="20" alt="Detective"> | `specman-escavador` (**Detective**) | Discovery | Extrai *Alma*, steering e escavação progressiva de módulos |
| <img src="assets/ghosts/architect.svg" width="20" height="20" alt="Architect"> | `specman-arquiteto` (**Architect**) | Specs & Design | Escreve `requirements.md`, `design.md` e report de `status` |
| <img src="assets/ghosts/planner.svg" width="20" height="20" alt="Planner"> | `specman-planner` (**Planner**) | Tasks & Scope | Fatia em `Épico → História → Task → Subtask` com `files_scope` |
| <img src="assets/ghosts/scribber.svg" width="20" height="20" alt="Scribber"> | `specman-scribber` (**Scribber**) | Tracker Sync | Atualiza `board.md` e sincroniza Jira, Trello, GitHub ou Linear |
| <img src="assets/ghosts/tech-lead.svg" width="20" height="20" alt="Tech Lead"> | `specman-techlead` (**Tech Lead**) | Waves & Gate | Orquestra ondas paralelas sem conflito, destrava devs e integra entregas |
| <img src="assets/ghosts/ux-design.svg" width="20" height="20" alt="UX Design"> | `specman-ux-design` (**UX Design**) | Flows & Wire | Jornadas, estados, wireframes e inspeção real (antes do `design.md`) |
| <img src="assets/ghosts/ui-design.svg" width="20" height="20" alt="UI Design"> | `specman-ui-design` (**UI Design**) | Tokens & UI | Tokens reais, protótipo HTML multi-tela e MCPs Penpot/Pen.dev/FigCraft/Stitch/Figma |
| <img src="assets/ghosts/db-specialist.svg" width="20" height="20" alt="DB Specialist"> | `specman-db-specialist` (**DB Specialist**) | Schema & SQL | Modelagem, migrations reversíveis, índices e segurança de dados |
| <img src="assets/ghosts/backend-dev.svg" width="20" height="20" alt="Backend Dev"> | `specman-dev-senior-backend` (**Backend Dev**) | API & Domain | APIs, regras de negócio, contratos e testes backend |
| <img src="assets/ghosts/frontend-dev.svg" width="20" height="20" alt="Frontend Dev"> | `specman-dev-senior-frontend` (**Frontend Dev**) | UI & State | Componentes, telas a partir do protótipo aprovado, acessibilidade e E2E |
| <img src="assets/ghosts/security.svg" width="20" height="20" alt="Security"> | `specman-security` (**Security**) | AppSec / LGPD | Threat Model leve (STRIDE) e auditoria OWASP/IDOR sob gatilho de risco |
| <img src="assets/ghosts/debugger.svg" width="20" height="20" alt="Debugger"> | `specman-debugger` (**Debugger**) | Root Cause | Depuração científica e teste de regressão obrigatório antes do fix |
| <img src="assets/ghosts/qa-engineer.svg" width="20" height="20" alt="QA Engineer"> | `specman-qa` (**QA Engineer**) | Tests & Edge | Valida todos os `AC-xx.y`, casos de borda e regressão |
| <img src="assets/ghosts/ci-pipeline.svg" width="20" height="20" alt="CI / Pipeline"> | `specman-ci` (**CI / Pipeline**) | Checks & Diff | Executa lint, typecheck, build, testes e pipelines locais |
| <img src="assets/ghosts/reviewer.svg" width="20" height="20" alt="Reviewer"> | `specman-reviewer` (**Reviewer**) | Audit & PR | Audita spec, rastreabilidade, segurança, diff e emite parecer para o PR |
| <img src="assets/ghosts/mentor.svg" width="20" height="20" alt="Mentor"> | `specman-mentor` (**Mentor**) | Learn Guide | Transforma cada task do Planner em lesson `.md` didática (escreve só em `_sdd/learn/**`, nunca no código) |

### Camada SpecFactory (4 Agentes — idealização & empacotamento)

| | ID do Agente | Papel | Responsabilidade Principal |
| :---: | :--- | :--- | :--- |
| <img src="assets/ghosts/market.svg" width="20" height="20" alt="Market"> | `specman-market` (**Market**) | Challenger | Evidência obrigatória (`evidence.md`), concorrência, pre-mortem e primeiros 10 clientes |
| <img src="assets/ghosts/product-owner.svg" width="20" height="20" alt="Product Owner"> | `specman-po-product` (**Product Owner**) | Product / SaaS | Entrevista de dor, ICP, monetização, pricing e recorte MVP (`business-case.md`) |
| <img src="assets/ghosts/cto.svg" width="20" height="20" alt="CTO"> | `specman-cto` (**CTO**) | Tech / Infra | Discussão de stack, multi-tenant, auth/billing, infra e custo (`cto-blueprint.md`) |
| <img src="assets/ghosts/release.svg" width="20" height="20" alt="Release"> | `specman-release` (**Release**) | DevOps / MVP | Dockerfile, CI/CD, `.env.example`, `RUNBOOK.md` e smoke test `/health` (`release-report.md`) |

---

## Comandos da CLI

Todos os comandos principais suportam **`--json`** para automação e CI, e **`--no-anim`** (além de desativar animações automaticamente fora de TTY, em `CI` ou com `NO_COLOR`).

| Comando | Descrição |
| :--- | :--- |
| `specman start "<demanda>" [--track lite\|control] [--learn] [--stack s] [--level l] [--from ref] [--yes]` | Roteador inteligente: classifica tipo (`bugfix`/`hotfix`/`ui_tweak`/`feature`), risco, GitFlow, suporta adaptação de projeto via `--from <pasta\|repo>`, inicializa modo `learn` (`beginner` detalhado por padrão) e registra `_sdd/HISTORY.md` |
| `specman learn [status\|level\|generate\|error\|hint\|checkpoint\|complete\|review\|seal\|solution]` | Modo Learn com Mentor: `beginner` detalhado por padrão (passo a passo + código comentado em `.md`), `error-notebook.md`, `concept-map.md`, revisão de erro antigo, mini-desafio pós-checkpoint, `learn level` humano e fixação |
| `specman install [--yes] [--dry-run] [--offline] [--rollback]` | Instala com preview de diff, merge delimitado em `AGENTS.md`/`CLAUDE.md` e backup/rollback |
| `specman mode [control\|factory]` | Consulta ou alterna entre SpecMan (`control`) e SpecFactory (`factory`) com splash de transição |
| `specman factory "<ideia>" [--dir p] [--from ref] [--learn] [--stack s] [--deploy d]` | Abre a camada de idealização (Market + PO + CTO → Arquiteto → Planner → Mentor/Learn) em pasta isolada, inclusive adaptando projeto de referência (`--from`) para outra stack |
| `specman resume [--json]` | Detecta demanda ativa/em disco, informa estágio físico (`business_approval`, `cto_approval`, `design`...) e próxima ação |
| `specman connect <provider> [--json]` | Conecta backlog (`jira`, `trello`, `linear`, `github`) ou design (`penpot`, `pendev`, `figcraft`, `stitch`, `figma`) em 1 passo |
| `specman modules [--json]` | Lista módulos escavados em `_sdd/steering/modules/` e alerta quais tiveram commits desde a escavação |
| `specman trace [--strict] [--json]` | Gera e valida matriz auditável `REQ → AC → Task → Commit → Gate` (`traceability.json` e `traceability.md`) |
| `specman hooks [install\|uninstall\|status]` | Instala/remove git hook `pre-push` local rodando `validate --diff` sem sobrescrever hooks existentes |
| `specman validate [--phase p] [--diff] [--base ref] [--task Txx]` | Valida JSON Schemas, fases (`business\|cto\|requirements\|design\|tasks\|release`) e enforcement no diff |
| `specman gate [task\|autopilot]` / `gate approve <gate>` | Alterna ritmo de gate ou registra aprovação auditável (`business`, `cto`, `requirements`, `design`, `plan`, `policy`, `db_migration` são humanos/interativos; `dependency_approval`, `delete_test`, `diff_budget` são técnicos) |
| `specman status [agente] [--json]` | Report consolidado do Arquiteto (ou filtrado por agente) com árvore, entregas e diff Git |
| `specman doctor [--json]` | Verifica manifesto SHA-256, JSON Schemas, modo ativo, módulos mapeados, Git e conectores |
| `specman update [--dry-run] [--clean]` | Atualiza skills/templates, migra `sdd-*` → `specman-*` e schema preservando customizações |
| `specman squad [--factory]` | Exibe splashscreen neon do SpecMan ou da SpecFactory |
| `specman demo [--factory] [--fast]` | Simula uma demanda completa (`control` ou `factory → control → PR`) |
| `specman uninstall [--dry-run]` | Remove apenas arquivos intactos e o bloco delimitado do SpecMan, preservando regras da empresa |

---

## Comandos no Chat

| Comando no Chat | O que faz |
| :--- | :--- |
| `/specman start <demanda>` | Classifica risco e fatias (`lite` 1 task vs `control` 2+ tasks/risco) e sugere branch GitFlow |
| `/specman` | **Retoma automaticamente** demanda em andamento (ou inicia uma nova) |
| `/specman factory <ideia>` | Abre a camada de idealização (`Você ↔ PO → gate business → Você ↔ CTO → gate cto`) e entrega para o fluxo SpecMan |
| `/specman mode control \| factory` | Alterna entre controle direto de engenharia (`control`) e camada de idealização (`factory`) |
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
    ├── constitution.md           # Regras permanentes e verificáveis do projeto
    ├── HISTORY.md                # Índice cronológico único (#001, #002, #003...)
    ├── context/project-soul.md
    ├── references/
    │   └── source-analysis.md    # (Adaptação via --from: análise somente leitura da origem)
    ├── learn/                    # (Modo Learn — escrito pelo Mentor)
    │   ├── curriculum.md · progress.json · error-notebook.md · concept-map.md
    │   └── <task-id>/lesson.md · hints.md · notes.md · solution.md
    ├── steering/
    │   ├── product.md · tech.md · structure.md
    │   └── modules/              # Aprendizado progressivo por módulo (ex.: orders.md, INDEX.md)
    └── specs/<seq>-<id>/
        ├── brief.md              # (Trilha LITE — 1 arquivo único: Delta/Bugfix + files_scope)
        ├── idea.md               # (SpecFactory)
        ├── evidence.md           # (SpecFactory — Market, obrigatório antes do gate business)
        ├── business-case.md      # (SpecFactory — Product Owner)
        ├── cto-blueprint.md      # (SpecFactory — CTO)
        ├── handoff-factory.md    # (Gerado após aprovação dos gates business + cto)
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

- **[Quickstart 5 min: Modo Control (docs/CONTROL.md)](docs/CONTROL.md)** — Instalação segura, `CODEOWNERS`, *branch protection* e fluxo corporativo.
- **[Quickstart 5 min: Modo Factory (docs/FACTORY.md)](docs/FACTORY.md)** — Pensamento de negócio antes do código, evidência (`evidence.md`), gates SHA-256 e handoff rastreável.
- **[Modo Learn com Mentor (docs/LEARN.md)](docs/LEARN.md)** — Planner fatia normalmente; Mentor gera lessons didáticas em `.md` (com código comentado passo a passo no nível `beginner`), checkpoints com evidência e fixação.
- **[Exemplo Ilustrativo Completo (examples/orders-mvp/)](examples/orders-mvp/README.md)** — Exemplo de referência agnóstico de stack com artefatos de ponta a ponta (`evidence.md` → `handoff-factory.md` → `traceability.md`).
- **[Guia do Fluxo de Trabalho (docs/WORKFLOW.md)](docs/WORKFLOW.md)** — Anatomia das fases, granularidade vertical (`Task` + `Subtasks`), gates e manifesto SHA-256.
- **[Guia dos Agentes (docs/AGENTS.md)](docs/AGENTS.md)** — Mapa de colaboração Mermaid, limites de escrita, artefatos e invocação direta de cada agente.
- **[Referência CLI & Chat (docs/CLI_REFERENCE.md)](docs/CLI_REFERENCE.md)** — Todas as flags, exemplos de saída, `config.toml`/`config.user.toml` e comandos de chat.

---

## Desenvolvimento

```bash
npm ci
npm test              # verify-invocation + 53 testes unitários + 6 evals + E2E CLI
npm pack --dry-run
```

> Inspirado na arquitetura de instalação e *Alma do Projeto* do [Reversa](https://github.com/sandeco/reversa) e no fluxo de specs do [Kiro](https://kiro.dev/docs/specs/). O Spec-Man é 100% local/offline, sem telemetria, e nunca solicita nem armazena chaves de API de LLMs.
