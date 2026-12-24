# RUNBOOK — {{PROJECT_NAME}}

- **Responsável:** `specman-release-ops`
- **Última atualização:** `{{DATE}}`

## 1. Visão do Serviço
- **Ambientes:** `dev | staging | production`
- **Health check:** `GET /health`
- **Logs / Observabilidade:**

## 2. Deploy
1. Confirmar gates aprovados (`pr_merge`, `deploy`) e CI verde.
2. Verificar variáveis de ambiente e migrations reversíveis.
3. Executar deploy e validar smoke test em `/health`.

## 3. Alertas e Incidentes Comuns
| Sintoma | Causa provável | Diagnóstico | Mitigação |
| :--- | :--- | :--- | :--- |
| Erro 5xx / timeout | | | |

## 4. Rollback
1. Reverter release/tag ou aplicar `git revert` aprovado (gate `rollback`).
2. Confirmar restauração do `/health` e métricas.
3. Registrar `.specman/ops/incident-<data>-<slug>.md` com `Route` e `+1 eval`.
