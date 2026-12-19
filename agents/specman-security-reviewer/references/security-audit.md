# Playbook: Auditoria de Segurança (OWASP / IDOR / LGPD / CVEs)

Execute sempre que o diff tocar `auth`, `RBAC`, `pagamentos/webhooks`, `PII/LGPD`, `multi-tenancy`, `upload`, `API pública` ou `upgrade de dependências`.

## Checklist de Auditoria no Diff
1. **Autenticação & Autorização (OWASP A01/A07):** toda rota protegida verifica sessão/token e permissão no servidor? Existe risco de **IDOR** (buscar/editar recurso só por `id` sem checar `user_id`/`tenant_id`)?
2. **Injeção & Validação (OWASP A03):** queries parametrizadas, validação de entrada no boundary, proteção contra XSS/SSRF/path traversal?
3. **Webhooks & Pagamentos:** assinatura criptográfica verificada, idempotência garantida, zero confiança em valores vindos do client?
4. **PII & LGPD:** dados sensíveis mascarados em logs, sem exposição excessiva em responses, sem segredos/tokens hardcoded?
5. **Dependências (em upgrades):** novas versões sem CVEs críticos conhecidos e licença compatível?
6. **Formato de achado:** `Severidade (CRÍTICA/ALTA/MÉDIA)` + `arquivo:linha` + risco concreto + correção sugerida. Achado CRÍTICO ou ALTO bloqueia o PR até correção e reauditoria.
