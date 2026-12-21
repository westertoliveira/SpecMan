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

[![Version](https://img.shields.io/badge/version-6.1.0-00b4d8?style=flat-square)](package.json)
[![Node](https://img.shields.io/badge/node-%3E%3D22.0.0-22c55e?style=flat-square)](package.json)
[![Agents](https://img.shields.io/badge/squad-12%20agentes%20(11%20core%20%2B%201%20mentor)-a855f7?style=flat-square)](#o-squad-12-agentes)
[![Harnesses](https://img.shields.io/badge/harnesses-14%20suportados-f59e0b?style=flat-square)](#harnesses-suportados)
[![License](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)

## Novidades AI-Native SDLC

- **Modos `control` e `learn`:** núcleo 100% TypeScript. `lite` é a trilha enxuta dentro de `control` (1 task, 1 critério de pronto, 1 `files_scope`, 1 PR reversível); `learn` é combinável com `lite`/`control`; `autopilot` é ritmo de gates (`gate task|autopilot`), não modo.
- **Refinamento de especificação + workspace visual:** `specman refine` sugere aspectos por gatilho real (15 aspectos genéricos, 9 arquétipos), separa fato/proposta/decisão/pendência/rejeitado/pós-gate, exige aprovação humana em TTY com SHA-256 e bloqueia o gate `plan` enquanto houver bloqueante pendente. `specman spec workspace` gera a projeção visual offline. Veja [docs/REFINE.md](docs/REFINE.md).
- **GitHub Projects idempotente (7 colunas):** `specman github bootstrap|pull|sync-task` reusa Project/campo de status/issues/cards existentes, define o status do card e não duplica ao rodar de novo.

- **Delegação real de subagentes nomeados:** o instalador gera definições nativas de subagente em `.claude/agents/<id>.md`, `.agents/agents/<id>.md` e `.specman/_config/subagents.json`. Nenhum agente genérico é usado; cada papel entrega um `HANDOFF_PACKET` para o próximo ID oficial.
- **9 Comandos por Intenção (`/intent`):** `specman /task`, `/feature`, `/refactor`, `/bugfix`, `/debug`, `/optimize`, `/migrate`, `/design`, `/beautify`.
- **12 Agentes Padronizados:** inclui **`specman-product-manager`** e **`specman-business-analyst`**, renomeia `qa` → **`specman-qa-engineer`**, e padroniza os demais IDs (`specman-architect`, `specman-product-designer`, `specman-backend-engineer`, `specman-frontend-engineer`, `specman-security-reviewer`, `specman-release-ops`) com **aliases retrocompatíveis**.
- **Entrevista UX/UI com Gate Humano:** `specman-product-designer` sempre coleta referências, sites exemplo, prints, paleta, tipografia e densidade em `ui/<Hxx>-brief.md` e aguarda **`design_brief`** antes de gerar tokens/protótipo (`design`).
- **Escala `autonomy-level` (`0` a `6`):** `0 autocomplete` → `1 guided-example` → `2 pair-programming` → `3 reviewed-task` → **`4 spec-driven` *(padrão)*** → `5 supervised-autopilot` → `6 dark-factory`. Aliases legados (`lite`, `control`, `autopilot`, `learn`) continuam aceitos.
- **3 Loops Aninhados + Guardrails:** `Lifecycle` (7 fases) → `Unit` (`Compound` triage: `check → rule → note`) → `Session` (`Explore` read-only → `Plan` → `Implement` → `Verify` → `Commit`). Inclui **`locked_tests`**, **`spec drift check`**, hook **`pre-commit`**, **`verify.md`** (Fresh Verifier), **`compound-note.md`**, **`EVAL 5/6`** e métricas *leading* (**`Flow Signals`**) em `specman status`.

[Instalação](#instalação-rápida) · [7 Fases & 3 Mecanismos](#as-7-fases-do-sdlc--3-mecanismos-transversais) · [O Squad (12 Agentes)](#o-squad-12-agentes) · [Super-Board](#integração-nativa-com-erictechprosuper-board-kanban-de-issues) · [Modo Learn (`--learn`)](#modo-learn--adaptação-de-projetos---learn----from) · [Enforcement no PR](#enforcement-determinístico-no-pr-github-action) · [Comandos CLI](#comandos-da-cli) · [Comandos no Chat](#comandos-no-chat) · [Guia Detalhado](docs/WORKFLOW.md)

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

## Quem coordena, modos e fluxo prático

**Quem coordena é o Orchestrator** (`specman`). Ele não escreve o código: ele tria a demanda, decide a trilha, delega para o agente dono de cada aspecto, recebe `HANDOFF_PACKET`s, atualiza checkpoints e para nos gates humanos. O **Planner** fatia em tasks; **Backend/Frontend** implementam dentro do `files_scope`; **QA** prova com testes reais; **Security Reviewer** revisa contra a KB; **Release Ops** cuida de release/rollback; **PM/BA/Architect/Designer** refinam escopo, regras, arquitetura e UX; o **Mentor** ensina no `learn` sem escrever o código do aluno. **Você** aprova gates e decisões consequentes.

Como a coordenação acontece na prática:

1. **Skills + registry:** cada agente tem skill própria, papel, fases, próximo agente e limites de escrita (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`). O harness de IA executa os agentes; o SpecMan define o método e a governança — ele **não é um runtime que roda agentes sozinho**.
2. **Artefatos em `.specman/`:** `intent.md`/`brief.md`, refinamentos, `requirements/design/tasks`, `backlog.json`, `flow-state.json`, `gates-log.jsonl` e KB são a memória compartilhada e a fonte da verdade. O workspace visual é só projeção regenerável.
3. **CLI determinística:** `validate`/`validate --diff` impõem schemas, `files_scope`, segredos, migrations sem gate, testes apagados, refinamento bloqueante e coerência do fluxo. Gates humanos exigem TTY e ficam registrados com hash do artefato aprovado.

### Modos e trilhas

| Eixo | Valores | Significado |
| :--- | :--- | :--- |
| Modo | `control` · `learn` | Desenvolver com controle, ou aprender codando (combinável: `control+learn`, `lite+learn`) |
| Trilha (dentro de `control`) | `lite` · `control` | `lite` = 1 task pontual sem burocracia; `control` = 2+ fatias ou risco, com Planner e fases |
| Ritmo de gates | `task` · `autopilot` | Pausar a cada task, ou executar continuamente até o próximo gate humano obrigatório |
| Autonomia | `autonomy-level 0–6` | Quanto o agente decide sozinho dentro do modo/trilha; não remove gates humanos obrigatórios |

### Fluxo por task (com evidência)

```text
explore → plan → build → verify → test → review → done
```

- **Explore** somente leitura → **Plan** (`files_scope` + critério de pronto) → **Build** → **Verify** (diff/escopo) → **Test** (comando real) → **Review** (independente, contra a KB) → **Done**.
- `specman flow advance <taskId> <etapa> --evidence "<comando/resultado>"` registra etapa, ator e evidência sem pular etapa; retrabalho volta com evidência. `validate` cobra coerência com o backlog.
- Em `lite`, o checklist do `brief.md` basta — o fluxo registrado é opcional, para não burocratizar correção pontual.
- Limite honesto: a CLI impõe artefatos, escopo, gates e evidência registrada; quem executa cada etapa é o agente no seu harness seguindo as skills.

### Refinamento antes de virar task

`specman start "<demanda>"` cria `intent.md`/`brief.md`, define modo/trilha e sugere refinamentos por gatilho. Você escolhe quais abrir (`specman refine create <aspecto>`), o agente dono detalha separando fato/proposta/decisão/pendência/rejeitado/pós-gate, você revisa no workspace visual (`specman spec workspace`) e aprova em TTY. O Planner só cria tasks de refinamentos aprovados/dispensados. Em `lite`, nenhum refinamento por padrão.

---

## Instalação Rápida

Canal oficial de distribuição: **npm** (`npx @wester.toliveira/spec-man`). Alternativa via GitHub: `npx github:westertoliveira/SpecMan`. Na raiz de qualquer projeto (novo ou existente):

```bash
# Instalação completa em 1 comando: SpecMan + integração Super-Board
npx @wester.toliveira/spec-man install --full --yes

# Wizard interativo (detecta harnesses, exibe splashscreen neon e pergunta se deseja Super-Board)
npx @wester.toliveira/spec-man install

# Simular antes de escrever qualquer arquivo (ideal para repositórios corporativos)
npx @wester.toliveira/spec-man install --dry-run

# Instalação enxuta apenas do SpecMan (offline, cria backup automático para rollback)
npx @wester.toliveira/spec-man install --yes --offline

# Com Super-Board explícito
npx @wester.toliveira/spec-man install --with-superboard --yes
```

Quer testar as splashscreens neon e uma simulação antes de instalar?

```bash
npx @wester.toliveira/spec-man squad          # Galeria neon animada dos agentes
npx @wester.toliveira/spec-man squad --learn  # Splash do SpecLearn (Mentor Professor)
npx @wester.toliveira/spec-man demo           # Simulação completa das 7 Fases → PR & Release
```

> Atualizando de uma versão anterior? Rode `npx @wester.toliveira/spec-man update --yes` — o comando atualiza agentes/templates preservando customizações e salva backup em `.specman/.backups/`. A v5.0.0 introduz 12 agentes nomeados com delegação nativa e aliases retrocompatíveis.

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

## O Squad (12 Agentes)

Todos os agentes possuem cabeçalho padronizado (**Fase**, **Base de Conhecimento (lê)**, **Lê**, **Produz**, **Entrega**), definições nativas de subagente (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`) e identidade visual em PNG (`24×24` inline em `.specman/assets/ghosts/inline/*.png`).

### 11 Agentes Core

| Agente | Skill | Fase(s) | Responsabilidade Principal |
| :--- | :--- | :--- | :--- |
| **Orchestrator** | `specman` | Todas (1–7) | Roteamento `/intent`, loops *Lifecycle/Unit/Session*, checkpoints e gates |
| **Product Manager** | `specman-product-manager` | Fase 1 | Visão de produto, escopo, `Non-goals` e aceite de `intent.md` |
| **Business Analyst** | `specman-business-analyst` | Fase 1 | Entrevista de negócio, `requirements.md` (`AC-xx.y` em `GIVEN/WHEN/THEN`) |
| **Architect** | `specman-architect` | Fases 1 e 2 | Discovery, `design.md` (`Contracts`, *Threat Model*), ADRs e guardrails |
| **Product Designer** | `specman-product-designer` | Fase 2 (UI) | Entrevista UX/UI (`ui/<Hxx>-brief.md` + gate `design_brief`), tokens e protótipo (`design`) |
| **Delivery Planner** | `specman-planner` | Fase 3 | `tasks.md` (`[P]`, *Session Loop*), `backlog.json`, `files_scope` e `locked_tests` |
| **Backend Engineer** | `specman-backend-engineer` | Fase 4 (Back) | APIs, domínio, migrations reversíveis, RCA e *Session Loop* |
| **Frontend Engineer** | `specman-frontend-engineer` | Fase 4 (Front) | UI, estado, 4 estados, WCAG AA, `/beautify` e *Session Loop* |
| **QA Engineer** | `specman-qa-engineer` | Fase 5 | Fresh Verifier, CI real, `locked_tests`, evals e `verify.md` |
| **Security Reviewer** | `specman-security-reviewer` | Todas + Fase 5 | Revisão KB + OWASP/LGPD + `FLAGGED` em `review.md` |
| **Release & Ops Engineer** | `specman-release-ops` | Fases 6 e 7 | `release.md`, smoke `/health`, incidentes, rollback (`git revert`) e `compound-note.md` |

### 1 Agente de Aprendizado (`autonomy-level 0–2`)

| Agente | Skill | Escopo | Responsabilidade Principal |
| :--- | :--- | :--- | :--- |
| **Learning Mentor** | `specman-mentor` | `.specman/learn/**` | No `learn`, assume o papel do dev da task sem escrever no projeto: transforma cada subtask pequena em tutorial `.md` detalhado, passo a passo e com exemplos, sem desafios como barreira — aprendizado rápido e direto |

---

## Integração Nativa com `EricTechPro/super-board` (Kanban de Issues)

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

No `learn`, o **Mentor (`specman-mentor`)** é acionado como se fosse o dev que implementa a task, mas **não escreve no projeto**: ele transforma a task em tutorial detalhado, explicando o que adicionar, o que remover e o porquê de cada coisa, com cada subtask pequena em um `.md` fácil, passo a passo e com exemplos, sem desafios como barreira. Por isso tasks e subtasks precisam ser pequenas: uma subtask é um passo aprendível. Ele escreve **apenas no chat e em `.specman/learn/**`** (nunca altera seu código-fonte). Veja [docs/LEARN.md](docs/LEARN.md).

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
| `specman install [--full] [--with-superboard] [--yes] [--dry-run]` | Instala SpecMan (e opcionalmente Super-Board) em projeto novo ou existente |
| `specman autonomy [<0..6>\|status\|list] [--json]` | Consulta ou altera `[autonomy] level` (`0 autocomplete` → `6 dark-factory`) |
| `specman update [--yes]` | Atualiza skills e templates preservando customizações |
| `specman mode [control\|learn]` | Consulta ou alterna entre Modo Control e Modo Learn |
| `specman start <demanda> [--mode control\|learn] [--track lite\|control] [--learn] [--from <origem>]` | Tria a demanda, cria `intent.md`/`brief.md` e sugere refinamentos |
| `specman refine suggest\|list\|show\|create\|approve\|request-changes\|reject\|defer\|waive` | Refinamentos de especificação por aspecto (alias legado: `addendum`) |
| `specman spec workspace` | Workspace visual HTML offline dos refinamentos |
| `specman flow status\|advance\|next` | Estado/evidência por task (explore→plan→build→verify→test→review→done) |
| `specman learn [status\|level\|generate\|hint\|checkpoint\|complete\|error\|solution]` | Gerencia sessões, níveis (`beginner`/`guided`/`practice`), dicas e checkpoints do modo Learn |
| `specman kb status\|init\|propose\|approve\|reject` | Gerencia os 7 pilares e propostas da Base de Conhecimento (aprovação exige TTY humano) |
| `specman gate list\|approve\|reject\|revoke` | Gerencia aprovações humanas (`requirements`, `design`, `plan`, `policy`, `db_migration`, `risk_approval`, `kb_update`, `pr_merge`, `deploy`, `rollback`) |
| `specman validate [--phase <fase>] [--diff]` | Valida artefatos, escopo de diff, segredos, migrations e proteção da KB |
| `specman hooks install [--pre-commit]` | Instala hook determinístico `pre-push` ou `pre-commit` |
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
| `/specman help` | Explica os 12 agentes, os 3 loops aninhados, `autonomy-level 0–6` e os 3 mecanismos |
| `/speclearn <tema>` | Ativa o Mentor (`specman-mentor`) em modo aprendizado guiado |

---

## Harnesses Suportados

Funciona localmente e sem telemetria em **14 harnesses**:

`Antigravity` · `Claude Code` · `Cursor` · `Windsurf` · `GitHub Copilot` · `Codex CLI` · `Cline` · `Roo Code` · `Kilo Code` · `Continue` · `Aider` · `Gemini CLI` · `OpenCode` · `Kiro`

---

## Estrutura Gerada (`.specman/`)

```text
.specman/
├── config.toml                       # Configuração do projeto, autonomy-level, gates e Super-Board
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
├── specs/<id>/                       # intent.md, brief.md, addenda/ (refinamentos), flow-state.json, requirements, design, tasks,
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
- [Catálogo dos 12 Agentes](docs/AGENTS.md)
- [Referência Completa da CLI](docs/CLI_REFERENCE.md)
- [Refinamento de especificação](docs/REFINE.md)
- [Exemplo Completo (`orders-mvp`)](examples/orders-mvp/README.md)

---

## Desenvolvimento

```bash
git clone https://github.com/westertoliveira/SpecMan.git
cd SpecMan
npm test
```

A suíte `npm test` executa validação de invocação, auditoria das skills (`verify-skills.mjs`), testes unitários, **4 evals comportamentais** e **testes E2E da CLI**.

---

## Licença

MIT © [Wester Oliveira](LICENSE)
