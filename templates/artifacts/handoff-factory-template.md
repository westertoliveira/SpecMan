# Handoff Factory → Control — {{DEMAND_ID}}: {{TITLE}}

> **Origem:** Idealização aprovada (`business` + `cto`) | **Data:** {{DATE}}

## 1. Contrato de Negócio & Evidência (Rastreável para `REQ-xx`)
- **BIZ-01 (Hipótese de negócio / monetização):** {{HIPOTESE_MONETIZACAO}}
- **MET-01 (Métrica de sucesso do MVP):** {{METRICA_SUCESSO_MVP}}
- **PRC-01 (Teste de preço / planos):** {{TESTE_DE_PRECO}}
- **EVT-01 (Evento de ativação / analytics):** {{EVENTO_ATIVACAO}}
- **KILL-01 (Critério de matar ou pivotar):** {{CRITERIO_MATAR}}

## 2. Decisões Técnicas Aprovadas (`cto-blueprint.md`)
- **Stack & Arquitetura:** {{CTO_STACK}}
- **Infraestrutura & Deploy:** {{CTO_DEPLOY}}

## 3. Regra de Rastreabilidade no SpecMan Control
- Todo `REQ-xx` criado em `requirements.md` para este MVP **deve** declarar sua origem:
  - Ex.: `> **Origem:** BIZ-01, EVD-01` (ou `business-case.md` / `evidence.md` / decisão humana registrada).
- Rode `npx spec-man trace` após fatiar o plano para validar `Origem → REQ → AC → Task → Commit → Gate`.
