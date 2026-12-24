# Fase 005 — Vertical Slice (Automation)

## Escopo da Fatia
- Trigger → validação de payload → processamento idempotente → persistência/notificação → teste.

## Critérios de Pronto
- [ ] Reexecução com o mesmo evento não duplica efeitos colaterais
- [ ] Falha simulada aciona retry/DLQ/log estruturado
- [ ] Testado com `--dry-run` antes de execução real
