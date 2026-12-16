# Brief Lite — {{DEMAND_ID}}: {{TITLE}}

> **Ordem:** `#{{SEQ}}` | **Trilha:** `lite` | **Tipo:** `{{DEMAND_TYPE}}` | **Branch GitFlow:** `{{BRANCH}}` (base: `{{BASE_BRANCH}}`)

## 1. Problema / Objetivo
{{GOAL}}

## 2. Delta & Comportamento Esperado
<!-- Para mudança/UI: preencha ADDED / MODIFIED / REMOVED. Para bugfix: preencha as 3 linhas abaixo. -->
- **Comportamento Atual (ou `REMOVED`):** <!-- como funciona hoje / o que sai -->
- **Comportamento Esperado (ou `ADDED` / `MODIFIED`):** <!-- como deve funcionar após a mudança -->
- **O que NÃO pode mudar (invariante):** <!-- comportamento adjacente que deve permanecer intacto -->

## 3. Decisão Técnica (sem Architect por padrão)
- **Onde vai mexer:** <!-- arquivos ou componente específico -->
- **Padrão / Token existente que vai seguir:** <!-- ex: usar token/variante existente, sem inventar hex solto -->
- **Causa raiz (se bugfix):** <!-- preenchido antes do fix -->
- **Gatilho de escalonamento:** se precisar de migration, contrato novo de API, auth, pagamento, componente compartilhado ou > 5 arquivos / > 250 linhas, escalar para `control`.

## 4. Fora de Escopo
- <!-- o que explicitamente NÃO será alterado nesta demanda -->

## 5. `files_scope` (Escopo Permitido)
- `<!-- caminho/do/arquivo.ext -->`

## 6. Teste de Regressão / Verificação
- **Teste automatizado:** <!-- teste unitário/integração/E2E antes ou junto do fix -->
- **Checklist UI (se envolver tela):** contraste, foco por teclado, estados `hover`/`disabled` e layout mobile.

## 7. Critério de Pronto & Registro
- [ ] Teste de regressão passando + CI verde
- [ ] `npx spec-man validate --diff` aprovado dentro da trilha `lite`
- [ ] QA e Reviewer independentes aprovaram o diff antes do PR
- [ ] `Scribber` atualizou `.specman/HISTORY.md` (e card no Jira/Trello, se conectado)
