# RCA — <slug do bug>

> **Demanda/Hotfix:** `<id>` · **Autor:** Debugger / RCA · **Data:** <AAAA-MM-DD>
> **Severidade:** Alta/Média/Baixa · **Status:** Investigando | Causa raiz provada | Fix validado

## 1. Sintoma e Comportamento Esperado

- **Sintoma observado:** <o que acontece>
- **Esperado:** <o que deveria acontecer>
- **Ambiente/entrada exata:** <versão, dados, horário, usuário>
- **Evidência capturada:** <stacktrace/logs/print/caminho>

## 2. Reprodução Mínima

1. <passo exato>
2. <passo exato>
3. <resultado observado vs. esperado>

## 3. Hipóteses Testadas

| # | Hipótese | Como foi testada | Resultado |
|---|---|---|---|
| H1 | ... | ... | Confirmada / Descartada |

## 4. Causa Raiz

- **Causa raiz provada (1 frase):** ...
- **Arquivo/linha/invariante quebrada:** `caminho:linha`
- **Por que não foi pego antes:** ...

## 5. Teste de Regressão (Red → Green)

- **Teste criado:** `caminho/do/teste`
- **Antes do fix:** 🔴 falhando (evidência: <saída>)
- **Depois do fix:** 🟢 passando + suíte existente <N>/<N>

## 6. Correção e Prevenção

- **Fix mínimo aplicado (arquivos no `files_scope`):** ...
- **Prevenção (steering/regra/teste):** ...
- **Validação:** `npx @wester.toliveira/spec-man validate --diff` → PASS/FAIL · `git diff --stat`

## 7. Handoff

- **Status:** 🟢/🟡/🔴 · **Próximo:** Tech Lead/CI/QA/Reviewer
