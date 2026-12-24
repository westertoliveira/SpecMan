# Checklist Pre-Deploy

- [ ] `delivery-summary.md` consolidado pelo `specman-product-manager`
- [ ] `review.md` (Reviewer) e `verify.md` (QA) com veredito `PASS`
- [ ] CI remoto (GitHub Actions) verde e sem conflitos de merge
- [ ] Gates humanos obrigatórios aprovados (`pr_merge`, `deploy`, `db_migration` se aplicável)
- [ ] Migrations testadas e com estratégia de rollback reversível
- [ ] Variáveis de ambiente e segredos configurados no ambiente alvo
- [ ] Smoke test `/health` e plano de rollback validados no `RUNBOOK.md`
