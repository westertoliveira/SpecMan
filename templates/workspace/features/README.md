# Features (Demandas Numeradas)

Cada demanda fica em sua própria pasta numerada sequencialmente (`001-<slug>/`, `002-<slug>/`, ...):

```text
.specman/features/001-exemplo-feature/
├── PRD.md                 # ou intent.md (em /task e /bugfix)
├── requirements.md        # histórias e AC-xx.y GIVEN/WHEN/THEN
├── design.md              # arquitetura, contratos e Threat Model
├── ui/                    # se envolver frontend (<Hxx>-brief.md, spec, preview.html)
├── tasks.md               # plano em ondas e Session Loop
├── backlog.json           # fonte estruturada (files_scope, locked_tests, status)
├── tasks/<Txx>-summary.md # resumo por task entregue
├── review.md              # parecer do Reviewer + seção FLAGGED
├── verify.md              # evidências de QA e CI real
├── delivery-summary.md    # consolidação final do Product Manager
├── release.md             # deploy, smoke /health e rollback
├── traceability.md/.json  # gerado automaticamente por specman trace
├── metrics.md/.json       # gerado automaticamente por specman metrics
├── flow-state.json        # histórico auditável por etapa
├── review-cycles.json     # contagem de ciclos e escalações
└── gates-log.jsonl        # trilha de gates humanos com hash SHA-256
```

O índice consolidado de todas as entregas fica em `.specman/HISTORY.md` (`#001`, `#002`, ...).
