# Release Report — {{DEMAND_ID}}: {{TITLE}}

> **Modo:** SpecMan (`control`) | **Alvo de Deploy:** {{DEPLOY_TARGET}} | **Data:** {{DATE}}

## 1. Artefatos Operacionais Gerados
- [ ] `Dockerfile` (multi-stage) / `docker-compose.yml`
- [ ] `.env.example` completo (sem valores reais/segredos)
- [ ] Pipeline CI/CD (`.github/workflows/ci.yml` ou equivalente)
- [ ] `RUNBOOK.md` (como subir, migrar banco, configurar chaves live e fazer rollback)

## 2. Verificação de Build & Empacotamento
- **Comando de build:** `...`
- **Resultado:** 🟢 PASS / 🔴 FAIL

## 3. Smoke Test Real Pós-Build
- **Ambiente testado:** Local / Docker / Staging
- **Healthcheck (`/health`):** 🟢 200 OK / 🔴 FAIL
- **Fluxo principal validado:** *(ex.: cadastro → login → operação core → logout)*
- **Logs verificados:** Sem erros 500 ou stacktraces não tratados.

## 4. Status de Deploy & Próximo Passo
- **Status:** `READY_FOR_DEPLOY` | `DEPLOYED_STAGING` | `DEPLOYED_PRODUCTION`
- **URL / Endpoint:** *(se publicado)*
- **Comando de deploy / rollback:** `...`
- **Limitações / Credenciais pendentes:** *(ex.: configurar `STRIPE_SECRET_KEY` live antes de cobrar clientes reais)*
