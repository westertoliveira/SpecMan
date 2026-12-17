---
lesson_id: "{{LESSON_ID}}"
task_id: "{{TASK_ID}}"
demand_id: "{{DEMAND_ID}}"
level: "guided"
concept: "{{CONCEPT}}"
stack: "{{STACK}}"
session_minutes: {{SESSION_MINUTES}}
checkpoint: "{{CHECKPOINT}}"
---

# Lição {{LESSON_ID}} — {{TITLE}}

> **Nível:** `guided` · **Stack:** `{{STACK}}` · Esqueleto com lacunas `TODO(learn)` e dicas progressivas (`hints.md`).

{{ERROR_REVIEW_BLOCK}}

## 1. Objetivo e Conceito Novo
- **Objetivo:** {{GOAL}}
- **Conceito único desta lição:** `{{CONCEPT}}`

## 2. Arquivos e Configuração (`files_scope`)
{{FILES_SCOPE_LIST}}
- **Configuração relevante:** *(explique na primeira vez o que muda em config/dependências)*

## 3. Esqueleto com Lacunas `TODO(learn)`
```{{CODE_LANG}}
// TODO(learn): implemente a lógica principal da task {{TASK_ID}} seguindo o critério de pronto
// Dica progressiva disponível via: npx @wester.toliveira/spec-man learn hint --level 1
```

## 4. Passo a Passo e Armadilhas
1. Leia os arquivos de `files_scope` e entenda o contrato atual.
2. Preencha cada `TODO(learn)` mantendo o escopo enxuto.
3. Escreva ou atualize o teste verificando o caso principal e um caso de borda.
- **Armadilha comum:** *(erro clássico nesta etapa e como diagnosticar antes de pedir correção pronta)*

## 5. Checkpoint com Evidência
```bash
{{CHECKPOINT}}
```
- [ ] {{ACCEPTANCE_CRITERIA}}

### Mini-Desafio de Variação (Sem Roteiro — Após o Checkpoint)
> Após passar o checkpoint, implemente uma pequena variação real sem roteiro (novo caso de borda ou regra adicional) e prove com teste.

## 6. Fixação (Responda em `notes.md`)
1. Por que escolhemos esta abordagem em vez da alternativa descartada?
2. Qual invariante não pode quebrar se alguém mexer aqui no futuro?
3. O que mudaria se o volume ou concorrência crescesse 10x?

## 7. Fontes Oficiais
- *(Link para documentação oficial da stack `{{STACK}}`)*
