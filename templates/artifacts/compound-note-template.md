# Compound Note — {{UNIT_ID}}

> Uma lição por unidade concluída. Regra: **check primeiro, regra segundo, nota por último**.

- **Data:** {{DATE}}
- **Demanda / Unidade:** {{UNIT_ID}}
- **Autor:** `specman-release-ops` / `specman-architect`

## Problem
<!-- O que deu errado ou causou retrabalho na revisão/QA/produção? -->

## Cause
<!-- Causa raiz objetiva. -->

## Already shown by code/tests?
- [ ] Sim → **skip** (não duplicar regra em prosa)
- [ ] Não → manter na forma mais barata que impede recorrência:

## Enforced by
- [ ] **Check determinístico** (teste unitário, *locked test*, regra de lint ou hook `pre-commit`/`pre-push`)
- [ ] **Eval case** (`tests/evals/...`)
- [ ] **Regra no padrão do time** (`AGENTS.md` / `steering/modules/*.md`)
- [ ] **Nota na KB** (proposta via `specman kb propose`)

## Why
<!-- Por que essa restrição existe (contexto para humanos e agentes futuros). -->
