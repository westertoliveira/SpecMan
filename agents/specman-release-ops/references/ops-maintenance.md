# Playbook: Fase 7 — Operations & Maintenance

## 1. Monitoramento Pós-Deploy
- Confirme `/health`, logs de erro, latência e fluxo principal logo após o release.
- Se tudo estiver verde, devolva ao PM para registrar o desfecho no `.specman/HISTORY.md`.

## 2. Incidentes e Rollback Seguro
- Ao detectar erro crítico ou degradação, crie `.specman/ops/incident-<YYYYMMDD>-<slug>.md` usando `.specman/templates/incident-template.md`.
- Se precisar reverter, solicite confirmação humana (`npx @wester.toliveira/spec-man gate approve rollback`) e execute **`git revert <sha>`** (nunca `git reset --hard`).
- Despache `Backend Dev` ou `Frontend Dev` (`references/debug-rca.md`) para corrigir com teste de regressão vermelho→verde.

## 3. Retroalimentação da Base de Conhecimento
- Toda causa raiz ou limite operacional descoberto em produção deve gerar uma proposta via `npx @wester.toliveira/spec-man kb propose --category past-decisions` (ou `security-policies` / `architecture-patterns`) para aprovação humana (`kb approve`).
