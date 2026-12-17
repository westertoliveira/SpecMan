---
lesson_id: "{{LESSON_ID}}"
task_id: "{{TASK_ID}}"
demand_id: "{{DEMAND_ID}}"
level: "beginner"
concept: "{{CONCEPT}}"
stack: "{{STACK}}"
session_minutes: {{SESSION_MINUTES}}
checkpoint: "{{CHECKPOINT}}"
---

# Lição {{LESSON_ID}} — {{TITLE}}

> **Nível:** `beginner` (padrão detalhado · primeira vez na stack `{{STACK}}`)
> **Regra do Mentor:** este arquivo `.md` traz o passo a passo completo, detalhado e com **código-fonte completo comentado em português** para você copiar, digitar e entender. O Mentor escreve **somente** em `.specman/learn/**` e nunca altera o seu código-fonte.

## 1. Objetivo
- **O que estará funcionando ao final desta task (`{{TASK_ID}}`):** {{GOAL}}
- **Por que esta task vem agora na ordem do Planner:** explique como ela prepara a próxima fatia sem quebrar nada existente.

{{ERROR_REVIEW_BLOCK}}

## 2. Conceito Novo
- **Conceito único desta lição:** `{{CONCEPT}}`
- **Explicação direta em `{{STACK}}`:** explique o conceito diretamente na tecnologia-alvo (sem exigir comparação ou paridade com outra linguagem), mostrando qual problema real ele resolve e quando usá-lo.
- **Resumo mental em 1 frase:** *(o que lembrar daqui a uma semana sobre `{{CONCEPT}}`)*

## 3. Arquivos Desta Task e Função de Cada Um
{{FILES_SCOPE_LIST}}

- **Estrutura de pastas esperada (árvore):**
```text
# Mostre a árvore de pastas afetadas nesta lição (ex.: src/ ├── controller/ ├── service/ └── repository/)
```

## 4. Configuração Explicada
> Na primeira vez em que qualquer dependência, variável ou arquivo de configuração aparecer, explique **o que faz** e **por que está aqui**.
- **Pré-requisitos verificáveis (quando aplicável):** ferramentas/versões e comando de verificação (`--version`).
- **Dependências / arquivos de configuração tocados:** explique cada chave, import ou script usado nesta task.
- **Comando de preparo (se aplicável):** `{{SETUP_CMD}}`

## 5. Passo a Passo Numerado
1. **Passo 1 — Abrir ou criar o arquivo alvo:** indique o caminho exato dentro de `files_scope` e explique por que esse arquivo mora nessa pasta.
2. **Passo 2 — Montar a estrutura e assinaturas:** explique os parâmetros, tipos/contratos e o retorno esperado antes de escrever a implementação.
3. **Passo 3 — Implementar o comportamento principal:** explique linha a linha a lógica do bloco abaixo e as validações de borda.
4. **Passo 4 — Criar ou atualizar o teste da task:** mostre o que o teste verifica para provar o critério de pronto.

## 6. Código Completo Comentado em Português (Pronto para Copiar)
> Comentários curtos explicam o **porquê** de cada decisão e devem ser removidos depois que o conceito estiver fixado.

```{{CODE_LANG}}
// Arquivo alvo: consulte a seção 3 (Arquivos Desta Task)
// Por quê: exemplo estrutural completo e comentado em português para a task {{TASK_ID}}
export function exemploTask() {
  // Retorno mínimo verificável para validar o fluxo ponta a ponta no checkpoint
  return 'ok';
}
```

## 7. Como Rodar
Execute exatamente na raiz do projeto:
```bash
{{RUN_CMD}}
```
- **Teste prático (payload / comando real):** indique a chamada exata (HTTP/CLI) e a **saída esperada** no terminal quando tudo deu certo.
- **Fluxo visual:**
```text
Entrada ──▶ Processamento ({{CONCEPT}}) ──▶ Saída verificada
```

## 8. Preveja Antes de Rodar
Antes de executar o comando acima, pare 30 segundos e preveja:
1. Qual saída, status HTTP ou resultado de teste você espera ver no terminal?
2. Se você passar uma entrada inválida ou omitir uma configuração desta task, onde o erro deve aparecer primeiro?

## 9. Armadilhas Comuns
- **Erro típico em `{{STACK}}`:** descreva o erro mais comum nesta etapa, qual trecho da mensagem de erro observar e como investigar antes de pedir correção pronta.

## 10. Checkpoint com Evidência
Execute o comando abaixo e registre a evidência real com `npx @wester.toliveira/spec-man learn checkpoint --cmd "{{CHECKPOINT}}"`:
```bash
{{CHECKPOINT}}
```
- [ ] {{ACCEPTANCE_CRITERIA}}

### Mini-Desafio de Variação (Sem Roteiro — Após o Checkpoint)
> Só faça depois que o checkpoint acima passar com evidência. **Sem código pronto nem passo a passo:** aplique uma pequena variação real no comportamento desta task (ex.: novo caso de borda, validação extra ou filtro adicional), escreva o teste que prova a variação e anote o aprendizado em `notes.md`.

## 11. Fixação (Responda em `notes.md`)
1. Em uma frase, qual problema o conceito `{{CONCEPT}}` resolve nesta task?
2. Por que a configuração e a divisão de arquivos escolhidas funcionam melhor do que colocar tudo em um único arquivo?
3. Se você precisasse adaptar esta solução para um novo caso de borda, qual parte mudaria primeiro e por quê?

## 12. Fontes Oficiais
- *(Link da documentação oficial da stack `{{STACK}}` para `{{CONCEPT}}`)*
