# Relatório de Incidente e Operações — {{INCIDENT_ID}}

- **Serviço / Demanda:** {{DEMAND_ID}}
- **Severidade:** `SEV-1` | `SEV-2` | `SEV-3`
- **Status:** `INVESTIGATING` | `MITIGATED` | `ROLLED_BACK` | `RESOLVED`
- **Detectado em:** {{TIMESTAMP}}

## 1. Sintoma e Impacto
- O que falhou (endpoint, job, UI, métrica):
- Impacto observável nos usuários:
- Evidência (log, health check, status HTTP, erro):

## 2. Mitigação / Rollback
- Ação imediata aplicada (`git revert <sha>`, feature flag, restart, etc.):
- Health check pós-ação (`/health` + fluxo core):

## 3. Causa Raiz (RCA)
- Fato comprovado:
- Commit / mudança relacionada:

## 4. Feedback Loop (Prevenção)
- [ ] Teste de regressão adicionado
- [ ] Regra/aprendizado registrado em `.specman/steering/tech.md` ou `structure.md`
- [ ] Próxima demanda ou tarefa de prevenção aberta (se aplicável)
