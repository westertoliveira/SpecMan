# Playbook: Estágio 6 — Deployment, Empacotamento e Release

Acione após **Human Review** aprovado e autorização explícita do humano para empacotar/publicar.

## Entregas e Verificações
1. **Empacotamento reproduzível:** valide `Dockerfile`, `docker-compose.yml` (se aplicável), `.env.example` (zero segredos reais) e pipeline CI/CD (gate `policy` se arquivo protegido).
2. **Build de produção real:** execute o comando de build de produção e confirme saída limpa.
3. **Smoke test real:** suba o serviço ou valide no ambiente alvo `/health` + 1 fluxo core ponta a ponta (em conjunto com `QA & CI`).
4. **Runbook e Relatório:** gere/atualize `RUNBOOK.md` (como subir, monitorar e fazer rollback) e `.specman/features/<id>/release-report.md` com status `READY_FOR_DEPLOY` ou `DEPLOYED`, validando `npx @wester.toliveira/spec-man validate --phase release`.
