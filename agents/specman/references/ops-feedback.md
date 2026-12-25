# Playbook: Fases 6–7 (Deploy, Monitoramento, Incidentes & Compound Loop)

## Fase 7 — Monitoring & Operations
1. **Health Check pós-deploy:** confirme com `specman-qa-engineer` ou `specman-backend-engineer` que `/health` e o fluxo principal respondem sem erros novos.
2. **Registro de incidente:** crie `.specman/ops/incident-<YYYYMMDD>-<slug>.md` usando `.specman/templates/incident-template.md` com severidade (`SEV-1/2/3`), sintoma, impacto e evidência.
3. **Roteamento por tamanho (PDF p. 126):**
   - **Pequeno e isolado (sem mudar contrato):** `Route: small-pr` → `/bugfix` com **locked test** (vermelho→verde) + review.
   - **Maior ou altera contrato/fluxo:** `Route: new-intent` → handoff para `specman-product-manager` abrir novo `intent.md` na Fase 1.
4. **Regra `1 incidente → +1 eval`:** todo incidente resolvido em produção deve adicionar **1 novo caso de regressão** em `tests/evals/` (ou `.specman/evals/`).
5. **Rollback seguro:** execute **`git revert <sha>`** (nunca `git reset --hard`) e atualize `board.md` e `.specman/HISTORY.md`.

## Compound Loop (Triage: Check → Rule → Note)
Ao encerrar cada unidade/story ou incidente, registre `.specman/features/<id>/compound-note.md` (template `.specman/templates/compound-note-template.md`):
1. **O código/teste já mostra?** → *skip* (evite duplicar prosa).
2. **Um check automático pega?** → crie **teste / locked test / regra de lint / hook**.
3. **Não é automatizável?** → adicione regra curta em `AGENTS.md`/`steering/modules/*.md` ou proponha na KB (`specman kb propose`).
4. **Mantenha `AGENTS.md` enxuto** com ponteiros para `steering/` e `knowledge/` (evite *instruction bloat*).
