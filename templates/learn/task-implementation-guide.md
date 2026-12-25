---
lesson_id: "{{LESSON_ID}}"
task_id: "{{TASK_ID}}"
demand_id: "{{DEMAND_ID}}"
mode: "learn"
level: "beginner"
stack: "{{STACK}}"
---

# Guia Detalhado de Implementação — {{TASK_ID}}: {{TITLE}}

> **Modo `learn`:** este documento traz toda a implementação passo a passo e o código-fonte completo da task `{{TASK_ID}}`, explicando **para que serve**, **por que cada decisão foi tomada** e **os motivos de cada bloco**, sem alterar automaticamente os arquivos do seu projeto.

{{ERROR_REVIEW_BLOCK}}

## 1. Objetivo — Para que serve esta Task
- **Problema resolvido:** {{GOAL}}
- **Para que serve na prática:** explica o papel exato desta peça dentro da arquitetura da demanda `{{DEMAND_ID}}` e o que quebra se ela não existir.
- **Critérios de aceite cobertos:** {{ACCEPTANCE_CRITERIA}}

## 2. Conceito Novo — Decisões Técnicas e Motivos ("Por que disso / Por que daquilo")
- **Conceito principal:** {{CONCEPT}}

| Decisão | O que foi escolhido | Por que desta escolha (motivo) | O que foi descartado e por quê |
| :--- | :--- | :--- | :--- |
| Estrutura | Escopo isolado em `files_scope` | Mantém a mudança pequena, testável e fácil de revisar | Misturar responsabilidades em um único arquivo monolítico |
| Contrato & Erros | Validação explícita na borda | Evita falhas silenciosas e facilita o diagnóstico | Confiar cegamente na entrada sem tratamento |
| Testabilidade | Teste automatizado acompanhando o código | Prova que o comportamento atende o critério de aceite | Depender apenas de verificação manual |

## 3. Arquivos Desta Task (`files_scope`) e Configuração Explicada
Arquivos envolvidos nesta task e **para que serve cada um**:
{{FILES_SCOPE_LIST}}

- **Preparação do ambiente:** `{{SETUP_CMD}}`
- **Execução / Verificação (Como Rodar):** `{{RUN_CMD}}`

## 4. Implementação Passo a Passo Numerado + Código-Fonte Completo da Task

### Passo 1 — Entender a entrada, o processamento e a saída
- Antes de escrever o código, confirme a assinatura esperada e os casos de borda definidos na especificação.

### Passo 2 — Código Completo Comentado em Português (Código-fonte completo comentado da task)
```{{CODE_LANG}}
// Task {{TASK_ID}} — {{TITLE}}
// Motivo: implementar "{{GOAL}}" mantendo responsabilidade única e fácil leitura.
// Para que serve: encapsula a lógica principal desta task com validação explícita.
export function runTask{{TASK_ID}}(input) {
  // Por que validar aqui: garante falha rápida com erro claro antes de propagar estado inválido.
  if (input === null || input === undefined) {
    throw new Error('Entrada obrigatória para {{TASK_ID}}.');
  }
  return { ok: true, task: '{{TASK_ID}}', data: input };
}
```

### Passo 3 — Por que cada bloco existe (Preveja Antes de Rodar & Armadilhas Comuns)
- **Validação inicial:** evita bugs silenciosos em camadas inferiores.
- **Retorno estruturado:** facilita testes automatizados e evolução sem quebrar chamadores.
- **Preveja Antes de Rodar:** o que acontece ao passar `null` ou `undefined`? A função deve lançar erro explícito antes de processar.
- **Armadilhas Comuns:** alterar arquivos fora de `files_scope` ou pular o teste de caso limite.

## 5. Checkpoint com Evidência
1. Aplique o código nos arquivos listados no mapa acima.
2. Execute `{{CHECKPOINT}}` e confirme saída verde.
3. Registre a evidência real:
   ```bash
   npx @wester.toliveira/spec-man learn checkpoint --cmd "{{CHECKPOINT}}"
   ```

## 6. Mini-Desafio de Variação (Sem Roteiro)
- Após validar o checkpoint acima, tente adaptar a solução para um cenário extra sem olhar o passo a passo:
  - Adicione um caso de borda novo (ex.: entrada vazia, limite máximo ou erro recuperável) e escreva um teste cobrindo esse comportamento.
  - Registre o que mudou e por que a decisão original continuou (ou precisou ser ajustada).

## 7. Fixação (em `notes.md`) e Fontes Oficiais
Responda às 3 perguntas em `notes.md` e conclua com:
```bash
npx @wester.toliveira/spec-man learn complete --lesson {{LESSON_ID}}
```
- **Fontes Oficiais:** especificação da demanda `{{DEMAND_ID}}` em `.specman/features/{{DEMAND_ID}}/` e documentação oficial da stack `{{STACK}}`.
