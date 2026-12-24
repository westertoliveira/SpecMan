# Fase 004 — Scaffold (CLI)

- **Responsáveis:** `specman-architect` → `specman-backend-engineer`

## Objetivo
Criar a base da CLI (entrypoint executável, parser de argumentos/flags, códigos de saída, modo `--json`, ajuda e testes).

## Checklist
- [ ] `--help` e códigos de saída (`0` sucesso / `!= 0` erro) consistentes
- [ ] Saída estruturada (`--json`) suportada para automação/CI
- [ ] Testes unitários e smoke E2E da CLI configurados
- [ ] Erros claros sem vazar stacktraces internos desnecessários
