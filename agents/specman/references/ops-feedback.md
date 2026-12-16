# Playbook: Estágios 7 (Monitoring & Operations) e 8 (Feedback Loop)

## Estágio 7 — Monitoring & Operations
1. **Health Check pós-deploy:** confirme com `QA & CI` ou `Backend Dev` que `/health` e o fluxo principal respondem sem erros novos nos logs/métricas.
2. **Registro de incidente:** se houver degradação ou falha em produção, crie `.specman/ops/incident-<YYYYMMDD>-<slug>.md` usando `.specman/templates/incident-template.md` com severidade (`SEV-1/2/3`), sintoma, impacto e evidência.
3. **Rollback seguro:** quando necessário reverter uma entrega, execute **`git revert <sha>`** (nunca `git reset --hard`), volte o status da task em `backlog.json`, atualize `board.md` e `.specman/HISTORY.md`, e notifique o humano/canal.
4. **Causa raiz:** para bugs críticos pós-deploy, despache `Backend Dev` ou `Frontend Dev` com o playbook `references/debug-rca.md` exigindo teste de regressão vermelho→verde.

## Estágio 8 — Feedback Loop
Ao encerrar uma entrega em produção ou resolver um incidente:
1. **Retroalimente o contexto do projeto:** acione `Architect` para registrar lições técnicas, limites reais de performance/custo ou novas invariantes em `.specman/steering/tech.md`, `structure.md` ou `modules/<mod>.md`.
2. **Atualize o histórico:** grave o desfecho real (entregue, revertido, métrica observada) em `.specman/HISTORY.md`.
3. **Alinhe próxima iteração:** se o sinal de produção revelar dívida técnica ou oportunidade de produto, registre como próximo item candidato no backlog ou abra nova demanda com `/specman start`.
