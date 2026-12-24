# Fase 004 — Scaffold (Automation)

- **Responsáveis:** `specman-architect` → `specman-backend-engineer` / `specman-release-ops`

## Objetivo
Estruturar automação/jobs (gatilhos, idempotência, retries, backoff, logging estruturado, segredos via env e testes).

## Checklist
- [ ] Execução idempotente e segura contra reprocessamento
- [ ] Segredos injetados exclusivamente por variáveis de ambiente/cofre
- [ ] Modo `--dry-run` previsto para operações destrutivas
- [ ] Timeout, retry e alerta de falha configurados
