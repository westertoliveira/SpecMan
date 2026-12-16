# Base de Conhecimento — Políticas de Segurança

> **Governança:** carregado antes de atuar em qualquer tarefa com superfície de segurança; atualizações exigem proposta (`specman kb propose --category security-policies`) e aprovação humana (`specman kb approve`).

## Regras Obrigatórias
- Zero segredos, tokens, senhas ou arquivos `.env`/`.pem`/`.key` versionados no repositório.
- Autenticação, RBAC e isolamento por `user_id`/`tenant_id` sempre validados no servidor (nunca confiar apenas no frontend).
- Queries parametrizadas e validação estrita de entrada nas bordas (OWASP Top 10 / proteção contra IDOR, XSS, SQLi, SSRF).
- Dados sensíveis (PII/LGPD) mascarados em logs e nunca expostos além do necessário.
- Atividades de alto risco (`payment`, `auth`, `pii`, `multi_tenant`, `db_migration` crítica) exigem aprovação humana explícita (`gate approve risk_approval` / `db_migration`).

## Decisões Registradas
<!-- Entradas aprovadas via "specman kb approve" são anexadas abaixo -->
