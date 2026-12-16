# Security Review (AppSec) — <escopo/Txx/onda>

> **Demanda:** `<id>` · **Escopo revisado:** <Txx/onda/arquivos> · **Data:** <AAAA-MM-DD>
> **Veredito:** 🟢 PASS | 🟡 PASS_COM_RESSALVAS | 🔴 BLOQUEADO

## 1. Resumo (3–5 linhas)

<O que foi revisado, principais riscos encontrados e decisão.>

## 2. Checklist OWASP / AppSec

- [ ] Autorização/ownership em todas as rotas novas (inclui `tenant_id`/IDOR)
- [ ] Validação e sanitização de entrada na borda
- [ ] Sem segredos/tokens hardcoded no diff
- [ ] Logs sem PII/segredos
- [ ] Rate limit em rotas sensíveis (login, recuperação, webhooks)
- [ ] Assinatura/idempotência em webhooks e pagamentos (quando houver)
- [ ] Queries parametrizadas / sem injeção
- [ ] Upload seguro (tipo/tamanho/nome) quando houver

## 3. Achados

| # | Severidade | Arquivo/linha | Descrição objetiva | Correção sugerida | Status |
|---|---|---|---|---|---|
| 1 | 🔴 Bloqueador / 🟡 Recomendação | `caminho:linha` | ... | ... | Aberto/Corrigido |

## 4. Reauditoria

- **Data:** <AAAA-MM-DD> · **Resultado:** 🟢/🟡/🔴
- **Evidência dos fixes:** <testes/commits/arquivos>
- **Próximo agente:** <Orchestrator/Reviewer>
