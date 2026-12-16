# Playbook: Depuração Científica (RCA + Teste de Regressão)

Acione em todo `bugfix`, `hotfix` ou falha intermitente/regressão.

## Método Científico Obrigatório
1. **Reproduzir primeiro:** colete stacktrace, logs, payload/estado mínimo e confirme a falha de forma reproduzível.
2. **Provar causa raiz:** nunca chute um fix. Inspecione o caminho de execução e `git log` recente; em bugs complexos, registre `.specman/investigations/rca-<slug>.md` (`.specman/templates/rca-report-template.md`).
3. **Teste de regressão ANTES do fix (Vermelho → Verde):**
   - Escreva um teste automatizado que falha exatamente pelo bug atual.
   - Aplique o **fix mínimo** no `files_scope`.
   - Rode o teste de regressão (agora verde) + suíte existente para garantir 0 efeitos colaterais.
