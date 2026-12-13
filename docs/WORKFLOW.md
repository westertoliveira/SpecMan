# Guia Detalhado do Fluxo Spec-Man

Este guia detalha como o **Spec-Man** conduz uma demanda real da descoberta inicial até a abertura do Pull Request, mantendo rastreabilidade, diffs curtos e controle humano em cada decisão importante.

---

## 1. Anatomia das Fases

> **Camada Opcional de Idealização (`mode: factory`):** antes da Fase 1 de engenharia, você pode ativar `npx spec-man mode factory` ou `npx spec-man factory "<ideia>"` para conduzir rodadas de entrevista com **PO (`specman-po-product` → `business-case.md` + `gate approve business`)** e discussão técnica com **CTO (`specman-cto` → `cto-blueprint.md` + `gate approve cto`)**. Assim que o produto é aprovado, o fluxo entra normalmente nas 6 fases abaixo!

| Fase | Agentes | Artefatos Gerados | Limite de Escrita |
| :--- | :--- | :--- | :--- |
| **0. Idealização *(opt-in)*** | PO (`specman-po-product`), CTO (`specman-cto`) | `business-case.md`, `cto-blueprint.md` + gates `business`/`cto` | Somente `_sdd/` |
| **1. Descoberta & Módulo** | Alan, James, Margaret | `project-soul.md`, `_sdd/steering/{product,tech,structure}.md` e `modules/<mod>.md` | Somente `_sdd/` e `.specman/` |
| **2. Especificação** | Martin (e Steve se houver UX) | `_sdd/specs/<id>/requirements.md`, `design.md` | Somente `_sdd/` |
| **3. Planejamento** | Elon, Grace (+ `connect` Jira/Trello) | `_sdd/specs/<id>/tasks.md`, `backlog.json`, `board.md` | Somente `_sdd/` |
| **4. Execução** | Linus + Steve, Dieter, Larry, Bob, Dan | Código-fonte + testes no `files_scope` da task | Branch da história (`feat/Hxx-slug`) |
| **5. Verificação & Enforcement** | James (CI) → Margaret (QA) → `validate --diff` → Guido (Review) | `ci-report.md`, `qa-report.md`, `reviews/<scope>-review.md` | Testes/relatórios |
| **6. Entrega** | Grace, Mark *(+ `specman-release` opcional)* | `board.md`, release notes, PR aberto (ou `Dockerfile` + smoke test) | Push/PR **apenas com autorização** |

---

## 2. Granularidade Vertical (Tasks & Subtasks)

Para evitar diffs gigantes difíceis de revisar, o **Elon (Planner)** segue o padrão **Task coesa + Subtasks verticais**:

```text
Épico E01 — Gestão de Produtos
└── História H01 — Cadastro e Manutenção de Produtos
    └── [~] T01 — CRUD de Produtos (Backend) · files_scope: src/products/*
        ├── [x] ST01.1 getAll (listagem paginada + teste)
        ├── [x] ST01.2 getById (busca + 404 + teste)
        ├── [x] ST01.3 insert (validação + persistência + teste)
        ├── [ ] ST01.4 update (atualização parcial + teste)
        └── [ ] ST01.5 delete (soft-delete + teste)
```

- Se uma funcionalidade tocar muitas camadas ou ultrapassar ~8 arquivos em `files_scope`, `specman validate` emite um aviso sugerindo separar por especialidade (`db`, `backend`, `frontend`) ou promover operações para Tasks dedicadas.

---

## 3. Gates Humanos (`task` vs `autopilot`)

```bash
npx spec-man gate task       # Padrão: pausa após cada Task com resumo ✅, diff e opção DESFAZER
npx spec-man gate autopilot  # Contínuo após aprovação do plano até pedir autorização para publicar PR
```

- **Aprovação do Plano (obrigatória em ambos os modos):** nenhuma alteração no código-fonte ocorre antes de aprovar `tasks.md`.
- **Trava de Segurança DB:** se **Larry** sinalizar `critical_schema_change: true`, o fluxo pausa automaticamente mesmo em `autopilot`.
- **Autorização de Publicação:** `git push` e abertura de PR exigem confirmação explícita. O squad **nunca aprova o próprio PR nem faz merge**.

---

## 4. Acompanhamento pelo Terminal

Durante qualquer demanda ativa, use a CLI para ter visão instantânea sem gastar contexto do chat:

```bash
# Report consolidado do Arquiteto (Martin) + árvore completa + entregas + diff Git
npx spec-man status

# Report específico de um especialista (ex.: bob, dan, larry, qa, ci, reviewer)
npx spec-man status bob

# Validação determinística de fases, dependências, cobertura REQ/AC e files_scope
npx spec-man validate --diff

# Diagnóstico de integridade (manifesto SHA-256, Git, harnesses e MCPs)
npx spec-man doctor
```

---

## 5. Proteção contra Perda de Customizações

Todo arquivo instalado pela CLI é registrado com hash **SHA-256** em `.specman/_config/files-manifest.json`:

- Ao rodar `npx spec-man update`, arquivos intactos (incluindo skills, templates e avatares `18×18`) são atualizados automaticamente, enquanto qualquer arquivo editado por você é preservado.
- Ao rodar `npx spec-man uninstall`, apenas arquivos intactos instalados pelo Spec-Man são removidos — suas customizações continuam seguras.
