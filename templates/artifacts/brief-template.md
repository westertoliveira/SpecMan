# Brief Lite — {{DEMAND_ID}}: {{TITLE}}

> **Trilha:** `lite` | **Tipo:** `{{DEMAND_TYPE}}` | **Branch GitFlow:** `{{BRANCH}}` (base: `{{BASE_BRANCH}}`)

## 1. Problema / Objetivo
{{GOAL}}

## 2. Comportamento Esperado
- [ ] Critério 1: <!-- descreva o resultado verificável -->
- [ ] Critério 2: <!-- opcional -->

## 3. Decisão Técnica (sem Arquiteto por padrão)
- **Onde vai mexer:** <!-- arquivos ou componente específico -->
- **Padrão / Token existente que vai seguir:** <!-- ex: usar token/variante existente, sem inventar hex solto -->
- **O que não pode quebrar:** <!-- invariante ou fluxo adjacente -->
- **Gatilho de escalonamento:** se precisar de migration, contrato novo de API, auth, pagamento, componente compartilhado ou > 5 arquivos / > 250 linhas, escalar para `control`.

## 4. Fora de Escopo
- <!-- o que explicitamente NÃO será alterado nesta demanda -->

## 5. `files_scope` (Escopo Permitido)
- `<!-- caminho/do/arquivo.ext -->`

## 6. Teste de Regressão / Verificação
- **Teste automatizado:** <!-- teste unitário/integração/E2E antes ou junto do fix -->
- **Checklist UI (se envolver tela):** contraste, foco por teclado, estados `hover`/`disabled` e layout mobile.

## 7. Critério de Pronto
- [ ] Teste de regressão passando + CI verde
- [ ] `npx spec-man validate --diff` aprovado dentro da trilha `lite`
- [ ] QA e Reviewer independentes aprovaram o diff antes do PR
