---
id: "{{ID}}"
slug: "{{SLUG}}"
title: "{{TITLE}}"
aspect: "{{ASPECT}}"
status: "{{STATUS}}"
owner_agent: "{{OWNER_AGENT}}"
risk: "{{RISK}}"
blocking: {{BLOCKING}}
version: 1
source: "{{SOURCE}}"
created_at: "{{CREATED_AT}}"
updated_at: "{{UPDATED_AT}}"
approved_at: null
approved_version: null
approved_sha256: null
depends_on: []
requirements_refs: []
design_refs: []
task_refs: []
test_refs: []
gate_refs: []
---

# Aditivo {{ID}} — {{TITLE}}

> **Regra anti-ruído:** seja objetivo. Registre apenas decisões, fluxos, exemplos e riscos que reduzem retrabalho ou ambiguidade real. Não preencha seções com texto genérico; se um item não se aplicar, escreva `N/A — <motivo curto>`.

## Status
- Estado: {{STATUS}}
- Aspecto: {{ASPECT}}
- Agente responsável: {{OWNER_AGENT}}
- Versão: v1
- Risco: {{RISK}}
- Bloqueante para `plan` / código: {{BLOCKING_LABEL}}

## Por que este aditivo existe
{{REASON}}

## Contexto e fatos confirmados
<!-- Somente fatos vindos do usuário, do código existente, de documentos ou de fontes citadas. Nunca misture sugestão do agente aqui. -->
- *(registre apenas fatos verificáveis e sua origem)*

## Proposta detalhada
<!-- Especificação concreta do aspecto: regras, fluxos, tabelas, contratos, casos limite e exceções. -->
- **Resumo da proposta:** *(pendente de detalhamento)*
- **Casos limite e exceções:** *(listar cenários críticos)*

## Experiência / visualização
<!-- Wireframe ASCII/texto, fluxo Mermaid, diagrama de estados, ERD, sequência de API, matriz de permissões, payload/log/comando de exemplo ou antes/depois. -->
```text
(adicione diagrama, payload, estado ou comparação visual que ajude a decidir)
```

## Decisões aprovadas
<!-- Nada entra nesta seção sem aprovação humana explícita via `specman refine approve <id>` ou registro equivalente no gate. -->
- *(nenhuma decisão aprovada ainda)*

## Decisões pendentes
<!-- Perguntas objetivas com opções lado a lado, prós, contras, custo e recomendação do agente claramente marcada como recomendação (não decisão). -->
- *(nenhuma decisão pendente registrada ainda)*

## Alternativas consideradas e rejeitadas
<!-- O que foi descartado e o motivo objetivo. -->
- *(nenhuma alternativa descartada ainda)*

## Fora de escopo / pós-gate
<!-- O que fica explicitamente fora desta entrega para evitar inflar o escopo. -->
- *(nenhum item pós-gate registrado ainda)*

## Impacto
- **Requirements:** *(ex.: REQ-01, AC-01.2)*
- **Design:** *(ex.: seção Arquitetura / UI / Threat Model)*
- **Tasks:** *(somente preenchido pelo Planner após aprovação)*
- **Arquivos prováveis:** *(ex.: `src/...`)*
- **Testes:** *(ex.: unitário, contrato, integração, E2E)*
- **Gates:** *(ex.: `plan`, `db_migration`, `dependency_approval`, `risk_approval`)*
- **Riscos:** *(ex.: compatibilidade, segurança, performance, custo)*

## Critérios de aceite do aditivo
- [ ] Todos os fatos estão separados de propostas e decisões aprovadas.
- [ ] Não há decisão pendente bloqueante sem opção e recomendação explícita.
- [ ] O impacto em requirements, design, testes e gates está preenchido.
- [ ] A visualização ou exemplo concreto permite revisão sem ambiguidade.

## Histórico de polimento
- v1 ({{CREATED_AT}}): proposta inicial criada ({{SOURCE}}).
