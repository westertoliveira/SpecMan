# Exemplo: SaaS Billing com Aditivos de Especificação

Fluxo rápido de uso dos **Aditivos de Especificação** em uma demanda SaaS multi-tenant:

```bash
# 1. Iniciar demanda em modo supervised
npx @wester.toliveira/spec-man start "Criar painel SaaS multi-tenant com billing, assinatura e permissões RBAC" --mode control --yes

# 2. Detectar aspectos relevantes por gatilho real
npx @wester.toliveira/spec-man refine suggest

# 3. Abrir aditivos selecionados
npx @wester.toliveira/spec-man refine create "Isolamento de tenancy e RBAC" --aspect seguranca-privacidade --blocking
npx @wester.toliveira/spec-man refine create "Regras de billing e assinatura" --aspect dominio-regras --blocking
npx @wester.toliveira/spec-man refine create "Estados da tela de assinatura" --aspect ux-ui-fluxos

# 4. Revisar e pedir ajustes quando necessário
npx @wester.toliveira/spec-man refine request-changes 002 "Mudar período de carência de 7 para 14 dias"

# 5. Aprovar em terminal interativo (exige confirmação humana digitada)
npx @wester.toliveira/spec-man refine approve 001
npx @wester.toliveira/spec-man refine approve 002

# 6. Gerar workspace visual HTML offline (adaptado ao tema do projeto)
npx @wester.toliveira/spec-man spec workspace --open
```

Os arquivos Markdown/JSON em `.specman/specs/<id>/addenda/` são sempre a fonte da verdade; o HTML gerado em `workspace/` é uma projeção regenerável.
