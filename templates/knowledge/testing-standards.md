# Base de Conhecimento — Padrões de Teste

> **Governança:** carregado antes de planejar, implementar ou verificar código; atualizações via `specman kb propose --category testing-standards` + aprovação humana.

## Regras Obrigatórias
- Todo `AC-xx.y` precisa de evidência verificável; nunca declarar `PASS` sem execução real dos comandos de CI.
- Em todo `bugfix`/`hotfix`, escrever teste de regressão falhando (vermelho) **antes** do fix mínimo (verde).
- Nunca apagar testes existentes sem aprovação humana explícita (`delete_test`).
- Cobrir caminho feliz, entradas inválidas/vazias, limites e permissões negadas.

## Decisões Registradas
<!-- Entradas aprovadas via "specman kb approve" são anexadas abaixo -->
