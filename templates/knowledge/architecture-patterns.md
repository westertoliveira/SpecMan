# Base de Conhecimento — Padrões de Arquitetura

> **Governança:** agentes carregam este arquivo antes de atuar; novas regras ou exceções entram via `npx @wester.toliveira/spec-man kb propose --category architecture-patterns` e só são adicionadas após aprovação humana (`npx @wester.toliveira/spec-man kb approve`).

## Padrões Aprovados
- Separação clara de camadas (domínio, aplicação, infraestrutura e interface) sem acoplamento circular.
- Contratos explícitos entre módulos/serviços; efeitos colaterais isolados na borda.
- Alterações de banco sempre com migration reversível e plano de rollback.

## Decisões Registradas
<!-- Entradas aprovadas via "specman kb approve" são anexadas abaixo -->
