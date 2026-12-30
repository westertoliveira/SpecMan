# Refinamentos de Especificação (`specman refine`) (Spec Addenda)

Os **Refinamentos de Especificação (`specman refine`)** permitem polir aspectos críticos de uma demanda de forma iterativa e visual antes de transformar a especificação em tasks de implementação.

> **Princípio:** o SpecMan não cria refinamento só porque um arquétipo existe. Ele sugere refinamentos quando encontra **gatilhos reais de risco, ambiguidade ou retrabalho** na demanda ou no código.

---

## Ciclo de polimento

1. **Detecção por gatilho:** o Orchestrator (ou `specman refine suggest`) analisa o texto da demanda e identifica aspectos relevantes.
2. **Aprovação de abertura:** você escolhe quais refinamentos abrir (ou dispensa com justificativa).
3. **Rascunho detalhado:** o agente responsável gera `.specman/features/<id>/addenda/001-<slug>.md` a partir de `templates/artifacts/addendum-template.md`.
4. **Separação explícita:** todo refinamento separa:
   - fatos confirmados;
   - proposta detalhada do agente;
   - experiência / visualização;
   - decisões aprovadas (somente com aprovação humana);
   - decisões pendentes (opções + recomendação claramente marcada);
   - alternativas rejeitadas;
   - fora de escopo / pós-gate;
   - impacto em requirements, design, tasks, arquivos, testes, gates e riscos.
5. **Revisão iterativa:** você pede ajustes em linguagem natural (`specman refine request-changes <id> "..."`). O agente atualiza apenas o refinamento afetado e registra o resumo da versão.
6. **Aprovação humana:** `specman refine approve <id>` grava o `SHA-256` normalizado do refinamento aprovado e registra o evento no `gates-log.jsonl`.
7. **Impacto em tasks:** se um refinamento aprovado for alterado depois, o `validate` detecta a divergência e marca as tasks dependentes com `needs_review: true`, exigindo nova aprovação quando a mudança for material.

---

## Estrutura de artefatos

```text
.specman/features/<demand-id>/
  intent.md
  requirements.md
  design.md
  tasks.md
  backlog.json
  addenda/
    index.json
    001-ux-ui-fluxos.md
    002-dados-migrations.md
  workspace/
    index.html
    styles.css
    app.js
    data/
      spec-workspace.json
      spec-workspace.js
```

**Fonte da verdade:** Markdown e JSON em `.specman/` são sempre a fonte oficial versionada no Git. O workspace HTML offline é apenas uma projeção regenerável desses artefatos.

---

## Catálogo genérico de 15 aspectos

| ID | Aspecto | Agente padrão | Risco padrão |
| :--- | :--- | :--- | :--- |
| `produto-escopo` | Produto e escopo | `specman-product-manager` | medium |
| `ux-ui-fluxos` | UX/UI, telas, estados e navegação | `specman-product-designer` | medium |
| `dominio-regras` | Domínio e regras de negócio | `specman-business-analyst` | high |
| `arquitetura-fronteiras` | Arquitetura e fronteiras | `specman-architect` | high |
| `dados-migrations` | Dados, modelo, migrations e retenção | `specman-architect` | critical |
| `apis-contratos` | APIs, contratos, eventos e integrações | `specman-architect` | high |
| `seguranca-privacidade` | Auth, autorização, segurança e privacidade | `specman-security-reviewer` | critical |
| `erros-idempotencia` | Erros, exceções, idempotência e concorrência | `specman-architect` | high |
| `performance-escala` | Performance, cache, filas e escalabilidade | `specman-architect` | medium |
| `observabilidade-auditoria` | Observabilidade, logs, métricas e auditoria | `specman-release-ops` | medium |
| `testes-aceite` | Testes, critérios de aceite e dados de teste | `specman-qa-engineer` | medium |
| `deploy-operacao` | Deploy, rollback, feature flags e operação | `specman-release-ops` | high |
| `acessibilidade-i18n` | Acessibilidade, i18n e responsividade | `specman-product-designer` | low |
| `migracao-compatibilidade` | Migração, compatibilidade e depreciação | `specman-architect` | critical |
| `riscos-tradeoffs` | Riscos, trade-offs e alternativas rejeitadas | `specman-architect` | medium |

## Arquétipos suportados (sem privilégio no núcleo)

`saas-web`, `api-backend`, `mobile`, `desktop-cli-sdk`, `ecommerce-erp`, `dados-ia`, `infra-devops`, `legado-migracao` e `jogo`.

---

## Comportamento nos 3 modos oficiais

- **`control`:** sugere refinamentos conforme os gatilhos de risco; você escolhe quais abrir, revisa e aprova antes do gate `plan`. Em `lite`, nenhum por padrão (no máximo 1 curto sob risco real).
- **Gate `autopilot`:** após o plano e os refinamentos bloqueantes aprovados, executa continuamente até o próximo gate humano obrigatório. `autopilot` é ritmo de gates, não modo.
- **`learn`:** refinamentos podem servir como material de estudo explicando "por que disso / por que daquilo", sem alterar código do projeto.
