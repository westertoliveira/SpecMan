# Playbook: Threat Model Preventivo (STRIDE Leve)

Acione este playbook no **Estágio 1 (Design)** sempre que a demanda tocar: `auth`, `RBAC`, `pagamentos/billing`, `webhooks`, `PII/LGPD`, `multi-tenancy`, `upload de arquivos` ou `API pública`.

## Checklist Obrigatório no `design.md`
1. **Superfície de ataque:** endpoints, payloads, webhooks, uploads, tokens e dados sensíveis.
2. **STRIDE pragmático (apenas ameaças concretas):**
   - **Spoofing / Auth:** validação de token/sessão/assinatura de webhook.
   - **Tampering / Injection:** validação de schema, SQL parametrizado, sanitização.
   - **Information Disclosure / IDOR:** isolamento por `user_id`/`tenant_id` em toda query; zero vazamento de PII em logs.
   - **Elevation of Privilege:** checagem explícita de RBAC/permissão no servidor (nunca só no frontend).
   - **Denial of Service:** rate limit, paginação, limite de tamanho de upload/payload.
3. **Mitigação verificável:** cada ameaça listada precisa virar um `AC-xx.y` testável pelo `QA & CI` e auditável pelo `Reviewer & Security`.
