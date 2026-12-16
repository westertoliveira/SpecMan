# Playbook: Upgrade de Stack ou Tecnologia (`/specman upgrade`)

Use este playbook para migrações de versão de linguagem, framework, banco, runtime ou bibliotecas críticas (ex.: Java 17→21, Spring Boot 2→3, React 18→19, Next.js, Node LTS, Prisma).

## Estágio 1 — Auditoria e Design do Upgrade
1. **Inventário atual:** versões exatas nos manifests, plugins, CI/CD, Dockerfile e engines.
2. **Matriz de Breaking Changes:** listar APIs removidas/alteradas, incompatibilidades de dependências transitivas e riscos de runtime.
3. **Critérios de sucesso e rollback:** definir métricas/testes que provam equivalência funcional e como reverter com segurança (`git revert` + versão anterior de imagem/deps).

## Estágio 2 — Plano Incremental
1. **Baseline obrigatório:** primeira task exige `QA & CI` rodar a suíte atual antes de mexer em versões.
2. **Passos pequenos e isolados:**
   - Passo A: atualizar dependências compatíveis / deprecations ainda na versão antiga.
   - Passo B: atualizar runtime/framework principal (com gate `dependency_approval`) e aplicar codemods/ajustes por camada.
   - Passo C: ajustar build/CI/Docker, rodar suíte completa + build de produção + smoke test.
3. **Feedback Loop:** ao concluir, atualizar `.specman/context/project-profile.json` e `.specman/steering/tech.md`.
