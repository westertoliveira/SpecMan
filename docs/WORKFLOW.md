# Guia Detalhado do Fluxo Spec-Man (`v2.8.0+`)

O **Spec-Man** usa **burocracia proporcional ao risco**, mantendo o mesmo núcleo determinístico (`validate --diff`, `files_scope`, CI, QA e Reviewer) em **3 trilhas**: **`lite`**, **`control`** e **`factory`**.

---

## 1. Roteamento por 2 Eixos (`specman start`)

Ao iniciar uma demanda (`npx spec-man start "<demanda>"` ou `/specman start`), o roteador avalia dois eixos independentes (e **nunca** propõe `factory` automaticamente):

1. **Eixo 1 — Quantidade de fatias (define se precisa `Planner`):**
   - **Subtask:** passo interno de execução dentro do `brief.md` (feito pelo Dev; não gera PR sozinha).
   - **1 Task (`lite`):** cabe num PR só revisável, tem 1 critério de pronto testável, 1 `files_scope` e pode ser revertida num PR só → **sem `Planner`**.
   - **2+ Tasks (`control` + `Planner`):** precisa de múltiplas fatias com dependência/coordenação (ex.: endpoint + tela + migration) → **`Planner` entra para fatiar e ordenar ondas**.
2. **Eixo 2 — Risco da fatia (define se entram `Architect` / `Security` / `DB`):**
   - **1 Task só, mas arriscada** (ex.: regra de juros num arquivo só, auth, pagamento, PII, componente compartilhado do Design System): **não precisa `Planner`** (não há o que fatiar), mas **sobe para `control`** com `Architect` / `Security`.

> **Regra prática de UI:** mexeu numa tela isolada (ex.: trocar botão de lugar/cor usando token existente) → **`lite`**. Mexeu no componente compartilhado que todas as telas usam (`design-system/`, `tokens.*`) ou no fluxo crítico (pagar/excluir/confirmar) → **`control`**.

---

## 2. Trilha `lite` (Demandas Pequenas — Minutos até o PR)

- **Artefato único:** `_sdd/specs/<seq>-<id>/brief.md` (contendo Delta `ADDED/MODIFIED/REMOVED` ou Bugfix em 3 seções: *Atual / Esperado / O que não pode mudar*, Decisão Técnica curta sem Architect por padrão, `files_scope` e Teste de Regressão).
- **Squad enxuto:** `Backend Dev` ou `Frontend Dev` + `QA Engineer` + `CI / Pipeline` + `Reviewer` + `Scribber` (cadastra 1 card no Jira/Trello se conectado e atualiza `_sdd/HISTORY.md` `#001`, `#002`...).
- **Auto-escalonamento determinístico:** se `validate --diff` detectar mais de `5` arquivos, `> 250` linhas, caminho crítico/compartilhado (`auth`, `payment`, `migrations`, `design-system`, `tokens.*`) ou nova dependência, bloqueia e exige subir para `control`.

---

## 3. Trilha `control` & Camada `factory`

| Fase | Agentes | Artefatos Gerados | Limite de Escrita |
| :--- | :--- | :--- | :--- |
| **0. Idealização *(opt-in: `factory`)*** | `Market` (obrigatório), `Product Owner`, `CTO` | `evidence.md`, `business-case.md`, `cto-blueprint.md`, `handoff-factory.md` + gates `business`/`cto` | Somente `_sdd/` |
| **1. Descoberta & Módulo** | `Detective`, `CI / Pipeline`, `QA Engineer` | `project-soul.md`, `_sdd/steering/{product,tech,structure,modules/*}.md` | Somente `_sdd/` e `.specman/` |
| **2. Especificação & UX/UI** | `Architect` (e `UX Design`/`UI Design` se frontend) | `requirements.md` (EARS + `Origem:` se MVP), protótipo/design, `design.md` | Somente `_sdd/` |
| **3. Planejamento** | `Planner`, `Scribber` | `tasks.md`, `backlog.json`, `board.md` | Somente `_sdd/` |
| **4. Execução em Ondas** | `Tech Lead` + `UX/UI`, `DB Specialist`, `Backend Dev`, `Frontend Dev`, `Debugger` | Código-fonte + testes no `files_scope` da task | Branch GitFlow (`feature/`, `bugfix/`, `hotfix/`) |
| **5. Verificação & Enforcement** | `CI / Pipeline` → `QA Engineer` → `Security` *(sob risco)* → `validate --diff` → `trace` → `Reviewer` | `ci-report.md`, `qa-report.md`, `traceability.md`, `reviews/<scope>-review.md` | Testes/relatórios |
| **6. Entrega** | `Scribber`, `Orchestrator` *(+ `Release` se `factory`)* | `_sdd/HISTORY.md`, `board.md`, release notes, PR aberto | Push/PR **apenas com autorização** |

---

## 4. Granularidade Vertical (`control`) & Gates

- **Épico → História → Task → Subtask:** tasks coesas com `files_scope` isolado (incluindo caminhos de teste) e subtasks verticais verificáveis.
- **Escritor único de estado:** durante a execução, apenas Tech Lead e Scribber alteram `tasks.md`/`backlog.json`; devs/DB devolvem progresso e subtasks no handoff. Na Fase 0, CI e QA retornam achados e o Detective consolida `steering/tech.md`.
- **UX/UI sem duplicação:** fluxos/Design System/protótipo-base são aprovados no gate `design` antes de `design.md`/Planner; tasks `specialty: ux/ui` só entram no backlog para refinamento/cobertura de História ainda não contemplada pelo protótipo aprovado.
- **Gates:**
  - `npx spec-man gate task` *(padrão)*: pausa após cada task (em onda paralela com `qa_ci_scope = wave`, checkpoint ao final da onda) com resumo, diff e opção `DESFAZER`.
  - `npx spec-man gate autopilot`: contínuo após aprovação do plano até pedir autorização para abrir o PR.
  - Gates humanos (`business`, `cto`, `requirements`, `design`, `plan`, `policy`, `db_migration`) só podem ser aprovados interativamente via `npx spec-man gate approve <gate>` e gravam cadeia SHA-256 + hash do artefato em `gates-log.jsonl`. A aprovação do plano usa `npx spec-man gate approve plan` (não a flag `approved` isolada); `design` vincula protótipo/UI/design-system; `plan` vincula `tasks.md` + `backlog.json`; qualquer edição posterior invalida o gate.

---

## 5. Modo Learn & Adaptação de Projeto de Referência (`--learn` + `--from`)

- **Divisão de papéis:** `Planner` decide o quê e em que ordem (sem mudar o corte do `control`); `Mentor` (`specman-mentor`) transforma cada task em `_sdd/learn/<task-id>/lesson.md` escrevendo **somente em `_sdd/learn/**`**; o humano implementa, roda checkpoint com evidência, executa o mini-desafio de variação sem roteiro e responde as 3 perguntas de fixação em `notes.md`.
- **Níveis (`beginner` padrão bem detalhado · `guided` · `practice`):** troca de nível apenas por decisão humana explícita (`npx spec-man learn level <nivel>`), nunca automática.
- **Retenção sem gamificação:** `_sdd/learn/error-notebook.md` registra erros (inclusive falhas de checkpoint) e toda lesson nova revisita um erro antigo antes do conceito novo; `_sdd/learn/concept-map.md` acompanha o grafo de conceitos e fixação.
- **Copiar e adaptar um projeto para outra stack (`--from`):** passe `--from <pasta-local-ou-repo-git> --stack <stack-alvo> --learn` em `specman factory` (fluxo completo: `source-analysis.md` → Market → PO → CTO → Arquiteto → Planner → Mentor) ou em `specman start`. A origem nunca é alterada.
