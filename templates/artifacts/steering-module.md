---
module: {{MODULE_NAME}}
paths: ["src/{{MODULE_NAME}}/**"]
last_excavated_commit: "{{COMMIT_HASH}}"
updated_at: "{{DATE}}"
---
# Module Steering — {{MODULE_NAME}}

> Máx. 50 linhas · Aprendizado progressivo em projetos grandes · Carregado automaticamente quando uma demanda toca `paths`

## Responsabilidade & Entry Points
- O que este módulo faz em 1–2 linhas e por onde entra (controllers, rotas, jobs, eventos).

## Invariantes (não quebrar)
- Regras críticas de domínio, validações obrigatórias e garantias de segurança.

## Contratos, Tabelas & Dependências
- Tabelas/entidades, APIs expostas e serviços internos/externos consumidos.

## Testes & Arquivos-Modelo (Golden Examples)
- Comando de teste do módulo e 1–2 arquivos reais para espelhar.
