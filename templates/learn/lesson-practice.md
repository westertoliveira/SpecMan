---
lesson_id: "{{LESSON_ID}}"
task_id: "{{TASK_ID}}"
demand_id: "{{DEMAND_ID}}"
level: "practice"
concept: "{{CONCEPT}}"
stack: "{{STACK}}"
session_minutes: {{SESSION_MINUTES}}
checkpoint: "{{CHECKPOINT}}"
---

# Lição {{LESSON_ID}} — {{TITLE}}

> **Nível:** `practice` · **Stack:** `{{STACK}}` · Lição enxuta, solução lacrada por SHA-256 (`solution.md`) e review forte.

{{ERROR_REVIEW_BLOCK}}

## 1. Objetivo e Conceito
- **Objetivo:** {{GOAL}}
- **Conceito-chave:** `{{CONCEPT}}`
- **Arquivos (`files_scope`):**
{{FILES_SCOPE_LIST}}

## 2. Requisitos e Restrições
- Implemente sem código pronto; use `npx @wester.toliveira/spec-man learn hint --level 1|2|3` apenas se travar.
- A solução de referência está lacrada em `solution.md` (SHA-256).

## 3. Checkpoint com Evidência
```bash
{{CHECKPOINT}}
```
- [ ] {{ACCEPTANCE_CRITERIA}}

### Mini-Desafio de Variação (Sem Roteiro — Após o Checkpoint)
> Após o checkpoint, proponha e teste uma variação de borda sem roteiro antes de ir para o review.

## 4. Fixação e Review (Responda em `notes.md`)
1. Qual decisão de design teve o maior trade-off nesta task?
2. Qual caso de borda poderia quebrar em produção se não estivesse testado?
3. O que você simplificaria ao revisitar este código?

## 5. Fontes Oficiais
- *(Link para documentação oficial da stack `{{STACK}}`)*
