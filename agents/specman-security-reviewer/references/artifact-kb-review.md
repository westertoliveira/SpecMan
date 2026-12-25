# Protocolo de Revisão de Artefatos contra a Base de Conhecimento (Mecanismo 2)

**Regra universal:** TODO artefato produzido em qualquer uma das 7 Fases passa por revisão independente antes de avançar de fase.

## 1. Pilares da Base de Conhecimento a Verificar (`.specman/knowledge/`)
- **Fase 1 (`requirements.md`, `brief.md`, `investigations/*`):** `past-decisions.md`, `security-policies.md`, `approved-tech-stack.md`.
- **Fase 2 (`design.md`, `ui-spec.md`, protótipo):** `architecture-patterns.md`, `security-policies.md`, `design-patterns.md`, `approved-tech-stack.md`, `past-decisions.md`.
- **Fase 3 (`tasks.md`, `backlog.json`):** `architecture-patterns.md`, `testing-standards.md`, `past-decisions.md`.
- **Fase 4 & 5 (diff de código, testes, `qa-report.md`):** todos os 7 pilares + `validate --diff` + `trace`.
- **Fase 6 & 7 (`release-report.md`, `RUNBOOK.md`, `incident-*.md`):** `architecture-patterns.md`, `security-policies.md`, `approved-tech-stack.md`, `past-decisions.md`.

## 2. Veredito e Retorno de Descobertas
- **`APPROVED`:** artefato aderente aos pilares aplicáveis da KB e sem bloqueadores → libera próxima fase/gate humano.
- **`REJECTED (Ciclo X / max_review_cycles)`:** retorna ao agente autor com lista objetiva:
  - `[KB: <pilar>.md]` · `localização (seção ou arquivo:linha)` · `violação encontrada` · `correção exigida`.

## 3. Circuit Breaker e Escalonamento Humano (Mecanismo 3)
- Leia `[review].max_review_cycles` em `.specman/config.toml` (padrão `2`) e registre o ciclo em `.specman/features/<id>/review-cycles.json`.
- Ao atingir o limite de tentativas sem aprovação (`X >= max_review_cycles`), **pare o loop imediatamente** e escale ao humano para decidir: `[1] ajustar regra/spec`, `[2] aprovar exceção via gate`, ou `[3] replanejar`.
- Se detectar **ambiguidade** ou **domínio de alto risco** (`payment`, `auth`, `pii`, `multi_tenant`, `db_migration`), escale imediatamente para decisão humana (`gate approve risk_approval`).

## 4. Otimização para Demandas `lite`
- Em demandas `lite` (1 task pontual, ≤5 arquivos, ≤250 linhas, sem risco crítico), execute **1 única revisão consolidada** contra a KB ao final (`brief.md` + `diff` + `qa-report.md` juntos), evitando múltiplas voltas para ajustes pequenos. Em `control`, `refactor` e `upgrade`, mantenha a revisão obrigatória ao fim de cada fase.
