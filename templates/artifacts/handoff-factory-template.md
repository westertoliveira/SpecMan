# Handoff Factory → Control — {{DEMAND_ID}}: {{TITLE}}

> **Origem:** Idealização aprovada (`business` + `cto`) | **Data:** {{DATE}}

## 1. Contrato de Negócio & Evidência (Rastreável para `REQ-xx`)
- **BIZ-01 (Cliente e dor):** {{CLIENTE_E_DOR}}
- **MET-01 (Métrica principal):** {{METRICA_SUCESSO_MVP}}
- **PRC-01 (Preço testado):** {{TESTE_DE_PRECO}}
- **EVT-01 (Evidência de pagamento ou uso):** {{EVIDENCIA_PAGAMENTO_USO}}
- **KILL-01 (Critério de matar ou pivotar):** {{CRITERIO_MATAR}}

## 2. Decisões Técnicas & Distribuição Aprovadas (`cto-blueprint.md`)
- **Stack & Arquitetura:** {{CTO_STACK}}
- **Custo & Prazo de Distribuição:** {{CTO_DISTRIBUICAO}}
- **Infraestrutura & Deploy:** {{CTO_DEPLOY}}

## 3. Regra de Rastreabilidade no SpecMan Control
- Todo `REQ-xx` criado em `requirements.md` para este MVP **deve** declarar sua origem (`BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`, `EVD-xx` ou decisão humana registrada):
  - Ex.: `> **Origem:** BIZ-01, PRC-01`
- **Feature sem origem volta para decisão humana** (bloqueada deterministicamente em `npx spec-man validate --phase requirements`).
- Rode `npx spec-man trace` após fatiar o plano para validar `Origem → REQ → AC → Task → Commit → Gate`.
